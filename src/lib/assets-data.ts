import type { AssetChipStatus } from '@/components/ui/status-chip';

export type AssetStatus =
  | 'available'
  | 'assigned'
  | 'under_maintenance'
  | 'retired'
  | 'lost'
  | 'disposed';

export type AssetCondition = 'new' | 'good' | 'fair' | 'poor' | 'damaged';

export interface AssetWithValueRow {
  id: string;
  asset_tag: string;
  name: string;
  description: string | null;
  serial_number: string | null;
  manufacturer: string | null;
  model: string | null;
  category_id: string;
  category_name: string | null;
  category_useful_life_years: number | null;
  department_id: string | null;
  department_name: string | null;
  location_id: string | null;
  location_name: string | null;
  current_assignee_id: string | null;
  assignee_name: string | null;
  assignee_email: string | null;
  status: AssetStatus;
  previous_status: AssetStatus | null;
  condition: AssetCondition;
  purchase_date: string;
  purchase_cost: number;
  salvage_value: number;
  currency: string;
  useful_life_months: number;
  useful_life_years: number;
  warranty_expiry: string | null;
  warranty_days_remaining: number | null;
  vendor: string | null;
  invoice_number: string | null;
  image_url: string | null;
  qr_code: string | null;
  specs: Record<string, string | number | boolean | null> | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  months_in_service: number;
  monthly_depreciation: number;
  accumulated_depreciation: number;
  current_value: number;
  depreciation_percent: number;
  is_fully_depreciated: boolean;
  repair_count: number;
}

export interface CategoryOption {
  id: string;
  name: string;
  code: string;
  icon: string | null;
  useful_life_years: number;
  default_salvage_percent: number;
}

export interface LocationOption {
  id: string;
  name: string;
  code: string;
  building: string | null;
  floor: string | null;
  city: string | null;
}

export interface DepartmentOption {
  id: string;
  name: string;
  code: string;
}

export interface EmployeeOption {
  id: string;
  full_name: string;
  email: string;
  job_title: string | null;
  department_id: string | null;
  department_name: string | null;
  is_active: boolean;
}

export interface AllocationDetailRow {
  id: string;
  asset_id: string;
  employee_id: string;
  assigned_by: string | null;
  returned_to: string | null;
  assigned_at: string;
  acknowledged_at: string | null;
  expected_return_date: string | null;
  returned_at: string | null;
  condition_on_assign: string;
  condition_on_return: string | null;
  notes: string | null;
  return_notes: string | null;
  employee: {
    id: string;
    full_name: string;
    email: string;
    job_title: string | null;
    department_id: string | null;
    departments?: { name: string } | { name: string }[] | null;
  } | {
    id: string;
    full_name: string;
    email: string;
    job_title: string | null;
    department_id: string | null;
    departments?: { name: string } | { name: string }[] | null;
  }[] | null;
  assigner: { full_name: string } | { full_name: string }[] | null;
  returner: { full_name: string } | { full_name: string }[] | null;
}

export interface MaintenanceTicketDetailRow {
  id: string;
  ticket_number: string;
  asset_id: string;
  title: string;
  description: string;
  status: 'open' | 'in_progress' | 'waiting_parts' | 'resolved' | 'closed';
  priority: 'low' | 'medium' | 'high' | 'critical';
  issue_type: string | null;
  estimated_cost: number | null;
  actual_cost: number | null;
  vendor: string | null;
  resolution_notes: string | null;
  opened_at: string;
  started_at: string | null;
  resolved_at: string | null;
  closed_at: string | null;
  due_date: string | null;
  reporter: { full_name: string } | { full_name: string }[] | null;
  assignee: { full_name: string } | { full_name: string }[] | null;
}

export interface AssetAuditLogRow {
  id: string;
  table_name: string;
  record_id: string;
  action: string;
  actor_id: string | null;
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  changed_fields: string[] | null;
  created_at: string;
  profiles: { full_name: string; email: string } | { full_name: string; email: string }[] | null;
}

export type TimelineCategory = 'allocation' | 'ticket' | 'audit';

export interface TimelineEvent {
  id: string;
  category: TimelineCategory;
  kind: 'assigned' | 'returned' | 'ticket' | 'audit_insert' | 'audit_update';
  timestamp: string;
  title: string;
  subtitle: string;
  actorName: string;
  meta: string[];
  badgeLabel?: string;
  badgeTone?: 'mint' | 'sky' | 'butter' | 'peach' | 'neutral';
  statusChip?: AssetChipStatus;
}

