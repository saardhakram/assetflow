-- =============================================================================
-- AssetFlow - Seed Script (supabase/seed.sql)
-- All monetary amounts are in INR (Indian Rupees).
-- =============================================================================
-- Seeds:
--   * 4 departments
--   * 6 office locations (India)
--   * 20 employees with Indian names (auth.users + auth.identities + profiles)
--     Demo accounts (password for all: Demo@1234):
--       - admin@demo.com   (Admin      - Ananya Rao)
--       - manager@demo.com (Manager    - Rohan Sharma, Engineering)
--       - tech@demo.com    (Technician - Vikram Nair, Operations)
--       - priya@demo.com   (Employee   - Priya Sharma, Engineering)
--   * 6 categories (with useful_life_years)
--   * 60 assets (AST-0001 .. AST-0060; EXACTLY 3 warranties expiring this month)
--   * 40 allocations (32 active + 8 historical returned, with acknowledged_at)
--   * 25 maintenance tickets (4 assets with 3+ repairs: 4, 4, 3, and 3 tickets)
--   * 6 maintenance schedules, 6 requests, 8 notifications
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. 4 Departments (budgets in INR)
-- -----------------------------------------------------------------------------
INSERT INTO public.departments (id, name, code, description, budget, currency) VALUES
  ('10000000-0000-0000-0000-000000000001', 'Engineering', 'ENG', 'Core software engineering, platform, and DevOps teams', 8500000.00, 'INR'),
  ('10000000-0000-0000-0000-000000000002', 'Operations & Facilities', 'OPS', 'IT infrastructure, hardware maintenance, and workplace ops', 4200000.00, 'INR'),
  ('10000000-0000-0000-0000-000000000003', 'Finance & Administration', 'FIN', 'Finance, procurement, compliance, and administration', 2800000.00, 'INR'),
  ('10000000-0000-0000-0000-000000000004', 'Product & Design', 'PRD', 'Product management, UX research, and visual design', 3600000.00, 'INR')
ON CONFLICT (id) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 2. 6 Locations
-- -----------------------------------------------------------------------------
INSERT INTO public.locations (id, name, code, building, floor, room, city, state, country, address) VALUES
  ('20000000-0000-0000-0000-000000000001', 'Bengaluru HQ - Floor 2', 'BLR-HQ-F2', 'Outer Ring Tower A', '2nd Floor', 'Engineering Bay', 'Bengaluru', 'Karnataka', 'India', 'Bellandur, Outer Ring Road, Bengaluru 560103'),
  ('20000000-0000-0000-0000-000000000002', 'Bengaluru HQ - Floor 3', 'BLR-HQ-F3', 'Outer Ring Tower A', '3rd Floor', 'Design & Product Studio', 'Bengaluru', 'Karnataka', 'India', 'Bellandur, Outer Ring Road, Bengaluru 560103'),
  ('20000000-0000-0000-0000-000000000003', 'Bengaluru IT & Server Lab', 'BLR-HQ-IT', 'Outer Ring Tower A', '1st Floor', 'Room 104 - Server & Repair Lab', 'Bengaluru', 'Karnataka', 'India', 'Bellandur, Outer Ring Road, Bengaluru 560103'),
  ('20000000-0000-0000-0000-000000000004', 'Mumbai Corporate Office', 'MUM-CORP', 'BKC One', '7th Floor', 'Finance Wing', 'Mumbai', 'Maharashtra', 'India', 'Bandra Kurla Complex, Mumbai 400051'),
  ('20000000-0000-0000-0000-000000000005', 'Hyderabad R&D Center', 'HYD-RND', 'HITEC Cyber Park', '4th Floor', 'Cloud Systems Wing', 'Hyderabad', 'Telangana', 'India', 'Madhapur, Hyderabad 500081'),
  ('20000000-0000-0000-0000-000000000006', 'Pune Operations Hub', 'PUN-OPS', 'Hinjewadi Tech Square', '2nd Floor', 'Ops Command', 'Pune', 'Maharashtra', 'India', 'Hinjewadi Phase 2, Pune 411057')
ON CONFLICT (id) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 3. 6 Categories (with useful_life_years; default_useful_life_months is generated)
-- -----------------------------------------------------------------------------
INSERT INTO public.categories (id, name, code, description, icon, useful_life_years, default_salvage_percent) VALUES
  ('30000000-0000-0000-0000-000000000001', 'Laptops & Workstations', 'LAP', 'MacBooks, ThinkPads, Dell XPS and developer workstations', 'laptop', 3, 10.00),
  ('30000000-0000-0000-0000-000000000002', 'Monitors & Displays', 'MON', '4K monitors, ultrawides, and conference room displays', 'monitor', 4, 10.00),
  ('30000000-0000-0000-0000-000000000003', 'Mobile Devices', 'MOB', 'Company smartphones and QA test tablets', 'smartphone', 2, 15.00),
  ('30000000-0000-0000-0000-000000000004', 'Networking Equipment', 'NET', 'Switches, firewalls, routers, and Wi-Fi access points', 'network', 5, 5.00),
  ('30000000-0000-0000-0000-000000000005', 'Office Furniture', 'FUR', 'Ergonomic chairs, motorized standing desks, and cabinets', 'armchair', 7, 10.00),
  ('30000000-0000-0000-0000-000000000006', 'Audio & Peripherals', 'AUD', 'Conference bars, projectors, headsets, and docking stations', 'headphones', 3, 5.00)
ON CONFLICT (id) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 4. 20 Employees with Indian Names (Auth Users + Identities + Profiles)
--    Password for all seeded accounts: Demo@1234
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  v_pw_hash text := extensions.crypt('Demo@1234', extensions.gen_salt('bf'));
  v_emp record;
BEGIN
  FOR v_emp IN
    SELECT * FROM (VALUES
      -- id, emp_code, full_name, email, phone, job_title, role, dept_id, loc_id
      ('40000000-0000-0000-0000-000000000001'::uuid, 'EMP-001', 'Ananya Rao',           'admin@demo.com',                    '+91-98450-10001', 'IT & Asset Administrator',       'admin'::public.user_role,      '10000000-0000-0000-0000-000000000003'::uuid, '20000000-0000-0000-0000-000000000003'::uuid),
      ('40000000-0000-0000-0000-000000000002'::uuid, 'EMP-002', 'Rohan Sharma',         'manager@demo.com',                  '+91-98450-10002', 'Engineering Manager',            'manager'::public.user_role,    '10000000-0000-0000-0000-000000000001'::uuid, '20000000-0000-0000-0000-000000000001'::uuid),
      ('40000000-0000-0000-0000-000000000003'::uuid, 'EMP-003', 'Vikram Nair',          'tech@demo.com',                     '+91-98450-10003', 'Senior Hardware Technician',     'technician'::public.user_role, '10000000-0000-0000-0000-000000000002'::uuid, '20000000-0000-0000-0000-000000000003'::uuid),
      ('40000000-0000-0000-0000-000000000004'::uuid, 'EMP-004', 'Rajeshwari Iyer',      'rajeshwari.iyer@assetflow.in',      '+91-98450-10004', 'Operations Manager',             'manager'::public.user_role,    '10000000-0000-0000-0000-000000000002'::uuid, '20000000-0000-0000-0000-000000000006'::uuid),
      ('40000000-0000-0000-0000-000000000005'::uuid, 'EMP-005', 'Siddharth Kulkarni',   'siddharth.kulkarni@assetflow.in',   '+91-98201-10005', 'Finance Manager',                'manager'::public.user_role,    '10000000-0000-0000-0000-000000000003'::uuid, '20000000-0000-0000-0000-000000000004'::uuid),
      ('40000000-0000-0000-0000-000000000006'::uuid, 'EMP-006', 'Meenakshi Chatterjee', 'meenakshi.chatterjee@assetflow.in', '+91-98450-10006', 'Head of Product Design',         'manager'::public.user_role,    '10000000-0000-0000-0000-000000000004'::uuid, '20000000-0000-0000-0000-000000000002'::uuid),
      ('40000000-0000-0000-0000-000000000007'::uuid, 'EMP-007', 'Karthik Deshmukh',     'karthik.deshmukh@assetflow.in',     '+91-98220-10007', 'IT Support Technician',          'technician'::public.user_role, '10000000-0000-0000-0000-000000000002'::uuid, '20000000-0000-0000-0000-000000000006'::uuid),
      ('40000000-0000-0000-0000-000000000008'::uuid, 'EMP-008', 'Deepak Joshi',         'deepak.joshi@assetflow.in',         '+91-98450-10008', 'Network Maintenance Specialist', 'technician'::public.user_role, '10000000-0000-0000-0000-000000000002'::uuid, '20000000-0000-0000-0000-000000000003'::uuid),
      ('40000000-0000-0000-0000-000000000009'::uuid, 'EMP-009', 'Priya Sharma',         'priya@demo.com',                    '+91-98450-10009', 'Senior Software Engineer',       'employee'::public.user_role,   '10000000-0000-0000-0000-000000000001'::uuid, '20000000-0000-0000-0000-000000000001'::uuid),
      ('40000000-0000-0000-0000-000000000010'::uuid, 'EMP-010', 'Meera Krishnan',       'meera.krishnan@assetflow.in',       '+91-98450-10010', 'Staff Backend Engineer',         'employee'::public.user_role,   '10000000-0000-0000-0000-000000000001'::uuid, '20000000-0000-0000-0000-000000000001'::uuid),
      ('40000000-0000-0000-0000-000000000011'::uuid, 'EMP-011', 'Aditya Verma',         'aditya.verma@assetflow.in',         '+91-98450-10011', 'Frontend Engineer',              'employee'::public.user_role,   '10000000-0000-0000-0000-000000000001'::uuid, '20000000-0000-0000-0000-000000000005'::uuid),
      ('40000000-0000-0000-0000-000000000012'::uuid, 'EMP-012', 'Kavya Reddy',          'kavya.reddy@assetflow.in',          '+91-98480-10012', 'DevOps & SRE Engineer',          'employee'::public.user_role,   '10000000-0000-0000-0000-000000000001'::uuid, '20000000-0000-0000-0000-000000000005'::uuid),
      ('40000000-0000-0000-0000-000000000013'::uuid, 'EMP-013', 'Nikhil Patel',         'nikhil.patel@assetflow.in',         '+91-98450-10013', 'QA Automation Engineer',         'employee'::public.user_role,   '10000000-0000-0000-0000-000000000001'::uuid, '20000000-0000-0000-0000-000000000001'::uuid),
      ('40000000-0000-0000-0000-000000000014'::uuid, 'EMP-014', 'Sneha Menon',          'sneha.menon@assetflow.in',          '+91-98450-10014', 'Senior Product Designer',        'employee'::public.user_role,   '10000000-0000-0000-0000-000000000004'::uuid, '20000000-0000-0000-0000-000000000002'::uuid),
      ('40000000-0000-0000-0000-000000000015'::uuid, 'EMP-015', 'Arjun Malhotra',       'arjun.malhotra@assetflow.in',       '+91-98450-10015', 'Senior Product Manager',         'employee'::public.user_role,   '10000000-0000-0000-0000-000000000004'::uuid, '20000000-0000-0000-0000-000000000002'::uuid),
      ('40000000-0000-0000-0000-000000000016'::uuid, 'EMP-016', 'Divya Bhat',           'divya.bhat@assetflow.in',           '+91-98450-10016', 'UX Researcher',                  'employee'::public.user_role,   '10000000-0000-0000-0000-000000000004'::uuid, '20000000-0000-0000-0000-000000000002'::uuid),
      ('40000000-0000-0000-0000-000000000017'::uuid, 'EMP-017', 'Pranav Deshpande',     'pranav.deshpande@assetflow.in',     '+91-98201-10017', 'Senior Financial Analyst',       'employee'::public.user_role,   '10000000-0000-0000-0000-000000000003'::uuid, '20000000-0000-0000-0000-000000000004'::uuid),
      ('40000000-0000-0000-0000-000000000018'::uuid, 'EMP-018', 'Ishita Sen',           'ishita.sen@assetflow.in',           '+91-98201-10018', 'Procurement Specialist',         'employee'::public.user_role,   '10000000-0000-0000-0000-000000000003'::uuid, '20000000-0000-0000-0000-000000000004'::uuid),
      ('40000000-0000-0000-0000-000000000019'::uuid, 'EMP-019', 'Varun Kapoor',         'varun.kapoor@assetflow.in',         '+91-98220-10019', 'Facilities Coordinator',         'employee'::public.user_role,   '10000000-0000-0000-0000-000000000002'::uuid, '20000000-0000-0000-0000-000000000006'::uuid),
      ('40000000-0000-0000-0000-000000000020'::uuid, 'EMP-020', 'Tanvi Gupta',          'tanvi.gupta@assetflow.in',          '+91-98450-10020', 'Workplace Operations Executive', 'employee'::public.user_role,   '10000000-0000-0000-0000-000000000002'::uuid, '20000000-0000-0000-0000-000000000003'::uuid)
    ) AS t(id, emp_code, full_name, email, phone, job_title, role, dept_id, loc_id)
  LOOP
    INSERT INTO auth.users (
      instance_id,
      id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      confirmation_token,
      email_change,
      email_change_token_new,
      recovery_token
    )
    VALUES (
      '00000000-0000-0000-0000-000000000000',
      v_emp.id,
      'authenticated',
      'authenticated',
      v_emp.email,
      v_pw_hash,
      now(),
      jsonb_build_object('provider', 'email', 'providers', ARRAY['email'], 'role', v_emp.role::text),
      jsonb_build_object('full_name', v_emp.full_name),
      now(),
      now(),
      '',
      '',
      '',
      ''
    )
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO auth.identities (
      id,
      user_id,
      identity_data,
      provider,
      provider_id,
      last_sign_in_at,
      created_at,
      updated_at
    )
    VALUES (
      v_emp.id,
      v_emp.id,
      jsonb_build_object('sub', v_emp.id::text, 'email', v_emp.email),
      'email',
      v_emp.id::text,
      now(),
      now(),
      now()
    )
    ON CONFLICT DO NOTHING;

    INSERT INTO public.profiles (
      id, employee_code, full_name, email, phone, job_title, role, department_id, location_id, is_active
    )
    VALUES (
      v_emp.id, v_emp.emp_code, v_emp.full_name, v_emp.email, v_emp.phone,
      v_emp.job_title, v_emp.role, v_emp.dept_id, v_emp.loc_id, true
    )
    ON CONFLICT (id) DO UPDATE SET
      employee_code = EXCLUDED.employee_code,
      full_name     = EXCLUDED.full_name,
      phone         = EXCLUDED.phone,
      job_title     = EXCLUDED.job_title,
      role          = EXCLUDED.role,
      department_id = EXCLUDED.department_id,
      location_id   = EXCLUDED.location_id,
      is_active     = true;
  END LOOP;
