'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Edit3,
  FolderTree,
  Loader2,
  MapPin,
  Plus,
  Search,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { getRoleLabel, type UserRole } from '@/lib/auth';
import { formatINR } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';

export interface SettingsDepartment {
  id: string;
  name: string;
  code: string;
  budget: number;
  currency: string;
  description: string | null;
  manager_id: string | null;
}

export interface SettingsLocation {
  id: string;
  name: string;
  code: string;
  building: string | null;
  floor: string | null;
  room: string | null;
  city: string | null;
  state: string | null;
  country: string;
  address: string | null;
}

export interface SettingsCategory {
  id: string;
  name: string;
  code: string;
  useful_life_years: number;
  default_salvage_percent: number;
  description: string | null;
}

export interface SettingsUser {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  department_id: string | null;
  job_title: string | null;
  is_active: boolean;
}

interface SettingsClientProps {
  currentUserId: string;
  initialDepartments: SettingsDepartment[];
  initialLocations: SettingsLocation[];
  initialCategories: SettingsCategory[];
  initialUsers: SettingsUser[];
}

const CODE_REGEX = /^[A-Z0-9_-]{2,20}$/;

const ROLE_BADGE_STYLE: Record<UserRole, string> = {
  admin: 'bg-[#E3F6EE] text-[#087F5B]',
  manager: 'bg-[#E0F1FF] text-[#1F5A94]',
  technician: 'bg-[#FFF6DC] text-[#8A5A00]',
  employee: 'bg-[#EEF1F0] text-[#4A5B54]',
};