export const ASSET_CONDITIONS: Array<{
  value: AssetCondition;
  label: string;
  badgeClass: string;
}> = [
  { value: 'new', label: 'New', badgeClass: 'bg-[#E3F6EE] text-[#087F5B]' },
  { value: 'good', label: 'Good', badgeClass: 'bg-[#E3F6EE] text-[#087F5B]' },
  { value: 'fair', label: 'Fair', badgeClass: 'bg-[#FFF1D6] text-[#8A5A00]' },
  { value: 'poor', label: 'Poor', badgeClass: 'bg-[#FFE9DE] text-[#B23A0E]' },
  { value: 'damaged', label: 'Damaged', badgeClass: 'bg-[#FFE9DE] text-[#B23A0E]' },
];

export function getConditionMeta(condition: string | null | undefined) {
  return (
    ASSET_CONDITIONS.find((c) => c.value === condition) ?? {
      value: 'good' as AssetCondition,
      label: condition ? condition.charAt(0).toUpperCase() + condition.slice(1) : 'Good',
      badgeClass: 'bg-[#EEF1F0] text-[#4A5B54]',
    }
  );
}

export function unwrapOne<T>(rel: T | T[] | null | undefined): T | null {
  if (!rel) return null;
  return Array.isArray(rel) ? rel[0] ?? null : rel;
}

