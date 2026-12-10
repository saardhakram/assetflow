-- =============================================================================
-- AssetFlow - Migration 0001: Extensions, Enums, Core Tables & Indexes
-- All monetary amounts are stored in INR (Indian Rupees).
-- =============================================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- Private schema for internal RLS helpers (not exposed via PostgREST Data API)
CREATE SCHEMA IF NOT EXISTS private;

-- -----------------------------------------------------------------------------
-- 1. Enum Types
-- -----------------------------------------------------------------------------
CREATE TYPE public.user_role AS ENUM (
  'admin',
  'manager',
  'technician',
  'employee'
);

CREATE TYPE public.asset_status AS ENUM (
  'available',
  'assigned',
  'under_maintenance',
  'retired',
  'lost',
  'disposed'
);

CREATE TYPE public.ticket_status AS ENUM (
  'open',
  'in_progress',
  'waiting_parts',
  'resolved',
  'closed'
);

CREATE TYPE public.ticket_priority AS ENUM (
  'low',
  'medium',
  'high',
  'critical'
);

CREATE TYPE public.request_status AS ENUM (
  'pending',
  'approved',
  'rejected',
  'fulfilled',
  'cancelled'
);

-- -----------------------------------------------------------------------------
-- 2. Sequences for Human-Readable Reference Numbers
-- -----------------------------------------------------------------------------
CREATE SEQUENCE IF NOT EXISTS public.ticket_number_seq START WITH 1001;
CREATE SEQUENCE IF NOT EXISTS public.request_number_seq START WITH 1001;

-- -----------------------------------------------------------------------------
-- 3. Core Tables
-- -----------------------------------------------------------------------------

-- 3.1 Departments (budget in INR)
CREATE TABLE public.departments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  code text NOT NULL UNIQUE,
  description text,
  manager_id uuid, -- FK to profiles(id) added after profiles table is created
  budget numeric(14, 2) NOT NULL DEFAULT 0 CHECK (budget >= 0),
  currency text NOT NULL DEFAULT 'INR',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3.2 Locations
CREATE TABLE public.locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  code text NOT NULL UNIQUE,
  building text,
  floor text,
  room text,
  city text,
  state text,
  country text NOT NULL DEFAULT 'India',
  address text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3.3 Profiles (linked 1:1 with auth.users)
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  employee_code text UNIQUE,
  full_name text NOT NULL,
  email text NOT NULL UNIQUE,
  phone text,
  avatar_url text,
  job_title text,
  role public.user_role NOT NULL DEFAULT 'employee',
  department_id uuid REFERENCES public.departments(id) ON DELETE SET NULL,
  location_id uuid REFERENCES public.locations(id) ON DELETE SET NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Wire departments.manager_id -> profiles.id
ALTER TABLE public.departments
  ADD CONSTRAINT departments_manager_id_fkey
  FOREIGN KEY (manager_id) REFERENCES public.profiles(id) ON DELETE SET NULL;

-- 3.4 Categories
CREATE TABLE public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  code text NOT NULL UNIQUE,
  description text,
  icon text,
  useful_life_years integer NOT NULL DEFAULT 3 CHECK (useful_life_years > 0),
  default_useful_life_months integer GENERATED ALWAYS AS (useful_life_years * 12) STORED,
  default_salvage_percent numeric(5, 2) NOT NULL DEFAULT 10.00
    CHECK (default_salvage_percent >= 0 AND default_salvage_percent <= 100),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3.5 Assets (purchase_cost and salvage_value in INR)
