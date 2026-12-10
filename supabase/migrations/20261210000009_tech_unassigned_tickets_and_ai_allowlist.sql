-- =============================================================================
-- AssetFlow - Migration 0009: Technician Unassigned Open Tickets & AI Allowlist
-- =============================================================================

-- 1. Allow technicians to view assets & reporter profiles for unassigned open tickets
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
      AND (
        mt.assigned_to = auth.uid()
        OR (mt.assigned_to IS NULL AND mt.status = 'open')
      )
  )
  OR EXISTS (
    SELECT 1
    FROM public.maintenance_schedules ms
    WHERE ms.asset_id = p_asset_id
      AND ms.assigned_to = auth.uid()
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
    WHERE (
      mt.assigned_to = auth.uid()
      OR (mt.assigned_to IS NULL AND mt.status = 'open')
    )
      AND (mt.reported_by = p_profile_id OR a.current_assignee_id = p_profile_id)
  );
$$;

-- 2. Update maintenance_tickets SELECT & UPDATE policies for technicians
DROP POLICY IF EXISTS tickets_select ON public.maintenance_tickets;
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
      AND (
        assigned_to = (select auth.uid())
        OR (assigned_to IS NULL AND status = 'open')
      )
    )
    OR (
      (select private.get_my_role()) = 'employee'
      AND private.is_asset_assigned_to_me(asset_id)
    )
  );

DROP POLICY IF EXISTS tickets_update ON public.maintenance_tickets;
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
      AND (
        assigned_to = (select auth.uid())
        OR (assigned_to IS NULL AND status = 'open')
      )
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

-- 3. Expand run_readonly_ai_query allowlist
CREATE OR REPLACE FUNCTION public.run_readonly_ai_query(sql_query text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
SET statement_timeout = '5s'
AS $$
DECLARE
  v_clean text;
  v_no_strings text;
  v_fn_match text[];
  v_fn_name text;
  v_result jsonb;
  v_allowed_funcs text[] := ARRAY[
    'select', 'with', 'from', 'join', 'where', 'group', 'by', 'having', 'on',
    'and', 'or', 'not', 'in', 'exists', 'any', 'all', 'some', 'case', 'when',
    'then', 'else', 'as', 'over', 'filter', 'within', 'values', 'distinct',
    'using', 'order', 'limit', 'offset', 'asc', 'desc', 'is', 'null', 'true',
    'false', 'between', 'like', 'ilike', 'similar', 'to',
    'count', 'sum', 'avg', 'min', 'max', 'array_agg', 'string_agg', 'json_agg',
    'jsonb_agg', 'bool_and', 'bool_or',
    'row_number', 'rank', 'dense_rank', 'lag', 'lead',
    'now', 'current_date', 'current_timestamp', 'date_trunc', 'date_part',
    'extract', 'age', 'to_char', 'to_date', 'make_date', 'make_interval', 'date',
    'interval',
    'lower', 'upper', 'initcap', 'trim', 'btrim', 'ltrim', 'rtrim', 'length',
    'char_length', 'substring', 'substr', 'left', 'right', 'replace',
    'split_part', 'concat', 'concat_ws', 'position', 'strpos', 'format',
    'coalesce', 'nullif', 'greatest', 'least', 'round', 'floor', 'ceil',
    'ceiling', 'abs', 'trunc', 'cast', 'row_to_json',
    'text', 'int', 'integer', 'bigint', 'numeric', 'decimal', 'varchar',
    'boolean', 'timestamptz', 'timestamp', 'uuid', 'json', 'jsonb'
  ];
BEGIN
  IF sql_query IS NULL OR btrim(sql_query) = '' THEN
    RAISE EXCEPTION 'Query cannot be empty';
  END IF;

  v_clean := btrim(sql_query);

  IF v_clean ~ ';' THEN
    RAISE EXCEPTION 'Semicolons are not allowed in AI queries';
  END IF;

  IF v_clean ~ '(--|/\*|\*/)' THEN
    RAISE EXCEPTION 'SQL comments are not allowed in AI queries';
  END IF;

  IF v_clean !~* '^(select|with)\s+' THEN
    RAISE EXCEPTION 'Only a single SELECT query is allowed';
  END IF;

  IF v_clean ~* '\m(insert|update|delete|drop|alter|create|truncate|grant|revoke|copy|vacuum|execute|call|merge|replace)\M' THEN
    RAISE EXCEPTION 'Write or administrative statements are not allowed';
  END IF;

  v_no_strings := regexp_replace(v_clean, '''([^'']|'''')*''', '''''', 'g');

  FOR v_fn_match IN
    SELECT regexp_matches(v_no_strings, '([a-zA-Z_][a-zA-Z0-9_.]*)\s*\(', 'g')
  LOOP
    v_fn_name := lower(v_fn_match[1]);
    IF v_fn_name LIKE '%.%' OR NOT (v_fn_name = ANY(v_allowed_funcs)) THEN
      RAISE EXCEPTION 'Function "%" is not allowed in AI queries', v_fn_match[1];
    END IF;
  END LOOP;

  SET LOCAL transaction_read_only = on;

  EXECUTE format(
    'SELECT coalesce(jsonb_agg(row_to_json(_row)), ''[]''::jsonb) FROM (SELECT * FROM (%s) AS _ai_sub LIMIT 50) AS _row',
    v_clean
  )
  INTO v_result;

  RETURN coalesce(v_result, '[]'::jsonb);
END;
$$;
