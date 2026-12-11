import 'server-only';

function getGeminiEndpoint(): string {
  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
  return `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
}

export class GeminiConfigError extends Error {
  constructor(message = 'GEMINI_API_KEY is not configured on the server.') {
    super(message);
    this.name = 'GeminiConfigError';
  }
}

const APPROVED_SCHEMA_PROMPT = `
You are a PostgreSQL SQL generator for AssetFlow (an IT asset management platform, currency INR).
Given a user question, return ONLY ONE valid PostgreSQL SELECT query (no markdown fences, no explanation, no trailing semicolon).

Approved relations (ONLY query these 9 tables/views):
1. assets_with_value (
   id uuid, asset_tag text, name text, description text, serial_number text,
   manufacturer text, model text, category_id uuid, category_name text,
   department_id uuid, department_name text, location_id uuid, location_name text,
   current_assignee_id uuid, assignee_name text, assignee_email text,
   status text ('available'|'assigned'|'under_maintenance'|'retired'|'lost'|'disposed'),
   condition text, purchase_date date, purchase_cost numeric, salvage_value numeric,
   currency text, useful_life_months int, warranty_expiry date,
   warranty_days_remaining int, vendor text, repair_count bigint,
   accumulated_depreciation numeric, current_value numeric,
   depreciation_percent numeric, is_fully_depreciated boolean
)
2. allocations (
   id uuid, asset_id uuid, employee_id uuid, assigned_by uuid, returned_to uuid,
   assigned_at timestamptz, expected_return_date date, returned_at timestamptz,
   acknowledged_at timestamptz, condition_on_assign text, condition_on_return text, notes text
)
3. maintenance_tickets (
   id uuid, ticket_number text, asset_id uuid, reported_by uuid, assigned_to uuid,
   title text, description text,
   status text ('open'|'in_progress'|'waiting_parts'|'resolved'|'closed'),
   priority text ('low'|'medium'|'high'|'critical'),
   issue_type text, estimated_cost numeric, actual_cost numeric, currency text,
   vendor text, opened_at timestamptz, resolved_at timestamptz, closed_at timestamptz, due_date date
)
4. requests (
   id uuid, request_number text, requester_id uuid, department_id uuid,
   category_id uuid, asset_id uuid, request_type text, title text,
   justification text, priority text, status text, needed_by date,
   reviewed_by uuid, reviewed_at timestamptz, fulfilled_at timestamptz, created_at timestamptz
)
5. profiles (
   id uuid, full_name text, email text,
   role text ('admin'|'manager'|'technician'|'employee'),
   department_id uuid, location_id uuid, job_title text, is_active boolean
)
6. categories (id uuid, name text, code text, useful_life_years int, default_salvage_percent numeric)
7. departments (id uuid, name text, code text, manager_id uuid)
8. locations (id uuid, name text, code text, city text, country text)
9. asset_risk_scores (
   asset_id uuid, asset_tag text, name text,
   category_code text ('LAP'|'MOB'|'AUD'|'MON'|'NET'|'FUR'),
   department_id uuid, current_assignee_id uuid,
   status text ('available'|'assigned'|'under_maintenance'),
   risk_percent int, risk_level text ('low'|'medium'|'high'), top_reasons text[],
   repairs_total int, repairs_6m int, age_ratio numeric, warranty_expired boolean,
   condition_score int, handovers int
)

Rules:
- Return ONLY a single SELECT (or WITH ... SELECT) statement.
- NEVER include semicolons (;), comments (-- or /*), or any write/DDL statements.
- Allowed SQL clauses & functions: SELECT, WITH, FROM, JOIN, WHERE, GROUP BY, HAVING, ORDER BY, LIMIT, DISTINCT, COUNT, SUM, AVG, MIN, MAX, COALESCE, NULLIF, ROUND, DATE_TRUNC, EXTRACT, NOW, CURRENT_DATE, INTERVAL, LOWER, UPPER, CONCAT, STRING_AGG, CASE, CAST. Do NOT use schema prefixes like public. or pg_catalog..
- Use ILIKE '%...%' when matching category_name, department_name, or asset names (e.g. category_name ILIKE '%laptop%').
- Active allocations have returned_at IS NULL.
- For "who holds more than N devices" or device holder counts, query assets_with_value WHERE status = 'assigned' AND current_assignee_id IS NOT NULL GROUP BY current_assignee_id, assignee_name HAVING COUNT(*) > N (or join profiles/allocations).
- For repair spend, sum coalesce(actual_cost, estimated_cost, 0) or actual_cost depending on the question (prefer coalesce(actual_cost, 0) for actual spend, or clearly alias).
- For failure risk, predicted repair risk, or "most likely to fail" questions, query asset_risk_scores (category_code: 'LAP' = Laptops, 'MOB' = Mobile Devices, 'MON' = Monitors, 'NET' = Networking, 'AUD' = Audio/Video, 'FUR' = Furniture), ordered by risk_percent DESC.
- Use current_date and date_trunc('month', current_date) for date filters like "this month".
- Always keep result sets concise (LIMIT 50 or less) with human-readable columns (asset_tag, name, full_name, etc. instead of raw UUIDs when possible).
`.trim();

async function callGemini(prompt: string, temperature = 0.1): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new GeminiConfigError();
  }

  const res = await fetch(`${getGeminiEndpoint()}?key=${encodeURIComponent(apiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature,
        maxOutputTokens: 600,
      },
    }),
    cache: 'no-store',
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Gemini API error (${res.status}): ${body.slice(0, 200)}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };

  const text = data.candidates?.[0]?.content?.parts
    ?.map((p) => p.text ?? '')
    .join('')
    .trim();

  if (!text) {
    throw new Error('Gemini returned an empty response.');
  }

  return text;
}

export function cleanGeneratedSql(raw: string): string {
  let sql = raw.trim();
  // Strip markdown code fences if present
  sql = sql.replace(/^```(?:sql|postgresql|postgres)?\s*/i, '');
  sql = sql.replace(/\s*```$/i, '');
  sql = sql.trim();
  // Strip a single trailing semicolon if present
  sql = sql.replace(/;\s*$/, '').trim();
  return sql;
}

export async function generateSqlFromQuestion(
  question: string,
  previousAttempt?: { sql: string; error: string }
): Promise<string> {
  const retryContext = previousAttempt
    ? `\n\nThe previous SQL attempt failed:\nPrevious SQL: ${previousAttempt.sql}\nDatabase error: ${previousAttempt.error}\n\nFix the SQL query so it executes cleanly and follows all rules above. Return ONLY the corrected SELECT query:`
    : '\n\nSQL query:';

  const prompt = `${APPROVED_SCHEMA_PROMPT}\n\nUser question: ${question}${retryContext}`;
  const raw = await callGemini(prompt, 0);
  return cleanGeneratedSql(raw);
}

export async function summarizeQueryResult(
  question: string,
  sql: string,
  rows: Record<string, unknown>[],
  isAdmin = true
): Promise<string> {
  const accessNote = isAdmin
    ? ''
    : 'Important: Since the user is not an admin, explicitly mention that this answer is based only on the data they are permitted to access.';

  const prompt = [
    'You are AssetFlow AI, a concise IT asset management assistant.',
    'Answer the user question in 1 to 2 clear, factual sentences using ONLY the SQL query results below.',
    'Format all dates as "DD Mon YYYY" (for example, "15 Dec 2026") and format monetary amounts in INR (₹).',
    'If there are 0 rows, state clearly that no matching records were found.',
    accessNote,
    `Question: ${question}`,
    `SQL executed: ${sql}`,
    `Rows (${rows.length}): ${JSON.stringify(rows.slice(0, 50))}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  return callGemini(prompt, 0.2);
}

export async function generateAssetAttentionTip(input: {
  assetTag: string;
  assetName: string;
  reason: string;
}): Promise<string | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return null;
  }

  const prompt = [
    'You are an IT asset operations advisor. Give ONE short, actionable tip (max 18 words) for the top flagged asset below.',
    `Asset: ${input.assetTag} (${input.assetName})`,
    `Flag reason: ${input.reason}`,
  ].join('\n');

  try {
    return await callGemini(prompt, 0.3);
  } catch {
    return null;
  }
}
