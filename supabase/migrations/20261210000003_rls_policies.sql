-- =============================================================================
-- AssetFlow - Migration 0003: Row-Level Security (RLS) & Realtime Publication
-- =============================================================================
-- Access Model:
--   * admin      : sees & manages all records
--   * manager    : sees & manages records in own department
--   * technician : sees & updates assigned tickets/schedules (+ linked assets)
--   * employee   : sees own assets, allocations (can acknowledge), requests,
--                  tickets & notifications
--   * QR ticket reporting: ANY authenticated user can INSERT a maintenance_ticket
--     on ANY asset (with reported_by = auth.uid(); admins can file for anyone).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Private SECURITY DEFINER Helper Functions (Non-Exposed Schema)
-- -----------------------------------------------------------------------------
GRANT USAGE ON SCHEMA private TO authenticated;

CREATE OR REPLACE FUNCTION private.get_my_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.role
  FROM public.profiles p
  WHERE p.id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION private.get_my_department_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.department_id
  FROM public.profiles p
  WHERE p.id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION private.is_asset_in_my_department(p_asset_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, private
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.assets a
    WHERE a.id = p_asset_id
      AND a.department_id = private.get_my_department_id()
  );
$$;

CREATE OR REPLACE FUNCTION private.is_asset_assigned_to_me(p_asset_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.assets a
    WHERE a.id = p_asset_id
      AND a.current_assignee_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION private.is_technician_assigned_to_asset(p_asset_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.maintenance_tickets mt
    WHERE mt.asset_id = p_asset_id
      AND mt.assigned_to = auth.uid()
  )
  OR EXISTS (
    SELECT 1
    FROM public.maintenance_schedules ms
    WHERE ms.asset_id = p_asset_id
      AND ms.assigned_to = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION private.is_profile_in_my_department(p_profile_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, private
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = p_profile_id
      AND p.department_id = private.get_my_department_id()
  );
$$;

CREATE OR REPLACE FUNCTION private.is_profile_related_to_my_tickets(p_profile_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.maintenance_tickets mt
    LEFT JOIN public.assets a ON a.id = mt.asset_id
    WHERE mt.assigned_to = auth.uid()
      AND (mt.reported_by = p_profile_id OR a.current_assignee_id = p_profile_id)
  );
$$;

CREATE OR REPLACE FUNCTION private.is_audit_record_in_my_department(
  p_table_name text,
  p_record_id uuid,
  p_new_data jsonb,
  p_old_data jsonb
)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  v_dept uuid := private.get_my_department_id();
BEGIN
  IF v_dept IS NULL THEN
    RETURN false;
  END IF;

  IF p_table_name = 'assets' THEN
    RETURN (p_new_data ->> 'department_id')::uuid = v_dept
        OR (p_old_data ->> 'department_id')::uuid = v_dept
        OR private.is_asset_in_my_department(p_record_id);

  ELSIF p_table_name = 'allocations' THEN
    RETURN private.is_asset_in_my_department((COALESCE(p_new_data, p_old_data) ->> 'asset_id')::uuid)
        OR private.is_profile_in_my_department((COALESCE(p_new_data, p_old_data) ->> 'employee_id')::uuid);

  ELSIF p_table_name = 'maintenance_tickets' THEN
    RETURN private.is_asset_in_my_department((COALESCE(p_new_data, p_old_data) ->> 'asset_id')::uuid)
        OR private.is_profile_in_my_department((COALESCE(p_new_data, p_old_data) ->> 'reported_by')::uuid);
  END IF;

  RETURN false;
END;
$$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA private FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.get_my_role() TO authenticated;
GRANT EXECUTE ON FUNCTION private.get_my_department_id() TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_asset_in_my_department(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_asset_assigned_to_me(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_technician_assigned_to_asset(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_profile_in_my_department(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_profile_related_to_my_tickets(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_audit_record_in_my_department(text, uuid, jsonb, jsonb) TO authenticated;

-- -----------------------------------------------------------------------------
-- 2. Enable RLS on All Tables
-- -----------------------------------------------------------------------------
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maintenance_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maintenance_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;

-- -----------------------------------------------------------------------------
-- 3. Reference Tables: departments, locations, categories
--    Single SELECT policy for authenticated; separate admin write policies
--    (avoids multiple permissive policies on SELECT).
-- -----------------------------------------------------------------------------

-- departments
CREATE POLICY departments_select_authenticated
  ON public.departments FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY departments_insert_admin
  ON public.departments FOR INSERT
  TO authenticated
  WITH CHECK ((select private.get_my_role()) = 'admin');

CREATE POLICY departments_update_admin
  ON public.departments FOR UPDATE
  TO authenticated
  USING ((select private.get_my_role()) = 'admin')
  WITH CHECK ((select private.get_my_role()) = 'admin');

CREATE POLICY departments_delete_admin
  ON public.departments FOR DELETE
  TO authenticated
  USING ((select private.get_my_role()) = 'admin');

-- locations
CREATE POLICY locations_select_authenticated
  ON public.locations FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY locations_insert_admin
  ON public.locations FOR INSERT
  TO authenticated
  WITH CHECK ((select private.get_my_role()) = 'admin');

CREATE POLICY locations_update_admin
  ON public.locations FOR UPDATE
  TO authenticated
  USING ((select private.get_my_role()) = 'admin')
  WITH CHECK ((select private.get_my_role()) = 'admin');

CREATE POLICY locations_delete_admin
  ON public.locations FOR DELETE
  TO authenticated
  USING ((select private.get_my_role()) = 'admin');

-- categories
CREATE POLICY categories_select_authenticated
  ON public.categories FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY categories_insert_admin
  ON public.categories FOR INSERT
  TO authenticated
  WITH CHECK ((select private.get_my_role()) = 'admin');

CREATE POLICY categories_update_admin
  ON public.categories FOR UPDATE
  TO authenticated
  USING ((select private.get_my_role()) = 'admin')
  WITH CHECK ((select private.get_my_role()) = 'admin');

CREATE POLICY categories_delete_admin
  ON public.categories FOR DELETE
  TO authenticated
  USING ((select private.get_my_role()) = 'admin');

-- -----------------------------------------------------------------------------
-- 4. profiles
-- -----------------------------------------------------------------------------
CREATE POLICY profiles_select
  ON public.profiles FOR SELECT
  TO authenticated
  USING (
    (select private.get_my_role()) = 'admin'
    OR id = (select auth.uid())
    OR (
      (select private.get_my_role()) = 'manager'
      AND department_id = (select private.get_my_department_id())
    )
    OR (
      (select private.get_my_role()) = 'technician'
      AND private.is_profile_related_to_my_tickets(id)
    )
  );

CREATE POLICY profiles_insert_admin
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK ((select private.get_my_role()) = 'admin');

CREATE POLICY profiles_update_self_or_admin
  ON public.profiles FOR UPDATE
  TO authenticated
  USING ((select private.get_my_role()) = 'admin' OR id = (select auth.uid()))
  WITH CHECK ((select private.get_my_role()) = 'admin' OR id = (select auth.uid()));

CREATE POLICY profiles_delete_admin
  ON public.profiles FOR DELETE
  TO authenticated
  USING ((select private.get_my_role()) = 'admin');

-- -----------------------------------------------------------------------------
-- 5. assets
-- -----------------------------------------------------------------------------
CREATE POLICY assets_select
  ON public.assets FOR SELECT
  TO authenticated
  USING (
    (select private.get_my_role()) = 'admin'
    OR current_assignee_id = (select auth.uid())
    OR (
      (select private.get_my_role()) = 'manager'
      AND department_id = (select private.get_my_department_id())
    )
    OR (
      (select private.get_my_role()) = 'technician'
      AND private.is_technician_assigned_to_asset(id)
    )
  );

CREATE POLICY assets_insert
  ON public.assets FOR INSERT
  TO authenticated
  WITH CHECK (
    (select private.get_my_role()) = 'admin'
    OR (
      (select private.get_my_role()) = 'manager'
      AND department_id = (select private.get_my_department_id())
    )
  );

CREATE POLICY assets_update
  ON public.assets FOR UPDATE
  TO authenticated
  USING (
    (select private.get_my_role()) = 'admin'
    OR (
      (select private.get_my_role()) = 'manager'
      AND department_id = (select private.get_my_department_id())
    )
  )
  WITH CHECK (
    (select private.get_my_role()) = 'admin'
    OR (
      (select private.get_my_role()) = 'manager'
      AND department_id = (select private.get_my_department_id())
    )
  );

CREATE POLICY assets_delete_admin
  ON public.assets FOR DELETE
  TO authenticated
  USING ((select private.get_my_role()) = 'admin');

-- -----------------------------------------------------------------------------
-- 6. allocations
-- -----------------------------------------------------------------------------
CREATE POLICY allocations_select
  ON public.allocations FOR SELECT
  TO authenticated
  USING (
    (select private.get_my_role()) = 'admin'
    OR employee_id = (select auth.uid())
    OR (
      (select private.get_my_role()) = 'manager'
      AND (
        private.is_asset_in_my_department(asset_id)
        OR private.is_profile_in_my_department(employee_id)
      )
    )
  );

CREATE POLICY allocations_insert
  ON public.allocations FOR INSERT
  TO authenticated
  WITH CHECK (
    (select private.get_my_role()) = 'admin'
    OR (
      (select private.get_my_role()) = 'manager'
      AND private.is_asset_in_my_department(asset_id)
      AND private.is_profile_in_my_department(employee_id)
    )
  );

-- Employees may update their own allocation ONLY to set acknowledged_at
-- (enforced by trg_allocations_guard_employee_update)
CREATE POLICY allocations_update
  ON public.allocations FOR UPDATE
  TO authenticated
  USING (
    (select private.get_my_role()) = 'admin'
    OR employee_id = (select auth.uid())
    OR (
      (select private.get_my_role()) = 'manager'
      AND (
        private.is_asset_in_my_department(asset_id)
        OR private.is_profile_in_my_department(employee_id)
      )
    )
  )
  WITH CHECK (
    (select private.get_my_role()) = 'admin'
    OR employee_id = (select auth.uid())
    OR (
      (select private.get_my_role()) = 'manager'
      AND (
        private.is_asset_in_my_department(asset_id)
        OR private.is_profile_in_my_department(employee_id)
      )
    )
  );

CREATE POLICY allocations_delete_admin
  ON public.allocations FOR DELETE
  TO authenticated
  USING ((select private.get_my_role()) = 'admin');

-- -----------------------------------------------------------------------------
-- 7. maintenance_tickets
--    ANY authenticated user can INSERT a ticket on ANY asset (QR scan reporting
--    of shared assets such as printers/projectors). UPDATE remains restricted
--    to admin, department manager, or assigned technician.
-- -----------------------------------------------------------------------------
CREATE POLICY tickets_select
  ON public.maintenance_tickets FOR SELECT
  TO authenticated
  USING (
    (select private.get_my_role()) = 'admin'
    OR reported_by = (select auth.uid())
    OR (
      (select private.get_my_role()) = 'manager'
      AND (
        private.is_asset_in_my_department(asset_id)
        OR private.is_profile_in_my_department(reported_by)
      )
    )
    OR (
      (select private.get_my_role()) = 'technician'
      AND assigned_to = (select auth.uid())
    )
    OR (
      (select private.get_my_role()) = 'employee'
      AND private.is_asset_assigned_to_me(asset_id)
    )
  );

CREATE POLICY tickets_insert
  ON public.maintenance_tickets FOR INSERT
  TO authenticated
  WITH CHECK (
    (select private.get_my_role()) = 'admin'
    OR reported_by = (select auth.uid())
  );

CREATE POLICY tickets_update
  ON public.maintenance_tickets FOR UPDATE
  TO authenticated
  USING (
    (select private.get_my_role()) = 'admin'
    OR (
      (select private.get_my_role()) = 'manager'
      AND private.is_asset_in_my_department(asset_id)
    )
    OR (
      (select private.get_my_role()) = 'technician'
      AND assigned_to = (select auth.uid())
    )
  )
  WITH CHECK (
    (select private.get_my_role()) = 'admin'
    OR (
      (select private.get_my_role()) = 'manager'
      AND private.is_asset_in_my_department(asset_id)
    )
    OR (
      (select private.get_my_role()) = 'technician'
      AND assigned_to = (select auth.uid())
    )
  );

CREATE POLICY tickets_delete_admin
  ON public.maintenance_tickets FOR DELETE
  TO authenticated
  USING ((select private.get_my_role()) = 'admin');

-- -----------------------------------------------------------------------------
-- 8. maintenance_schedules
-- -----------------------------------------------------------------------------
CREATE POLICY schedules_select
  ON public.maintenance_schedules FOR SELECT
  TO authenticated
  USING (
    (select private.get_my_role()) = 'admin'
    OR (
      (select private.get_my_role()) = 'manager'
      AND private.is_asset_in_my_department(asset_id)
    )
    OR (
      (select private.get_my_role()) = 'technician'
      AND assigned_to = (select auth.uid())
    )
    OR (
      (select private.get_my_role()) = 'employee'
      AND private.is_asset_assigned_to_me(asset_id)
    )
  );

CREATE POLICY schedules_insert
  ON public.maintenance_schedules FOR INSERT
  TO authenticated
  WITH CHECK (
    (select private.get_my_role()) = 'admin'
    OR (
      (select private.get_my_role()) = 'manager'
      AND private.is_asset_in_my_department(asset_id)
    )
  );

CREATE POLICY schedules_update
  ON public.maintenance_schedules FOR UPDATE
  TO authenticated
  USING (
    (select private.get_my_role()) = 'admin'
    OR (
      (select private.get_my_role()) = 'manager'
      AND private.is_asset_in_my_department(asset_id)
    )
    OR (
      (select private.get_my_role()) = 'technician'
      AND assigned_to = (select auth.uid())
    )
  )
  WITH CHECK (
    (select private.get_my_role()) = 'admin'
    OR (
      (select private.get_my_role()) = 'manager'
      AND private.is_asset_in_my_department(asset_id)
    )
    OR (
      (select private.get_my_role()) = 'technician'
      AND assigned_to = (select auth.uid())
    )
  );

CREATE POLICY schedules_delete
  ON public.maintenance_schedules FOR DELETE
  TO authenticated
  USING (
    (select private.get_my_role()) = 'admin'
    OR (
      (select private.get_my_role()) = 'manager'
      AND private.is_asset_in_my_department(asset_id)
    )
  );

-- -----------------------------------------------------------------------------
-- 9. requests
-- -----------------------------------------------------------------------------
CREATE POLICY requests_select
  ON public.requests FOR SELECT
  TO authenticated
  USING (
    (select private.get_my_role()) = 'admin'
    OR requester_id = (select auth.uid())
    OR (
      (select private.get_my_role()) = 'manager'
      AND (
        department_id = (select private.get_my_department_id())
        OR private.is_profile_in_my_department(requester_id)
      )
    )
  );

CREATE POLICY requests_insert_own
  ON public.requests FOR INSERT
  TO authenticated
  WITH CHECK (
    (select private.get_my_role()) = 'admin'
    OR (
      requester_id = (select auth.uid())
      AND status = 'pending'
    )
  );

CREATE POLICY requests_update
  ON public.requests FOR UPDATE
  TO authenticated
  USING (
    (select private.get_my_role()) = 'admin'
    OR (
      (select private.get_my_role()) = 'manager'
      AND (
        department_id = (select private.get_my_department_id())
        OR private.is_profile_in_my_department(requester_id)
      )
    )
    OR (
      requester_id = (select auth.uid())
      AND status = 'pending'
    )
  )
  WITH CHECK (
    (select private.get_my_role()) = 'admin'
    OR (
      (select private.get_my_role()) = 'manager'
      AND (
        department_id = (select private.get_my_department_id())
        OR private.is_profile_in_my_department(requester_id)
      )
    )
    OR (
      requester_id = (select auth.uid())
      AND status IN ('pending', 'cancelled')
    )
  );

CREATE POLICY requests_delete_admin
  ON public.requests FOR DELETE
  TO authenticated
  USING ((select private.get_my_role()) = 'admin');

-- -----------------------------------------------------------------------------
-- 10. notifications
-- -----------------------------------------------------------------------------
CREATE POLICY notifications_select
  ON public.notifications FOR SELECT
  TO authenticated
  USING (
    (select private.get_my_role()) = 'admin'
    OR user_id = (select auth.uid())
  );

CREATE POLICY notifications_insert_admin
  ON public.notifications FOR INSERT
  TO authenticated
  WITH CHECK ((select private.get_my_role()) = 'admin');

CREATE POLICY notifications_update
  ON public.notifications FOR UPDATE
  TO authenticated
  USING ((select private.get_my_role()) = 'admin' OR user_id = (select auth.uid()))
  WITH CHECK ((select private.get_my_role()) = 'admin' OR user_id = (select auth.uid()));

CREATE POLICY notifications_delete
  ON public.notifications FOR DELETE
  TO authenticated
  USING ((select private.get_my_role()) = 'admin' OR user_id = (select auth.uid()));

-- -----------------------------------------------------------------------------
-- 11. audit_log (Read-only for admin & department managers; trigger-written)
-- -----------------------------------------------------------------------------
CREATE POLICY audit_log_select
  ON public.audit_log FOR SELECT
  TO authenticated
  USING (
    (select private.get_my_role()) = 'admin'
    OR (
      (select private.get_my_role()) = 'manager'
      AND private.is_audit_record_in_my_department(table_name, record_id, new_data, old_data)
    )
  );

-- -----------------------------------------------------------------------------
-- 12. Enable Supabase Realtime for Live Tables (Guarded)
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  v_table text;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH v_table IN ARRAY ARRAY[
      'assets',
      'allocations',
      'maintenance_tickets',
      'requests',
      'notifications'
    ]
    LOOP
      IF NOT EXISTS (
        SELECT 1
        FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public'
          AND tablename = v_table
      ) THEN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', v_table);
      END IF;
    END LOOP;
  END IF;
END;
$$;