export function SettingsClient({
  currentUserId,
  initialDepartments,
  initialLocations,
  initialCategories,
  initialUsers,
}: SettingsClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState('departments');

  const [departments, setDepartments] = useState<SettingsDepartment[]>(
    initialDepartments
  );
  const [locations, setLocations] = useState<SettingsLocation[]>(
    initialLocations
  );
  const [categories, setCategories] = useState<SettingsCategory[]>(
    initialCategories
  );
  const [users, setUsers] = useState<SettingsUser[]>(initialUsers);

  const [toast, setToast] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4000);
  };

  // Lookup maps
  const deptNameById = useMemo(
    () => new Map(departments.map((d) => [d.id, d.name])),
    [departments]
  );
  const userNameById = useMemo(
    () => new Map(users.map((u) => [u.id, u.full_name])),
    [users]
  );

  // =========================================================================
  // 1. DEPARTMENTS MODAL STATE & HANDLERS
  // =========================================================================
  const [deptModalOpen, setDeptModalOpen] = useState(false);
  const [editingDept, setEditingDept] = useState<SettingsDepartment | null>(
    null
  );
  const [deptName, setDeptName] = useState('');
  const [deptCode, setDeptCode] = useState('');
  const [deptBudget, setDeptBudget] = useState('0');
  const [deptManagerId, setDeptManagerId] = useState('');
  const [deptDescription, setDeptDescription] = useState('');
  const [deptError, setDeptError] = useState<string | null>(null);
  const [deptSaving, setDeptSaving] = useState(false);

  const openAddDept = () => {
    setEditingDept(null);
    setDeptName('');
    setDeptCode('');
    setDeptBudget('0');
    setDeptManagerId('');
    setDeptDescription('');
    setDeptError(null);
    setDeptModalOpen(true);
  };

  const openEditDept = (dept: SettingsDepartment) => {
    setEditingDept(dept);
    setDeptName(dept.name);
    setDeptCode(dept.code);
    setDeptBudget(String(dept.budget ?? 0));
    setDeptManagerId(dept.manager_id ?? '');
    setDeptDescription(dept.description ?? '');
    setDeptError(null);
    setDeptModalOpen(true);
  };

  const handleSaveDept = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeptError(null);

    const trimmedName = deptName.trim();
    const normalizedCode = deptCode.trim().toUpperCase();
    const budgetNum = Number(deptBudget);

    if (!trimmedName || trimmedName.length < 2) {
      setDeptError('Department name must be at least 2 characters.');
      return;
    }
    if (!CODE_REGEX.test(normalizedCode)) {
      setDeptError(
        'Code must be 2–20 uppercase letters, numbers, hyphens, or underscores.'
      );
      return;
    }
    if (!Number.isFinite(budgetNum) || budgetNum < 0) {
      setDeptError('Budget must be a non-negative number.');
      return;
    }

    setDeptSaving(true);
    try {
      const supabase = createClient();
      const payload = {
        name: trimmedName,
        code: normalizedCode,
        budget: budgetNum,
        manager_id: deptManagerId || null,
        description: deptDescription.trim() || null,
      };

      if (editingDept) {
        const { data, error } = await supabase
          .from('departments')
          .update(payload)
          .eq('id', editingDept.id)
          .select('id, name, code, budget, currency, description, manager_id')
          .single();

        if (error) {
          setDeptError(
            error.code === '23505'
              ? 'A department with this code already exists.'
              : error.message
          );
          return;
        }
        setDepartments((prev) =>
          prev
            .map((d) => (d.id === editingDept.id ? (data as SettingsDepartment) : d))
            .sort((a, b) => a.name.localeCompare(b.name))
        );
        showToast('success', `Updated department "${data.name}".`);
      } else {
        const { data, error } = await supabase
          .from('departments')
          .insert(payload)
          .select('id, name, code, budget, currency, description, manager_id')
          .single();

        if (error) {
          setDeptError(
            error.code === '23505'
              ? 'A department with this code already exists.'
              : error.message
          );
          return;
        }
        setDepartments((prev) =>
          [...prev, data as SettingsDepartment].sort((a, b) =>
            a.name.localeCompare(b.name)
          )
        );
        showToast('success', `Added department "${data.name}".`);
      }

      setDeptModalOpen(false);
      router.refresh();
    } finally {
      setDeptSaving(false);
    }
  };

  // =========================================================================
  // 2. LOCATIONS MODAL STATE & HANDLERS
  // =========================================================================
  const [locModalOpen, setLocModalOpen] = useState(false);
  const [editingLoc, setEditingLoc] = useState<SettingsLocation | null>(null);
  const [locName, setLocName] = useState('');
  const [locCode, setLocCode] = useState('');
  const [locBuilding, setLocBuilding] = useState('');
  const [locFloor, setLocFloor] = useState('');
  const [locRoom, setLocRoom] = useState('');
  const [locCity, setLocCity] = useState('');
  const [locState, setLocState] = useState('');
  const [locCountry, setLocCountry] = useState('India');
  const [locAddress, setLocAddress] = useState('');
  const [locError, setLocError] = useState<string | null>(null);
  const [locSaving, setLocSaving] = useState(false);

  const openAddLoc = () => {
    setEditingLoc(null);
    setLocName('');
    setLocCode('');
    setLocBuilding('');
    setLocFloor('');
    setLocRoom('');
    setLocCity('');
    setLocState('');
    setLocCountry('India');
    setLocAddress('');
    setLocError(null);
    setLocModalOpen(true);
  };

  const openEditLoc = (loc: SettingsLocation) => {
    setEditingLoc(loc);
    setLocName(loc.name);
    setLocCode(loc.code);
    setLocBuilding(loc.building ?? '');
    setLocFloor(loc.floor ?? '');
    setLocRoom(loc.room ?? '');
    setLocCity(loc.city ?? '');
    setLocState(loc.state ?? '');
    setLocCountry(loc.country || 'India');
    setLocAddress(loc.address ?? '');
    setLocError(null);
    setLocModalOpen(true);
  };

  const handleSaveLoc = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocError(null);

    const trimmedName = locName.trim();
    const normalizedCode = locCode.trim().toUpperCase();
    const trimmedCountry = locCountry.trim() || 'India';

    if (!trimmedName || trimmedName.length < 2) {
      setLocError('Location name must be at least 2 characters.');
      return;
    }
    if (!CODE_REGEX.test(normalizedCode)) {
      setLocError(
        'Code must be 2–20 uppercase letters, numbers, hyphens, or underscores.'
      );
      return;
    }

    setLocSaving(true);
    try {
      const supabase = createClient();
      const payload = {
        name: trimmedName,
        code: normalizedCode,
        building: locBuilding.trim() || null,
        floor: locFloor.trim() || null,
        room: locRoom.trim() || null,
        city: locCity.trim() || null,
        state: locState.trim() || null,
        country: trimmedCountry,
        address: locAddress.trim() || null,
      };

      if (editingLoc) {
        const { data, error } = await supabase
          .from('locations')
          .update(payload)
          .eq('id', editingLoc.id)
          .select(
            'id, name, code, building, floor, room, city, state, country, address'
          )
          .single();

        if (error) {
          setLocError(
            error.code === '23505'
              ? 'A location with this code already exists.'
              : error.message
          );
          return;
        }
        setLocations((prev) =>
          prev
            .map((l) => (l.id === editingLoc.id ? (data as SettingsLocation) : l))
            .sort((a, b) => a.name.localeCompare(b.name))
        );
        showToast('success', `Updated location "${data.name}".`);
      } else {
        const { data, error } = await supabase
          .from('locations')
          .insert(payload)
          .select(
            'id, name, code, building, floor, room, city, state, country, address'
          )
          .single();

        if (error) {
          setLocError(
            error.code === '23505'
              ? 'A location with this code already exists.'
              : error.message
          );
          return;
        }
        setLocations((prev) =>
          [...prev, data as SettingsLocation].sort((a, b) =>
            a.name.localeCompare(b.name)
          )
        );
        showToast('success', `Added location "${data.name}".`);
      }

      setLocModalOpen(false);
      router.refresh();
    } finally {
      setLocSaving(false);
    }
  };

  // =========================================================================
  // 3. CATEGORIES MODAL STATE & HANDLERS
  // =========================================================================
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<SettingsCategory | null>(null);
  const [catName, setCatName] = useState('');
  const [catCode, setCatCode] = useState('');
  const [catUsefulLife, setCatUsefulLife] = useState('3');
  const [catSalvagePct, setCatSalvagePct] = useState('10');
  const [catDescription, setCatDescription] = useState('');
  const [catError, setCatError] = useState<string | null>(null);
  const [catSaving, setCatSaving] = useState(false);

  const openAddCat = () => {
    setEditingCat(null);
    setCatName('');
    setCatCode('');
    setCatUsefulLife('3');
    setCatSalvagePct('10');
    setCatDescription('');
    setCatError(null);
    setCatModalOpen(true);
  };

  const openEditCat = (cat: SettingsCategory) => {
    setEditingCat(cat);
    setCatName(cat.name);
    setCatCode(cat.code);
    setCatUsefulLife(String(cat.useful_life_years ?? 3));
    setCatSalvagePct(String(cat.default_salvage_percent ?? 10));
    setCatDescription(cat.description ?? '');
    setCatError(null);
    setCatModalOpen(true);
  };

  const handleSaveCat = async (e: React.FormEvent) => {
    e.preventDefault();
    setCatError(null);

    const trimmedName = catName.trim();
    const normalizedCode = catCode.trim().toUpperCase();
    const usefulLifeNum = Number(catUsefulLife);
    const salvageNum = Number(catSalvagePct);

    if (!trimmedName || trimmedName.length < 2) {
      setCatError('Category name must be at least 2 characters.');
      return;
    }
    if (!CODE_REGEX.test(normalizedCode)) {
      setCatError(
        'Code must be 2–20 uppercase letters, numbers, hyphens, or underscores.'
      );
      return;
    }
    if (
      !Number.isInteger(usefulLifeNum) ||
      usefulLifeNum < 1 ||
      usefulLifeNum > 50
    ) {
      setCatError('Useful life (years) must be a whole number between 1 and 50.');
      return;
    }
    if (!Number.isFinite(salvageNum) || salvageNum < 0 || salvageNum > 100) {
      setCatError('Default salvage % must be between 0 and 100.');
      return;
    }

    setCatSaving(true);
    try {
      const supabase = createClient();
      const payload = {
        name: trimmedName,
        code: normalizedCode,
        useful_life_years: usefulLifeNum,
        default_salvage_percent: salvageNum,
        description: catDescription.trim() || null,
      };

      if (editingCat) {
        const { data, error } = await supabase
          .from('categories')
          .update(payload)
          .eq('id', editingCat.id)
          .select(
            'id, name, code, useful_life_years, default_salvage_percent, description'
          )
          .single();

        if (error) {
          setCatError(
            error.code === '23505'
              ? 'A category with this code already exists.'
              : error.message
          );
          return;
        }
        setCategories((prev) =>
          prev
            .map((c) => (c.id === editingCat.id ? (data as SettingsCategory) : c))
            .sort((a, b) => a.name.localeCompare(b.name))
        );
        showToast('success', `Updated category "${data.name}".`);
      } else {
        const { data, error } = await supabase
          .from('categories')
          .insert(payload)
          .select(
            'id, name, code, useful_life_years, default_salvage_percent, description'
          )
          .single();

        if (error) {
          setCatError(
            error.code === '23505'
              ? 'A category with this code already exists.'
              : error.message
          );
          return;
        }
        setCategories((prev) =>
          [...prev, data as SettingsCategory].sort((a, b) =>
            a.name.localeCompare(b.name)
          )
        );
        showToast('success', `Added category "${data.name}".`);
      }

      setCatModalOpen(false);
      router.refresh();
    } finally {
      setCatSaving(false);
    }
  };

  // =========================================================================
  // 4. USERS MODAL STATE & HANDLERS
  // =========================================================================
  const [userSearch, setUserSearch] = useState('');
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<SettingsUser | null>(null);
  const [userRole, setUserRole] = useState<UserRole>('employee');
  const [userDeptId, setUserDeptId] = useState('');
  const [userJobTitle, setUserJobTitle] = useState('');
  const [userIsActive, setUserIsActive] = useState<'active' | 'inactive'>(
    'active'
  );
  const [userError, setUserError] = useState<string | null>(null);
  const [userSaving, setUserSaving] = useState(false);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.full_name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.job_title ?? '').toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
    );
  }, [users, userSearch]);

  const openEditUser = (u: SettingsUser) => {
    setEditingUser(u);
    setUserRole(u.role);
    setUserDeptId(u.department_id ?? '');
    setUserJobTitle(u.job_title ?? '');
    setUserIsActive(u.is_active ? 'active' : 'inactive');
    setUserError(null);
    setUserModalOpen(true);
  };

  const isEditingSelf = editingUser?.id === currentUserId;

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setUserError(null);

    if (isEditingSelf && userRole !== 'admin') {
      setUserError('Admins cannot remove their own admin role.');
      return;
    }

    if (isEditingSelf && userIsActive === 'inactive') {
      setUserError('You cannot deactivate your own account.');
      return;
    }

    setUserSaving(true);
    try {
      const supabase = createClient();
      const nextRole: UserRole = isEditingSelf ? 'admin' : userRole;
      const nextActive = isEditingSelf ? true : userIsActive === 'active';

      const { data, error } = await supabase
        .from('profiles')
        .update({
          role: nextRole,
          department_id: userDeptId || null,
          job_title: userJobTitle.trim() || null,
          is_active: nextActive,
        })
        .eq('id', editingUser.id)
        .select('id, full_name, email, role, department_id, job_title, is_active')
        .single();

      if (error) {
        setUserError(error.message);
        return;
      }

      setUsers((prev) =>
        prev.map((u) => (u.id === editingUser.id ? (data as SettingsUser) : u))
      );
      showToast('success', `Updated user "${data.full_name}".`);
      setUserModalOpen(false);
      router.refresh();
    } finally {
      setUserSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#1C2B26]">
            Settings
          </h1>
          <p className="mt-0.5 text-xs text-[#5F6F68]">
            Manage departments, office locations, asset categories, and user access
          </p>
        </div>

        {toast && (
          <div
            role="status"
            className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium ${
              toast.type === 'success'
                ? 'border-[#34C79A]/40 bg-[#E3F6EE] text-[#087F5B]'
                : 'border-[#B23A0E]/30 bg-[#FFE9DE] text-[#B23A0E]'
            }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{toast.message}</span>
          </div>
        )}
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="flex-wrap">
          <TabsTrigger value="departments">
            <Building2 className="h-3.5 w-3.5" />
            Departments ({departments.length})
          </TabsTrigger>
          <TabsTrigger value="locations">
            <MapPin className="h-3.5 w-3.5" />
            Locations ({locations.length})
          </TabsTrigger>
          <TabsTrigger value="categories">
            <FolderTree className="h-3.5 w-3.5" />
            Categories ({categories.length})
          </TabsTrigger>
          <TabsTrigger value="users">
            <Users className="h-3.5 w-3.5" />
            Users ({users.length})
          </TabsTrigger>
        </TabsList>

        {/* =============================================================== */}
        {/* TAB 1: DEPARTMENTS                                              */}
        {/* =============================================================== */}
        <TabsContent value="departments">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4 p-5 pb-3">
              <div>
                <CardTitle>Departments</CardTitle>
                <CardDescription>
                  Organizational units, budgets, and department managers
                </CardDescription>
              </div>
              <Button type="button" size="sm" onClick={openAddDept}>
                <Plus className="h-4 w-4" />
                Add Department
              </Button>
            </CardHeader>
            <CardContent className="p-5 pt-0">
              {departments.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#E5ECE8] bg-[#F6F9F7] px-4 py-8 text-center text-xs text-[#5F6F68]">
                  No departments configured yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-[#E5ECE8] text-xs text-[#5F6F68]">
                        <th className="pb-2.5 font-medium">Name</th>
                        <th className="pb-2.5 font-medium">Code</th>
                        <th className="pb-2.5 font-medium">Manager</th>
                        <th className="pb-2.5 font-medium text-right">Budget</th>
                        <th className="pb-2.5 font-medium text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5ECE8]">
                      {departments.map((dept) => (
                        <tr
                          key={dept.id}
                          className="transition-colors hover:bg-[#F6F9F7]/70"
                        >
                          <td className="py-3 pr-3">
                            <p className="font-semibold text-[#1C2B26]">
                              {dept.name}
                            </p>
                            {dept.description && (
                              <p className="text-xs text-[#5F6F68]">
                                {dept.description}
                              </p>
                            )}
                          </td>
                          <td className="py-3 pr-3">
                            <span className="rounded-lg bg-[#F6F9F7] px-2 py-0.5 font-mono text-xs font-medium text-[#1C2B26]">
                              {dept.code}
                            </span>
                          </td>
                          <td className="py-3 pr-3 text-xs text-[#5F6F68]">
                            {dept.manager_id
                              ? userNameById.get(dept.manager_id) ?? 'Assigned'
                              : 'Unassigned'}
                          </td>
                          <td className="py-3 pr-3 text-right font-medium text-[#1C2B26]">
                            {formatINR(dept.budget)}
                          </td>
                          <td className="py-3 text-right">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => openEditDept(dept)}
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              Edit
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* =============================================================== */}
        {/* TAB 2: LOCATIONS                                                */}
        {/* =============================================================== */}
        <TabsContent value="locations">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4 p-5 pb-3">
              <div>
                <CardTitle>Locations</CardTitle>
                <CardDescription>
                  Offices, buildings, floors, and stockrooms where assets are tracked
                </CardDescription>
              </div>
              <Button type="button" size="sm" onClick={openAddLoc}>
                <Plus className="h-4 w-4" />
                Add Location
              </Button>
            </CardHeader>
            <CardContent className="p-5 pt-0">
              {locations.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#E5ECE8] bg-[#F6F9F7] px-4 py-8 text-center text-xs text-[#5F6F68]">
                  No locations configured yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-[#E5ECE8] text-xs text-[#5F6F68]">
                        <th className="pb-2.5 font-medium">Name</th>
                        <th className="pb-2.5 font-medium">Code</th>
                        <th className="pb-2.5 font-medium">Building / Floor / Room</th>
                        <th className="pb-2.5 font-medium">City / Country</th>
                        <th className="pb-2.5 font-medium text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5ECE8]">
                      {locations.map((loc) => {
                        const spot = [loc.building, loc.floor, loc.room]
                          .filter(Boolean)
                          .join(' · ');
                        const geo = [loc.city, loc.state, loc.country]
                          .filter(Boolean)
                          .join(', ');
                        return (
                          <tr
                            key={loc.id}
                            className="transition-colors hover:bg-[#F6F9F7]/70"
                          >
                            <td className="py-3 pr-3">
                              <p className="font-semibold text-[#1C2B26]">
                                {loc.name}
                              </p>
                              {loc.address && (
                                <p className="text-xs text-[#5F6F68]">
                                  {loc.address}
                                </p>
                              )}
                            </td>
                            <td className="py-3 pr-3">
                              <span className="rounded-lg bg-[#F6F9F7] px-2 py-0.5 font-mono text-xs font-medium text-[#1C2B26]">
                                {loc.code}
                              </span>
                            </td>
                            <td className="py-3 pr-3 text-xs text-[#5F6F68]">
                              {spot || '—'}
                            </td>
                            <td className="py-3 pr-3 text-xs text-[#5F6F68]">
                              {geo || '—'}
                            </td>
                            <td className="py-3 text-right">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => openEditLoc(loc)}
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                                Edit
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* =============================================================== */}
        {/* TAB 3: CATEGORIES                                               */}
        {/* =============================================================== */}
        <TabsContent value="categories">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4 p-5 pb-3">
              <div>
                <CardTitle>Categories</CardTitle>
                <CardDescription>
                  Asset classifications and default straight-line depreciation schedules
                </CardDescription>
              </div>
              <Button type="button" size="sm" onClick={openAddCat}>
                <Plus className="h-4 w-4" />
                Add Category
              </Button>
            </CardHeader>
            <CardContent className="p-5 pt-0">
              {categories.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#E5ECE8] bg-[#F6F9F7] px-4 py-8 text-center text-xs text-[#5F6F68]">
                  No categories configured yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-[#E5ECE8] text-xs text-[#5F6F68]">
                        <th className="pb-2.5 font-medium">Name</th>
                        <th className="pb-2.5 font-medium">Code</th>
                        <th className="pb-2.5 font-medium text-right">
                          Useful Life (Years)
                        </th>
                        <th className="pb-2.5 font-medium text-right">
                          Default Salvage
                        </th>
                        <th className="pb-2.5 font-medium text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5ECE8]">
                      {categories.map((cat) => (
                        <tr
                          key={cat.id}
                          className="transition-colors hover:bg-[#F6F9F7]/70"
                        >
                          <td className="py-3 pr-3">
                            <p className="font-semibold text-[#1C2B26]">
                              {cat.name}
                            </p>
                            {cat.description && (
                              <p className="text-xs text-[#5F6F68]">
                                {cat.description}
                              </p>
                            )}
                          </td>
                          <td className="py-3 pr-3">
                            <span className="rounded-lg bg-[#F6F9F7] px-2 py-0.5 font-mono text-xs font-medium text-[#1C2B26]">
                              {cat.code}
                            </span>
                          </td>
                          <td className="py-3 pr-3 text-right font-semibold text-[#1C2B26]">
                            {cat.useful_life_years}{' '}
                            {cat.useful_life_years === 1 ? 'year' : 'years'}
                          </td>
                          <td className="py-3 pr-3 text-right text-xs text-[#5F6F68]">
                            {cat.default_salvage_percent}%
                          </td>
                          <td className="py-3 text-right">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => openEditCat(cat)}
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              Edit
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* =============================================================== */}
        {/* TAB 4: USERS                                                    */}
        {/* =============================================================== */}
        <TabsContent value="users">
          <Card>
            <CardHeader className="flex flex-col gap-3 p-5 pb-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Users &amp; Roles</CardTitle>
                <CardDescription>
                  Update user roles, department assignments, and active status
                </CardDescription>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5F6F68]" />
                <Input
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search users..."
                  className="h-9 pl-9 text-xs"
                />
              </div>
            </CardHeader>
            <CardContent className="p-5 pt-0">
              {filteredUsers.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#E5ECE8] bg-[#F6F9F7] px-4 py-8 text-center text-xs text-[#5F6F68]">
                  No matching users found.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-[#E5ECE8] text-xs text-[#5F6F68]">
                        <th className="pb-2.5 font-medium">User</th>
                        <th className="pb-2.5 font-medium">Role</th>
                        <th className="pb-2.5 font-medium">Department</th>
                        <th className="pb-2.5 font-medium">Status</th>
                        <th className="pb-2.5 font-medium text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5ECE8]">
                      {filteredUsers.map((u) => {
                        const isSelf = u.id === currentUserId;
                        return (
                          <tr
                            key={u.id}
                            className="transition-colors hover:bg-[#F6F9F7]/70"
                          >
                            <td className="py-3 pr-3">
                              <div className="flex items-center gap-2">
                                <p className="font-semibold text-[#1C2B26]">
                                  {u.full_name}
                                </p>
                                {isSelf && (
                                  <span className="rounded-full bg-[#E3F6EE] px-2 py-0.5 text-[10px] font-semibold text-[#087F5B]">
                                    You
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-[#5F6F68]">
                                {u.email}
                                {u.job_title ? ` · ${u.job_title}` : ''}
                              </p>
                            </td>
                            <td className="py-3 pr-3">
                              <span
                                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                  ROLE_BADGE_STYLE[u.role] ??
                                  ROLE_BADGE_STYLE.employee
                                }`}
                              >
                                {getRoleLabel(u.role)}
                              </span>
                            </td>
                            <td className="py-3 pr-3 text-xs text-[#5F6F68]">
                              {u.department_id
                                ? deptNameById.get(u.department_id) ?? 'Assigned'
                                : 'Unassigned'}
                            </td>
                            <td className="py-3 pr-3">
                              <span
                                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                  u.is_active
                                    ? 'bg-[#E3F6EE] text-[#087F5B]'
                                    : 'bg-[#FFE9DE] text-[#B23A0E]'
                                }`}
                              >
                                {u.is_active ? 'Active' : 'Inactive'}
                              </span>
                            </td>
                            <td className="py-3 text-right">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => openEditUser(u)}
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                                Edit
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* ================================================================= */}
      {/* DIALOG: ADD / EDIT DEPARTMENT                                     */}
      {/* ================================================================= */}
      <Dialog open={deptModalOpen} onOpenChange={setDeptModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingDept ? 'Edit Department' : 'Add Department'}
            </DialogTitle>
            <DialogDescription>
              Configure department code, annual hardware budget, and manager.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveDept} className="space-y-3.5">
            {deptError && (
              <div className="flex items-start gap-2 rounded-xl border border-[#B23A0E]/30 bg-[#FFE9DE] px-3 py-2 text-xs text-[#B23A0E]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{deptError}</span>
              </div>
            )}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="dept-name">Department Name *</Label>
                <Input
                  id="dept-name"
                  value={deptName}
                  onChange={(e) => setDeptName(e.target.value)}
                  placeholder="e.g. Engineering"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="dept-code">Code *</Label>
                <Input
                  id="dept-code"
                  value={deptCode}
                  onChange={(e) => setDeptCode(e.target.value.toUpperCase())}
                  placeholder="e.g. ENG"
                  required
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="dept-budget">Budget (INR)</Label>
                <Input
                  id="dept-budget"
                  type="number"
                  min={0}
                  step="1000"
                  value={deptBudget}
                  onChange={(e) => setDeptBudget(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="dept-manager">Manager</Label>
                <Select
                  id="dept-manager"
                  value={deptManagerId}
                  onChange={(e) => setDeptManagerId(e.target.value)}
                >
                  <option value="">Unassigned</option>
                  {users
                    .filter((u) => u.is_active)
                    .map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.full_name} ({getRoleLabel(u.role)})
                      </option>
                    ))}
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dept-desc">Description</Label>
              <Textarea
                id="dept-desc"
                value={deptDescription}
                onChange={(e) => setDeptDescription(e.target.value)}
                placeholder="Optional notes about this department"
                rows={2}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDeptModalOpen(false)}
                disabled={deptSaving}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={deptSaving}>
                {deptSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                {editingDept ? 'Save Changes' : 'Create Department'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ================================================================= */}
      {/* DIALOG: ADD / EDIT LOCATION                                       */}
      {/* ================================================================= */}
      <Dialog open={locModalOpen} onOpenChange={setLocModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingLoc ? 'Edit Location' : 'Add Location'}
            </DialogTitle>
            <DialogDescription>
              Define an office, floor, or storage room for asset tracking.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveLoc} className="space-y-3.5">
            {locError && (
              <div className="flex items-start gap-2 rounded-xl border border-[#B23A0E]/30 bg-[#FFE9DE] px-3 py-2 text-xs text-[#B23A0E]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{locError}</span>
              </div>
            )}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="loc-name">Location Name *</Label>
                <Input
                  id="loc-name"
                  value={locName}
                  onChange={(e) => setLocName(e.target.value)}
                  placeholder="e.g. Bengaluru HQ"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="loc-code">Code *</Label>
                <Input
                  id="loc-code"
                  value={locCode}
                  onChange={(e) => setLocCode(e.target.value.toUpperCase())}
                  placeholder="e.g. BLR-HQ"
                  required
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="loc-building">Building</Label>
                <Input
                  id="loc-building"
                  value={locBuilding}
                  onChange={(e) => setLocBuilding(e.target.value)}
                  placeholder="Tower A"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="loc-floor">Floor</Label>
                <Input
                  id="loc-floor"
                  value={locFloor}
                  onChange={(e) => setLocFloor(e.target.value)}
                  placeholder="3rd Floor"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="loc-room">Room</Label>
                <Input
                  id="loc-room"
                  value={locRoom}
                  onChange={(e) => setLocRoom(e.target.value)}
                  placeholder="IT Store"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="loc-city">City</Label>
                <Input
                  id="loc-city"
                  value={locCity}
                  onChange={(e) => setLocCity(e.target.value)}
                  placeholder="Bengaluru"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="loc-state">State</Label>
                <Input
                  id="loc-state"
                  value={locState}
                  onChange={(e) => setLocState(e.target.value)}
                  placeholder="Karnataka"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="loc-country">Country</Label>
                <Input
                  id="loc-country"
                  value={locCountry}
                  onChange={(e) => setLocCountry(e.target.value)}
                  placeholder="India"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="loc-address">Street Address</Label>
              <Input
                id="loc-address"
                value={locAddress}
                onChange={(e) => setLocAddress(e.target.value)}
                placeholder="Optional street address"
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setLocModalOpen(false)}
                disabled={locSaving}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={locSaving}>
                {locSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                {editingLoc ? 'Save Changes' : 'Create Location'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ================================================================= */}
      {/* DIALOG: ADD / EDIT CATEGORY                                       */}
      {/* ================================================================= */}
      <Dialog open={catModalOpen} onOpenChange={setCatModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingCat ? 'Edit Category' : 'Add Category'}
            </DialogTitle>
            <DialogDescription>
              Set category code, useful life in years, and default salvage value.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveCat} className="space-y-3.5">
            {catError && (
              <div className="flex items-start gap-2 rounded-xl border border-[#B23A0E]/30 bg-[#FFE9DE] px-3 py-2 text-xs text-[#B23A0E]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{catError}</span>
              </div>
            )}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="cat-name">Category Name *</Label>
                <Input
                  id="cat-name"
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="e.g. Laptops"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cat-code">Code *</Label>
                <Input
                  id="cat-code"
                  value={catCode}
                  onChange={(e) => setCatCode(e.target.value.toUpperCase())}
                  placeholder="e.g. LAP"
                  required
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="cat-life">Useful Life (Years) *</Label>
                <Input
                  id="cat-life"
                  type="number"
                  min={1}
                  max={50}
                  step={1}
                  value={catUsefulLife}
                  onChange={(e) => setCatUsefulLife(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cat-salvage">Default Salvage (%)</Label>
                <Input
                  id="cat-salvage"
                  type="number"
                  min={0}
                  max={100}
                  step="0.5"
                  value={catSalvagePct}
                  onChange={(e) => setCatSalvagePct(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cat-desc">Description</Label>
              <Textarea
                id="cat-desc"
                value={catDescription}
                onChange={(e) => setCatDescription(e.target.value)}
                placeholder="Optional description of equipment in this category"
                rows={2}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCatModalOpen(false)}
                disabled={catSaving}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={catSaving}>
                {catSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                {editingCat ? 'Save Changes' : 'Create Category'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ================================================================= */}
      {/* DIALOG: EDIT USER                                                 */}
      {/* ================================================================= */}
      <Dialog open={userModalOpen} onOpenChange={setUserModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit User Access</DialogTitle>
            <DialogDescription>
              {editingUser
                ? `${editingUser.full_name} (${editingUser.email})`
                : 'Update role, department, and active status.'}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveUser} className="space-y-3.5">
            {userError && (
              <div className="flex items-start gap-2 rounded-xl border border-[#B23A0E]/30 bg-[#FFE9DE] px-3 py-2 text-xs text-[#B23A0E]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{userError}</span>
              </div>
            )}

            {isEditingSelf && (
              <div className="flex items-start gap-2 rounded-xl border border-[#F5C24B]/50 bg-[#FFF6DC] px-3 py-2 text-xs text-[#8A5A00]">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  You are editing your own profile. Admins cannot remove their own admin role or deactivate themselves.
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="user-role">Role</Label>
                <Select
                  id="user-role"
                  value={userRole}
                  onChange={(e) => setUserRole(e.target.value as UserRole)}
                  disabled={isEditingSelf}
                >
                  <option value="admin">Admin</option>
                  <option value="manager">Manager</option>
                  <option value="technician">Technician</option>
                  <option value="employee">Employee</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="user-active">Account Status</Label>
                <Select
                  id="user-active"
                  value={userIsActive}
                  onChange={(e) =>
                    setUserIsActive(e.target.value as 'active' | 'inactive')
                  }
                  disabled={isEditingSelf}
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="user-dept">Department</Label>
                <Select
                  id="user-dept"
                  value={userDeptId}
                  onChange={(e) => setUserDeptId(e.target.value)}
                >
                  <option value="">Unassigned</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.code})
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="user-title">Job Title</Label>
                <Input
                  id="user-title"
                  value={userJobTitle}
                  onChange={(e) => setUserJobTitle(e.target.value)}
                  placeholder="e.g. Senior Engineer"
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setUserModalOpen(false)}
                disabled={userSaving}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={userSaving}>
                {userSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                Save User
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
