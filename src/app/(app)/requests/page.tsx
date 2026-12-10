import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getRoleHomePath, type UserRole } from '@/lib/auth';
import type {
  RequestStatus,
  RequestType,
  TicketPriority,
} from '@/lib/workflows-data';
import type {
  PortalRequestItem,
  RequestAssetOption,
} from '@/components/portal/request-components';
import { RequestsClient } from '@/components/requests/requests-client';

export const dynamic = 'force-dynamic';

export default async function RequestsPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, role, department_id')
    .eq('id', user.id)
    .single();

  const role = (profile?.role ?? 'employee') as UserRole;
  if (role === 'admin' || role === 'manager') {
    redirect('/approvals');
  }
  if (role !== 'employee') {
    redirect(getRoleHomePath(role));
  }

  const [{ data: rawRequests }, { data: rawAssets }, { data: categories }] =
    await Promise.all([
      supabase
        .from('requests')
        .select(
          'id, request_number, request_type, title, justification, priority, status, needed_by, review_notes, created_at, categories(name)'
        )
        .eq('requester_id', user.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('assets_with_value')
        .select('id, asset_tag, name')
        .eq('current_assignee_id', user.id)
        .order('asset_tag'),
      supabase.from('categories').select('id, name').order('name'),
    ]);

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

  const assets: RequestAssetOption[] = (rawAssets ?? [])
    .filter((a): a is typeof a & { id: string } => Boolean(a.id))
    .map((a) => ({
      id: a.id,
      asset_tag: a.asset_tag ?? 'AST',
      name: a.name ?? 'Asset',
    }));

  return (
    <RequestsClient
      userId={user.id}
      departmentId={profile?.department_id ?? null}
      initialRequests={initialRequests}
      categories={categories ?? []}
      assets={assets}
    />
  );
}
