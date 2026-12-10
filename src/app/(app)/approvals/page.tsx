import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getRoleHomePath, type UserRole } from '@/lib/auth';
import type {
  RequestStatus,
  RequestType,
  TicketPriority,
} from '@/lib/workflows-data';
import {
  ApprovalsClient,
  type ApprovalRequestItem,
} from '@/components/approvals/approvals-client';

export const dynamic = 'force-dynamic';

export default async function ApprovalsPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, role')
    .eq('id', user.id)
    .single();

  const role = (profile?.role ?? 'employee') as UserRole;
  if (role !== 'admin' && role !== 'manager') {
    redirect(getRoleHomePath(role));
  }

  const { data: rawRequests } = await supabase
    .from('requests')
    .select(
      `
      id,
      request_number,
      requester_id,
      request_type,
      title,
      justification,
      priority,
      status,
      needed_by,
      reviewed_by,
      reviewed_at,
      review_notes,
      created_at,
      requester:profiles!requests_requester_id_fkey(full_name, email),
      reviewer:profiles!requests_reviewed_by_fkey(full_name),
      departments(name),
      categories(name),
      assets(asset_tag, name)
    `
    )
    .order('created_at', { ascending: false });

  const initialRequests: ApprovalRequestItem[] = (rawRequests ?? []).map((r) => {
    const reqRel = Array.isArray(r.requester)
      ? r.requester[0]
      : r.requester;
    const revRel = Array.isArray(r.reviewer) ? r.reviewer[0] : r.reviewer;
    const deptRel = Array.isArray(r.departments)
      ? r.departments[0]
      : r.departments;
    const catRel = Array.isArray(r.categories)
      ? r.categories[0]
      : r.categories;
    const assetRel = Array.isArray(r.assets) ? r.assets[0] : r.assets;

    return {
      id: r.id,
      request_number: r.request_number,
      requester_id: r.requester_id,
      requester_name: reqRel?.full_name ?? 'Employee',
      requester_email: reqRel?.email ?? '',
      department_name: deptRel?.name ?? null,
      category_name: catRel?.name ?? null,
      asset_tag: assetRel?.asset_tag ?? null,
      asset_name: assetRel?.name ?? null,
      request_type: r.request_type as RequestType,
      title: r.title,
      justification: r.justification,
      priority: r.priority as TicketPriority,
      status: r.status as RequestStatus,
      needed_by: r.needed_by,
      reviewed_by: r.reviewed_by,
      reviewer_name: revRel?.full_name ?? null,
      reviewed_at: r.reviewed_at,
      review_notes: r.review_notes,
      created_at: r.created_at,
    };
  });

  return (
    <ApprovalsClient
      userId={user.id}
      initialRequests={initialRequests}
    />
  );
}