END;
$$;

-- Assign department managers
UPDATE public.departments SET manager_id = '40000000-0000-0000-0000-000000000002' WHERE id = '10000000-0000-0000-0000-000000000001'; -- Rohan Sharma (ENG)
UPDATE public.departments SET manager_id = '40000000-0000-0000-0000-000000000004' WHERE id = '10000000-0000-0000-0000-000000000002'; -- Rajeshwari Iyer (OPS)
UPDATE public.departments SET manager_id = '40000000-0000-0000-0000-000000000005' WHERE id = '10000000-0000-0000-0000-000000000003'; -- Siddharth Kulkarni (FIN)
UPDATE public.departments SET manager_id = '40000000-0000-0000-0000-000000000006' WHERE id = '10000000-0000-0000-0000-000000000004'; -- Meenakshi Chatterjee (PRD)

-- -----------------------------------------------------------------------------
-- 5. 60 Assets (AST-0001 .. AST-0060, all costs in INR)
--    Warranty expiry dates are anchored to date_trunc('month', current_date)
--    so EXACTLY 3 assets (AST-0001, AST-0019, AST-0039) expire THIS month.
-- -----------------------------------------------------------------------------
INSERT INTO public.assets (
  id, asset_tag, name, serial_number, manufacturer, model,
  category_id, department_id, location_id,
  status, condition, purchase_date, purchase_cost, salvage_value, currency, useful_life_months,
  warranty_expiry, vendor, invoice_number, qr_code, specs, created_by
)
SELECT
  v.id, v.asset_tag, v.name, v.serial_number, v.manufacturer, v.model,
  v.category_id, v.department_id, v.location_id,
  v.status, v.condition, v.purchase_date, v.purchase_cost, v.salvage_value, 'INR', v.useful_life_months,
  v.warranty_expiry, v.vendor, v.invoice_number, v.asset_tag, v.specs,
  '40000000-0000-0000-0000-000000000001'::uuid