export function formatDateIN(dateInput: string | null | undefined): string {
  if (!dateInput) return '—';
  const normalized =
    dateInput.length === 10 ? `${dateInput}T00:00:00` : dateInput;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return dateInput;
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTimeIN(dateInput: string | null | undefined): string {
  if (!dateInput) return '—';
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return dateInput;
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const AUDIT_FIELD_LABELS: Record<string, string> = {
  status: 'Status',
  condition: 'Condition',
  current_assignee_id: 'Assignee',
  department_id: 'Department',
  location_id: 'Location',
  category_id: 'Category',
  purchase_cost: 'Purchase cost',
  salvage_value: 'Salvage value',
  useful_life_months: 'Useful life',
  warranty_expiry: 'Warranty expiry',
  serial_number: 'Serial number',
  name: 'Asset name',
  asset_tag: 'Asset tag',
  image_url: 'Photo',
  specs: 'Specifications',
  notes: 'Notes',
};

export function buildAssetTimeline(input: {
  allocations: AllocationDetailRow[];
  tickets: MaintenanceTicketDetailRow[];
  auditLogs: AssetAuditLogRow[];
}): TimelineEvent[] {
  const events: TimelineEvent[] = [];

  for (const al of input.allocations) {
    const emp = unwrapOne(al.employee);
    const assigner = unwrapOne(al.assigner);
    const returner = unwrapOne(al.returner);
    const empName = emp?.full_name ?? 'Employee';

    const assignMeta: string[] = [`Condition: ${al.condition_on_assign}`];
    if (al.expected_return_date) {
      assignMeta.push(`Expected return: ${formatDateIN(al.expected_return_date)}`);
    }
    if (al.acknowledged_at) {
      assignMeta.push(`Acknowledged ${formatDateIN(al.acknowledged_at)}`);
    }
    if (al.notes) {
      assignMeta.push(al.notes);
    }

    events.push({
      id: `alloc-assign-${al.id}`,
      category: 'allocation',
      kind: 'assigned',
      timestamp: al.assigned_at,
      title: `Assigned to ${empName}`,
      subtitle: emp?.job_title ? `${emp.job_title} · Check-out` : 'Asset check-out',
      actorName: assigner?.full_name ?? 'System',
      meta: assignMeta,
      badgeLabel: al.returned_at ? 'Checked out' : 'Active holder',
      badgeTone: 'sky',
    });

    if (al.returned_at) {
      const returnMeta: string[] = [];
      if (al.condition_on_return) {
        returnMeta.push(`Condition on return: ${al.condition_on_return}`);
      }
      if (al.return_notes) {
        returnMeta.push(al.return_notes);
      }

      events.push({
        id: `alloc-return-${al.id}`,
        category: 'allocation',
        kind: 'returned',
        timestamp: al.returned_at,
        title: `Checked in from ${empName}`,
        subtitle: 'Asset returned to inventory',
        actorName: returner?.full_name ?? 'System',
        meta: returnMeta,
        badgeLabel: 'Returned',
        badgeTone: 'mint',
      });
    }
  }

  for (const ticket of input.tickets) {
    const reporter = unwrapOne(ticket.reporter);
    const assignee = unwrapOne(ticket.assignee);
    const meta: string[] = [
      `Priority: ${ticket.priority}`,
      `Status: ${ticket.status.replace('_', ' ')}`,
    ];
    if (assignee?.full_name) {
      meta.push(`Tech: ${assignee.full_name}`);
    }
    if (ticket.actual_cost !== null) {
      meta.push(`Actual cost: ₹${Number(ticket.actual_cost).toLocaleString('en-IN')}`);
    } else if (ticket.estimated_cost !== null) {
      meta.push(`Est. cost: ₹${Number(ticket.estimated_cost).toLocaleString('en-IN')}`);
    }
    if (ticket.vendor) {
      meta.push(`Vendor: ${ticket.vendor}`);
    }
    if (ticket.resolution_notes) {
      meta.push(`Resolution: ${ticket.resolution_notes}`);
    }

    const isOpen = ['open', 'in_progress', 'waiting_parts'].includes(ticket.status);

    events.push({
      id: `ticket-${ticket.id}`,
      category: 'ticket',
      kind: 'ticket',
      timestamp: ticket.opened_at,
      title: `${ticket.ticket_number} · ${ticket.title}`,
      subtitle: ticket.description,
      actorName: reporter?.full_name ?? 'Reporter',
      meta,
      badgeLabel: isOpen ? 'Open repair' : 'Resolved',
      badgeTone: isOpen ? 'butter' : 'neutral',
    });
  }

  for (const log of input.auditLogs) {
    if (log.table_name !== 'assets') continue;
    const actor = unwrapOne(log.profiles);
    const fields = log.changed_fields ?? [];
    const readableFields = fields.map(
      (f) => AUDIT_FIELD_LABELS[f] ?? f.replace(/_/g, ' ')
    );

    const meta: string[] = [];
    if (
      log.action === 'UPDATE' &&
      fields.includes('status') &&
      log.old_data?.status &&
      log.new_data?.status
    ) {
      meta.push(
        `Status: ${String(log.old_data.status).replace('_', ' ')} → ${String(
          log.new_data.status
        ).replace('_', ' ')}`
      );
    }
    if (
      log.action === 'UPDATE' &&
      fields.includes('condition') &&
      log.old_data?.condition &&
      log.new_data?.condition
    ) {
      meta.push(
        `Condition: ${String(log.old_data.condition)} → ${String(log.new_data.condition)}`
      );
    }

    events.push({
      id: `audit-${log.id}`,
      category: 'audit',
      kind: log.action === 'INSERT' ? 'audit_insert' : 'audit_update',
      timestamp: log.created_at,
      title:
        log.action === 'INSERT'
          ? 'Asset registered in inventory'
          : `Updated ${readableFields.slice(0, 3).join(', ')}${
              readableFields.length > 3 ? ` +${readableFields.length - 3} more` : ''
            }`,
      subtitle:
        log.action === 'INSERT'
          ? `Tag ${String(log.new_data?.asset_tag ?? '')} created`
          : `Audit log · ${fields.length} field${fields.length === 1 ? '' : 's'} changed`,
      actorName: actor?.full_name ?? 'System',
      meta,
      badgeLabel: log.action === 'INSERT' ? 'Created' : 'Audit',
      badgeTone: 'neutral',
    });
  }

  return events.sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );
}

export const ASSET_CSV_TEMPLATE = [
  'asset_tag,name,category,serial_number,manufacturer,model,department,location,condition,purchase_date,purchase_cost,salvage_value,useful_life_months,warranty_expiry,vendor,invoice_number,notes',
  ',MacBook Pro 14 M4,Laptops & Workstations,SN-MBP-NEW-001,Apple,MacBook Pro 14 M4,Engineering,Bengaluru HQ - Floor 2,new,2026-12-01,219900,21990,36,2029-12-01,Imagine Apple Business,INV-2026-901,Standard developer kit',
  ',Dell UltraSharp 27 4K,Monitors & Displays,SN-MON-NEW-002,Dell,U2723QE,Product & Design,Bengaluru HQ - Floor 3,good,2026-11-15,54000,5400,48,2029-11-15,Dell Direct India,INV-2026-902,Dual USB-C display',
].join('\n');

export function parseCsvText(text: string): { headers: string[]; rows: string[][] } {
  const cleaned = text.replace(/^\uFEFF/, '');
  const records: string[][] = [];
  let currentField = '';
  let currentRow: string[] = [];
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i += 1) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentField.trim());
      currentField = '';
    } else if (ch === '\r' && next === '\n') {
      currentRow.push(currentField.trim());
      if (currentRow.some((cell) => cell.length > 0)) {
        records.push(currentRow);
      }
      currentRow = [];
      currentField = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      currentRow.push(currentField.trim());
      if (currentRow.some((cell) => cell.length > 0)) {
        records.push(currentRow);
      }
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    if (currentRow.some((cell) => cell.length > 0)) {
      records.push(currentRow);
    }
  }

  if (records.length === 0) {
    return { headers: [], rows: [] };
  }

  const [headerRow, ...dataRows] = records;
  return {
    headers: headerRow.map((h) => h.trim().toLowerCase()),
    rows: dataRows,
  };
}

