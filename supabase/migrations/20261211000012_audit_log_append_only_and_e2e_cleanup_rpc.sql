-- 1. Restore append-only audit_log by dropping the admin DELETE policy
DROP POLICY IF EXISTS audit_log_delete_admin ON public.audit_log;

-- 2. Scoped SECURITY DEFINER cleanup function for E2E test data only
CREATE OR REPLACE FUNCTION private.cleanup_e2e_data()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  v_asset_ids uuid[];
  v_ticket_ids uuid[];
  v_allocation_ids uuid[];
BEGIN
  IF private.get_my_role() IS DISTINCT FROM 'admin' THEN
    RAISE EXCEPTION 'Forbidden: admin role required'
      USING ERRCODE = '42501';
  END IF;

  SELECT COALESCE(array_agg(id), ARRAY[]::uuid[])
  INTO v_asset_ids
  FROM public.assets
  WHERE asset_tag LIKE 'E2E-%';

  SELECT COALESCE(array_agg(id), ARRAY[]::uuid[])
  INTO v_ticket_ids
  FROM public.maintenance_tickets
  WHERE asset_id = ANY(v_asset_ids)
     OR description LIKE 'E2E-%';

  SELECT COALESCE(array_agg(id), ARRAY[]::uuid[])
  INTO v_allocation_ids
  FROM public.allocations
  WHERE asset_id = ANY(v_asset_ids);

  DELETE FROM public.maintenance_tickets
  WHERE id = ANY(v_ticket_ids);

  DELETE FROM public.allocations
  WHERE id = ANY(v_allocation_ids);

  DELETE FROM public.assets
  WHERE id = ANY(v_asset_ids);

  DELETE FROM public.notifications
  WHERE entity_id = ANY(v_asset_ids)
     OR entity_id = ANY(v_ticket_ids)
     OR entity_id = ANY(v_allocation_ids)
     OR title LIKE '%E2E-%'
     OR message LIKE '%E2E-%';

  DELETE FROM public.audit_log
  WHERE record_id = ANY(v_asset_ids)
     OR record_id = ANY(v_ticket_ids)
     OR record_id = ANY(v_allocation_ids)
     OR (new_data ->> 'asset_id') = ANY(SELECT id::text FROM unnest(v_asset_ids) AS id)
     OR (old_data ->> 'asset_id') = ANY(SELECT id::text FROM unnest(v_asset_ids) AS id)
     OR (new_data ->> 'asset_tag') LIKE 'E2E-%'
     OR (old_data ->> 'asset_tag') LIKE 'E2E-%';
END;
$$;

REVOKE ALL ON FUNCTION private.cleanup_e2e_data() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.cleanup_e2e_data() TO authenticated;

-- Public RPC wrapper exposed via PostgREST (enforces admin check inside)
CREATE OR REPLACE FUNCTION public.cleanup_e2e_data()
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, private
AS $$
  SELECT private.cleanup_e2e_data();
$$;

REVOKE ALL ON FUNCTION public.cleanup_e2e_data() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cleanup_e2e_data() TO authenticated;
