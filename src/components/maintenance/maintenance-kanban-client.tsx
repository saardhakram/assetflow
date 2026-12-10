'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  Clock,
  GripVertical,
  IndianRupee,
  Loader2,
  Plus,
  Radio,
  Search,
  UserCheck,
  Wrench,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { Database } from '@/types/database';
import type { UserRole } from '@/lib/auth';
import { cn, formatINR } from '@/lib/utils';
import { RelativeTime } from '@/components/ui/relative-time';
import {
  PRIORITY_STYLES,
  PROBLEM_TYPE_CHIPS,
  uploadTicketPhoto,
  type TicketPriority,
  type TicketStatus,
} from '@/lib/workflows-data';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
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
import {
  TicketDrawer,
  type MaintenanceTicketItem,
  type TechnicianOption,
} from '@/components/maintenance/ticket-drawer';

export type KanbanColumnId = 'reported' | 'assigned' | 'in_progress' | 'resolved';

interface AssetOption {
  id: string;
  asset_tag: string;
  name: string;
}

interface MaintenanceKanbanClientProps {
  initialTickets: MaintenanceTicketItem[];
  technicians: TechnicianOption[];
  assets: AssetOption[];
  userRole: UserRole;
  userId: string;
}

const COLUMNS: {
  id: KanbanColumnId;
  title: string;
  subtitle: string;
  badgeClass: string;
  dotClass: string;
}[] = [
  {
    id: 'reported',
    title: 'Reported / Open',
    subtitle: 'Needs triage & assignment',
    badgeClass: 'bg-[#FFE9DE] text-[#B23A0E]',
    dotClass: 'bg-[#F2805A]',
  },
  {
    id: 'assigned',
    title: 'Assigned',
    subtitle: 'Queued with technician',
    badgeClass: 'bg-[#E0F1FF] text-[#1F5A94]',
    dotClass: 'bg-[#5AA9F5]',
  },
  {
    id: 'in_progress',
    title: 'In Progress',
    subtitle: 'Active repair or waiting parts',
    badgeClass: 'bg-[#FFF6DC] text-[#8A5A00]',
    dotClass: 'bg-[#F5C24B]',
  },
  {
    id: 'resolved',
    title: 'Resolved',
    subtitle: 'Completed & verified',
    badgeClass: 'bg-[#E3F6EE] text-[#087F5B]',
    dotClass: 'bg-[#34C79A]',
  },
];

function getTicketColumn(ticket: MaintenanceTicketItem): KanbanColumnId {
  if (ticket.status === 'resolved' || ticket.status === 'closed') {
    return 'resolved';
  }
  if (ticket.status === 'in_progress' || ticket.status === 'waiting_parts') {
    return 'in_progress';
  }
  if (ticket.assigned_to) {
    return 'assigned';
  }
  return 'reported';
}

