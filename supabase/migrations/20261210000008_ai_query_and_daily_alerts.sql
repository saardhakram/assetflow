-- =============================================================================
-- AssetFlow - Migration 0008: Read-only AI Query RPC & pg_cron Daily Alerts
-- =============================================================================

-- 1. Read-only SQL executor for AI Assistant (SECURITY INVOKER so RLS applies)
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
    'select', 'with', 'from', 'join', 'where', 'having', 'on', 'and', 'or', 'not',
    'in', 'exists', 'any', 'all', 'some', 'case', 'when', 'then', 'else', 'as',
    'over', 'filter', 'within', 'values', 'distinct', 'using',
    'count', 'sum', 'avg', 'min', 'max', 'array_agg', 'string_agg', 'json_agg',
    'jsonb_agg', 'bool_and', 'bool_or',
    'now', 'current_date', 'current_timestamp', 'date_trunc', 'date_part',
    'extract', 'age', 'to_char', 'to_date', 'make_date', 'make_interval', 'date',
    'interval',
    'lower', 'upper', 'initcap', 'trim', 'btrim', 'ltrim', 'rtrim', 'length',
    'char_length', 'substring', 'substr', 'left', 'right', 'replace',
    'split_part', 'concat', 'concat_ws', 'position', 'strpos', 'format',
    'coalesce', 'nullif', 'greatest', 'least', 'round', 'floor', 'ceil',
    'ceiling', 'abs', 'trunc', 'cast', 'row_to_json'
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

REVOKE ALL ON FUNCTION public.run_readonly_ai_query(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.run_readonly_ai_query(text) TO authenticated;

-- 2. pg_cron Daily Alerts (warranties <= 30d, overdue returns, due maintenance)
CREATE EXTENSION IF NOT EXISTS pg_cron;

CREATE OR REPLACE FUNCTION private.generate_daily_alert_notifications()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_inserted integer := 0;
  v_count integer := 0;
BEGIN
  -- 1. Warranties expiring within 30 days -> notify active admins
  INSERT INTO public.notifications (user_id, title, message, type, entity_type, entity_id, link)
  SELECT
    u.id,
    'Warranty Expiring Soon',
    format('%s (%s) warranty expires on %s (%s days left).',
      a.name,
      a.asset_tag,
      to_char(a.warranty_expiry, 'DD Mon YYYY'),
      (a.warranty_expiry - current_date)
    ),
    'warranty',
    'asset',
    a.id,
    '/assets/' || a.id::text
  FROM public.assets a
  CROSS JOIN public.profiles u
  WHERE u.role = 'admin'
    AND u.is_active = true
    AND a.warranty_expiry IS NOT NULL
    AND a.warranty_expiry >= current_date
    AND a.warranty_expiry <= (current_date + 30)
    AND a.status NOT IN ('retired', 'disposed', 'lost')
    AND NOT EXISTS (
      SELECT 1
      FROM public.notifications n
      WHERE n.user_id = u.id
        AND n.type = 'warranty'
        AND n.entity_type = 'asset'
        AND n.entity_id = a.id
        AND (n.is_read = false OR n.created_at >= now() - interval '30 days')
    );
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_inserted := v_inserted + v_count;

  -- 2. Overdue returns -> notify active admins and the assigned employee
  INSERT INTO public.notifications (user_id, title, message, type, entity_type, entity_id, link)
  SELECT
    target.user_id,
    'Overdue Asset Return',
    format('%s (%s) assigned to %s was due for return on %s (%s days overdue).',
      a.name,
      a.asset_tag,
      emp.full_name,
      to_char(al.expected_return_date, 'DD Mon YYYY'),
      (current_date - al.expected_return_date)
    ),
    'allocation',
    'allocation',
    al.id,
    '/assets/' || a.id::text
  FROM public.allocations al
  JOIN public.assets a ON a.id = al.asset_id
  JOIN public.profiles emp ON emp.id = al.employee_id
  CROSS JOIN LATERAL (
    SELECT p.id AS user_id
    FROM public.profiles p
    WHERE p.is_active = true
      AND (p.role = 'admin' OR p.id = al.employee_id)
  ) target
  WHERE al.returned_at IS NULL
    AND al.expected_return_date IS NOT NULL
    AND al.expected_return_date < current_date
    AND NOT EXISTS (
      SELECT 1
      FROM public.notifications n
      WHERE n.user_id = target.user_id
        AND n.type = 'allocation'
        AND n.entity_type = 'allocation'
        AND n.entity_id = al.id
        AND (n.is_read = false OR n.created_at >= now() - interval '7 days')
    );
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_inserted := v_inserted + v_count;

  -- 3. Assets due for scheduled maintenance (due today or within 7 days) -> notify active admins and assigned technician
  INSERT INTO public.notifications (user_id, title, message, type, entity_type, entity_id, link)
  SELECT
    target.user_id,
    'Scheduled Maintenance Due',
    format('%s (%s) - "%s" is due on %s.',
      a.name,
      a.asset_tag,
      ms.title,
      to_char(ms.next_due_date, 'DD Mon YYYY')
    ),
    'maintenance',
    'maintenance_schedule',
    ms.id,
    '/maintenance'
  FROM public.maintenance_schedules ms
  JOIN public.assets a ON a.id = ms.asset_id
  CROSS JOIN LATERAL (
    SELECT p.id AS user_id
    FROM public.profiles p
    WHERE p.is_active = true
      AND (p.role = 'admin' OR (ms.assigned_to IS NOT NULL AND p.id = ms.assigned_to))
  ) target
  WHERE ms.is_active = true
    AND ms.next_due_date <= (current_date + 7)
    AND a.status NOT IN ('retired', 'disposed', 'lost')
    AND NOT EXISTS (
      SELECT 1
      FROM public.notifications n
      WHERE n.user_id = target.user_id
        AND n.type = 'maintenance'
        AND n.entity_type = 'maintenance_schedule'
        AND n.entity_id = ms.id
        AND (n.is_read = false OR n.created_at >= now() - interval '7 days')
    );
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_inserted := v_inserted + v_count;

  RETURN v_inserted;
END;
$$;

REVOKE ALL ON FUNCTION private.generate_daily_alert_notifications() FROM PUBLIC, anon, authenticated;

DO $$
DECLARE
  v_job_id bigint;
BEGIN
  SELECT jobid INTO v_job_id FROM cron.job WHERE jobname = 'assetflow-daily-alerts';
  IF v_job_id IS NOT NULL THEN
    PERFORM cron.unschedule(v_job_id);
  END IF;
END;
$$;

SELECT cron.schedule(
  'assetflow-daily-alerts',
  '30 2 * * *',
  $$SELECT private.generate_daily_alert_notifications();$$
);