CREATE TABLE public.assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_tag text NOT NULL UNIQUE,
  name text NOT NULL,
  description text,
  serial_number text UNIQUE,
  manufacturer text,
  model text,
  category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  department_id uuid REFERENCES public.departments(id) ON DELETE SET NULL,
  location_id uuid REFERENCES public.locations(id) ON DELETE SET NULL,
  current_assignee_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  status public.asset_status NOT NULL DEFAULT 'available',
  previous_status public.asset_status,
  condition text NOT NULL DEFAULT 'good'
    CHECK (condition IN ('new', 'good', 'fair', 'poor', 'damaged')),
  purchase_date date NOT NULL,
  purchase_cost numeric(12, 2) NOT NULL CHECK (purchase_cost >= 0),
  salvage_value numeric(12, 2) NOT NULL DEFAULT 0
    CHECK (salvage_value >= 0 AND salvage_value <= purchase_cost),
  currency text NOT NULL DEFAULT 'INR',
  useful_life_months integer NOT NULL DEFAULT 36 CHECK (useful_life_months > 0),
  warranty_expiry date,
  vendor text,
  invoice_number text,
  image_url text,
  qr_code text UNIQUE,
  specs jsonb NOT NULL DEFAULT '{}'::jsonb,
  notes text,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3.6 Allocations
CREATE TABLE public.allocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id uuid NOT NULL REFERENCES public.assets(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  assigned_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  returned_to uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  acknowledged_at timestamptz,
  expected_return_date date,
  returned_at timestamptz,
  condition_on_assign text NOT NULL DEFAULT 'good'
    CHECK (condition_on_assign IN ('new', 'good', 'fair', 'poor', 'damaged')),
  condition_on_return text
    CHECK (condition_on_return IS NULL OR condition_on_return IN ('new', 'good', 'fair', 'poor', 'damaged')),
  notes text,
  return_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (returned_at IS NULL OR returned_at >= assigned_at)
);

-- Guarantee at most one active (unreturned) allocation per asset
CREATE UNIQUE INDEX idx_allocations_one_active_per_asset
  ON public.allocations (asset_id)
  WHERE returned_at IS NULL;

-- 3.7 Maintenance Tickets (estimated_cost and actual_cost in INR)
CREATE TABLE public.maintenance_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_number text NOT NULL UNIQUE
    DEFAULT ('TKT-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.ticket_number_seq')::text, 4, '0')),
  asset_id uuid NOT NULL REFERENCES public.assets(id) ON DELETE CASCADE,
  reported_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  assigned_to uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  title text NOT NULL,
  description text NOT NULL,
  status public.ticket_status NOT NULL DEFAULT 'open',
  priority public.ticket_priority NOT NULL DEFAULT 'medium',
  issue_type text,
  estimated_cost numeric(12, 2) CHECK (estimated_cost IS NULL OR estimated_cost >= 0),
  actual_cost numeric(12, 2) CHECK (actual_cost IS NULL OR actual_cost >= 0),
  currency text NOT NULL DEFAULT 'INR',
  vendor text,
  resolution_notes text,
  opened_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz,
  resolved_at timestamptz,
  closed_at timestamptz,
  due_date date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3.8 Maintenance Schedules (estimated_cost in INR)
CREATE TABLE public.maintenance_schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id uuid NOT NULL REFERENCES public.assets(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  frequency_days integer NOT NULL CHECK (frequency_days > 0),
  last_performed_at date,
  next_due_date date NOT NULL,
  assigned_to uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  estimated_cost numeric(12, 2) CHECK (estimated_cost IS NULL OR estimated_cost >= 0),
  currency text NOT NULL DEFAULT 'INR',
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3.9 Requests
CREATE TABLE public.requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_number text NOT NULL UNIQUE
    DEFAULT ('REQ-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.request_number_seq')::text, 4, '0')),
  requester_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  department_id uuid REFERENCES public.departments(id) ON DELETE SET NULL,
  category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  asset_id uuid REFERENCES public.assets(id) ON DELETE SET NULL,
  request_type text NOT NULL DEFAULT 'new_asset'
    CHECK (request_type IN ('new_asset', 'replacement', 'upgrade', 'transfer', 'return')),
  title text NOT NULL,
  justification text NOT NULL,
  priority public.ticket_priority NOT NULL DEFAULT 'medium',
  status public.request_status NOT NULL DEFAULT 'pending',
  needed_by date,
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  review_notes text,
  fulfilled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3.10 Notifications
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  message text NOT NULL,
  type text NOT NULL DEFAULT 'info'
    CHECK (type IN ('info', 'warning', 'success', 'error', 'warranty', 'maintenance', 'allocation', 'request')),
  entity_type text,
  entity_id uuid,
  link text,
  is_read boolean NOT NULL DEFAULT false,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 3.11 Audit Log
