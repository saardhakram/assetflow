-- =============================================================================
-- AssetFlow - Migration 0002: Views, Functions & Triggers
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Generic updated_at Trigger Function
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_departments_updated_at
  BEFORE UPDATE ON public.departments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_locations_updated_at
  BEFORE UPDATE ON public.locations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_categories_updated_at
  BEFORE UPDATE ON public.categories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_assets_updated_at
  BEFORE UPDATE ON public.assets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_allocations_updated_at
  BEFORE UPDATE ON public.allocations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_maintenance_tickets_updated_at
  BEFORE UPDATE ON public.maintenance_tickets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_maintenance_schedules_updated_at
  BEFORE UPDATE ON public.maintenance_schedules
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_requests_updated_at
  BEFORE UPDATE ON public.requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 2. Auth User -> Profile Sync & Privilege Escalation Guards
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Never trust user-editable raw_user_meta_data for authorization roles;
  -- always default self-signups to 'employee' unless set in server-only raw_app_meta_data.
  INSERT INTO public.profiles (id, full_name, email, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', split_part(NEW.email, '@', 1)),
    NEW.email,
    COALESCE((NEW.raw_app_meta_data ->> 'role')::public.user_role, 'employee')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_role public.user_role;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT p.role INTO v_caller_role
  FROM public.profiles p
  WHERE p.id = auth.uid();

  IF v_caller_role IS DISTINCT FROM 'admin' THEN
    IF NEW.role IS DISTINCT FROM OLD.role
       OR NEW.department_id IS DISTINCT FROM OLD.department_id
       OR NEW.is_active IS DISTINCT FROM OLD.is_active THEN
      RAISE EXCEPTION 'Only administrators can change role, department, or active status';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_prevent_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_profile_privilege_escalation();

-- Guard: non-admin/manager employees updating their own allocation can ONLY set acknowledged_at
CREATE OR REPLACE FUNCTION public.guard_allocation_employee_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_role public.user_role;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT p.role INTO v_caller_role
  FROM public.profiles p
  WHERE p.id = auth.uid();

  IF v_caller_role NOT IN ('admin', 'manager') THEN
    IF NEW.asset_id IS DISTINCT FROM OLD.asset_id
       OR NEW.employee_id IS DISTINCT FROM OLD.employee_id
       OR NEW.assigned_by IS DISTINCT FROM OLD.assigned_by
       OR NEW.returned_to IS DISTINCT FROM OLD.returned_to
       OR NEW.assigned_at IS DISTINCT FROM OLD.assigned_at
       OR NEW.expected_return_date IS DISTINCT FROM OLD.expected_return_date
       OR NEW.returned_at IS DISTINCT FROM OLD.returned_at
       OR NEW.condition_on_assign IS DISTINCT FROM OLD.condition_on_assign
       OR NEW.condition_on_return IS DISTINCT FROM OLD.condition_on_return
       OR NEW.notes IS DISTINCT FROM OLD.notes
       OR NEW.return_notes IS DISTINCT FROM OLD.return_notes THEN
      RAISE EXCEPTION 'Employees can only update acknowledged_at on their own allocations';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_allocations_guard_employee_update
  BEFORE UPDATE ON public.allocations
  FOR EACH ROW EXECUTE FUNCTION public.guard_allocation_employee_update();

-- -----------------------------------------------------------------------------
-- 3. View: assets_with_value (Straight-Line Depreciation, INR)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.assets_with_value
WITH (security_invoker = true)
AS
WITH base AS (
  SELECT
    a.*,
    c.name AS category_name,
    c.useful_life_years AS category_useful_life_years,
    d.name AS department_name,
    l.name AS location_name,
    p.full_name AS assignee_name,
    p.email AS assignee_email,
    LEAST(
      GREATEST(
        (
          date_part('year', age(current_date, a.purchase_date))::integer * 12
          + date_part('month', age(current_date, a.purchase_date))::integer
        ),
        0
      ),
      a.useful_life_months
    ) AS months_in_service,
    GREATEST(a.purchase_cost - a.salvage_value, 0::numeric) AS depreciable_amount,
    (
      SELECT count(*)
      FROM public.maintenance_tickets mt
      WHERE mt.asset_id = a.id
    ) AS repair_count
  FROM public.assets a
  LEFT JOIN public.categories c ON c.id = a.category_id
  LEFT JOIN public.departments d ON d.id = a.department_id
  LEFT JOIN public.locations l ON l.id = a.location_id
  LEFT JOIN public.profiles p ON p.id = a.current_assignee_id
)
SELECT
  b.id,
  b.asset_tag,
  b.name,
  b.description,
  b.serial_number,
  b.manufacturer,
  b.model,
  b.category_id,
  b.category_name,
  b.category_useful_life_years,
  b.department_id,
  b.department_name,
  b.location_id,
  b.location_name,
  b.current_assignee_id,
  b.assignee_name,
  b.assignee_email,
  b.status,
  b.previous_status,
  b.condition,
  b.purchase_date,
  b.purchase_cost,
  b.salvage_value,
  b.currency,
  b.useful_life_months,
  round(b.useful_life_months / 12.0, 2) AS useful_life_years,
  b.warranty_expiry,
  CASE
    WHEN b.warranty_expiry IS NOT NULL THEN (b.warranty_expiry - current_date)
    ELSE NULL
  END AS warranty_days_remaining,
  b.vendor,
  b.invoice_number,
  b.image_url,
  b.qr_code,
  b.specs,
  b.notes,
  b.created_by,
  b.created_at,
  b.updated_at,
  b.months_in_service,
  round(b.depreciable_amount / b.useful_life_months, 2) AS monthly_depreciation,
  round(
    LEAST(
      b.depreciable_amount,
      (b.depreciable_amount / b.useful_life_months) * b.months_in_service
    ),
    2
  ) AS accumulated_depreciation,
  round(
    GREATEST(
      b.salvage_value,
      b.purchase_cost - LEAST(
        b.depreciable_amount,
        (b.depreciable_amount / b.useful_life_months) * b.months_in_service
      )
    ),
    2
  ) AS current_value,
  CASE
    WHEN b.purchase_cost > 0 THEN
      round(
        (
          LEAST(
            b.depreciable_amount,
            (b.depreciable_amount / b.useful_life_months) * b.months_in_service
          ) / b.purchase_cost
        ) * 100,
        2
      )
    ELSE 0::numeric
  END AS depreciation_percent,
  (b.months_in_service >= b.useful_life_months) AS is_fully_depreciated,
  b.repair_count
FROM base b;

-- -----------------------------------------------------------------------------
-- 4. Transactional RPC Functions: assign_asset & return_asset
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.assign_asset(
  asset_id uuid,
  employee_id uuid,
  expected_return date DEFAULT NULL,
  condition text DEFAULT NULL,
  notes text DEFAULT NULL
)
RETURNS public.allocations
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_id uuid := auth.uid();
  v_caller_role public.user_role;
  v_caller_dept uuid;
  v_asset public.assets%ROWTYPE;
  v_employee public.profiles%ROWTYPE;
  v_condition text;
  v_allocation public.allocations%ROWTYPE;
BEGIN
  IF assign_asset.condition IS NOT NULL
     AND assign_asset.condition NOT IN ('new', 'good', 'fair', 'poor', 'damaged') THEN
    RAISE EXCEPTION 'Invalid asset condition: %', assign_asset.condition;
  END IF;

  -- Lock asset row to prevent concurrent double-assignment
  SELECT a.* INTO v_asset
  FROM public.assets a
  WHERE a.id = assign_asset.asset_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Asset % not found', assign_asset.asset_id;
  END IF;

  SELECT p.* INTO v_employee
  FROM public.profiles p
  WHERE p.id = assign_asset.employee_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Employee % not found', assign_asset.employee_id;
  END IF;

  IF NOT v_employee.is_active THEN
    RAISE EXCEPTION 'Cannot assign asset to inactive employee %', v_employee.full_name;
  END IF;

  -- Authorization check
  IF v_caller_id IS NOT NULL THEN
    SELECT p.role, p.department_id
      INTO v_caller_role, v_caller_dept
    FROM public.profiles p
    WHERE p.id = v_caller_id;

    IF v_caller_role = 'manager' THEN
      IF (v_asset.department_id IS NOT NULL AND v_asset.department_id IS DISTINCT FROM v_caller_dept)
         OR (v_employee.department_id IS DISTINCT FROM v_caller_dept) THEN
        RAISE EXCEPTION 'Managers can only assign assets within their own department';
      END IF;
    ELSIF v_caller_role IS DISTINCT FROM 'admin' THEN
      RAISE EXCEPTION 'Only admins and department managers can assign assets';
    END IF;
  END IF;

  IF v_asset.status <> 'available' THEN
    RAISE EXCEPTION 'Asset % is currently "%" and cannot be assigned', v_asset.asset_tag, v_asset.status;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.allocations al
    WHERE al.asset_id = assign_asset.asset_id
      AND al.returned_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Asset % already has an active allocation', v_asset.asset_tag;
  END IF;

  v_condition := COALESCE(assign_asset.condition, v_asset.condition);

  INSERT INTO public.allocations (
    asset_id,
    employee_id,
    assigned_by,
    assigned_at,
    expected_return_date,
    condition_on_assign,
    notes
  )
  VALUES (
    assign_asset.asset_id,
    assign_asset.employee_id,
    v_caller_id,
    now(),
    assign_asset.expected_return,
    v_condition,
    assign_asset.notes
  )
  RETURNING * INTO v_allocation;

  UPDATE public.assets a
  SET
    status = 'assigned',
    previous_status = NULL,
    current_assignee_id = assign_asset.employee_id,
    department_id = COALESCE(v_employee.department_id, a.department_id),
    condition = v_condition,
    updated_at = now()
  WHERE a.id = assign_asset.asset_id;

  INSERT INTO public.notifications (user_id, title, message, type, entity_type, entity_id, link)
  VALUES (
    assign_asset.employee_id,
    'Asset Assigned',
    format('%s (%s) has been assigned to you.', v_asset.name, v_asset.asset_tag),
    'allocation',
    'asset',
    v_asset.id,
    '/assets/' || v_asset.id::text
  );

  RETURN v_allocation;
END;
$$;

CREATE OR REPLACE FUNCTION public.return_asset(
  asset_id uuid,
  condition text DEFAULT NULL,
  notes text DEFAULT NULL
)
RETURNS public.allocations
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_id uuid := auth.uid();
  v_caller_role public.user_role;
  v_caller_dept uuid;
  v_asset public.assets%ROWTYPE;
  v_allocation public.allocations%ROWTYPE;
  v_condition text;
  v_has_open_tickets boolean;
  v_next_status public.asset_status;
BEGIN
  IF return_asset.condition IS NOT NULL
     AND return_asset.condition NOT IN ('new', 'good', 'fair', 'poor', 'damaged') THEN
    RAISE EXCEPTION 'Invalid asset condition: %', return_asset.condition;
  END IF;

  SELECT a.* INTO v_asset
  FROM public.assets a
  WHERE a.id = return_asset.asset_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Asset % not found', return_asset.asset_id;
  END IF;

  IF v_caller_id IS NOT NULL THEN
    SELECT p.role, p.department_id
      INTO v_caller_role, v_caller_dept
    FROM public.profiles p
    WHERE p.id = v_caller_id;

    IF v_caller_role = 'manager' THEN
      IF v_asset.department_id IS DISTINCT FROM v_caller_dept THEN
        RAISE EXCEPTION 'Managers can only process returns for their own department';
      END IF;
    ELSIF v_caller_role IS DISTINCT FROM 'admin' THEN
      RAISE EXCEPTION 'Only admins and department managers can return assets';
    END IF;
  END IF;

  SELECT al.* INTO v_allocation
  FROM public.allocations al
  WHERE al.asset_id = return_asset.asset_id
    AND al.returned_at IS NULL
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Asset % does not have an active allocation to return', v_asset.asset_tag;
  END IF;

  v_condition := COALESCE(return_asset.condition, v_asset.condition);

  UPDATE public.allocations al
  SET
    returned_at = now(),
    returned_to = v_caller_id,
    condition_on_return = v_condition,
    return_notes = return_asset.notes,
    updated_at = now()
  WHERE al.id = v_allocation.id
  RETURNING * INTO v_allocation;

  SELECT EXISTS (
    SELECT 1
    FROM public.maintenance_tickets mt
    WHERE mt.asset_id = return_asset.asset_id
      AND mt.status IN ('open', 'in_progress', 'waiting_parts')
  ) INTO v_has_open_tickets;

  IF v_has_open_tickets THEN
    v_next_status := 'under_maintenance';
  ELSE
    v_next_status := 'available';
  END IF;

  UPDATE public.assets a
  SET
    status = v_next_status,
    previous_status = CASE WHEN v_has_open_tickets THEN 'available'::public.asset_status ELSE NULL END,
    current_assignee_id = NULL,
    condition = v_condition,
    updated_at = now()
  WHERE a.id = return_asset.asset_id;

  INSERT INTO public.notifications (user_id, title, message, type, entity_type, entity_id, link)
  VALUES (
    v_allocation.employee_id,
    'Asset Returned',
    format('Return of %s (%s) has been recorded.', v_asset.name, v_asset.asset_tag),
    'allocation',
    'asset',
    v_asset.id,
    '/assets/' || v_asset.id::text
  );

  RETURN v_allocation;
END;
$$;

-- Restrict RPC execution to authenticated users only
REVOKE ALL ON FUNCTION public.assign_asset(uuid, uuid, date, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.assign_asset(uuid, uuid, date, text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.return_asset(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.return_asset(uuid, text, text) TO authenticated;

-- -----------------------------------------------------------------------------
-- 5. Audit Log Trigger (assets, allocations, maintenance_tickets)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.log_audit_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_old jsonb;
  v_new jsonb;
  v_changed text[];
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.audit_log (table_name, record_id, action, actor_id, old_data, new_data, changed_fields)
    VALUES (TG_TABLE_NAME, NEW.id, 'INSERT', auth.uid(), NULL, to_jsonb(NEW), NULL);
    RETURN NEW;

  ELSIF TG_OP = 'UPDATE' THEN
    v_old := to_jsonb(OLD);
    v_new := to_jsonb(NEW);

    SELECT array_agg(k ORDER BY k)
      INTO v_changed
    FROM jsonb_object_keys(v_new) AS k
    WHERE k <> 'updated_at'
      AND (v_old -> k) IS DISTINCT FROM (v_new -> k);

    IF v_changed IS NOT NULL AND array_length(v_changed, 1) > 0 THEN
      INSERT INTO public.audit_log (table_name, record_id, action, actor_id, old_data, new_data, changed_fields)
      VALUES (TG_TABLE_NAME, NEW.id, 'UPDATE', auth.uid(), v_old, v_new, v_changed);
    END IF;
    RETURN NEW;
  END IF;

  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_audit_assets
  AFTER INSERT OR UPDATE ON public.assets
  FOR EACH ROW EXECUTE FUNCTION public.log_audit_event();

CREATE TRIGGER trg_audit_allocations
  AFTER INSERT OR UPDATE ON public.allocations
  FOR EACH ROW EXECUTE FUNCTION public.log_audit_event();

CREATE TRIGGER trg_audit_maintenance_tickets
  AFTER INSERT OR UPDATE ON public.maintenance_tickets
  FOR EACH ROW EXECUTE FUNCTION public.log_audit_event();

-- -----------------------------------------------------------------------------
-- 6. Maintenance Ticket -> Asset Status Triggers
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.sync_ticket_timestamps()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.status = 'in_progress' AND NEW.started_at IS NULL THEN
    NEW.started_at := now();
  END IF;

  IF NEW.status = 'resolved' AND NEW.resolved_at IS NULL THEN
    NEW.resolved_at := now();
  END IF;

  IF NEW.status = 'closed' THEN
    IF NEW.resolved_at IS NULL THEN
      NEW.resolved_at := now();
    END IF;
    IF NEW.closed_at IS NULL THEN
      NEW.closed_at := now();
    END IF;
  END IF;

  IF TG_OP = 'UPDATE'
     AND OLD.status IN ('resolved', 'closed')
     AND NEW.status IN ('open', 'in_progress', 'waiting_parts') THEN
    NEW.resolved_at := NULL;
    NEW.closed_at := NULL;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_tickets_sync_timestamps
  BEFORE INSERT OR UPDATE ON public.maintenance_tickets
  FOR EACH ROW EXECUTE FUNCTION public.sync_ticket_timestamps();

CREATE OR REPLACE FUNCTION private.recompute_asset_maintenance_status(p_asset_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_asset public.assets%ROWTYPE;
  v_open_count integer;
  v_has_active_allocation boolean;
  v_restored_status public.asset_status;
BEGIN
  IF p_asset_id IS NULL THEN
    RETURN;
  END IF;

  SELECT a.* INTO v_asset
  FROM public.assets a
  WHERE a.id = p_asset_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  IF v_asset.status IN ('retired', 'lost', 'disposed') THEN
    RETURN;
  END IF;

  SELECT count(*) INTO v_open_count
  FROM public.maintenance_tickets mt
  WHERE mt.asset_id = p_asset_id
    AND mt.status IN ('open', 'in_progress', 'waiting_parts');

  IF v_open_count > 0 THEN
    IF v_asset.status <> 'under_maintenance' THEN
      UPDATE public.assets a
      SET
        previous_status = v_asset.status,
        status = 'under_maintenance',
        updated_at = now()
      WHERE a.id = p_asset_id;
    END IF;
  ELSE
    IF v_asset.status = 'under_maintenance' THEN
      SELECT EXISTS (
        SELECT 1
        FROM public.allocations al
        WHERE al.asset_id = p_asset_id
          AND al.returned_at IS NULL
      ) INTO v_has_active_allocation;

      v_restored_status := CASE
        WHEN v_has_active_allocation THEN 'assigned'::public.asset_status
        WHEN v_asset.previous_status IS NOT NULL
             AND v_asset.previous_status NOT IN ('under_maintenance', 'assigned')
          THEN v_asset.previous_status
        ELSE 'available'::public.asset_status
      END;

      UPDATE public.assets a
      SET
        status = v_restored_status,
        previous_status = NULL,
        updated_at = now()
      WHERE a.id = p_asset_id;
    END IF;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.sync_asset_status_on_ticket_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status IN ('open', 'in_progress', 'waiting_parts') THEN
      PERFORM private.recompute_asset_maintenance_status(NEW.asset_id);
    END IF;
    RETURN NEW;

  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.asset_id IS DISTINCT FROM NEW.asset_id THEN
      PERFORM private.recompute_asset_maintenance_status(OLD.asset_id);
      PERFORM private.recompute_asset_maintenance_status(NEW.asset_id);
    ELSIF OLD.status IS DISTINCT FROM NEW.status THEN
      PERFORM private.recompute_asset_maintenance_status(NEW.asset_id);
    END IF;
    RETURN NEW;

  ELSIF TG_OP = 'DELETE' THEN
    IF OLD.status IN ('open', 'in_progress', 'waiting_parts') THEN
      PERFORM private.recompute_asset_maintenance_status(OLD.asset_id);
    END IF;
    RETURN OLD;
  END IF;

  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_tickets_sync_asset_status
  AFTER INSERT OR UPDATE OR DELETE ON public.maintenance_tickets
  FOR EACH ROW EXECUTE FUNCTION public.sync_asset_status_on_ticket_change();
