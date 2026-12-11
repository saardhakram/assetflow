'use client';

import { useState } from 'react';
import { Sparkles, ArrowRight, X, Loader2, AlertCircle } from 'lucide-react';
import { formatDate, formatINR } from '@/lib/utils';
import { Button } from '@/components/ui/button';

const SUGGESTED_PROMPTS = [
  'Which laptops go out of warranty this month?',
  'Who holds more than 2 devices?',
  'Total repair spend in Engineering?',
];

interface AskAiResponse {
  answer: string;
  rows: Record<string, unknown>[];
  sql?: string;
}

const ISO_DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_DATETIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/;
const MONEY_COLUMN_RE =
  /(cost|value|spend|budget|price|amount|salvage|depreciation|inr)/i;
const NON_MONEY_COLUMN_RE =
  /(count|days|months|years|percent|pct|qty|quantity|_id$|^id$)/i;

function isMoneyColumn(columnName: string): boolean {
  return (
    MONEY_COLUMN_RE.test(columnName) && !NON_MONEY_COLUMN_RE.test(columnName)
  );
}

function formatCellValue(value: unknown, columnName: string): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';

  if (Array.isArray(value)) {
    if (value.length === 0) return '—';
    return value
      .map((item) =>
        typeof item === 'string' || typeof item === 'number'
          ? String(item)
          : JSON.stringify(item)
      )
      .join(', ');
  }

  if (/percent$/i.test(columnName) && typeof value === 'number') {
    return `${value}%`;
  }

  if (isMoneyColumn(columnName)) {
    const num =
      typeof value === 'number'
        ? value
        : typeof value === 'string' && value.trim() !== ''
          ? Number(value)
          : NaN;
    if (Number.isFinite(num)) {
      return formatINR(num);
    }
  }

  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (ISO_DATE_ONLY_RE.test(trimmed) || ISO_DATETIME_RE.test(trimmed)) {
      return formatDate(trimmed);
    }
    return value;
  }
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

const COLUMN_PRIORITY = [
  'asset_tag',
  'name',
  'full_name',
  'risk_percent',
  'risk_level',
  'top_reasons',
  'reasons',
  'category_name',
  'category_code',
  'department_name',
  'assignee_name',
  'status',
  'repairs_total',
  'repair_count',
];

function orderColumns(keys: string[]): string[] {
  return [...keys].sort((a, b) => {
    const ia = COLUMN_PRIORITY.indexOf(a);
    const ib = COLUMN_PRIORITY.indexOf(b);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return 0;
  });
}

const COLUMN_LABEL_MAP: Record<string, string> = {
  asset_tag: 'Asset tag',
  risk_percent: 'Risk %',
  risk_level: 'Risk level',
  top_reasons: 'Top reasons',
  depreciation_percent: 'Depreciation %',
  repairs_total: 'Total repairs',
  repairs_6m: 'Repairs (6m)',
  category_code: 'Category',
};

function formatColumnHeader(key: string): string {
  if (COLUMN_LABEL_MAP[key]) return COLUMN_LABEL_MAP[key];
  const words = key.replace(/_/g, ' ').trim();
  if (!words) return key;
  return words.charAt(0).toUpperCase() + words.slice(1).toLowerCase();
}

export function AskAiBar() {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AskAiResponse | null>(null);

  const handleAsk = async (promptText?: string) => {
    const text = (promptText ?? query).trim();
    if (promptText) {
      setQuery(promptText);
    }

    if (!text) {
      setError('Please enter a question about assets, warranties, allocations, or repair spend.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: text }),
      });

      const data = (await res.json().catch(() => null)) as
        | (AskAiResponse & { error?: string })
        | null;

      if (!res.ok || !data) {
        setResult(null);
        setError(
          data?.error ??
            'Something went wrong while asking AssetFlow AI. Please try again.'
        );
        return;
      }

      setResult({
        answer: data.answer,
        rows: Array.isArray(data.rows) ? data.rows : [],
        sql: data.sql,
      });
    } catch {
      setResult(null);
      setError('Network error while contacting AssetFlow AI. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const columns =
    result && result.rows.length > 0
      ? orderColumns(Object.keys(result.rows[0]))
      : [];

  return (
    <div className="rounded-[18px] border border-[#E5ECE8] bg-white px-3.5 py-2.5">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleAsk();
        }}
        className="flex flex-col gap-3 sm:flex-row sm:items-center"
      >
        <div className="flex flex-1 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E3F6EE] text-[#087F5B]">
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin text-[#087F5B]" />
            ) : (
              <Sparkles className="h-4 w-4 text-[#34C79A]" />
            )}
          </div>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            disabled={loading}
            placeholder="Ask AssetFlow AI about asset depreciation, high-repair laptops, or warranty renewals..."
            className="w-full bg-transparent text-sm text-[#1C2B26] placeholder:text-[#5F6F68]/80 focus:outline-none disabled:opacity-60"
          />
        </div>

        <div className="flex items-center justify-between gap-2 sm:justify-end">
          <div className="hidden items-center gap-1.5 xl:flex">
            {SUGGESTED_PROMPTS.map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={loading}
                onClick={() => void handleAsk(chip)}
                className="rounded-full border border-[#E5ECE8] bg-[#F6F9F7] px-2.5 py-1 text-[11px] font-medium text-[#5F6F68] transition-colors hover:border-[#34C79A] hover:text-[#087F5B] disabled:opacity-50"
              >
                {chip}
              </button>
            ))}
          </div>

          <Button
            type="submit"
            size="sm"
            disabled={loading}
            className="h-9 rounded-xl px-4"
          >
            {loading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Thinking...</span>
              </>
            ) : (
              <>
                <span>Ask AI</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </>
            )}
          </Button>
        </div>
      </form>

      {error && (
        <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-[#F5C2B3] bg-[#FFF5F2] px-3.5 py-2.5 text-xs text-[#B23A0E]">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError(null)}
            className="rounded-md p-0.5 text-[#B23A0E] hover:bg-[#FFE9DE]"
            aria-label="Dismiss error"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {result && (
        <div className="mt-3 rounded-xl border border-[#E5ECE8] bg-[#F6F9F7] p-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#34C79A]" />
              <p className="text-xs leading-relaxed text-[#1C2B26] sm:text-sm">
                {result.answer}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setResult(null)}
              className="rounded-md p-0.5 text-[#5F6F68] hover:text-[#1C2B26]"
              aria-label="Dismiss answer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {result.rows.length > 0 && columns.length > 0 && (
            <div className="mt-3 max-h-60 overflow-auto rounded-lg border border-[#E5ECE8] bg-white">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-[#F6F9F7] text-[11px] font-semibold text-[#5F6F68]">
                  <tr>
                    {columns.map((col) => (
                      <th
                        key={col}
                        className="whitespace-nowrap border-b border-[#E5ECE8] px-3 py-2"
                      >
                        {formatColumnHeader(col)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5ECE8]">
                  {result.rows.map((row, idx) => (
                    <tr key={idx} className="hover:bg-[#F6F9F7]/60">
                      {columns.map((col) => {
                        const isArrayCell = Array.isArray(row[col]);
                        return (
                          <td
                            key={col}
                            className={
                              isArrayCell
                                ? 'min-w-[200px] max-w-[340px] px-3 py-2 text-[#1C2B26]'
                                : 'whitespace-nowrap px-3 py-2 text-[#1C2B26]'
                            }
                          >
                            {formatCellValue(row[col], col)}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
