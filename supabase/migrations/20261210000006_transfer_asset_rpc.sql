-- =============================================================================
-- AssetFlow - Migration 0006: Transactional transfer_asset RPC
-- Atomically checks in an assigned asset from the current holder and assigns
-- it to a new active employee inside a single transaction.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.transfer_asset(
  asset_id uuid,
  new_employee_id uuid,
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
  v_new_employee public.profiles%ROWTYPE;
  v_prev_employee public.profiles%ROWTYPE;
  v_prev_allocation public.allocations%ROWTYPE;
  v_new_allocation public.allocations%ROWTYPE;
  v_has_open_tickets boolean;
  v_condition text;
  v_now timestamptz := now();
  v_trimmed_notes text := NULLIF(btrim(transfer_asset.notes), '');
  v_return_note text;
  v_assign_note text;
BEGIN
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF transfer_asset.condition IS NOT NULL
     AND transfer_asset.condition NOT IN ('new', 'good', 'fair', 'poor', 'damaged') THEN
    RAISE EXCEPTION 'Invalid asset condition: %', transfer_asset.condition;
  END IF;

  -- Lock asset row to prevent concurrent transfers/returns
  SELECT a.* INTO v_asset
  FROM public.assets a
  WHERE a.id = transfer_asset.asset_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Asset % not found', transfer_asset.asset_id;
  END IF;

  SELECT p.* INTO v_new_employee
  FROM public.profiles p
  WHERE p.id = transfer_asset.new_employee_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Employee % not found', transfer_asset.new_employee_id;
  END IF;

  IF NOT v_new_employee.is_active THEN
    RAISE EXCEPTION 'Cannot transfer asset to inactive employee %', v_new_employee.full_name;
  END IF;

  -- Authorization check
  SELECT p.role, p.department_id
    INTO v_caller_role, v_caller_dept
  FROM public.profiles p
  WHERE p.id = v_caller_id;

  IF v_caller_role = 'manager' THEN
    IF (v_asset.department_id IS NOT NULL AND v_asset.department_id IS DISTINCT FROM v_caller_dept)
       OR (v_new_employee.department_id IS DISTINCT FROM v_caller_dept) THEN
      RAISE EXCEPTION 'Managers can only transfer assets within their own department';
    END IF;
  ELSIF v_caller_role IS DISTINCT FROM 'admin' THEN
    RAISE EXCEPTION 'Only admins and department managers can transfer assets';
  END IF;

  IF v_asset.status <> 'assigned' THEN
    RAISE EXCEPTION 'Asset % is currently "%" and must be assigned before transferring', v_asset.asset_tag, v_asset.status;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.maintenance_tickets mt
    WHERE mt.asset_id = transfer_asset.asset_id
      AND mt.status IN ('open', 'in_progress', 'waiting_parts')
  ) INTO v_has_open_tickets;

  IF v_has_open_tickets THEN
    RAISE EXCEPTION 'Asset % has open maintenance tickets and cannot be transferred', v_asset.asset_tag;
  END IF;

  -- Lock active allocation row
  SELECT al.* INTO v_prev_allocation
  FROM public.allocations al
  WHERE al.asset_id = transfer_asset.asset_id
    AND al.returned_at IS NULL
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Asset % does not have an active allocation to transfer', v_asset.asset_tag;
  END IF;

  IF v_prev_allocation.employee_id = transfer_asset.new_employee_id THEN
    RAISE EXCEPTION 'Asset % is already assigned to %', v_asset.asset_tag, v_new_employee.full_name;
  END IF;

  SELECT p.* INTO v_prev_employee
  FROM public.profiles p
  WHERE p.id = v_prev_allocation.employee_id;

  v_condition := COALESCE(transfer_asset.condition, v_asset.condition);

  v_return_note := CASE
    WHEN v_trimmed_notes IS NOT NULL THEN format('Transferred to %s — %s', v_new_employee.full_name, v_trimmed_notes)
    ELSE format('Transferred to %s', v_new_employee.full_name)
  END;

  v_assign_note := CASE
    WHEN v_trimmed_notes IS NOT NULL THEN format('Transferred from %s — %s', COALESCE(v_prev_employee.full_name, 'previous holder'), v_trimmed_notes)
    ELSE format('Transferred from %s', COALESCE(v_prev_employee.full_name, 'previous holder'))
  END;

  -- 1. Close current active allocation
  UPDATE public.allocations al
  SET
    returned_at = v_now,
    returned_to = v_caller_id,
    condition_on_return = v_condition,
    return_notes = v_return_note,
    updated_at = v_now
  WHERE al.id = v_prev_allocation.id;

  -- 2. Create new active allocation (+1ms ensures clean chronological ordering above return)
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
    transfer_asset.asset_id,
    transfer_asset.new_employee_id,
    v_caller_id,
    v_now + interval '1 millisecond',
    transfer_asset.expected_return,
    v_condition,
    v_assign_note
  )
  RETURNING * INTO v_new_allocation;

  -- 3. Update asset custody and metadata
  UPDATE public.assets a
  SET
    status = 'assigned',
    previous_status = NULL,
    current_assignee_id = transfer_asset.new_employee_id,
    department_id = COALESCE(v_new_employee.department_id, a.department_id),
    condition = v_condition,
    updated_at = v_now
  WHERE a.id = transfer_asset.asset_id;

  -- 4. Notify both previous and new holders
  INSERT INTO public.notifications (user_id, title, message, type, entity_type, entity_id, link)
  VALUES
    (
      v_prev_allocation.employee_id,
      'Asset Transferred',
      format('%s (%s) has been transferred to %s.', v_asset.name, v_asset.asset_tag, v_new_employee.full_name),
      'allocation',
      'asset',
      v_asset.id,
      '/assets/' || v_asset.id::text
    ),
    (
      transfer_asset.new_employee_id,
      'Asset Assigned',
      format('%s (%s) has been transferred to you.', v_asset.name, v_asset.asset_tag),
      'allocation',
      'asset',
      v_asset.id,
      '/assets/' || v_asset.id::text
    );

  RETURN v_new_allocation;
END;
$$;

REVOKE ALL ON FUNCTION public.transfer_asset(uuid, uuid, date, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.transfer_asset(uuid, uuid, date, text, text) TO authenticated;
