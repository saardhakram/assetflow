import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import {
  PortalClient,
  type PortalAssetCard,
  type PortalRequestItem,
  type PortalTicketItem,
} from '@/components/portal/portal-client';
import type {
  RequestStatus,
  RequestType,
  TicketPriority,
  TicketStatus,
} from '@/lib/workflows-data';

export const dynamic = 'force-dynamic';

export default async function PortalPage({
  searchParams,
}: {
  searchParams?: { q?: string };
}) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const [
    { data: profile },
    { data: rawAssets },
    { data: activeAllocations },
    { data: rawRequests },
    { data: rawTickets },
    { data: categories },
    { data: rawRiskScores },
  ] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, department_id')
      .eq('id', user.id)
      .single(),
    supabase
      .from('assets_with_value')
      .select(
        'id, asset_tag, name, category_name, image_url, serial_number, status, condition, warranty_expiry'
      )
      .eq('current_assignee_id', user.id)
      .order('asset_tag'),
    supabase
      .from('allocations')
      .select('id, asset_id, assigned_at, acknowledged_at')
      .eq('employee_id', user.id)
      .is('returned_at', null),
    supabase
      .from('requests')
      .select(
        'id, request_number, request_type, title, justification, priority, status, needed_by, review_notes, created_at, categories(name)'
      )
      .eq('requester_id', user.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('maintenance_tickets')
      .select(
        'id, ticket_number, asset_id, title, issue_type, status, priority, resolution_notes, opened_at, assets(asset_tag, name)'
      )
      .order('opened_at', { ascending: false }),
    supabase.from('categories').select('id, name').order('name'),
    supabase
      .from('asset_risk_scores')
      .select('asset_id, risk_percent, risk_level')
      .eq('current_assignee_id', user.id),
  ]);

  const allocByAssetId = new Map<
    string,
    { id: string; assigned_at: string; acknowledged_at: string | null }
  >();
  for (const al of activeAllocations ?? []) {
    allocByAssetId.set(al.asset_id, {
      id: al.id,
      assigned_at: al.assigned_at,
      acknowledged_at: al.acknowledged_at,
    });
  }

  const riskByAssetId = new Map<
    string,
    { risk_percent: number; risk_level: string }
  >();
  for (const r of rawRiskScores ?? []) {
    if (r.asset_id) {
      riskByAssetId.set(r.asset_id, {
        risk_percent: Number(r.risk_percent ?? 0),
        risk_level: r.risk_level ?? 'low',
      });
    }
  }

  const initialAssets: PortalAssetCard[] = (rawAssets ?? [])
    .filter((a): a is typeof a & { id: string } => Boolean(a.id))
    .map((a) => {
      const alloc = allocByAssetId.get(a.id);
      const risk = riskByAssetId.get(a.id);
      return {
        id: a.id,
        asset_tag: a.asset_tag ?? 'AST',
        name: a.name ?? 'Asset',
        category_name: a.category_name,
        image_url: a.image_url ?? null,
        serial_number: a.serial_number,
        status: a.status ?? 'assigned',
        condition: a.condition ?? 'good',
        warranty_expiry: a.warranty_expiry,
        allocation_id: alloc?.id ?? null,
        assigned_at: alloc?.assigned_at ?? null,
        acknowledged_at: alloc?.acknowledged_at ?? null,
        risk_percent: risk?.risk_percent ?? null,
        risk_level: risk?.risk_level ?? null,
      };
    });

  const initialRequests: PortalRequestItem[] = (rawRequests ?? []).map((r) => {
    const catRel = Array.isArray(r.categories) ? r.categories[0] : r.categories;
    return {
      id: r.id,
      request_number: r.request_number,
      request_type: r.request_type as RequestType,
      title: r.title,
      justification: r.justification,
      priority: r.priority as TicketPriority,
      status: r.status as RequestStatus,
      needed_by: r.needed_by,
      review_notes: r.review_notes,
      created_at: r.created_at,
      category_name: catRel?.name ?? null,
    };
  });

  const initialTickets: PortalTicketItem[] = (rawTickets ?? []).map((t) => {
    const assetRel = Array.isArray(t.assets) ? t.assets[0] : t.assets;
    return {
      id: t.id,
      ticket_number: t.ticket_number,
      asset_id: t.asset_id,
      asset_tag: assetRel?.asset_tag ?? 'AST',
      asset_name: assetRel?.name ?? 'Asset',
      title: t.title,
      issue_type: t.issue_type,
      status: t.status as TicketStatus,
      priority: t.priority as TicketPriority,
      resolution_notes: t.resolution_notes,
      opened_at: t.opened_at,
    };
  });

  return (
    <PortalClient
      userId={user.id}
      departmentId={profile?.department_id ?? null}
      initialAssets={initialAssets}
      initialRequests={initialRequests}
      initialTickets={initialTickets}
      categories={categories ?? []}
      initialSearch={searchParams?.q ?? ''}
    />
  );
}