export interface PrintableQrLabel {
  assetTag: string;
  name: string;
  categoryName: string | null;
  serialNumber: string | null;
  url: string;
  svgMarkup: string;
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function openQrLabelsPrintWindow(labels: PrintableQrLabel[]): boolean {
  if (typeof window === 'undefined' || labels.length === 0) return false;
  const printWin = window.open('', '_blank', 'width=960,height=720');
  if (!printWin) return false;

  const cardsHtml = labels
    .map(
      (label) => `
      <div class="label-card">
        <div class="qr-box">${label.svgMarkup}</div>
        <div class="meta">
          <div class="brand">ASSETFLOW</div>
          <div class="tag">${escapeHtml(label.assetTag)}</div>
          <div class="name">${escapeHtml(label.name)}</div>
          ${
            label.categoryName
              ? `<div class="sub">${escapeHtml(label.categoryName)}</div>`
              : ''
          }
          ${
            label.serialNumber
              ? `<div class="serial">S/N: ${escapeHtml(label.serialNumber)}</div>`
              : ''
          }
        </div>
      </div>`
    )
    .join('');

  printWin.document.open();
  printWin.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>AssetFlow QR Labels (${labels.length})</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #1C2B26;
      background: #FFFFFF;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 18px;
      padding-bottom: 12px;
      border-bottom: 1px solid #E5ECE8;
    }
    .header h1 { margin: 0; font-size: 16px; font-weight: 700; }
    .header p { margin: 0; font-size: 12px; color: #5F6F68; }
    .grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 14px;
    }
    .label-card {
      border: 1.5px solid #D5E0DA;
      border-radius: 12px;
      padding: 12px;
      display: flex;
      align-items: center;
      gap: 12px;
      break-inside: avoid;
      page-break-inside: avoid;
      background: #FFFFFF;
    }
    .qr-box {
      width: 78px;
      height: 78px;
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .qr-box svg {
      width: 78px;
      height: 78px;
    }
    .meta {
      min-width: 0;
      flex: 1;
    }
    .brand {
      font-size: 9px;
      font-weight: 700;
      letter-spacing: 0.08em;
      color: #087F5B;
      margin-bottom: 2px;
    }
    .tag {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 13px;
      font-weight: 700;
      color: #1C2B26;
    }
    .name {
      font-size: 11px;
      font-weight: 600;
      color: #1C2B26;
      margin-top: 2px;
      line-height: 1.3;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .sub, .serial {
      font-size: 10px;
      color: #5F6F68;
      margin-top: 2px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    @media print {
      body { padding: 10px; }
      .no-print { display: none; }
    }
  </style>
</head>
<body>
  <div class="header no-print">
    <div>
      <h1>AssetFlow QR Labels</h1>
      <p>${labels.length} label${labels.length === 1 ? '' : 's'} ready to print</p>
    </div>
    <button onclick="window.print()" style="background:#087F5B;color:#fff;border:none;border-radius:10px;padding:8px 14px;font-size:12px;font-weight:600;cursor:pointer;">
      Print now
    </button>
  </div>
  <div class="grid">${cardsHtml}</div>
  <script>
    window.addEventListener('load', function () {
      setTimeout(function () { window.print(); }, 250);
    });
  </script>
</body>
</html>`);
  printWin.document.close();
  return true;
}