FROM (VALUES
  -- === 18 LAPTOPS & WORKSTATIONS (AST-0001 .. AST-0018) ===
  -- AST-0001: Assigned to Priya Sharma | WARRANTY EXPIRING THIS MONTH (#1 of 3) | LEMON ASSET (4 repairs)
  ('50000000-0000-0000-0000-000000000001'::uuid, 'AST-0001', 'MacBook Pro 16" M2 Pro',   'SN-MBP-2023-001', 'Apple',  'MacBook Pro 16 M2 Pro', '30000000-0000-0000-0000-000000000001'::uuid, '10000000-0000-0000-0000-000000000001'::uuid, '20000000-0000-0000-0000-000000000001'::uuid, 'available'::public.asset_status, 'fair',  (date_trunc('month', current_date) - interval '24 months')::date, 249900.00, 24990.00, 36, (date_trunc('month', current_date) + interval '14 days')::date,   'Imagine Apple Business', 'INV-2024-001', '{"ram":"32GB","storage":"1TB SSD","cpu":"M2 Pro"}'::jsonb),
  ('50000000-0000-0000-0000-000000000002'::uuid, 'AST-0002', 'MacBook Pro 14" M3 Pro',   'SN-MBP-2024-002', 'Apple',  'MacBook Pro 14 M3 Pro', '30000000-0000-0000-0000-000000000001'::uuid, '10000000-0000-0000-0000-000000000001'::uuid, '20000000-0000-0000-0000-000000000001'::uuid, 'available'::public.asset_status, 'good',  (date_trunc('month', current_date) - interval '14 months')::date, 199900.00, 19990.00, 36, (date_trunc('month', current_date) + interval '10 months')::date, 'Imagine Apple Business', 'INV-2025-002', '{"ram":"18GB","storage":"512GB SSD","cpu":"M3 Pro"}'::jsonb),
  ('50000000-0000-0000-0000-000000000003'::uuid, 'AST-0003', 'MacBook Pro 14" M3 Pro',   'SN-MBP-2024-003', 'Apple',  'MacBook Pro 14 M3 Pro', '30000000-0000-0000-0000-000000000001'::uuid, '10000000-0000-0000-0000-000000000001'::uuid, '20000000-0000-0000-0000-000000000001'::uuid, 'available'::public.asset_status, 'good',  (date_trunc('month', current_date) - interval '12 months')::date, 199900.00, 19990.00, 36, (date_trunc('month', current_date) + interval '12 months')::date, 'Imagine Apple Business', 'INV-2025-003', '{"ram":"18GB","storage":"512GB SSD","cpu":"M3 Pro"}'::jsonb),
  ('50000000-0000-0000-0000-000000000004'::uuid, 'AST-0004', 'ThinkPad X1 Carbon Gen 11','SN-TPX-2024-004', 'Lenovo', 'ThinkPad X1 Carbon G11','30000000-0000-0000-0000-000000000001'::uuid, '10000000-0000-0000-0000-000000000001'::uuid, '20000000-0000-0000-0000-000000000005'::uuid, 'available'::public.asset_status, 'good',  (date_trunc('month', current_date) - interval '16 months')::date, 158000.00, 15800.00, 36, (date_trunc('month', current_date) + interval '20 months')::date, 'Lenovo Enterprise India','INV-2025-004', '{"ram":"32GB","storage":"1TB NVMe","cpu":"Core i7-1365U"}'::jsonb),
  -- AST-0005: LEMON ASSET (4 repairs)
  ('50000000-0000-0000-0000-000000000005'::uuid, 'AST-0005', 'Dell XPS 15 9530',         'SN-DXP-2023-005', 'Dell',   'XPS 15 9530',           '30000000-0000-0000-0000-000000000001'::uuid, '10000000-0000-0000-0000-000000000001'::uuid, '20000000-0000-0000-0000-000000000005'::uuid, 'available'::public.asset_status, 'poor',  (date_trunc('month', current_date) - interval '28 months')::date, 185000.00, 18500.00, 36, (date_trunc('month', current_date) - interval '4 months')::date,  'Dell Direct India',      'INV-2024-005', '{"ram":"32GB","storage":"1TB NVMe","cpu":"Core i7-13700H"}'::jsonb),
  ('50000000-0000-0000-0000-000000000006'::uuid, 'AST-0006', 'ThinkPad T14s Gen 4',      'SN-TPT-2024-006', 'Lenovo', 'ThinkPad T14s G4',      '30000000-0000-0000-0000-000000000001'::uuid, '10000000-0000-0000-0000-000000000001'::uuid, '20000000-0000-0000-0000-000000000001'::uuid, 'available'::public.asset_status, 'good',  (date_trunc('month', current_date) - interval '10 months')::date, 132000.00, 13200.00, 36, (date_trunc('month', current_date) + interval '26 months')::date, 'Lenovo Enterprise India','INV-2025-006', '{"ram":"16GB","storage":"512GB NVMe","cpu":"Ryzen 7 PRO"}'::jsonb),
  ('50000000-0000-0000-0000-000000000007'::uuid, 'AST-0007', 'MacBook Pro 16" M3 Max',   'SN-MBP-2024-007', 'Apple',  'MacBook Pro 16 M3 Max', '30000000-0000-0000-0000-000000000001'::uuid, '10000000-0000-0000-0000-000000000004'::uuid, '20000000-0000-0000-0000-000000000002'::uuid, 'available'::public.asset_status, 'good',  (date_trunc('month', current_date) - interval '11 months')::date, 349900.00, 34990.00, 36, (date_trunc('month', current_date) + interval '13 months')::date, 'Imagine Apple Business', 'INV-2025-007', '{"ram":"36GB","storage":"1TB SSD","cpu":"M3 Max"}'::jsonb),
  ('50000000-0000-0000-0000-000000000008'::uuid, 'AST-0008', 'MacBook Pro 14" M3',       'SN-MBP-2024-008', 'Apple',  'MacBook Pro 14 M3',     '30000000-0000-0000-0000-000000000001'::uuid, '10000000-0000-0000-0000-000000000004'::uuid, '20000000-0000-0000-0000-000000000002'::uuid, 'available'::public.asset_status, 'good',  (date_trunc('month', current_date) - interval '9 months')::date,  169900.00, 16990.00, 36, (date_trunc('month', current_date) + interval '15 months')::date, 'Imagine Apple Business', 'INV-2025-008', '{"ram":"16GB","storage":"512GB SSD","cpu":"M3"}'::jsonb),
  ('50000000-0000-0000-0000-000000000009'::uuid, 'AST-0009', 'MacBook Air 15" M3',       'SN-MBA-2024-009', 'Apple',  'MacBook Air 15 M3',     '30000000-0000-0000-0000-000000000001'::uuid, '10000000-0000-0000-0000-000000000004'::uuid, '20000000-0000-0000-0000-000000000002'::uuid, 'available'::public.asset_status, 'good',  (date_trunc('month', current_date) - interval '8 months')::date,  134900.00, 13490.00, 36, (date_trunc('month', current_date) + interval '16 months')::date, 'Imagine Apple Business', 'INV-2025-009', '{"ram":"16GB","storage":"512GB SSD","cpu":"M3"}'::jsonb),
  ('50000000-0000-0000-0000-000000000010'::uuid, 'AST-0010', 'Dell Latitude 7440',       'SN-DLA-2024-010', 'Dell',   'Latitude 7440',         '30000000-0000-0000-0000-000000000001'::uuid, '10000000-0000-0000-0000-000000000003'::uuid, '20000000-0000-0000-0000-000000000004'::uuid, 'available'::public.asset_status, 'good',  (date_trunc('month', current_date) - interval '15 months')::date, 128000.00, 12800.00, 36, (date_trunc('month', current_date) + interval '21 months')::date, 'Dell Direct India',      'INV-2025-010', '{"ram":"16GB","storage":"512GB NVMe","cpu":"Core i7-1355U"}'::jsonb),
  ('50000000-0000-0000-0000-000000000011'::uuid, 'AST-0011', 'Dell Latitude 7440',       'SN-DLA-2024-011', 'Dell',   'Latitude 7440',         '30000000-0000-0000-0000-000000000001'::uuid, '10000000-0000-0000-0000-000000000003'::uuid, '20000000-0000-0000-0000-000000000004'::uuid, 'available'::public.asset_status, 'fair',  (date_trunc('month', current_date) - interval '20 months')::date, 128000.00, 12800.00, 36, (date_trunc('month', current_date) + interval '16 months')::date, 'Dell Direct India',      'INV-2025-011', '{"ram":"16GB","storage":"512GB NVMe","cpu":"Core i7-1355U"}'::jsonb),
  ('50000000-0000-0000-0000-000000000012'::uuid, 'AST-0012', 'HP EliteBook 840 G10',     'SN-HPE-2024-012', 'HP',     'EliteBook 840 G10',     '30000000-0000-0000-0000-000000000001'::uuid, '10000000-0000-0000-0000-000000000003'::uuid, '20000000-0000-0000-0000-000000000004'::uuid, 'available'::public.asset_status, 'good',  (date_trunc('month', current_date) - interval '13 months')::date, 122000.00, 12200.00, 36, (date_trunc('month', current_date) + interval '23 months')::date, 'HP Business India',      'INV-2025-012', '{"ram":"16GB","storage":"512GB SSD","cpu":"Core i5-1345U"}'::jsonb),
  ('50000000-0000-0000-0000-000000000013'::uuid, 'AST-0013', 'HP ZBook Firefly 14 G10',  'SN-HPZ-2024-013', 'HP',     'ZBook Firefly 14 G10',  '30000000-0000-0000-0000-000000000001'::uuid, '10000000-0000-0000-0000-000000000002'::uuid, '20000000-0000-0000-0000-000000000003'::uuid, 'available'::public.asset_status, 'good',  (date_trunc('month', current_date) - interval '18 months')::date, 148000.00, 14800.00, 36, (date_trunc('month', current_date) + interval '18 months')::date, 'HP Business India',      'INV-2025-013', '{"ram":"32GB","storage":"1TB SSD","cpu":"Core i7-1360P"}'::jsonb),
  ('50000000-0000-0000-0000-000000000014'::uuid, 'AST-0014', 'ThinkPad L14 Gen 4',       'SN-TPL-2024-014', 'Lenovo', 'ThinkPad L14 G4',       '30000000-0000-0000-0000-000000000001'::uuid, '10000000-0000-0000-0000-000000000002'::uuid, '20000000-0000-0000-0000-000000000006'::uuid, 'available'::public.asset_status, 'fair',  (date_trunc('month', current_date) - interval '22 months')::date,  92000.00,  9200.00, 36, (date_trunc('month', current_date) + interval '14 months')::date, 'Lenovo Enterprise India','INV-2024-014', '{"ram":"16GB","storage":"512GB NVMe","cpu":"Core i5-1335U"}'::jsonb),
  ('50000000-0000-0000-0000-000000000015'::uuid, 'AST-0015', 'MacBook Pro 14" M4 Pro',   'SN-MBP-2026-015', 'Apple',  'MacBook Pro 14 M4 Pro', '30000000-0000-0000-0000-000000000001'::uuid, '10000000-0000-0000-0000-000000000001'::uuid, '20000000-0000-0000-0000-000000000003'::uuid, 'available'::public.asset_status, 'new',   (date_trunc('month', current_date) - interval '2 months')::date,  219900.00, 21990.00, 36, (date_trunc('month', current_date) + interval '22 months')::date, 'Imagine Apple Business', 'INV-2026-015', '{"ram":"24GB","storage":"1TB SSD","cpu":"M4 Pro"}'::jsonb),
  ('50000000-0000-0000-0000-000000000016'::uuid, 'AST-0016', 'ThinkPad X1 Carbon Gen 12','SN-TPX-2026-016', 'Lenovo', 'ThinkPad X1 Carbon G12','30000000-0000-0000-0000-000000000001'::uuid, '10000000-0000-0000-0000-000000000001'::uuid, '20000000-0000-0000-0000-000000000003'::uuid, 'available'::public.asset_status, 'new',   (date_trunc('month', current_date) - interval '3 months')::date,  172000.00, 17200.00, 36, (date_trunc('month', current_date) + interval '33 months')::date, 'Lenovo Enterprise India','INV-2026-016', '{"ram":"32GB","storage":"1TB NVMe","cpu":"Core Ultra 7"}'::jsonb),
  ('50000000-0000-0000-0000-000000000017'::uuid, 'AST-0017', 'Dell Precision 5480',      'SN-DPR-2025-017', 'Dell',   'Precision 5480',        '30000000-0000-0000-0000-000000000001'::uuid, '10000000-0000-0000-0000-000000000002'::uuid, '20000000-0000-0000-0000-000000000003'::uuid, 'available'::public.asset_status, 'good',  (date_trunc('month', current_date) - interval '7 months')::date,  210000.00, 21000.00, 36, (date_trunc('month', current_date) + interval '29 months')::date, 'Dell Direct India',      'INV-2026-017', '{"ram":"32GB","storage":"1TB NVMe","gpu":"RTX 2000 Ada"}'::jsonb),
  ('50000000-0000-0000-0000-000000000018'::uuid, 'AST-0018', 'HP ProBook 450 G8',        'SN-HPP-2021-018', 'HP',     'ProBook 450 G8',        '30000000-0000-0000-0000-000000000001'::uuid, '10000000-0000-0000-0000-000000000003'::uuid, '20000000-0000-0000-0000-000000000004'::uuid, 'available'::public.asset_status, 'fair',  (date_trunc('month', current_date) - interval '44 months')::date,  78000.00,  7800.00, 36, (date_trunc('month', current_date) - interval '8 months')::date,  'HP Business India',      'INV-2023-018', '{"ram":"16GB","storage":"256GB SSD","cpu":"Core i5-1135G7"}'::jsonb),

  -- === 12 MONITORS & DISPLAYS (AST-0019 .. AST-0030) ===
  -- AST-0019: WARRANTY EXPIRING THIS MONTH (#2 of 3)
  ('50000000-0000-0000-0000-000000000019'::uuid, 'AST-0019', 'Dell UltraSharp U2723QE 27"', 'SN-DMN-2023-019', 'Dell', 'U2723QE',       '30000000-0000-0000-0000-000000000002'::uuid, '10000000-0000-0000-0000-000000000001'::uuid, '20000000-0000-0000-0000-000000000001'::uuid, 'available'::public.asset_status, 'good',  (date_trunc('month', current_date) - interval '36 months')::date, 56000.00, 5600.00, 48, (date_trunc('month', current_date) + interval '21 days')::date,   'Dell Direct India', 'INV-2023-019', '{"size":"27in","resolution":"4K UHD","panel":"IPS Black"}'::jsonb),
  ('50000000-0000-0000-0000-000000000020'::uuid, 'AST-0020', 'Dell UltraSharp U2723QE 27"', 'SN-DMN-2024-020', 'Dell', 'U2723QE',       '30000000-0000-0000-0000-000000000002'::uuid, '10000000-0000-0000-0000-000000000001'::uuid, '20000000-0000-0000-0000-000000000001'::uuid, 'available'::public.asset_status, 'good',  (date_trunc('month', current_date) - interval '15 months')::date, 56000.00, 5600.00, 48, (date_trunc('month', current_date) + interval '21 months')::date, 'Dell Direct India', 'INV-2025-020', '{"size":"27in","resolution":"4K UHD","panel":"IPS Black"}'::jsonb),
  -- AST-0021: LEMON ASSET (3 repairs)
  ('50000000-0000-0000-0000-000000000021'::uuid, 'AST-0021', 'LG UltraFine 32UN880 Ergo',   'SN-LGM-2023-021', 'LG',   '32UN880-B',     '30000000-0000-0000-0000-000000000002'::uuid, '10000000-0000-0000-0000-000000000004'::uuid, '20000000-0000-0000-0000-000000000002'::uuid, 'available'::public.asset_status, 'fair',  (date_trunc('month', current_date) - interval '30 months')::date, 64000.00, 6400.00, 48, (date_trunc('month', current_date) + interval '6 months')::date,  'LG B2B India',      'INV-2024-021', '{"size":"32in","resolution":"4K UHD","mount":"Ergo Arm"}'::jsonb),
  ('50000000-0000-0000-0000-000000000022'::uuid, 'AST-0022', 'BenQ PD3220U Designer 32"',   'SN-BNQ-2024-022', 'BenQ', 'PD3220U',       '30000000-0000-0000-0000-000000000002'::uuid, '10000000-0000-0000-0000-000000000004'::uuid, '20000000-0000-0000-0000-000000000002'::uuid, 'available'::public.asset_status, 'good',  (date_trunc('month', current_date) - interval '14 months')::date, 89000.00, 8900.00, 48, (date_trunc('month', current_date) + interval '22 months')::date, 'BenQ India',        'INV-2025-022', '{"size":"32in","resolution":"4K UHD","color":"95% P3"}'::jsonb),
  ('50000000-0000-0000-0000-000000000023'::uuid, 'AST-0023', 'Apple Studio Display 27"',    'SN-ASD-2025-023', 'Apple','Studio Display','30000000-0000-0000-0000-000000000002'::uuid, '10000000-0000-0000-0000-000000000004'::uuid, '20000000-0000-0000-0000-000000000002'::uuid, 'available'::public.asset_status, 'good',  (date_trunc('month', current_date) - interval '10 months')::date,159900.00,15990.00, 48, (date_trunc('month', current_date) + interval '14 months')::date, 'Imagine Apple Business','INV-2026-023','{"size":"27in","resolution":"5K Retina"}'::jsonb),
  ('50000000-0000-0000-0000-000000000024'::uuid, 'AST-0024', 'Dell UltraSharp U3423WE 34"', 'SN-DMN-2024-024', 'Dell', 'U3423WE',       '30000000-0000-0000-0000-000000000002'::uuid, '10000000-0000-0000-0000-000000000001'::uuid, '20000000-0000-0000-0000-000000000005'::uuid, 'available'::public.asset_status, 'good',  (date_trunc('month', current_date) - interval '17 months')::date, 78000.00, 7800.00, 48, (date_trunc('month', current_date) + interval '19 months')::date, 'Dell Direct India', 'INV-2025-024', '{"size":"34in","resolution":"WQHD Curved"}'::jsonb),
  ('50000000-0000-0000-0000-000000000025'::uuid, 'AST-0025', 'Dell P2723DE 27" QHD',        'SN-DMN-2024-025', 'Dell', 'P2723DE',       '30000000-0000-0000-0000-000000000002'::uuid, '10000000-0000-0000-0000-000000000003'::uuid, '20000000-0000-0000-0000-000000000004'::uuid, 'available'::public.asset_status, 'good',  (date_trunc('month', current_date) - interval '19 months')::date, 34500.00, 3450.00, 48, (date_trunc('month', current_date) + interval '17 months')::date, 'Dell Direct India', 'INV-2025-025', '{"size":"27in","resolution":"QHD USB-C Hub"}'::jsonb),
  ('50000000-0000-0000-0000-000000000026'::uuid, 'AST-0026', 'Dell P2723DE 27" QHD',        'SN-DMN-2024-026', 'Dell', 'P2723DE',       '30000000-0000-0000-0000-000000000002'::uuid, '10000000-0000-0000-0000-000000000003'::uuid, '20000000-0000-0000-0000-000000000004'::uuid, 'available'::public.asset_status, 'good',  (date_trunc('month', current_date) - interval '19 months')::date, 34500.00, 3450.00, 48, (date_trunc('month', current_date) + interval '17 months')::date, 'Dell Direct India', 'INV-2025-026', '{"size":"27in","resolution":"QHD USB-C Hub"}'::jsonb),
  ('50000000-0000-0000-0000-000000000027'::uuid, 'AST-0027', 'LG 27UP850N 27" 4K',          'SN-LGM-2025-027', 'LG',   '27UP850N',      '30000000-0000-0000-0000-000000000002'::uuid, '10000000-0000-0000-0000-000000000002'::uuid, '20000000-0000-0000-0000-000000000003'::uuid, 'available'::public.asset_status, 'good',  (date_trunc('month', current_date) - interval '8 months')::date,  41000.00, 4100.00, 48, (date_trunc('month', current_date) + interval '28 months')::date, 'LG B2B India',      'INV-2026-027', '{"size":"27in","resolution":"4K UHD"}'::jsonb),
  ('50000000-0000-0000-0000-000000000028'::uuid, 'AST-0028', 'Samsung ViewFinity S8 27"',   'SN-SAM-2025-028', 'Samsung','S27B800',     '30000000-0000-0000-0000-000000000002'::uuid, '10000000-0000-0000-0000-000000000001'::uuid, '20000000-0000-0000-0000-000000000001'::uuid, 'available'::public.asset_status, 'good',  (date_trunc('month', current_date) - interval '6 months')::date,  44000.00, 4400.00, 48, (date_trunc('month', current_date) + interval '30 months')::date, 'Samsung B2B India', 'INV-2026-028', '{"size":"27in","resolution":"4K Matte"}'::jsonb),
  ('50000000-0000-0000-0000-000000000029'::uuid, 'AST-0029', 'Dell UltraSharp U2724DE 27"', 'SN-DMN-2026-029', 'Dell', 'U2724DE',       '30000000-0000-0000-0000-000000000002'::uuid, '10000000-0000-0000-0000-000000000001'::uuid, '20000000-0000-0000-0000-000000000003'::uuid, 'available'::public.asset_status, 'new',   (date_trunc('month', current_date) - interval '2 months')::date,  52000.00, 5200.00, 48, (date_trunc('month', current_date) + interval '34 months')::date, 'Dell Direct India', 'INV-2026-029', '{"size":"27in","resolution":"QHD 120Hz"}'::jsonb),
  ('50000000-0000-0000-0000-000000000030'::uuid, 'AST-0030', 'Samsung 65" Boardroom Display','SN-SAM-2024-030','Samsung','QB65C',       '30000000-0000-0000-0000-000000000002'::uuid, '10000000-0000-0000-0000-000000000002'::uuid, '20000000-0000-0000-0000-000000000001'::uuid, 'available'::public.asset_status, 'good',  (date_trunc('month', current_date) - interval '21 months')::date,118000.00,11800.00, 48, (date_trunc('month', current_date) + interval '15 months')::date, 'Samsung B2B India', 'INV-2025-030', '{"size":"65in","resolution":"4K Signage"}'::jsonb),

  -- === 8 MOBILE DEVICES (AST-0031 .. AST-0038) ===
  ('50000000-0000-0000-0000-000000000031'::uuid, 'AST-0031', 'iPhone 15 Pro (QA Device)',  'SN-IPH-2024-031', 'Apple',   'iPhone 15 Pro',    '30000000-0000-0000-0000-000000000003'::uuid, '10000000-0000-0000-0000-000000000001'::uuid, '20000000-0000-0000-0000-000000000001'::uuid, 'available'::public.asset_status, 'good', (date_trunc('month', current_date) - interval '14 months')::date, 134900.00, 20235.00, 24, (date_trunc('month', current_date) + interval '10 months')::date, 'Imagine Apple Business', 'INV-2025-031', '{"storage":"256GB","os":"iOS"}'::jsonb),
  ('50000000-0000-0000-0000-000000000032'::uuid, 'AST-0032', 'Samsung Galaxy S24 Ultra',   'SN-SGS-2024-032', 'Samsung', 'Galaxy S24 Ultra', '30000000-0000-0000-0000-000000000003'::uuid, '10000000-0000-0000-0000-000000000001'::uuid, '20000000-0000-0000-0000-000000000001'::uuid, 'available'::public.asset_status, 'good', (date_trunc('month', current_date) - interval '13 months')::date, 129999.00, 19500.00, 24, (date_trunc('month', current_date) + interval '11 months')::date, 'Samsung B2B India',      'INV-2025-032', '{"storage":"256GB","os":"Android"}'::jsonb),
  ('50000000-0000-0000-0000-000000000033'::uuid, 'AST-0033', 'iPad Pro 12.9" M2',          'SN-IPD-2024-033', 'Apple',   'iPad Pro 12.9 M2', '30000000-0000-0000-0000-000000000003'::uuid, '10000000-0000-0000-0000-000000000004'::uuid, '20000000-0000-0000-0000-000000000002'::uuid, 'available'::public.asset_status, 'good', (date_trunc('month', current_date) - interval '16 months')::date, 112900.00, 16935.00, 24, (date_trunc('month', current_date) + interval '8 months')::date,  'Imagine Apple Business', 'INV-2025-033', '{"storage":"256GB","accessory":"Apple Pencil"}'::jsonb),
  ('50000000-0000-0000-0000-000000000034'::uuid, 'AST-0034', 'Google Pixel 9 Pro (QA)',    'SN-PXL-2025-034', 'Google',  'Pixel 9 Pro',      '30000000-0000-0000-0000-000000000003'::uuid, '10000000-0000-0000-0000-000000000001'::uuid, '20000000-0000-0000-0000-000000000001'::uuid, 'available'::public.asset_status, 'good', (date_trunc('month', current_date) - interval '8 months')::date,  109999.00, 16500.00, 24, (date_trunc('month', current_date) + interval '4 months')::date,  'Flipkart Business',      'INV-2026-034', '{"storage":"256GB","os":"Android"}'::jsonb),
  ('50000000-0000-0000-0000-000000000035'::uuid, 'AST-0035', 'iPhone 14 (Field Ops)',      'SN-IPH-2023-035', 'Apple',   'iPhone 14',        '30000000-0000-0000-0000-000000000003'::uuid, '10000000-0000-0000-0000-000000000002'::uuid, '20000000-0000-0000-0000-000000000006'::uuid, 'available'::public.asset_status, 'fair', (date_trunc('month', current_date) - interval '26 months')::date,  79900.00, 11985.00, 24, (date_trunc('month', current_date) - interval '2 months')::date,  'Imagine Apple Business', 'INV-2024-035', '{"storage":"128GB","os":"iOS"}'::jsonb),
  ('50000000-0000-0000-0000-000000000036'::uuid, 'AST-0036', 'iPad Air M2 (Reception)',    'SN-IPD-2025-036', 'Apple',   'iPad Air M2',      '30000000-0000-0000-0000-000000000003'::uuid, '10000000-0000-0000-0000-000000000002'::uuid, '20000000-0000-0000-0000-000000000001'::uuid, 'available'::public.asset_status, 'good', (date_trunc('month', current_date) - interval '7 months')::date,   59900.00,  8985.00, 24, (date_trunc('month', current_date) + interval '5 months')::date,  'Imagine Apple Business', 'INV-2026-036', '{"storage":"128GB","use":"Visitor Kiosk"}'::jsonb),
  ('50000000-0000-0000-0000-000000000037'::uuid, 'AST-0037', 'OnePlus 12 (QA Device)',     'SN-ONP-2025-037', 'OnePlus', 'OnePlus 12',       '30000000-0000-0000-0000-000000000003'::uuid, '10000000-0000-0000-0000-000000000001'::uuid, '20000000-0000-0000-0000-000000000005'::uuid, 'available'::public.asset_status, 'good', (date_trunc('month', current_date) - interval '9 months')::date,   64999.00,  9750.00, 24, (date_trunc('month', current_date) + interval '3 months')::date,  'Amazon Business India',  'INV-2026-037', '{"storage":"256GB","os":"Android"}'::jsonb),
  ('50000000-0000-0000-0000-000000000038'::uuid, 'AST-0038', 'Samsung Galaxy Tab S9',      'SN-SGT-2025-038', 'Samsung', 'Galaxy Tab S9',    '30000000-0000-0000-0000-000000000003'::uuid, '10000000-0000-0000-0000-000000000004'::uuid, '20000000-0000-0000-0000-000000000002'::uuid, 'available'::public.asset_status, 'new',  (date_trunc('month', current_date) - interval '4 months')::date,   72999.00, 10950.00, 24, (date_trunc('month', current_date) + interval '8 months')::date,  'Samsung B2B India',      'INV-2026-038', '{"storage":"128GB","accessory":"S-Pen"}'::jsonb),

  -- === 8 NETWORKING EQUIPMENT (AST-0039 .. AST-0046) ===
  -- AST-0039: WARRANTY EXPIRING THIS MONTH (#3 of 3) & LEMON ASSET (3 repairs)
  ('50000000-0000-0000-0000-000000000039'::uuid, 'AST-0039', 'Cisco Catalyst 9200L-48P',   'SN-CSC-2023-039', 'Cisco',    'C9200L-48P-4G',   '30000000-0000-0000-0000-000000000004'::uuid, '10000000-0000-0000-0000-000000000002'::uuid, '20000000-0000-0000-0000-000000000003'::uuid, 'available'::public.asset_status, 'fair', (date_trunc('month', current_date) - interval '36 months')::date, 385000.00, 19250.00, 60, (date_trunc('month', current_date) + interval '26 days')::date,   'Ingram Micro India', 'INV-2023-039', '{"ports":"48 PoE+","uplinks":"4x 1G SFP"}'::jsonb),
  ('50000000-0000-0000-0000-000000000040'::uuid, 'AST-0040', 'Fortinet FortiGate 100F',    'SN-FTG-2024-040', 'Fortinet', 'FortiGate 100F',  '30000000-0000-0000-0000-000000000004'::uuid, '10000000-0000-0000-0000-000000000002'::uuid, '20000000-0000-0000-0000-000000000003'::uuid, 'available'::public.asset_status, 'good', (date_trunc('month', current_date) - interval '20 months')::date, 295000.00, 14750.00, 60, (date_trunc('month', current_date) + interval '16 months')::date, 'Redington India',    'INV-2025-040', '{"throughput":"20 Gbps","role":"Edge Firewall"}'::jsonb),
  ('50000000-0000-0000-0000-000000000041'::uuid, 'AST-0041', 'Ubiquiti UniFi U6 Pro AP',   'SN-UBQ-2025-041', 'Ubiquiti', 'U6-Pro',          '30000000-0000-0000-0000-000000000004'::uuid, '10000000-0000-0000-0000-000000000002'::uuid, '20000000-0000-0000-0000-000000000001'::uuid, 'available'::public.asset_status, 'good', (date_trunc('month', current_date) - interval '10 months')::date,  18500.00,   925.00, 60, (date_trunc('month', current_date) + interval '14 months')::date, 'Redington India',    'INV-2026-041', '{"wifi":"Wi-Fi 6","zone":"BLR F2 North"}'::jsonb),
  ('50000000-0000-0000-0000-000000000042'::uuid, 'AST-0042', 'Ubiquiti UniFi U6 Pro AP',   'SN-UBQ-2025-042', 'Ubiquiti', 'U6-Pro',          '30000000-0000-0000-0000-000000000004'::uuid, '10000000-0000-0000-0000-000000000002'::uuid, '20000000-0000-0000-0000-000000000002'::uuid, 'available'::public.asset_status, 'good', (date_trunc('month', current_date) - interval '10 months')::date,  18500.00,   925.00, 60, (date_trunc('month', current_date) + interval '14 months')::date, 'Redington India',    'INV-2026-042', '{"wifi":"Wi-Fi 6","zone":"BLR F3 Studio"}'::jsonb),
  ('50000000-0000-0000-0000-000000000043'::uuid, 'AST-0043', 'Cisco Meraki MX85 Appliance','SN-MRK-2025-043', 'Cisco',    'Meraki MX85',     '30000000-0000-0000-0000-000000000004'::uuid, '10000000-0000-0000-0000-000000000002'::uuid, '20000000-0000-0000-0000-000000000005'::uuid, 'available'::public.asset_status, 'good', (date_trunc('month', current_date) - interval '12 months')::date, 225000.00, 11250.00, 60, (date_trunc('month', current_date) + interval '24 months')::date, 'Ingram Micro India', 'INV-2025-043', '{"role":"HYD SD-WAN Gateway"}'::jsonb),
  ('50000000-0000-0000-0000-000000000044'::uuid, 'AST-0044', 'APC Smart-UPS 3000VA Rack',  'SN-APC-2024-044', 'APC',      'SMT3000RMI2UC',   '30000000-0000-0000-0000-000000000004'::uuid, '10000000-0000-0000-0000-000000000002'::uuid, '20000000-0000-0000-0000-000000000003'::uuid, 'available'::public.asset_status, 'good', (date_trunc('month', current_date) - interval '18 months')::date, 145000.00,  7250.00, 60, (date_trunc('month', current_date) + interval '18 months')::date, 'Schneider India',    'INV-2025-044', '{"capacity":"3000VA","rack":"2U"}'::jsonb),
  ('50000000-0000-0000-0000-000000000045'::uuid, 'AST-0045', 'Synology RackStation RS1221+','SN-SYN-2025-045','Synology', 'RS1221+',         '30000000-0000-0000-0000-000000000004'::uuid, '10000000-0000-0000-0000-000000000002'::uuid, '20000000-0000-0000-0000-000000000003'::uuid, 'available'::public.asset_status, 'good', (date_trunc('month', current_date) - interval '11 months')::date, 168000.00,  8400.00, 60, (date_trunc('month', current_date) + interval '25 months')::date, 'Redington India',    'INV-2026-045', '{"bays":"8-Bay","storage":"64TB RAID6"}'::jsonb),
  ('50000000-0000-0000-0000-000000000046'::uuid, 'AST-0046', 'Aruba 2930F 24G PoE+ Switch','SN-ARU-2024-046', 'HPE Aruba','JL255A',          '30000000-0000-0000-0000-000000000004'::uuid, '10000000-0000-0000-0000-000000000002'::uuid, '20000000-0000-0000-0000-000000000006'::uuid, 'available'::public.asset_status, 'fair', (date_trunc('month', current_date) - interval '25 months')::date, 175000.00,  8750.00, 60, (date_trunc('month', current_date) + interval '35 months')::date, 'Ingram Micro India', 'INV-2024-046', '{"ports":"24 PoE+","site":"Pune Ops"}'::jsonb),

  -- === 8 OFFICE FURNITURE (AST-0047 .. AST-0054) ===
  ('50000000-0000-0000-0000-000000000047'::uuid, 'AST-0047', 'Herman Miller Aeron Chair',    'SN-HMA-2024-047', 'Herman Miller', 'Aeron Size B',      '30000000-0000-0000-0000-000000000005'::uuid, '10000000-0000-0000-0000-000000000001'::uuid, '20000000-0000-0000-0000-000000000001'::uuid, 'available'::public.asset_status, 'good', (date_trunc('month', current_date) - interval '24 months')::date, 125000.00, 12500.00, 84, (date_trunc('month', current_date) + interval '60 months')::date, 'Herman Miller India', 'INV-2024-047', '{"size":"B","color":"Graphite"}'::jsonb),
  ('50000000-0000-0000-0000-000000000048'::uuid, 'AST-0048', 'Herman Miller Aeron Chair',    'SN-HMA-2024-048', 'Herman Miller', 'Aeron Size B',      '30000000-0000-0000-0000-000000000005'::uuid, '10000000-0000-0000-0000-000000000004'::uuid, '20000000-0000-0000-0000-000000000002'::uuid, 'available'::public.asset_status, 'good', (date_trunc('month', current_date) - interval '24 months')::date, 125000.00, 12500.00, 84, (date_trunc('month', current_date) + interval '60 months')::date, 'Herman Miller India', 'INV-2024-048', '{"size":"B","color":"Graphite"}'::jsonb),
  ('50000000-0000-0000-0000-000000000049'::uuid, 'AST-0049', 'Featherlite Dual-Motor Desk',  'SN-FTL-2025-049', 'Featherlite',   'Elevate Pro 150',   '30000000-0000-0000-0000-000000000005'::uuid, '10000000-0000-0000-0000-000000000001'::uuid, '20000000-0000-0000-0000-000000000001'::uuid, 'available'::public.asset_status, 'good', (date_trunc('month', current_date) - interval '12 months')::date,  48000.00,  4800.00, 84, (date_trunc('month', current_date) + interval '24 months')::date, 'Featherlite Bengaluru','INV-2025-049','{"width":"150cm","motor":"Dual"}'::jsonb),
  ('50000000-0000-0000-0000-000000000050'::uuid, 'AST-0050', 'Featherlite Dual-Motor Desk',  'SN-FTL-2025-050', 'Featherlite',   'Elevate Pro 150',   '30000000-0000-0000-0000-000000000005'::uuid, '10000000-0000-0000-0000-000000000004'::uuid, '20000000-0000-0000-0000-000000000002'::uuid, 'available'::public.asset_status, 'good', (date_trunc('month', current_date) - interval '12 months')::date,  48000.00,  4800.00, 84, (date_trunc('month', current_date) + interval '24 months')::date, 'Featherlite Bengaluru','INV-2025-050','{"width":"150cm","motor":"Dual"}'::jsonb),
  ('50000000-0000-0000-0000-000000000051'::uuid, 'AST-0051', 'Steelcase Leap V2 Chair',      'SN-STC-2024-051', 'Steelcase',     'Leap V2',           '30000000-0000-0000-0000-000000000005'::uuid, '10000000-0000-0000-0000-000000000003'::uuid, '20000000-0000-0000-0000-000000000004'::uuid, 'available'::public.asset_status, 'fair', (date_trunc('month', current_date) - interval '30 months')::date,  95000.00,  9500.00, 84, (date_trunc('month', current_date) + interval '30 months')::date, 'Steelcase India',     'INV-2024-051', '{"finish":"Black Fabric"}'::jsonb),
  ('50000000-0000-0000-0000-000000000052'::uuid, 'AST-0052', 'Godrej Interio Conference Table','SN-GDR-2024-052','Godrej Interio','Boardroom 12-Seat', '30000000-0000-0000-0000-000000000005'::uuid, '10000000-0000-0000-0000-000000000002'::uuid, '20000000-0000-0000-0000-000000000001'::uuid, 'available'::public.asset_status, 'good', (date_trunc('month', current_date) - interval '20 months')::date, 165000.00, 16500.00, 84, NULL,                                                            'Godrej Interio B2B',  'INV-2025-052', '{"seats":12,"power_boxes":3}'::jsonb),
  ('50000000-0000-0000-0000-000000000053'::uuid, 'AST-0053', 'Godrej Fireproof Safe Cabinet','SN-GDR-2023-053', 'Godrej Security','Defender Prime',    '30000000-0000-0000-0000-000000000005'::uuid, '10000000-0000-0000-0000-000000000003'::uuid, '20000000-0000-0000-0000-000000000004'::uuid, 'available'::public.asset_status, 'good', (date_trunc('month', current_date) - interval '32 months')::date,  82000.00,  8200.00, 84, NULL,                                                            'Godrej Security',     'INV-2024-053', '{"lock":"Biometric + Key"}'::jsonb),
  ('50000000-0000-0000-0000-000000000054'::uuid, 'AST-0054', 'Featherlite Dual-Motor Desk',  'SN-FTL-2026-054', 'Featherlite',   'Elevate Pro 150',   '30000000-0000-0000-0000-000000000005'::uuid, '10000000-0000-0000-0000-000000000002'::uuid, '20000000-0000-0000-0000-000000000006'::uuid, 'available'::public.asset_status, 'new',  (date_trunc('month', current_date) - interval '3 months')::date,   49500.00,  4950.00, 84, (date_trunc('month', current_date) + interval '33 months')::date, 'Featherlite Pune',    'INV-2026-054', '{"width":"150cm","motor":"Dual"}'::jsonb),

  -- === 6 AUDIO & PERIPHERALS (AST-0055 .. AST-0060, incl. shared printer/AV, retired, lost, disposed) ===
  ('50000000-0000-0000-0000-000000000055'::uuid, 'AST-0055', 'Logitech Rally Bar Conference','SN-LOG-2024-055', 'Logitech', 'Rally Bar',        '30000000-0000-0000-0000-000000000006'::uuid, '10000000-0000-0000-0000-000000000002'::uuid, '20000000-0000-0000-0000-000000000001'::uuid, 'available'::public.asset_status, 'good',    (date_trunc('month', current_date) - interval '18 months')::date, 265000.00, 13250.00, 36, (date_trunc('month', current_date) + interval '6 months')::date,  'Logitech B2B India',   'INV-2025-055', '{"camera":"4K PTZ","room":"Boardroom A"}'::jsonb),
  ('50000000-0000-0000-0000-000000000056'::uuid, 'AST-0056', 'HP LaserJet Enterprise M611',  'SN-HPP-2024-056', 'HP',       'LaserJet M611dn',  '30000000-0000-0000-0000-000000000006'::uuid, '10000000-0000-0000-0000-000000000002'::uuid, '20000000-0000-0000-0000-000000000001'::uuid, 'available'::public.asset_status, 'good',    (date_trunc('month', current_date) - interval '16 months')::date, 118000.00,  5900.00, 36, (date_trunc('month', current_date) + interval '20 months')::date, 'HP Business India',    'INV-2025-056', '{"type":"Shared Floor 2 Printer","ppm":65}'::jsonb),
  ('50000000-0000-0000-0000-000000000057'::uuid, 'AST-0057', 'Sony WH-1000XM4 Headset',      'SN-SNY-2022-057', 'Sony',     'WH-1000XM4',       '30000000-0000-0000-0000-000000000006'::uuid, '10000000-0000-0000-0000-000000000001'::uuid, '20000000-0000-0000-0000-000000000003'::uuid, 'retired'::public.asset_status,   'poor',    (date_trunc('month', current_date) - interval '42 months')::date,  29990.00,  1500.00, 36, (date_trunc('month', current_date) - interval '30 months')::date, 'Sony Center Bengaluru','INV-2023-057', '{"anc":true,"reason":"Battery degraded"}'::jsonb),
  ('50000000-0000-0000-0000-000000000058'::uuid, 'AST-0058', 'CalDigit TS3 Plus Dock',       'SN-CLD-2022-058', 'CalDigit', 'TS3 Plus',         '30000000-0000-0000-0000-000000000006'::uuid, '10000000-0000-0000-0000-000000000004'::uuid, '20000000-0000-0000-0000-000000000003'::uuid, 'retired'::public.asset_status,   'fair',    (date_trunc('month', current_date) - interval '40 months')::date,  28500.00,  1425.00, 36, (date_trunc('month', current_date) - interval '16 months')::date, 'Amazon Business India','INV-2023-058', '{"ports":"15-Port TB3"}'::jsonb),
  ('50000000-0000-0000-0000-000000000059'::uuid, 'AST-0059', 'Jabra Speak2 75 Speakerphone', 'SN-JBR-2024-059', 'Jabra',    'Speak2 75',        '30000000-0000-0000-0000-000000000006'::uuid, '10000000-0000-0000-0000-000000000004'::uuid, '20000000-0000-0000-0000-000000000002'::uuid, 'lost'::public.asset_status,      'fair',    (date_trunc('month', current_date) - interval '19 months')::date,  32000.00,  1600.00, 36, (date_trunc('month', current_date) + interval '5 months')::date,  'Ingram Micro India',   'INV-2025-059', '{"notes":"Missing after offsite conference"}'::jsonb),
  ('50000000-0000-0000-0000-000000000060'::uuid, 'AST-0060', 'Polycom Trio 8800 Phone',      'SN-PLY-2020-060', 'Poly',     'Trio 8800',        '30000000-0000-0000-0000-000000000006'::uuid, '10000000-0000-0000-0000-000000000002'::uuid, '20000000-0000-0000-0000-000000000003'::uuid, 'disposed'::public.asset_status,  'damaged', (date_trunc('month', current_date) - interval '60 months')::date,  88000.00,  4400.00, 36, (date_trunc('month', current_date) - interval '48 months')::date, 'Redington India',      'INV-2021-060', '{"ewaste_cert":"EW-2026-089"}'::jsonb)
) AS v(
  id, asset_tag, name, serial_number, manufacturer, model,
  category_id, department_id, location_id,
  status, condition, purchase_date, purchase_cost, salvage_value, useful_life_months,
  warranty_expiry, vendor, invoice_number, specs
)
ON CONFLICT (id) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 6. 40 Allocations (32 active + 8 historical returned, with acknowledged_at)
-- -----------------------------------------------------------------------------
INSERT INTO public.allocations (
  asset_id, employee_id, assigned_by, returned_to,
  assigned_at, acknowledged_at, expected_return_date, returned_at,
  condition_on_assign, condition_on_return, notes, return_notes
) VALUES
  -- === 32 Active Allocations (AST-0001 .. AST-0032) ===
  ('50000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000009', '40000000-0000-0000-0000-000000000001', NULL, now() - interval '18 months', now() - interval '18 months' + interval '2 hours', NULL, NULL, 'new',  NULL, 'Primary dev laptop for Priya Sharma', NULL),
  ('50000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000001', NULL, now() - interval '13 months', now() - interval '13 months' + interval '1 hour',  NULL, NULL, 'new',  NULL, 'Issued to Engineering Manager Rohan Sharma', NULL),
  ('50000000-0000-0000-0000-000000000003', '40000000-0000-0000-0000-000000000010', '40000000-0000-0000-0000-000000000002', NULL, now() - interval '11 months', now() - interval '11 months' + interval '3 hours', NULL, NULL, 'new',  NULL, 'Backend development workstation', NULL),
  ('50000000-0000-0000-0000-000000000004', '40000000-0000-0000-0000-000000000011', '40000000-0000-0000-0000-000000000002', NULL, now() - interval '14 months', now() - interval '14 months' + interval '2 hours', NULL, NULL, 'good', NULL, 'Hyderabad R&D frontend workstation', NULL),
  ('50000000-0000-0000-0000-000000000005', '40000000-0000-0000-0000-000000000012', '40000000-0000-0000-0000-000000000002', NULL, now() - interval '22 months', now() - interval '22 months' + interval '4 hours', NULL, NULL, 'good', NULL, 'DevOps workstation for Kavya Reddy', NULL),
  ('50000000-0000-0000-0000-000000000006', '40000000-0000-0000-0000-000000000013', '40000000-0000-0000-0000-000000000002', NULL, now() - interval '9 months',  now() - interval '9 months'  + interval '2 hours', NULL, NULL, 'new',  NULL, 'QA automation laptop for Nikhil Patel', NULL),
  ('50000000-0000-0000-0000-000000000007', '40000000-0000-0000-0000-000000000006', '40000000-0000-0000-0000-000000000001', NULL, now() - interval '10 months', now() - interval '10 months' + interval '2 hours', NULL, NULL, 'new',  NULL, 'Design lead Figma/3D workstation', NULL),
  ('50000000-0000-0000-0000-000000000008', '40000000-0000-0000-0000-000000000014', '40000000-0000-0000-0000-000000000006', NULL, now() - interval '8 months',  now() - interval '8 months'  + interval '2 hours', NULL, NULL, 'new',  NULL, 'Product design laptop for Sneha Menon', NULL),
  ('50000000-0000-0000-0000-000000000009', '40000000-0000-0000-0000-000000000015', '40000000-0000-0000-0000-000000000006', NULL, now() - interval '7 months',  now() - interval '7 months'  + interval '3 hours', NULL, NULL, 'new',  NULL, 'Issued to PM Arjun Malhotra', NULL),
  ('50000000-0000-0000-0000-000000000010', '40000000-0000-0000-0000-000000000005', '40000000-0000-0000-0000-000000000001', NULL, now() - interval '14 months', now() - interval '14 months' + interval '2 hours', NULL, NULL, 'new',  NULL, 'Finance Manager laptop - Mumbai office', NULL),
  ('50000000-0000-0000-0000-000000000011', '40000000-0000-0000-0000-000000000017', '40000000-0000-0000-0000-000000000005', NULL, now() - interval '16 months', now() - interval '16 months' + interval '2 hours', NULL, NULL, 'good', NULL, 'Financial modelling workstation', NULL),
  ('50000000-0000-0000-0000-000000000012', '40000000-0000-0000-0000-000000000018', '40000000-0000-0000-0000-000000000005', NULL, now() - interval '12 months', now() - interval '12 months' + interval '2 hours', NULL, NULL, 'new',  NULL, 'Procurement specialist laptop', NULL),
  ('50000000-0000-0000-0000-000000000013', '40000000-0000-0000-0000-000000000003', '40000000-0000-0000-0000-000000000001', NULL, now() - interval '17 months', now() - interval '17 months' + interval '1 hour',  NULL, NULL, 'new',  NULL, 'Diagnostic & repair lab laptop for Vikram Nair', NULL),
  ('50000000-0000-0000-0000-000000000014', '40000000-0000-0000-0000-000000000007', '40000000-0000-0000-0000-000000000004', NULL, now() - interval '19 months', now() - interval '19 months' + interval '2 hours', NULL, NULL, 'good', NULL, 'Field support laptop - Pune hub', NULL),
  ('50000000-0000-0000-0000-000000000015', '40000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000001', NULL, now() - interval '1 month',   now() - interval '1 month'   + interval '1 hour',  NULL, NULL, 'new',  NULL, 'Admin workstation for Ananya Rao', NULL),
  ('50000000-0000-0000-0000-000000000016', '40000000-0000-0000-0000-000000000016', '40000000-0000-0000-0000-000000000006', NULL, now() - interval '2 months',  NULL,                                              NULL, NULL, 'new',  NULL, 'UX researcher laptop for Divya Bhat (pending acknowledgement)', NULL),
  ('50000000-0000-0000-0000-000000000017', '40000000-0000-0000-0000-000000000008', '40000000-0000-0000-0000-000000000004', NULL, now() - interval '6 months',  now() - interval '6 months'  + interval '2 hours', NULL, NULL, 'good', NULL, 'Network engineering laptop for Deepak Joshi', NULL),
  ('50000000-0000-0000-0000-000000000018', '40000000-0000-0000-0000-000000000019', '40000000-0000-0000-0000-000000000004', NULL, now() - interval '15 months', now() - interval '15 months' + interval '3 hours', current_date + 60, NULL, 'fair', NULL, 'Temporary ops laptop - scheduled refresh', NULL),
  ('50000000-0000-0000-0000-000000000019', '40000000-0000-0000-0000-000000000009', '40000000-0000-0000-0000-000000000002', NULL, now() - interval '3 days',    NULL,                                              NULL, NULL, 'good', NULL, 'Primary 4K desk monitor for Priya Sharma (pending acknowledgement)', NULL),
  ('50000000-0000-0000-0000-000000000020', '40000000-0000-0000-0000-000000000010', '40000000-0000-0000-0000-000000000002', NULL, now() - interval '14 months', now() - interval '14 months' + interval '2 hours', NULL, NULL, 'new',  NULL, '4K monitor for Meera Krishnan', NULL),
  ('50000000-0000-0000-0000-000000000021', '40000000-0000-0000-0000-000000000014', '40000000-0000-0000-0000-000000000006', NULL, now() - interval '15 months', now() - interval '15 months' + interval '2 hours', NULL, NULL, 'good', NULL, 'Design review display for Sneha Menon', NULL),
  ('50000000-0000-0000-0000-000000000022', '40000000-0000-0000-0000-000000000006', '40000000-0000-0000-0000-000000000001', NULL, now() - interval '13 months', now() - interval '13 months' + interval '2 hours', NULL, NULL, 'new',  NULL, 'Color-calibrated display for Meenakshi', NULL),
  ('50000000-0000-0000-0000-000000000023', '40000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000001', NULL, now() - interval '9 months',  now() - interval '9 months'  + interval '2 hours', NULL, NULL, 'new',  NULL, 'Studio Display for Rohan Sharma', NULL),
  ('50000000-0000-0000-0000-000000000024', '40000000-0000-0000-0000-000000000011', '40000000-0000-0000-0000-000000000002', NULL, now() - interval '15 months', now() - interval '15 months' + interval '2 hours', NULL, NULL, 'good', NULL, 'Ultrawide monitor for Aditya Verma', NULL),
  ('50000000-0000-0000-0000-000000000025', '40000000-0000-0000-0000-000000000017', '40000000-0000-0000-0000-000000000005', NULL, now() - interval '16 months', now() - interval '16 months' + interval '2 hours', NULL, NULL, 'good', NULL, 'Dual spreadsheet monitor for Pranav Deshpande', NULL),
  ('50000000-0000-0000-0000-000000000026', '40000000-0000-0000-0000-000000000018', '40000000-0000-0000-0000-000000000005', NULL, now() - interval '12 months', now() - interval '12 months' + interval '2 hours', NULL, NULL, 'good', NULL, 'Finance wing monitor for Ishita Sen', NULL),
  ('50000000-0000-0000-0000-000000000027', '40000000-0000-0000-0000-000000000003', '40000000-0000-0000-0000-000000000004', NULL, now() - interval '7 months',  now() - interval '7 months'  + interval '2 hours', NULL, NULL, 'new',  NULL, 'Test bench monitor for Vikram Nair', NULL),
  ('50000000-0000-0000-0000-000000000028', '40000000-0000-0000-0000-000000000013', '40000000-0000-0000-0000-000000000002', NULL, now() - interval '5 months',  now() - interval '5 months'  + interval '2 hours', NULL, NULL, 'new',  NULL, 'QA dashboard monitor for Nikhil Patel', NULL),
  ('50000000-0000-0000-0000-000000000029', '40000000-0000-0000-0000-000000000020', '40000000-0000-0000-0000-000000000004', NULL, now() - interval '1 month',   NULL,                                              NULL, NULL, 'new',  NULL, 'Workplace ops desk monitor for Tanvi Gupta (pending acknowledgement)', NULL),
  ('50000000-0000-0000-0000-000000000030', '40000000-0000-0000-0000-000000000004', '40000000-0000-0000-0000-000000000001', NULL, now() - interval '20 months', now() - interval '20 months' + interval '2 hours', NULL, NULL, 'new',  NULL, 'Boardroom display custodian: Rajeshwari Iyer', NULL),
  ('50000000-0000-0000-0000-000000000031', '40000000-0000-0000-0000-000000000013', '40000000-0000-0000-0000-000000000002', NULL, now() - interval '10 months', now() - interval '10 months' + interval '2 hours', current_date + 90, NULL, 'good', NULL, 'iOS QA testing device for Nikhil Patel', NULL),
  ('50000000-0000-0000-0000-000000000032', '40000000-0000-0000-0000-000000000011', '40000000-0000-0000-0000-000000000002', NULL, now() - interval '9 months',  now() - interval '9 months'  + interval '2 hours', current_date + 45, NULL, 'good', NULL, 'Android QA test device for Aditya Verma', NULL),

  -- === 8 Historical (Returned) Allocations ===
  ('50000000-0000-0000-0000-000000000033', '40000000-0000-0000-0000-000000000014', '40000000-0000-0000-0000-000000000006', '40000000-0000-0000-0000-000000000001', now() - interval '14 months', now() - interval '14 months' + interval '2 hours', (current_date - 120), now() - interval '4 months', 'new',  'good', 'Client workshop prototyping loan', 'Returned with Apple Pencil intact'),
  ('50000000-0000-0000-0000-000000000034', '40000000-0000-0000-0000-000000000009', '40000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000002', now() - interval '7 months',  now() - interval '7 months'  + interval '1 hour',  (current_date - 45),  now() - interval '2 months', 'new',  'good', 'Android 16 compatibility sprint', 'Wiped and returned to QA pool'),
  ('50000000-0000-0000-0000-000000000035', '40000000-0000-0000-0000-000000000019', '40000000-0000-0000-0000-000000000004', '40000000-0000-0000-0000-000000000004', now() - interval '20 months', now() - interval '20 months' + interval '3 hours', (current_date - 60),  now() - interval '3 months', 'good', 'fair', 'Pune site audit phone', 'Minor scuff on frame; charger returned'),
  ('50000000-0000-0000-0000-000000000036', '40000000-0000-0000-0000-000000000020', '40000000-0000-0000-0000-000000000004', '40000000-0000-0000-0000-000000000001', now() - interval '6 months',  now() - interval '6 months'  + interval '2 hours', (current_date - 30),  now() - interval '1 month',  'new',  'good', 'Annual townhall check-in kiosk', 'Returned after event'),
  ('50000000-0000-0000-0000-000000000037', '40000000-0000-0000-0000-000000000012', '40000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000002', now() - interval '8 months',  now() - interval '8 months'  + interval '2 hours', (current_date - 90),  now() - interval '3 months', 'new',  'good', 'Mobile push notification testing', 'Factory reset completed'),
  ('50000000-0000-0000-0000-000000000038', '40000000-0000-0000-0000-000000000016', '40000000-0000-0000-0000-000000000006', '40000000-0000-0000-0000-000000000006', now() - interval '3 months',  now() - interval '3 months'  + interval '2 hours', (current_date - 15),  now() - interval '2 weeks',  'new',  'good', 'Field usability interviews in Mumbai', 'Returned in excellent condition'),
  ('50000000-0000-0000-0000-000000000047', '40000000-0000-0000-0000-000000000015', '40000000-0000-0000-0000-000000000004', '40000000-0000-0000-0000-000000000004', now() - interval '18 months', now() - interval '18 months' + interval '4 hours', (current_date - 150), now() - interval '5 months', 'good', 'good', 'WFH ergonomic chair loan', 'Collected back after office return'),
  ('50000000-0000-0000-0000-000000000055', '40000000-0000-0000-0000-000000000015', '40000000-0000-0000-0000-000000000004', '40000000-0000-0000-0000-000000000004', now() - interval '10 months', now() - interval '10 months' + interval '2 hours', (current_date - 180), now() - interval '6 months', 'good', 'good', 'Offsite product summit AV kit', 'Returned to Bengaluru HQ Boardroom A');

-- Sync assets table for the 32 active allocations
UPDATE public.assets a
SET
  status = 'assigned',
  current_assignee_id = al.employee_id
FROM public.allocations al
WHERE al.asset_id = a.id
  AND al.returned_at IS NULL;

-- -----------------------------------------------------------------------------
-- 7. 25 Maintenance Tickets (all costs in INR)
--    4 assets with 3+ repairs:
--      * AST-0001 (#01, Priya Sharma's laptop): 4 tickets (3 closed + 1 in_progress)
--      * AST-0005 (#05): 4 tickets (3 closed + 1 open)
--      * AST-0039 (#39): 3 tickets (2 closed + 1 waiting_parts)
--      * AST-0021 (#21): 3 tickets (3 closed/resolved)
--    Plus 11 tickets across other assets = 25 total.
-- -----------------------------------------------------------------------------
INSERT INTO public.maintenance_tickets (
  asset_id, reported_by, assigned_to, title, description,
  status, priority, issue_type, estimated_cost, actual_cost, currency, vendor, resolution_notes,
  opened_at, started_at, resolved_at, closed_at, due_date
) VALUES
  -- === AST-0001 (Priya Sharma's MacBook Pro): 4 Repairs ===
  ('50000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000009', '40000000-0000-0000-0000-000000000003',
   'Battery swelling & rapid drain', 'Trackpad hard to click due to battery bulge; drops from 60% to 10%.',
   'closed', 'high', 'hardware', 18500.00, 17900.00, 'INR', 'Apple Authorized Service Bengaluru', 'Replaced battery pack and recalibrated SMC.',
   now() - interval '14 months', now() - interval '14 months' + interval '4 hours', now() - interval '14 months' + interval '3 days', now() - interval '14 months' + interval '4 days', (current_date - 415)),

  ('50000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000009', '40000000-0000-0000-0000-000000000003',
   'Left cooling fan grinding noise', 'Loud rattling noise under Docker builds; CPU throttling at 98C.',
   'closed', 'medium', 'hardware', 6500.00, 5800.00, 'INR', 'Apple Authorized Service Bengaluru', 'Replaced left fan assembly and cleaned heatsink.',
   now() - interval '9 months', now() - interval '9 months' + interval '6 hours', now() - interval '9 months' + interval '2 days', now() - interval '9 months' + interval '3 days', (current_date - 265)),

  ('50000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000009', '40000000-0000-0000-0000-000000000003',
   'Thunderbolt USB-C ports dead on left side', 'External monitor and charging fail on both left USB-C ports.',
   'closed', 'high', 'hardware', 12000.00, 11400.00, 'INR', 'Apple Authorized Service Bengaluru', 'Replaced left I/O board under AppleCare.',
   now() - interval '4 months', now() - interval '4 months' + interval '3 hours', now() - interval '4 months' + interval '4 days', now() - interval '4 months' + interval '5 days', (current_date - 115)),

  ('50000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000009', '40000000-0000-0000-0000-000000000003',
   'Display flexgate flicker above 100 degrees', 'Screen flickers pink and goes blank when lid opens past 100 degrees. Candidate for replacement.',
   'in_progress', 'critical', 'hardware', 42000.00, NULL, 'INR', 'Apple Authorized Service Bengaluru', NULL,
   now() - interval '2 days', now() - interval '1 day', NULL, NULL, current_date + 3),

  -- === AST-0005 (Dell XPS 15): 4 Repairs ===
  ('50000000-0000-0000-0000-000000000005', '40000000-0000-0000-0000-000000000012', '40000000-0000-0000-0000-000000000007',
   'Keyboard double-typing on E and R keys', 'Multiple keys registering double strokes during terminal work.',
   'closed', 'medium', 'hardware', 8500.00, 7900.00, 'INR', 'Dell ProSupport India', 'Replaced palmrest and keyboard deck.',
   now() - interval '18 months', now() - interval '18 months' + interval '1 day', now() - interval '18 months' + interval '3 days', now() - interval '18 months' + interval '4 days', (current_date - 535)),

  ('50000000-0000-0000-0000-000000000005', '40000000-0000-0000-0000-000000000012', '40000000-0000-0000-0000-000000000007',
   'Right display hinge cracked', 'Lid wobbles and plastic bezel separates when closing laptop.',
   'closed', 'medium', 'damage', 9500.00, 9200.00, 'INR', 'Dell ProSupport India', 'Replaced hinge kit and back cover.',
   now() - interval '12 months', now() - interval '12 months' + interval '5 hours', now() - interval '12 months' + interval '3 days', now() - interval '12 months' + interval '4 days', (current_date - 355)),

  ('50000000-0000-0000-0000-000000000005', '40000000-0000-0000-0000-000000000012', '40000000-0000-0000-0000-000000000003',
   'NVMe SSD SMART critical media error', 'BIOS pre-boot warning showing 14% remaining spare blocks.',
   'closed', 'critical', 'hardware', 11000.00, 10500.00, 'INR', 'Internal IT Lab', 'Cloned OS image to new 1TB Samsung 990 Pro NVMe.',
   now() - interval '5 months', now() - interval '5 months' + interval '2 hours', now() - interval '5 months' + interval '1 day', now() - interval '5 months' + interval '2 days', (current_date - 148)),

  ('50000000-0000-0000-0000-000000000005', '40000000-0000-0000-0000-000000000012', '40000000-0000-0000-0000-000000000003',
   'Intermittent Wi-Fi 6E card dropouts', 'Killer AX1675 disappears from Device Manager after sleep/wake.',
   'open', 'high', 'hardware', 4500.00, NULL, 'INR', 'Internal IT Lab', NULL,
   now() - interval '1 day', NULL, NULL, NULL, current_date + 4),

  -- === AST-0039 (Cisco Catalyst Switch): 3 Repairs ===
  ('50000000-0000-0000-0000-000000000039', '40000000-0000-0000-0000-000000000008', '40000000-0000-0000-0000-000000000008',
   'Redundant PSU fan fault alarm', 'SNMP alert on PSU-2 thermal sensor exceeding 72C.',
   'closed', 'high', 'hardware', 22000.00, 19800.00, 'INR', 'Cisco SmartNet India', 'RMA swapped PWR-C5-600WAC power module.',
   now() - interval '15 months', now() - interval '15 months' + interval '2 hours', now() - interval '15 months' + interval '2 days', now() - interval '15 months' + interval '3 days', (current_date - 445)),

  ('50000000-0000-0000-0000-000000000039', '40000000-0000-0000-0000-000000000008', '40000000-0000-0000-0000-000000000008',
   'IOS-XE memory leak & unexpected reload', 'Switch rebooted twice during peak office hours; crashinfo indicates memory leak.',
   'closed', 'critical', 'software', 0.00, 0.00, 'INR', 'Internal Network Ops', 'Upgraded IOS-XE to recommended 17.9.5a release.',
   now() - interval '7 months', now() - interval '7 months' + interval '1 hour', now() - interval '7 months' + interval '8 hours', now() - interval '7 months' + interval '1 day', (current_date - 208)),

  ('50000000-0000-0000-0000-000000000039', '40000000-0000-0000-0000-000000000008', '40000000-0000-0000-0000-000000000008',
   'SFP uplink port Gi1/1/3 CRC errors', 'High packet drop rate on trunk uplink; transceiver swap did not resolve.',
   'waiting_parts', 'high', 'hardware', 28000.00, NULL, 'INR', 'Cisco SmartNet India', NULL,
   now() - interval '5 days', now() - interval '4 days', NULL, NULL, current_date + 5),

  -- === AST-0021 (LG UltraFine Monitor): 3 Repairs ===
  ('50000000-0000-0000-0000-000000000021', '40000000-0000-0000-0000-000000000014', '40000000-0000-0000-0000-000000000003',
   'Severe backlight bleed on lower bezel', 'Uneven brightness impacting UI color reviews.',
   'closed', 'medium', 'hardware', 14000.00, 0.00, 'INR', 'LG Service Center Bengaluru', 'Panel replaced under warranty.',
   now() - interval '16 months', now() - interval '16 months' + interval '1 day', now() - interval '16 months' + interval '6 days', now() - interval '16 months' + interval '7 days', (current_date - 470)),

  ('50000000-0000-0000-0000-000000000021', '40000000-0000-0000-0000-000000000014', '40000000-0000-0000-0000-000000000003',
   'USB-C PD power delivery disconnects', 'Drops laptop charging intermittently when bumped.',
   'closed', 'medium', 'hardware', 7500.00, 6800.00, 'INR', 'LG Service Center Bengaluru', 'Replaced main I/O controller PCB.',
   now() - interval '8 months', now() - interval '8 months' + interval '1 day', now() - interval '8 months' + interval '4 days', now() - interval '8 months' + interval '5 days', (current_date - 235)),

  ('50000000-0000-0000-0000-000000000021', '40000000-0000-0000-0000-000000000014', '40000000-0000-0000-0000-000000000003',
   'Ergo arm gas-spring sags slowly', 'Monitor drops to lowest height over 30 minutes.',
   'resolved', 'low', 'hardware', 5500.00, 4900.00, 'INR', 'LG Service Center Bengaluru', 'Installed replacement Ergo C-clamp arm.',
   now() - interval '2 months', now() - interval '2 months' + interval '1 day', now() - interval '2 months' + interval '3 days', NULL, (current_date - 55)),

  -- === 11 Additional Tickets Across Other Assets ===
  ('50000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000003',
   'MagSafe charger cable frayed', 'Insulation near magnetic plug cracked; replacement requested.',
   'closed', 'low', 'hardware', 4900.00, 4900.00, 'INR', 'Imagine Apple Business', 'Issued new 96W USB-C power adapter and MagSafe 3 cable.',
   now() - interval '6 months', now() - interval '6 months' + interval '2 hours', now() - interval '6 months' + interval '1 day', now() - interval '6 months' + interval '1 day', (current_date - 178)),

  ('50000000-0000-0000-0000-000000000007', '40000000-0000-0000-0000-000000000006', '40000000-0000-0000-0000-000000000003',
   'Speaker crackling at >70% volume', 'Right speaker distorts during video calls.',
   'in_progress', 'medium', 'hardware', 9000.00, NULL, 'INR', 'Apple Authorized Service Bengaluru', NULL,
   now() - interval '3 days', now() - interval '2 days', NULL, NULL, current_date + 4),

  ('50000000-0000-0000-0000-000000000011', '40000000-0000-0000-0000-000000000017', '40000000-0000-0000-0000-000000000007',
   'Webcam privacy shutter jammed', 'Physical shutter stuck half-closed; camera unusable on Zoom.',
   'open', 'medium', 'hardware', 3500.00, NULL, 'INR', 'Dell ProSupport India', NULL,
   now() - interval '2 days', NULL, NULL, NULL, current_date + 5),

  ('50000000-0000-0000-0000-000000000014', '40000000-0000-0000-0000-000000000007', '40000000-0000-0000-0000-000000000007',
   'BIOS firmware update & thermal repaste', 'Preventive thermal tune-up after 18 months of field use.',
   'closed', 'low', 'preventive', 1500.00, 1200.00, 'INR', 'Internal IT Lab', 'Updated BIOS 1.24, replaced thermal paste; idle temp down 11C.',
   now() - interval '3 months', now() - interval '3 months' + interval '3 hours', now() - interval '3 months' + interval '1 day', now() - interval '3 months' + interval '1 day', (current_date - 88)),

  ('50000000-0000-0000-0000-000000000024', '40000000-0000-0000-0000-000000000011', '40000000-0000-0000-0000-000000000003',
   'Built-in Ethernet port not negotiating gigabit', 'Monitor USB-C dock NIC stuck at 100Mbps.',
   'resolved', 'low', 'software', 0.00, 0.00, 'INR', 'Internal IT Lab', 'Flashed Dell U3423WE firmware M2T103; 1Gbps link restored.',
   now() - interval '1 month', now() - interval '1 month' + interval '4 hours', now() - interval '1 month' + interval '1 day', NULL, (current_date - 28)),

  ('50000000-0000-0000-0000-000000000031', '40000000-0000-0000-0000-000000000013', '40000000-0000-0000-0000-000000000003',
   'Cracked screen protector & loose USB-C port', 'Dropped during QA walk-test; port intermittently disconnects from Xcode.',
   'open', 'high', 'damage', 8500.00, NULL, 'INR', 'Apple Authorized Service Bengaluru', NULL,
   now() - interval '1 day', NULL, NULL, NULL, current_date + 6),

  ('50000000-0000-0000-0000-000000000035', '40000000-0000-0000-0000-000000000019', '40000000-0000-0000-0000-000000000007',
   'Battery health at 76% service warning', 'Needs fresh battery before next field audit assignment.',
   'closed', 'low', 'preventive', 8800.00, 8800.00, 'INR', 'Imagine Apple Business', 'Replaced battery; health now 100%.',
   now() - interval '3 months', now() - interval '3 months' + interval '1 day', now() - interval '3 months' + interval '2 days', now() - interval '3 months' + interval '2 days', (current_date - 85)),

  ('50000000-0000-0000-0000-000000000042', '40000000-0000-0000-0000-000000000008', '40000000-0000-0000-0000-000000000008',
   'AP losing PoE link after power surge', 'Floor 3 Studio AP rebooting every few hours.',
   'closed', 'high', 'hardware', 3200.00, 2800.00, 'INR', 'Internal Network Ops', 'Replaced damaged Cat6A patch run and PoE injector.',
   now() - interval '2 months', now() - interval '2 months' + interval '2 hours', now() - interval '2 months' + interval '5 hours', now() - interval '2 months' + interval '1 day', (current_date - 59)),

  ('50000000-0000-0000-0000-000000000046', '40000000-0000-0000-0000-000000000008', '40000000-0000-0000-0000-000000000008',
   'PoE budget alarm on ports 17-24', 'Pune Ops switch dropping IP phones under full load.',
   'waiting_parts', 'medium', 'hardware', 16500.00, NULL, 'INR', 'HPE Aruba Support India', NULL,
   now() - interval '4 days', now() - interval '3 days', NULL, NULL, current_date + 7),

  ('50000000-0000-0000-0000-000000000051', '40000000-0000-0000-0000-000000000017', '40000000-0000-0000-0000-000000000007',
   'Chair pneumatic cylinder squeaking', 'Height adjustment slips down slightly when seated.',
   'closed', 'low', 'hardware', 4200.00, 3900.00, 'INR', 'Steelcase India Service', 'Replaced Class-4 gas lift cylinder.',
   now() - interval '5 months', now() - interval '5 months' + interval '2 days', now() - interval '5 months' + interval '5 days', now() - interval '5 months' + interval '6 days', (current_date - 144)),

  ('50000000-0000-0000-0000-000000000056', '40000000-0000-0000-0000-000000000009', '40000000-0000-0000-0000-000000000003',
   'Shared Floor 2 printer paper jam in Tray 2', 'Reported via QR scan on AST-0056: paper pickup roller slipping.',
   'closed', 'low', 'hardware', 2500.00, 2200.00, 'INR', 'HP Business India', 'Cleaned feed rollers and replaced Tray 2 separation pad.',
   now() - interval '45 days', now() - interval '45 days' + interval '1 hour', now() - interval '45 days' + interval '3 hours', now() - interval '44 days', (current_date - 43));

-- -----------------------------------------------------------------------------
-- 8. 6 Maintenance Schedules (costs in INR)
-- -----------------------------------------------------------------------------
INSERT INTO public.maintenance_schedules (
  asset_id, title, description, frequency_days, last_performed_at, next_due_date, assigned_to, estimated_cost, currency, is_active, created_by
) VALUES
  ('50000000-0000-0000-0000-000000000039', 'Core Switch Firmware & Config Backup', 'Verify IOS-XE security patches and archive running-config.', 90, current_date - 80, current_date + 10, '40000000-0000-0000-0000-000000000008', 0.00, 'INR', true, '40000000-0000-0000-0000-000000000001'),
  ('50000000-0000-0000-0000-000000000040', 'Edge Firewall Security & Rule Audit', 'Audit FortiGate policies, IPS signatures, and HA failover.', 90, current_date - 75, current_date + 15, '40000000-0000-0000-0000-000000000008', 0.00, 'INR', true, '40000000-0000-0000-0000-000000000001'),
  ('50000000-0000-0000-0000-000000000044', 'Rack UPS Battery Load Test', 'Run APC self-test and inspect battery cell voltages.', 180, current_date - 170, current_date + 10, '40000000-0000-0000-0000-000000000003', 3500.00, 'INR', true, '40000000-0000-0000-0000-000000000004'),
  ('50000000-0000-0000-0000-000000000045', 'NAS RAID Scrub & SMART Check', 'Run monthly data scrubbing and verify drive health.', 30, current_date - 25, current_date + 5, '40000000-0000-0000-0000-000000000003', 0.00, 'INR', true, '40000000-0000-0000-0000-000000000001'),
  ('50000000-0000-0000-0000-000000000055', 'Boardroom AV Firmware & Mic Check', 'Update CollabOS and verify tabletop mic pods.', 90, current_date - 45, current_date + 45, '40000000-0000-0000-0000-000000000003', 0.00, 'INR', true, '40000000-0000-0000-0000-000000000004'),
  ('50000000-0000-0000-0000-000000000049', 'Motorized Desk Actuator Inspection', 'Inspect dual-motor calibration and cable trays.', 180, current_date - 160, current_date + 20, '40000000-0000-0000-0000-000000000007', 1000.00, 'INR', true, '40000000-0000-0000-0000-000000000004');

-- -----------------------------------------------------------------------------
-- 9. 6 Asset Requests
-- -----------------------------------------------------------------------------
INSERT INTO public.requests (
  requester_id, department_id, category_id, asset_id, request_type,
  title, justification, priority, status, needed_by,
  reviewed_by, reviewed_at, review_notes, fulfilled_at
) VALUES
  ('40000000-0000-0000-0000-000000000009', '10000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', 'replacement',
   'Replacement MacBook Pro (4th repair on AST-0001)', 'Current laptop AST-0001 has had 4 hardware failures this year and is currently under repair.',
   'high', 'pending', current_date + 7, NULL, NULL, NULL, NULL),

  ('40000000-0000-0000-0000-000000000012', '10000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000002', NULL, 'new_asset',
   'Secondary 27" 4K Monitor for SRE On-Call Desk', 'Need second display for Grafana dashboards and incident response logs.',
   'medium', 'pending', current_date + 14, NULL, NULL, NULL, NULL),

  ('40000000-0000-0000-0000-000000000015', '10000000-0000-0000-0000-000000000004', '30000000-0000-0000-0000-000000000003', '50000000-0000-0000-0000-000000000033', 'new_asset',
   'iPad Pro for Customer Roadmap Demos', 'Upcoming enterprise client visits in Mumbai and Bengaluru.',
   'medium', 'approved', current_date + 5, '40000000-0000-0000-0000-000000000006', now() - interval '1 day', 'Approved from available Design pool (AST-0033).', NULL),

  ('40000000-0000-0000-0000-000000000017', '10000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000005', NULL, 'upgrade',
   'Motorized Standing Desk Upgrade', 'Ergonomic request for Mumbai Finance wing.',
   'low', 'pending', current_date + 30, NULL, NULL, NULL, NULL),

  ('40000000-0000-0000-0000-000000000010', '10000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000006', NULL, 'new_asset',
   'Noise-Cancelling Headset for Pair Programming', 'Open floor acoustics during architecture reviews.',
   'low', 'rejected', current_date + 10, '40000000-0000-0000-0000-000000000002', now() - interval '5 days', 'Please use annual WFH/peripherals allowance for personal headsets.', NULL),

  ('40000000-0000-0000-0000-000000000016', '10000000-0000-0000-0000-000000000004', '30000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000016', 'new_asset',
   'New Joiner Laptop - Divya Bhat', 'Onboarding workstation for UX Research team.',
   'high', 'fulfilled', current_date - 60, '40000000-0000-0000-0000-000000000006', now() - interval '62 days', 'Approved and assigned AST-0016.', now() - interval '60 days');

-- -----------------------------------------------------------------------------
-- 10. 8 Notifications
-- -----------------------------------------------------------------------------
INSERT INTO public.notifications (user_id, title, message, type, entity_type, entity_id, link, is_read) VALUES
  ('40000000-0000-0000-0000-000000000001', 'Warranty Expiring This Month', 'MacBook Pro 16" M2 Pro (AST-0001) warranty expires this month.', 'warranty', 'asset', '50000000-0000-0000-0000-000000000001', '/assets/50000000-0000-0000-0000-000000000001', false),
  ('40000000-0000-0000-0000-000000000001', 'Warranty Expiring This Month', 'Dell UltraSharp U2723QE (AST-0019) warranty expires this month.', 'warranty', 'asset', '50000000-0000-0000-0000-000000000019', '/assets/50000000-0000-0000-0000-000000000019', false),
  ('40000000-0000-0000-0000-000000000001', 'Warranty Expiring This Month', 'Cisco Catalyst 9200L-48P (AST-0039) warranty expires this month.', 'warranty', 'asset', '50000000-0000-0000-0000-000000000039', '/assets/50000000-0000-0000-0000-000000000039', false),
  ('40000000-0000-0000-0000-000000000002', 'New Asset Replacement Request', 'Priya Sharma requested a replacement laptop for AST-0001 (4 repairs).', 'request', 'asset', '50000000-0000-0000-0000-000000000001', '/requests', false),
  ('40000000-0000-0000-0000-000000000002', 'High-Repair Alert: Engineering', 'AST-0001 and AST-0005 have exceeded 3 repairs. Review replacement ROI.', 'warning', 'asset', '50000000-0000-0000-0000-000000000005', '/analytics', false),
  ('40000000-0000-0000-0000-000000000003', 'Critical Ticket Assigned', 'Display flexgate flicker on AST-0001 is assigned to you.', 'maintenance', 'asset', '50000000-0000-0000-0000-000000000001', '/maintenance', false),
  ('40000000-0000-0000-0000-000000000003', 'New Ticket Assigned', 'Intermittent Wi-Fi 6E card dropouts on AST-0005 is assigned to you.', 'maintenance', 'asset', '50000000-0000-0000-0000-000000000005', '/maintenance', false),
  ('40000000-0000-0000-0000-000000000009', 'Repair In Progress', 'Your ticket for AST-0001 is now in progress with Vikram Nair.', 'maintenance', 'asset', '50000000-0000-0000-0000-000000000001', '/maintenance', false);

COMMIT;
