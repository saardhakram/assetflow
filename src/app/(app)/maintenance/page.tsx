import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import type { UserRole } from '@/lib/auth';
import type { TicketPriority, TicketStatus } from '@/lib/workflows-data';
import { MaintenanceKanbanClient } from '@/components/maintenance/maintenance-kanban-client';
import type {
  MaintenanceTicketItem,
  TechnicianOption,
} from '@/components/maintenance/ticket-drawer';

export const dynamic = 'force-dynamic';

export default async function MaintenancePage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const [{ data: profile }, { data: rawTickets }, { data: rawTechs }, { data: rawAssets }] =
    await Promise.all([
      supabase.from('profiles').select('id, role').eq('id', user.id).single(),
      supabase
        .from('maintenance_tickets')
        .select(
          `
          id,
          ticket_number,
          asset_id,
          reported_by,
          assigned_to,
          title,
          description,
          status,
          priority,
          issue_type,
          estimated_cost,
          actual_cost,
          vendor,
          resolution_notes,
          photo_url,
          opened_at,
          started_at,
          resolved_at,
          due_date,
          assets(asset_tag, name),
          reporter:profiles!maintenance_tickets_reported_by_fkey(full_name),
          assignee:profiles!maintenance_tickets_assigned_to_fkey(full_name)
        `
        )
        .order('opened_at', { ascending: false }),
      supabase
        .from('profiles')
        .select('id, full_name, role')
        .in('role', ['technician', 'manager', 'admin'])
        .eq('is_active', true)
        .order('full_name'),
      supabase
        .from('assets')
        .select('id, asset_tag, name')
        .order('asset_tag')
        .limit(100),
    ]);

  const userRole = (profile?.role ?? 'employee') as UserRole;

  const initialTickets: MaintenanceTicketItem[] = (rawTickets ?? []).map((row) => {
    const assetRel = Array.isArray(row.assets) ? row.assets[0] : row.assets;
    const reporterRel = Array.isArray(row.reporter)
      ? row.reporter[0]
      : row.reporter;
    const assigneeRel = Array.isArray(row.assignee)
      ? row.assignee[0]
      : row.assignee;

    return {
      id: row.id,
      ticket_number: row.ticket_number,
      asset_id: row.asset_id,
      asset_tag: assetRel?.asset_tag ?? 'AST',
      asset_name: assetRel?.name ?? 'Unknown Asset',
      reported_by: row.reported_by,
      reporter_name: reporterRel?.full_name ?? 'Staff',
      assigned_to: row.assigned_to,
      assignee_name: assigneeRel?.full_name ?? null,
      title: row.title,
      description: row.description,
      status: row.status as TicketStatus,
      priority: row.priority as TicketPriority,
      issue_type: row.issue_type,
      estimated_cost: row.estimated_cost,
      actual_cost: row.actual_cost,
      vendor: row.vendor,
      resolution_notes: row.resolution_notes,
      photo_url: row.photo_url,
      opened_at: row.opened_at,
      started_at: row.started_at,
      resolved_at: row.resolved_at,
      due_date: row.due_date,
    };
  });

  const technicians: TechnicianOption[] = (rawTechs ?? []).map((t) => ({
    id: t.id,
    full_name: t.full_name,
    role: t.role,
  }));

  return (
    <MaintenanceKanbanClient
      initialTickets={initialTickets}
      technicians={technicians}
      assets={rawAssets ?? []}
      userRole={userRole}
      userId={user.id}
    />
  );
}
