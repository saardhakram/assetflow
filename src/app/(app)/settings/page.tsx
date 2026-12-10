import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getRoleHomePath, type UserRole } from '@/lib/auth';
import {
  SettingsClient,
  type SettingsCategory,
  type SettingsDepartment,
  type SettingsLocation,
  type SettingsUser,
} from '@/components/settings/settings-client';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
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
  if (role !== 'admin') {
    redirect(getRoleHomePath(role));
  }

  const [departmentsRes, locationsRes, categoriesRes, usersRes] =
    await Promise.all([
      supabase
        .from('departments')
        .select('id, name, code, budget, currency, description, manager_id')
        .order('name'),
      supabase
        .from('locations')
        .select(
          'id, name, code, building, floor, room, city, state, country, address'
        )
        .order('name'),
      supabase
        .from('categories')
        .select(
          'id, name, code, useful_life_years, default_salvage_percent, description'
        )
        .order('name'),
      supabase
        .from('profiles')
        .select('id, full_name, email, role, department_id, job_title, is_active')
        .order('full_name'),
    ]);

  return (
    <SettingsClient
      currentUserId={user.id}
      initialDepartments={(departmentsRes.data ?? []) as SettingsDepartment[]}
      initialLocations={(locationsRes.data ?? []) as SettingsLocation[]}
      initialCategories={(categoriesRes.data ?? []) as SettingsCategory[]}
      initialUsers={(usersRes.data ?? []) as SettingsUser[]}
    />
  );
}
