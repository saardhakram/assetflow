import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import type { UserRole } from '@/lib/auth';
import type {
  CategoryOption,
  DepartmentOption,
  LocationOption,
} from '@/lib/assets-data';
import {
  AssetForm,
  type EditableAssetRecord,
} from '@/components/assets/asset-form';

export const dynamic = 'force-dynamic';

export default async function EditAssetPage({
  params,
}: {
  params: { id: string };
}) {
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

  const userRole = (profile?.role ?? 'employee') as UserRole;
  if (userRole !== 'admin' && userRole !== 'manager') {
    redirect(`/assets/${params.id}`);
  }

  const [assetRes, categoriesRes, locationsRes, departmentsRes] =
    await Promise.all([
      supabase
        .from('assets')
        .select(
          'id, asset_tag, name, description, serial_number, manufacturer, model, category_id, department_id, location_id, status, condition, purchase_date, purchase_cost, salvage_value, useful_life_months, warranty_expiry, vendor, invoice_number, image_url, qr_code, specs, notes'
        )
        .eq('id', params.id)
        .maybeSingle(),
      supabase
        .from('categories')
        .select('id, name, code, icon, useful_life_years, default_salvage_percent')
        .order('name'),
      supabase
        .from('locations')
        .select('id, name, code, building, floor, city')
        .order('name'),
      supabase.from('departments').select('id, name, code').order('name'),
    ]);

  if (!assetRes.data) {
    notFound();
  }

  return (
    <AssetForm
      mode="edit"
      initialAsset={assetRes.data as unknown as EditableAssetRecord}
      categories={(categoriesRes.data ?? []) as CategoryOption[]}
      locations={(locationsRes.data ?? []) as LocationOption[]}
      departments={(departmentsRes.data ?? []) as DepartmentOption[]}
      userId={user.id}
      userRole={userRole}
      userDepartmentId={profile?.department_id ?? null}
    />
  );
}