export function MaintenanceKanbanClient({
  initialTickets,
  technicians,
  assets,
  userRole,
  userId,
}: MaintenanceKanbanClientProps) {
  const [tickets, setTickets] = useState<MaintenanceTicketItem[]>(initialTickets);
  const [searchQuery, setSearchQuery] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [mobileColumn, setMobileColumn] = useState<KanbanColumnId | 'all'>('all');
  const [draggedTicketId, setDraggedTicketId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<KanbanColumnId | null>(null);
  const [selectedTicket, setSelectedTicket] =
    useState<MaintenanceTicketItem | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [movingId, setMovingId] = useState<string | null>(null);
  const [realtimeLive, setRealtimeLive] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // New Ticket modal state
  const [newOpen, setNewOpen] = useState(false);
  const [newAssetId, setNewAssetId] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newIssueType, setNewIssueType] = useState<string>(PROBLEM_TYPE_CHIPS[0]);
  const [newPriority, setNewPriority] = useState<TicketPriority>('medium');
  const [newDescription, setNewDescription] = useState('');
  const [newPhotoUrl, setNewPhotoUrl] = useState<string | null>(null);
  const [uploadingNewPhoto, setUploadingNewPhoto] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const canMoveTickets =
    userRole === 'admin' || userRole === 'manager' || userRole === 'technician';

  const fetchTickets = useCallback(async () => {
    const supabase = createClient();
    const { data, error } = await supabase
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
      .order('opened_at', { ascending: false });

    if (error || !data) return;

    const mapped: MaintenanceTicketItem[] = data.map((row) => {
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

    setTickets(mapped);
    setSelectedTicket((prev) =>
      prev ? mapped.find((t) => t.id === prev.id) ?? prev : null
    );
  }, []);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel('maintenance-tickets-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'maintenance_tickets' },
        () => {
          void fetchTickets();
        }
      )
      .subscribe((status) => {
        setRealtimeLive(status === 'SUBSCRIBED');
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [fetchTickets]);

  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tickets.filter((t) => {
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) {
        return false;
      }
      if (!q) return true;
      return (
        t.ticket_number.toLowerCase().includes(q) ||
        t.title.toLowerCase().includes(q) ||
        t.asset_tag.toLowerCase().includes(q) ||
        t.asset_name.toLowerCase().includes(q) ||
        (t.assignee_name ?? '').toLowerCase().includes(q)
      );
    });
  }, [tickets, searchQuery, priorityFilter]);

  const groupedTickets = useMemo(() => {
    const map: Record<KanbanColumnId, MaintenanceTicketItem[]> = {
      reported: [],
      assigned: [],
      in_progress: [],
      resolved: [],
    };
    for (const ticket of filteredTickets) {
      map[getTicketColumn(ticket)].push(ticket);
    }
    return map;
  }, [filteredTickets]);

  const totalSpend = useMemo(
    () =>
      tickets.reduce(
        (sum, t) => sum + Number(t.actual_cost ?? t.estimated_cost ?? 0),
        0
      ),
    [tickets]
  );

  const moveTicketToColumn = async (
    ticket: MaintenanceTicketItem,
    targetCol: KanbanColumnId
  ) => {
    if (!canMoveTickets) return;
    const currentCol = getTicketColumn(ticket);
    if (currentCol === targetCol) return;

    // If moving to Assigned without an assignee, open drawer for admin/manager
    if (
      targetCol === 'assigned' &&
      !ticket.assigned_to &&
      (userRole === 'admin' || userRole === 'manager')
    ) {
      setSelectedTicket(ticket);
      setDrawerOpen(true);
      return;
    }

    setActionError(null);
    setMovingId(ticket.id);

    const payload: Database['public']['Tables']['maintenance_tickets']['Update'] = {};
    if (targetCol === 'reported') {
      payload.status = 'open';
      if (userRole === 'admin' || userRole === 'manager') {
        payload.assigned_to = null;
      }
    } else if (targetCol === 'assigned') {
      payload.status = 'open';
      if (!ticket.assigned_to && userRole === 'technician') {
        payload.assigned_to = userId;
      }
    } else if (targetCol === 'in_progress') {
      payload.status = 'in_progress';
    } else if (targetCol === 'resolved') {
      payload.status = 'resolved';
    }

    const supabase = createClient();
    const { error } = await supabase
      .from('maintenance_tickets')
      .update(payload)
      .eq('id', ticket.id);

    setMovingId(null);

    if (error) {
      setActionError(error.message);
      return;
    }

    await fetchTickets();
  };

  const handleAssignToMe = async (ticket: MaintenanceTicketItem) => {
    if (!canMoveTickets || ticket.assigned_to) return;
    setActionError(null);
    setMovingId(ticket.id);

    const supabase = createClient();
    const { error } = await supabase
      .from('maintenance_tickets')
      .update({ assigned_to: userId })
      .eq('id', ticket.id);

    setMovingId(null);

    if (error) {
      setActionError(error.message);
      return;
    }

    await fetchTickets();
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAssetId || !newTitle.trim() || !newDescription.trim()) {
      setCreateError('Please select an asset and provide a title and description.');
      return;
    }

    setCreating(true);
    setCreateError(null);

    const supabase = createClient();
    const { error } = await supabase.from('maintenance_tickets').insert({
      asset_id: newAssetId,
      reported_by: userId,
      title: newTitle.trim(),
      description: newDescription.trim(),
      issue_type: newIssueType,
      priority: newPriority,
      photo_url: newPhotoUrl,
    });

    setCreating(false);

    if (error) {
      setCreateError(error.message);
      return;
    }

    setNewOpen(false);
    setNewTitle('');
    setNewDescription('');
    setNewPhotoUrl(null);
    await fetchTickets();
  };

  const handleNewPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingNewPhoto(true);
    setCreateError(null);
    try {
      const url = await uploadTicketPhoto(file, 'new-tickets');
      setNewPhotoUrl(url);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Photo upload failed');
    } finally {
      setUploadingNewPhoto(false);
    }
  };

  const openTicketDrawer = (ticket: MaintenanceTicketItem) => {
    setSelectedTicket(ticket);
    setDrawerOpen(true);
  };

  const visibleColumns =
    mobileColumn === 'all'
      ? COLUMNS
      : COLUMNS.filter((c) => c.id === mobileColumn);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-[#1C2B26]">
              Maintenance Workbench
            </h1>
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                realtimeLive
                  ? 'bg-[#E3F6EE] text-[#087F5B]'
                  : 'bg-[#EEF1F0] text-[#5F6F68]'
              )}
            >
              <Radio className="h-3 w-3" />
              {realtimeLive ? 'Live' : 'Connecting'}
            </span>
          </div>
          <p className="mt-0.5 text-sm text-[#5F6F68]">
            Drag cards or use quick actions to move tickets across repair stages
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            onClick={() => {
              setCreateError(null);
              setNewOpen(true);
            }}
            className="w-full sm:w-auto"
          >
            <Plus className="mr-1.5 h-4 w-4" />
            New Ticket
          </Button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card>
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-medium text-[#5F6F68]">Open / Assigned</p>
              <p className="mt-1 text-xl font-bold text-[#1C2B26]">
                {groupedTickets.reported.length + groupedTickets.assigned.length}
              </p>
            </div>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E0F1FF] text-[#1F5A94]">
              <Clock className="h-4 w-4" />
            </span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-medium text-[#5F6F68]">In Progress</p>
              <p className="mt-1 text-xl font-bold text-[#1C2B26]">
                {groupedTickets.in_progress.length}
              </p>
            </div>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFF6DC] text-[#8A5A00]">
              <Wrench className="h-4 w-4" />
            </span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-medium text-[#5F6F68]">Resolved</p>
              <p className="mt-1 text-xl font-bold text-[#1C2B26]">
                {groupedTickets.resolved.length}
              </p>
            </div>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E3F6EE] text-[#087F5B]">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-medium text-[#5F6F68]">Repair Spend</p>
              <p className="mt-1 text-xl font-bold text-[#1C2B26]">
                {formatINR(totalSpend)}
              </p>
            </div>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFE9DE] text-[#B23A0E]">
              <IndianRupee className="h-4 w-4" />
            </span>
          </CardContent>
        </Card>
      </div>

      {/* Filters & Mobile Column Tabs */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E5ECE8] bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5F6F68]" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search ticket #, asset tag, title, or technician..."
            className="pl-9"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="w-full sm:w-40"
            aria-label="Filter by priority"
          >
            <option value="all">All Priorities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </Select>
        </div>
      </div>

      {/* Mobile / Tablet Column Quick Filter */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 xl:hidden">
        <button
          type="button"
          onClick={() => setMobileColumn('all')}
          className={cn(
            'shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors',
            mobileColumn === 'all'
              ? 'bg-[#087F5B] text-white'
              : 'border border-[#E5ECE8] bg-white text-[#5F6F68]'
          )}
        >
          All ({filteredTickets.length})
        </button>
        {COLUMNS.map((col) => (
          <button
            key={col.id}
            type="button"
            onClick={() => setMobileColumn(col.id)}
            className={cn(
              'shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors',
              mobileColumn === col.id
                ? 'bg-[#087F5B] text-white'
                : 'border border-[#E5ECE8] bg-white text-[#5F6F68]'
            )}
          >
            {col.title} ({groupedTickets[col.id].length})
          </button>
        ))}
      </div>

      {actionError && (
        <div className="rounded-xl border border-[#FFE9DE] bg-[#FFE9DE]/70 px-4 py-2.5 text-xs font-medium text-[#B23A0E]">
          {actionError}
        </div>
      )}

      {/* Kanban Board */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {visibleColumns.map((col, colIndex) => {
          const colTickets = groupedTickets[col.id];
          const isDropTarget = dragOverColumn === col.id;
          const fullColIndex = COLUMNS.findIndex((c) => c.id === col.id);
          const prevCol = fullColIndex > 0 ? COLUMNS[fullColIndex - 1] : null;
          const nextCol =
            fullColIndex < COLUMNS.length - 1 ? COLUMNS[fullColIndex + 1] : null;

          return (
            <section
              key={col.id}
              onDragOver={(e) => {
                if (!canMoveTickets) return;
                e.preventDefault();
                if (dragOverColumn !== col.id) {
                  setDragOverColumn(col.id);
                }
              }}
              onDragLeave={() => {
                if (dragOverColumn === col.id) {
                  setDragOverColumn(null);
                }
              }}
              onDrop={(e) => {
                e.preventDefault();
                setDragOverColumn(null);
                if (!draggedTicketId) return;
                const found = tickets.find((t) => t.id === draggedTicketId);
                setDraggedTicketId(null);
                if (found) {
                  void moveTicketToColumn(found, col.id);
                }
              }}
              className={cn(
                'flex min-h-[340px] flex-col rounded-2xl border border-[#E5ECE8] bg-white/80 p-3 transition-colors',
                isDropTarget && 'border-[#34C79A] bg-[#E3F6EE]/40 ring-2 ring-[#34C79A]/30'
              )}
              data-col-index={colIndex}
            >
              {/* Column Header */}
              <div className="mb-3 flex items-center justify-between gap-2 px-1">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`h-2 w-2 rounded-full ${col.dotClass}`} />
                    <h2 className="truncate text-sm font-bold text-[#1C2B26]">
                      {col.title}
                    </h2>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-[#5F6F68]">
                    {col.subtitle}
                  </p>
                </div>
                <span
                  className={cn(
                    'rounded-full px-2.5 py-0.5 text-xs font-bold',
                    col.badgeClass
                  )}
                >
                  {colTickets.length}
                </span>
              </div>

              {/* Column Cards */}
              <div className="flex-1 space-y-2.5">
                {colTickets.length === 0 ? (
                  <div className="flex h-28 items-center justify-center rounded-xl border border-dashed border-[#E5ECE8] bg-[#F6F9F7]/50 px-3 text-center text-xs text-[#5F6F68]">
                    No tickets in {col.title.toLowerCase()}
                  </div>
                ) : (
                  colTickets.map((ticket) => {
                    const prio =
                      PRIORITY_STYLES[ticket.priority] ?? PRIORITY_STYLES.medium;
                    const cost = ticket.actual_cost ?? ticket.estimated_cost;
                    const isMoving = movingId === ticket.id;

                    return (
                      <div
                        key={ticket.id}
                        draggable={canMoveTickets}
                        onDragStart={() => setDraggedTicketId(ticket.id)}
                        onDragEnd={() => {
                          setDraggedTicketId(null);
                          setDragOverColumn(null);
                        }}
                        className={cn(
                          'group rounded-xl border border-[#E5ECE8] bg-white p-3.5 shadow-[0_1px_2px_rgba(28,43,38,0.03)] transition-all hover:border-[#34C79A]',
                          draggedTicketId === ticket.id && 'opacity-50'
                        )}
                      >
                        {/* Top row */}
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {canMoveTickets && (
                              <GripVertical className="h-3.5 w-3.5 shrink-0 cursor-grab text-[#5F6F68]/60" />
                            )}
                            <span className="font-mono text-[11px] font-semibold text-[#5F6F68]">
                              {ticket.ticket_number}
                            </span>
                            <span
                              className={cn(
                                'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold',
                                prio.className
                              )}
                            >
                              {prio.label}
                            </span>
                            {ticket.status === 'waiting_parts' && (
                              <span className="rounded-full bg-[#FFE9DE] px-2 py-0.5 text-[10px] font-semibold text-[#B23A0E]">
                                Waiting parts
                              </span>
                            )}
                          </div>
                          {ticket.photo_url && (
                            <span
                              className="rounded-md bg-[#F6F9F7] p-1 text-[#087F5B]"
                              title="Has photo attachment"
                            >
                              <Camera className="h-3 w-3" />
                            </span>
                          )}
                        </div>

                        {/* Clickable Title & Asset */}
                        <button
                          type="button"
                          onClick={() => openTicketDrawer(ticket)}
                          className="mt-2 block w-full text-left"
                        >
                          <p className="line-clamp-2 text-sm font-semibold text-[#1C2B26] group-hover:text-[#087F5B]">
                            {ticket.title}
                          </p>
                          <p className="mt-1 truncate text-xs text-[#5F6F68]">
                            {ticket.asset_tag} · {ticket.asset_name}
                          </p>
                        </button>

                        {/* Meta row */}
                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5F6F68]">
                          <span className="inline-flex items-center gap-1 truncate">
                            <UserCheck className="h-3 w-3 shrink-0 text-[#087F5B]" />
                            {ticket.assignee_name ?? 'Unassigned'}
                          </span>
                          <div className="flex items-center gap-2">
                            {cost !== null && cost !== undefined && (
                              <span className="font-semibold text-[#1C2B26]">
                                {formatINR(cost)}
                              </span>
                            )}
                            <RelativeTime date={ticket.opened_at} />
                          </div>
                        </div>

                        {/* Quick Move Buttons */}
                        {canMoveTickets && (
                          <div className="mt-3 flex items-center justify-between gap-1.5 border-t border-[#E5ECE8]/70 pt-2.5">
                            {prevCol ? (
                              <button
                                type="button"
                                disabled={isMoving}
                                onClick={() =>
                                  void moveTicketToColumn(ticket, prevCol.id)
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-[#E5ECE8] bg-[#F6F9F7] px-2 py-1 text-[11px] font-medium text-[#5F6F68] hover:bg-[#E3F6EE] hover:text-[#087F5B] disabled:opacity-50"
                                title={`Move to ${prevCol.title}`}
                              >
                                <ArrowLeft className="h-3 w-3" />
                                <span className="hidden sm:inline">Back</span>
                              </button>
                            ) : (
                              <span />
                            )}

                            <div className="flex items-center gap-1.5">
                              {!ticket.assigned_to && ticket.status === 'open' && (
                                <button
                                  type="button"
                                  disabled={isMoving}
                                  onClick={() => void handleAssignToMe(ticket)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-[#E0F1FF] px-2 py-1 text-[11px] font-semibold text-[#1F5A94] hover:bg-[#D0E8FF] disabled:opacity-50"
                                >
                                  <UserCheck className="h-3 w-3" />
                                  Assign to me
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openTicketDrawer(ticket)}
                                className="rounded-lg px-2 py-1 text-[11px] font-semibold text-[#087F5B] hover:bg-[#E3F6EE]"
                              >
                                Details
                              </button>
                              {nextCol && (
                                <button
                                  type="button"
                                  disabled={isMoving}
                                  onClick={() =>
                                    void moveTicketToColumn(ticket, nextCol.id)
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg bg-[#E3F6EE] px-2.5 py-1 text-[11px] font-semibold text-[#087F5B] hover:bg-[#087F5B] hover:text-white disabled:opacity-50"
                                  title={`Move to ${nextCol.title}`}
                                >
                                  {isMoving ? (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  ) : (
                                    <>
                                      <span>
                                        {nextCol.id === 'resolved'
                                          ? 'Resolve'
                                          : nextCol.id === 'in_progress'
                                            ? 'Start'
                                            : 'Assign'}
                                      </span>
                                      <ArrowRight className="h-3 w-3" />
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          );
        })}
      </div>

      {/* Ticket Detail Drawer */}
      <TicketDrawer
        ticket={selectedTicket}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        technicians={technicians}
        userRole={userRole}
        userId={userId}
        onUpdated={() => void fetchTickets()}
      />

      {/* New Ticket Dialog */}
      <Dialog open={newOpen} onOpenChange={setNewOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Report Maintenance Ticket</DialogTitle>
            <DialogDescription>
              Log a hardware fault or preventive service request.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateTicket} className="space-y-4">
            {createError && (
              <div className="rounded-xl border border-[#FFE9DE] bg-[#FFE9DE]/70 px-3 py-2 text-xs font-medium text-[#B23A0E]">
                {createError}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="new-ticket-asset">Asset</Label>
              <Select
                id="new-ticket-asset"
                value={newAssetId}
                onChange={(e) => setNewAssetId(e.target.value)}
                required
              >
                <option value="">Select an asset...</option>
                {assets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.asset_tag} · {a.name}
                  </option>
                ))}
              </Select>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="new-ticket-type">Issue Type</Label>
                <Select
                  id="new-ticket-type"
                  value={newIssueType}
                  onChange={(e) => setNewIssueType(e.target.value)}
                >
                  {PROBLEM_TYPE_CHIPS.map((chip) => (
                    <option key={chip} value={chip}>
                      {chip}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="new-ticket-priority">Priority</Label>
                <Select
                  id="new-ticket-priority"
                  value={newPriority}
                  onChange={(e) =>
                    setNewPriority(e.target.value as TicketPriority)
                  }
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="new-ticket-title">Summary</Label>
              <Input
                id="new-ticket-title"
                placeholder="e.g. Battery swelling / Trackpad unresponsive"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="new-ticket-desc">Description</Label>
              <Textarea
                id="new-ticket-desc"
                rows={3}
                placeholder="Describe what happened and any error messages..."
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label>Photo (optional)</Label>
              <div className="flex items-center gap-3">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#E5ECE8] bg-[#F6F9F7] px-3 py-2 text-xs font-semibold text-[#1C2B26] hover:bg-[#E3F6EE] hover:text-[#087F5B]">
                  {uploadingNewPhoto ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Camera className="h-3.5 w-3.5" />
                  )}
                  {newPhotoUrl ? 'Change photo' : 'Attach photo'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleNewPhotoUpload}
                    disabled={uploadingNewPhoto}
                  />
                </label>
                {newPhotoUrl && (
                  <span className="text-xs font-medium text-[#087F5B]">
                    Photo attached
                  </span>
                )}
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setNewOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={creating || uploadingNewPhoto}>
                {creating ? (
                  <>
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                    Creating...
                  </>
                ) : (
                  'Create Ticket'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
