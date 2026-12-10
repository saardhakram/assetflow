'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  CheckCircle2,
  Loader2,
  Search,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { UserRole } from '@/lib/auth';
import {
  ASSET_CONDITIONS,
  type AssetCondition,
  type EmployeeOption,
} from '@/lib/assets-data';
import { Button } from '@/components/ui/button';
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
import { Textarea } from '@/components/ui/textarea';

export interface ModalAssetSummary {
  id: string;
  asset_tag: string;
  name: string;
  condition: string;
  department_id: string | null;
  current_assignee_id: string | null;
  assignee_name: string | null;
}

interface AssignAssetModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  asset: ModalAssetSummary | null;
  employees: EmployeeOption[];
  userRole: UserRole;
  userDepartmentId: string | null;
  onSuccess: () => void;
}

export function AssignAssetModal({
  open,
  onOpenChange,
  asset,
  employees,
  userRole,
  userDepartmentId,
  onSuccess,
}: AssignAssetModalProps) {
  const [employeeSearch, setEmployeeSearch] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [expectedReturn, setExpectedReturn] = useState('');
  const [condition, setCondition] = useState<AssetCondition>('good');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const eligibleEmployees = useMemo(() => {
    const query = employeeSearch.trim().toLowerCase();
    return employees.filter((emp) => {
      if (!emp.is_active) return false;
      if (userRole === 'manager' && userDepartmentId) {
        if (emp.department_id !== userDepartmentId) return false;
      }
      if (!query) return true;
      return (
        emp.full_name.toLowerCase().includes(query) ||
        emp.email.toLowerCase().includes(query) ||
        (emp.department_name ?? '').toLowerCase().includes(query)
      );
    });
  }, [employees, employeeSearch, userRole, userDepartmentId]);

  useEffect(() => {
    if (open && asset) {
      setEmployeeSearch('');
      setEmployeeId('');
      setExpectedReturn('');
      setCondition((asset.condition as AssetCondition) || 'good');
      setNotes('');
      setError(null);
    }
  }, [open, asset]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!asset) return;
    if (!employeeId) {
      setError('Please select an employee to assign this asset to.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const supabase = createClient();
      const { error: rpcError } = await supabase.rpc('assign_asset', {
        asset_id: asset.id,
        employee_id: employeeId,
        expected_return: expectedReturn || undefined,
        condition,
        notes: notes.trim() || undefined,
      });

      if (rpcError) {
        setError(rpcError.message);
        setSubmitting(false);
        return;
      }

      onOpenChange(false);
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to assign asset.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E3F6EE] text-[#087F5B]">
              <UserPlus className="h-4 w-4" />
            </span>
            <div>
              <DialogTitle>Assign asset</DialogTitle>
              <DialogDescription>
                {asset ? `${asset.asset_tag} · ${asset.name}` : 'Check out asset to an employee'}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="assign-emp-search">Find employee</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5F6F68]" />
              <Input
                id="assign-emp-search"
                value={employeeSearch}
                onChange={(e) => setEmployeeSearch(e.target.value)}
                placeholder="Filter by name, email, or department..."
                className="pl-9"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="assign-emp-select">
              Employee <span className="text-[#B23A0E]">*</span>
            </Label>
            <Select
              id="assign-emp-select"
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              required
            >
              <option value="">
                {eligibleEmployees.length === 0
                  ? 'No matching active employees'
                  : 'Select employee...'}
              </option>
              {eligibleEmployees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.full_name}
                  {emp.department_name ? ` (${emp.department_name})` : ''} — {emp.email}
                </option>
              ))}
            </Select>
            {userRole === 'manager' && (
              <p className="text-[11px] text-[#5F6F68]">
                Showing active employees in your department.
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="assign-expected-return">Expected return date</Label>
              <Input
                id="assign-expected-return"
                type="date"
                value={expectedReturn}
                onChange={(e) => setExpectedReturn(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="assign-condition">Condition on assign</Label>
              <Select
                id="assign-condition"
                value={condition}
                onChange={(e) => setCondition(e.target.value as AssetCondition)}
              >
                {ASSET_CONDITIONS.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="assign-notes">Handover notes</Label>
            <Textarea
              id="assign-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Accessories included, charger, carrying case, or handover remarks..."
              rows={3}
            />
          </div>

          {error && (
            <div className="rounded-xl border border-[#F2805A]/40 bg-[#FFE9DE] px-3.5 py-2.5 text-xs font-medium text-[#B23A0E]">
              {error}
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting || !employeeId}>
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Assign asset
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface CheckInAssetModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  asset: ModalAssetSummary | null;
  onSuccess: () => void;
}

export function CheckInAssetModal({
  open,
  onOpenChange,
  asset,
  onSuccess,
}: CheckInAssetModalProps) {
  const [condition, setCondition] = useState<AssetCondition>('good');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open && asset) {
      setCondition((asset.condition as AssetCondition) || 'good');
      setNotes('');
      setError(null);
    }
  }, [open, asset]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!asset) return;

    setSubmitting(true);
    setError(null);

    try {
      const supabase = createClient();
      const { error: rpcError } = await supabase.rpc('return_asset', {
        asset_id: asset.id,
        condition,
        notes: notes.trim() || undefined,
      });

      if (rpcError) {
        setError(rpcError.message);
        setSubmitting(false);
        return;
      }

      onOpenChange(false);
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to check in asset.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[460px]">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E0F1FF] text-[#1F5A94]">
              <CheckCircle2 className="h-4 w-4" />
            </span>
            <div>
              <DialogTitle>Check in asset</DialogTitle>
              <DialogDescription>
                {asset ? `${asset.asset_tag} · ${asset.name}` : 'Record return to stock'}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {asset?.assignee_name && (
            <div className="flex items-center gap-3 rounded-xl border border-[#E5ECE8] bg-[#F6F9F7] px-3.5 py-2.5">
              <UserCheck className="h-4 w-4 shrink-0 text-[#087F5B]" />
              <div className="min-w-0 text-xs">
                <span className="text-[#5F6F68]">Returning from </span>
                <span className="font-semibold text-[#1C2B26]">
                  {asset.assignee_name}
                </span>
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="checkin-condition">Condition on return</Label>
            <Select
              id="checkin-condition"
              value={condition}
              onChange={(e) => setCondition(e.target.value as AssetCondition)}
            >
              {ASSET_CONDITIONS.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="checkin-notes">Return inspection notes</Label>
            <Textarea
              id="checkin-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Note any wear, missing accessories, or inspection comments..."
              rows={3}
            />
          </div>

          {error && (
            <div className="rounded-xl border border-[#F2805A]/40 bg-[#FFE9DE] px-3.5 py-2.5 text-xs font-medium text-[#B23A0E]">
              {error}
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Confirm check in
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface TransferAssetModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  asset: ModalAssetSummary | null;
  employees: EmployeeOption[];
  userRole: UserRole;
  userDepartmentId: string | null;
  onSuccess: () => void;
}

export function TransferAssetModal({
  open,
  onOpenChange,
  asset,
  employees,
  userRole,
  userDepartmentId,
  onSuccess,
}: TransferAssetModalProps) {
  const [employeeSearch, setEmployeeSearch] = useState('');
  const [newEmployeeId, setNewEmployeeId] = useState('');
  const [expectedReturn, setExpectedReturn] = useState('');
  const [condition, setCondition] = useState<AssetCondition>('good');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const eligibleEmployees = useMemo(() => {
    const query = employeeSearch.trim().toLowerCase();
    return employees.filter((emp) => {
      if (!emp.is_active) return false;
      if (asset?.current_assignee_id && emp.id === asset.current_assignee_id) {
        return false;
      }
      if (userRole === 'manager' && userDepartmentId) {
        if (emp.department_id !== userDepartmentId) return false;
      }
      if (!query) return true;
      return (
        emp.full_name.toLowerCase().includes(query) ||
        emp.email.toLowerCase().includes(query) ||
        (emp.department_name ?? '').toLowerCase().includes(query)
      );
    });
  }, [employees, employeeSearch, asset, userRole, userDepartmentId]);

  useEffect(() => {
    if (open && asset) {
      setEmployeeSearch('');
      setNewEmployeeId('');
      setExpectedReturn('');
      setCondition((asset.condition as AssetCondition) || 'good');
      setNotes('');
      setError(null);
    }
  }, [open, asset]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!asset) return;
    if (!newEmployeeId) {
      setError('Please select a new employee to transfer this asset to.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const supabase = createClient();
      const { error: rpcError } = await supabase.rpc('transfer_asset', {
        asset_id: asset.id,
        new_employee_id: newEmployeeId,
        expected_return: expectedReturn || undefined,
        condition,
        notes: notes.trim() || undefined,
      });

      if (rpcError) {
        setError(rpcError.message);
        setSubmitting(false);
        return;
      }

      onOpenChange(false);
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to transfer asset.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFF6DC] text-[#8A5A00]">
              <ArrowLeftRight className="h-4 w-4" />
            </span>
            <div>
              <DialogTitle>Transfer asset</DialogTitle>
              <DialogDescription>
                {asset ? `${asset.asset_tag} · ${asset.name}` : 'Reassign asset to another employee'}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="rounded-xl border border-[#E5ECE8] bg-[#F6F9F7] px-3.5 py-2.5 text-xs">
            <span className="text-[#5F6F68]">Current holder: </span>
            <span className="font-semibold text-[#1C2B26]">
              {asset?.assignee_name ?? 'Assigned employee'}
            </span>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="transfer-emp-search">Find new recipient</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5F6F68]" />
              <Input
                id="transfer-emp-search"
                value={employeeSearch}
                onChange={(e) => setEmployeeSearch(e.target.value)}
                placeholder="Filter by name, email, or department..."
                className="pl-9"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="transfer-emp-select">
              Transfer to <span className="text-[#B23A0E]">*</span>
            </Label>
            <Select
              id="transfer-emp-select"
              value={newEmployeeId}
              onChange={(e) => setNewEmployeeId(e.target.value)}
              required
            >
              <option value="">
                {eligibleEmployees.length === 0
                  ? 'No matching active employees'
                  : 'Select new holder...'}
              </option>
              {eligibleEmployees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.full_name}
                  {emp.department_name ? ` (${emp.department_name})` : ''} — {emp.email}
                </option>
              ))}
            </Select>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="transfer-expected-return">Expected return date</Label>
              <Input
                id="transfer-expected-return"
                type="date"
                value={expectedReturn}
                onChange={(e) => setExpectedReturn(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="transfer-condition">Condition at transfer</Label>
              <Select
                id="transfer-condition"
                value={condition}
                onChange={(e) => setCondition(e.target.value as AssetCondition)}
              >
                {ASSET_CONDITIONS.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="transfer-notes">Transfer reason / notes</Label>
            <Textarea
              id="transfer-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Role transition, project reassignment, or handover notes..."
              rows={3}
            />
          </div>

          {error && (
            <div className="rounded-xl border border-[#F2805A]/40 bg-[#FFE9DE] px-3.5 py-2.5 text-xs font-medium text-[#B23A0E]">
              {error}
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting || !newEmployeeId}>
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Confirm transfer
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
