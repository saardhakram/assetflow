-- =============================================================================
-- AssetFlow ML: predicted failure risk (next 90 days) for every active asset
-- Model: logistic regression (scikit-learn), trained on 3,750 simulated asset histories,
--        tested on 1,250 (test ROC-AUC 0.849, accuracy 0.823).
-- The trained weights are embedded below, so predictions run live inside Postgres.
-- Retrain on real repair history later and replace the numbers in this file.
-- =============================================================================

-- Raw features per asset. SECURITY DEFINER so repair and handover COUNTS are complete
-- even when the caller's RLS hides individual tickets. It returns numbers only, and
-- the public view below still applies the caller's RLS on assets.
CREATE OR REPLACE FUNCTION private.asset_risk_features()
RETURNS TABLE (
  asset_id uuid,
  category_code text,
  age_ratio numeric,
  age_months numeric,
  repairs_total integer,
  repairs_6m integer,
  months_since_last_repair numeric,
  warranty_expired integer,
  condition_score integer,
  handovers integer
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    a.id,
    c.code,
    (EXTRACT(EPOCH FROM (now() - a.purchase_date::timestamptz)) / 2629800.0)::numeric
      / NULLIF(a.useful_life_months, 0),
    (EXTRACT(EPOCH FROM (now() - a.purchase_date::timestamptz)) / 2629800.0)::numeric,
    COALESCE(t.repairs_total, 0)::int,
    COALESCE(t.repairs_6m, 0)::int,
    CASE WHEN t.last_repair IS NULL THEN 24
         ELSE LEAST(24, (EXTRACT(EPOCH FROM (now() - t.last_repair)) / 2629800.0)::numeric) END,
    CASE WHEN a.warranty_expiry IS NULL OR a.warranty_expiry < current_date THEN 1 ELSE 0 END,
    CASE a.condition WHEN 'new' THEN 0 WHEN 'good' THEN 1 WHEN 'fair' THEN 2
                     WHEN 'poor' THEN 3 WHEN 'damaged' THEN 4 ELSE 1 END,
    GREATEST(COALESCE(h.n, 0) - 1, 0)::int
  FROM public.assets a
  JOIN public.categories c ON c.id = a.category_id
  LEFT JOIN LATERAL (
    SELECT count(*) AS repairs_total,
           count(*) FILTER (WHERE mt.opened_at >= now() - interval '180 days') AS repairs_6m,
           max(mt.opened_at) AS last_repair
    FROM public.maintenance_tickets mt WHERE mt.asset_id = a.id
  ) t ON true
  LEFT JOIN LATERAL (
    SELECT count(*) AS n FROM public.allocations al WHERE al.asset_id = a.id
  ) h ON true
  WHERE a.status NOT IN ('retired', 'disposed', 'lost');
$$;

REVOKE ALL ON FUNCTION private.asset_risk_features() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.asset_risk_features() TO authenticated;

-- Public view: one row per active asset the caller can see (RLS on assets applies).
CREATE OR REPLACE VIEW public.asset_risk_scores
WITH (security_invoker = true)
AS
WITH f AS (
  SELECT f.*, a.asset_tag, a.name, a.department_id, a.current_assignee_id, a.status
  FROM private.asset_risk_features() f
  JOIN public.assets a ON a.id = f.asset_id          -- RLS on assets filters rows here
),
contrib AS (
  SELECT f.*,
    (0.363032 * ((LEAST(f.age_ratio, 2.0)) - 0.851458) / 0.475357) AS c_age_ratio,
    (0.544161 * ((ln(1 + f.repairs_total)) - 0.658913) / 0.833938) AS c_log_repairs,
    (0.028674 * ((LEAST(f.repairs_6m, 6)) - 0.485600) / 0.889153) AS c_repairs_6m,
    (-0.314374 * ((LEAST(f.months_since_last_repair, 24)) - 15.882933) / 9.856593) AS c_months_since_last_repair,
    (0.253927 * ((f.warranty_expired) - 0.743200) / 0.436868) AS c_warranty_expired,
    (0.177397 * ((f.condition_score) - 1.186933) / 1.394653) AS c_condition_score,
    (0.063050 * ((LEAST(f.handovers, 10)) - 2.756000) / 2.429142) AS c_handovers,
    (0.215918 * (((CASE WHEN f.category_code = 'LAP' THEN 1 ELSE 0 END)) - 0.315200) / 0.464595) AS c_cat_LAP,
    (0.187429 * (((CASE WHEN f.category_code = 'MOB' THEN 1 ELSE 0 END)) - 0.134400) / 0.341082) AS c_cat_MOB,
    (0.012773 * (((CASE WHEN f.category_code = 'AUD' THEN 1 ELSE 0 END)) - 0.124533) / 0.330189) AS c_cat_AUD,
    (-0.092313 * (((CASE WHEN f.category_code = 'MON' THEN 1 ELSE 0 END)) - 0.189067) / 0.391562) AS c_cat_MON,
    (-0.153073 * (((CASE WHEN f.category_code = 'NET' THEN 1 ELSE 0 END)) - 0.100267) / 0.300355) AS c_cat_NET,
    (-0.251456 * (((CASE WHEN f.category_code = 'FUR' THEN 1 ELSE 0 END)) - 0.136533) / 0.343354) AS c_cat_FUR
  FROM f
),
scored AS (
  SELECT contrib.*,
    1.0 / (1.0 + exp(-(-1.541089 + c_age_ratio + c_log_repairs + c_repairs_6m
      + c_months_since_last_repair + c_warranty_expired + c_condition_score + c_handovers
      + c_cat_LAP + c_cat_MOB + c_cat_AUD + c_cat_MON + c_cat_NET + c_cat_FUR))) AS p
  FROM contrib
)
SELECT
  asset_id,
  asset_tag,
  name,
  category_code,
  department_id,
  current_assignee_id,
  status,
  round(p * 100)::int AS risk_percent,
  CASE WHEN p >= 0.55 THEN 'high' WHEN p >= 0.30 THEN 'medium' ELSE 'low' END AS risk_level,
  ARRAY(
    SELECT r.reason FROM (VALUES
      (c_log_repairs, format('%s past repair%s', repairs_total, CASE WHEN repairs_total = 1 THEN '' ELSE 's' END)),
      (c_age_ratio, format('%s years old (%s%% of expected life)', round(age_months / 12, 1), round(age_ratio * 100))),
      (c_months_since_last_repair, CASE WHEN months_since_last_repair < 1 THEN 'Repaired in the last month' ELSE format('Last repaired %s month%s ago', round(months_since_last_repair), CASE WHEN round(months_since_last_repair) = 1 THEN '' ELSE 's' END) END),
      (c_warranty_expired, 'Warranty expired'),
      (c_condition_score, CASE condition_score WHEN 2 THEN 'Condition: fair' WHEN 3 THEN 'Condition: poor' WHEN 4 THEN 'Condition: damaged' ELSE 'Condition' END),
      (c_handovers, format('Handed over %s time%s', handovers, CASE WHEN handovers = 1 THEN '' ELSE 's' END)),
      (c_cat_LAP + c_cat_MOB + c_cat_AUD + c_cat_MON + c_cat_NET + c_cat_FUR, CASE category_code WHEN 'LAP' THEN 'Laptops fail more often' WHEN 'MOB' THEN 'Mobile devices fail more often' ELSE 'Category risk' END),
      (c_repairs_6m, format('%s repair%s in the last 6 months', repairs_6m, CASE WHEN repairs_6m = 1 THEN '' ELSE 's' END))
    ) AS r(contribution, reason)
    WHERE r.contribution > 0.10
    ORDER BY r.contribution DESC
    LIMIT 3
  ) AS top_reasons,
  repairs_total,
  repairs_6m,
  round(age_ratio, 2) AS age_ratio,
  warranty_expired = 1 AS warranty_expired,
  condition_score,
  handovers
FROM scored;

GRANT SELECT ON public.asset_risk_scores TO authenticated;
REVOKE ALL ON public.asset_risk_scores FROM anon;

COMMENT ON VIEW public.asset_risk_scores IS
  'ML failure-risk prediction (probability of a repair in the next 90 days) per active asset. Logistic regression; weights embedded from model.json.';