CREATE TABLE public.audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  table_name text NOT NULL,
  record_id uuid NOT NULL,
  action text NOT NULL CHECK (action IN ('INSERT', 'UPDATE', 'DELETE')),
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  old_data jsonb,
  new_data jsonb,
  changed_fields text[],
  created_at timestamptz NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- 4. Indexes for Query, Foreign Key & RLS Performance
-- -----------------------------------------------------------------------------
CREATE INDEX idx_departments_manager_id ON public.departments(manager_id);

CREATE INDEX idx_profiles_department_id ON public.profiles(department_id);
CREATE INDEX idx_profiles_location_id ON public.profiles(location_id);
CREATE INDEX idx_profiles_role ON public.profiles(role);

CREATE INDEX idx_assets_category_id ON public.assets(category_id);
CREATE INDEX idx_assets_department_id ON public.assets(department_id);
CREATE INDEX idx_assets_location_id ON public.assets(location_id);
CREATE INDEX idx_assets_current_assignee_id ON public.assets(current_assignee_id);
CREATE INDEX idx_assets_created_by ON public.assets(created_by);
CREATE INDEX idx_assets_status ON public.assets(status);
CREATE INDEX idx_assets_warranty_expiry ON public.assets(warranty_expiry) WHERE warranty_expiry IS NOT NULL;

CREATE INDEX idx_allocations_asset_id ON public.allocations(asset_id);
CREATE INDEX idx_allocations_employee_id ON public.allocations(employee_id);
CREATE INDEX idx_allocations_assigned_by ON public.allocations(assigned_by);
CREATE INDEX idx_allocations_returned_to ON public.allocations(returned_to);
CREATE INDEX idx_allocations_active ON public.allocations(employee_id) WHERE returned_at IS NULL;

CREATE INDEX idx_tickets_asset_id ON public.maintenance_tickets(asset_id);
CREATE INDEX idx_tickets_assigned_to ON public.maintenance_tickets(assigned_to);
CREATE INDEX idx_tickets_reported_by ON public.maintenance_tickets(reported_by);
CREATE INDEX idx_tickets_status ON public.maintenance_tickets(status);
CREATE INDEX idx_tickets_open_by_asset ON public.maintenance_tickets(asset_id)
  WHERE status IN ('open', 'in_progress', 'waiting_parts');

CREATE INDEX idx_schedules_asset_id ON public.maintenance_schedules(asset_id);
CREATE INDEX idx_schedules_assigned_to ON public.maintenance_schedules(assigned_to);
CREATE INDEX idx_schedules_created_by ON public.maintenance_schedules(created_by);
CREATE INDEX idx_schedules_next_due_date ON public.maintenance_schedules(next_due_date) WHERE is_active = true;

CREATE INDEX idx_requests_requester_id ON public.requests(requester_id);
CREATE INDEX idx_requests_department_id ON public.requests(department_id);
CREATE INDEX idx_requests_category_id ON public.requests(category_id);
CREATE INDEX idx_requests_asset_id ON public.requests(asset_id);
CREATE INDEX idx_requests_reviewed_by ON public.requests(reviewed_by);
CREATE INDEX idx_requests_status ON public.requests(status);

CREATE INDEX idx_notifications_user_unread ON public.notifications(user_id, created_at DESC) WHERE is_read = false;

CREATE INDEX idx_audit_log_table_record ON public.audit_log(table_name, record_id, created_at DESC);
CREATE INDEX idx_audit_log_actor_id ON public.audit_log(actor_id);
CREATE INDEX idx_audit_log_created_at ON public.audit_log(created_at DESC);
