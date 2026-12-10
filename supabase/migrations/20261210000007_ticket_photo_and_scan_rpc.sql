-- =============================================================================
-- AssetFlow - Migration 0007: Ticket Photos, Storage Bucket & QR Scan Lookup RPC
-- =============================================================================

-- 1. Add photo_url to maintenance_tickets
ALTER TABLE public.maintenance_tickets
  ADD COLUMN IF NOT EXISTS photo_url text;

-- 2. Create public bucket for maintenance ticket photos (max 5 MB, images only)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'ticket-photos',
  'ticket-photos',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO NOTHING;

-- Storage RLS policies for ticket-photos (any authenticated user can upload/view)
DROP POLICY IF EXISTS "ticket_photos_select" ON storage.objects;
CREATE POLICY "ticket_photos_select"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'ticket-photos');

DROP POLICY IF EXISTS "ticket_photos_insert" ON storage.objects;
CREATE POLICY "ticket_photos_insert"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'ticket-photos');

DROP POLICY IF EXISTS "ticket_photos_update" ON storage.objects;
CREATE POLICY "ticket_photos_update"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'ticket-photos')
  WITH CHECK (bucket_id = 'ticket-photos');

DROP POLICY IF EXISTS "ticket_photos_delete" ON storage.objects;
CREATE POLICY "ticket_photos_delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'ticket-photos'
    AND (select private.get_my_role()) IN ('admin', 'manager', 'technician')
  );

-- 3. QR Scan Lookup RPC: allows any authenticated user to look up an asset
--    by asset_tag or qr_code (case-insensitive) for mobile scanning & issue reporting.
CREATE OR REPLACE FUNCTION public.lookup_asset_by_tag(p_tag text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_id uuid := auth.uid();
  v_clean text := btrim(p_tag);
  v_asset record;
  v_history jsonb;
BEGIN
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF v_clean IS NULL OR v_clean = '' THEN
    RETURN NULL;
  END IF;

  -- Support scanning a full URL like https://.../scan?tag=AST-0001 or .../assets/<uuid>
  IF v_clean ~* '[?&]tag=([^&]+)' THEN
    v_clean := substring(v_clean FROM '[?&]tag=([^&]+)');
  END IF;

  SELECT
    a.id,
    a.asset_tag,
    a.name,
    a.serial_number,
    a.manufacturer,
    a.model,
    a.status,
    a.condition,
    a.department_id,
    a.current_assignee_id,
    a.image_url,
    a.warranty_expiry,
    a.qr_code,
    c.name AS category_name,
    d.name AS department_name,
    l.name AS location_name,
    p.full_name AS assignee_name
  INTO v_asset
  FROM public.assets a
  LEFT JOIN public.categories c ON c.id = a.category_id
  LEFT JOIN public.departments d ON d.id = a.department_id
  LEFT JOIN public.locations l ON l.id = a.location_id
  LEFT JOIN public.profiles p ON p.id = a.current_assignee_id
  WHERE lower(a.asset_tag) = lower(v_clean)
     OR lower(a.qr_code) = lower(v_clean)
     OR a.id::text = v_clean
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT COALESCE(
    jsonb_agg(item ORDER BY item_at DESC),
    '[]'::jsonb
  )
  INTO v_history
  FROM (
    SELECT
      al.assigned_at AS item_at,
      jsonb_build_object(
        'id', al.id,
        'kind', 'allocation',
        'title', CASE
          WHEN al.returned_at IS NOT NULL THEN 'Returned by ' || COALESCE(ep.full_name, 'Employee')
          ELSE 'Assigned to ' || COALESCE(ep.full_name, 'Employee')
        END,
        'subtitle', COALESCE(al.notes, al.return_notes, 'Condition: ' || al.condition_on_assign),
        'timestamp', COALESCE(al.returned_at, al.assigned_at),
        'status', CASE WHEN al.returned_at IS NOT NULL THEN 'returned' ELSE 'active' END
      ) AS item
    FROM public.allocations al
    LEFT JOIN public.profiles ep ON ep.id = al.employee_id
    WHERE al.asset_id = v_asset.id
    UNION ALL
    SELECT
      mt.opened_at AS item_at,
      jsonb_build_object(
        'id', mt.id,
        'kind', 'ticket',
        'title', mt.ticket_number || ' · ' || mt.title,
        'subtitle', COALESCE(mt.issue_type, 'Maintenance') || ' · ' || replace(mt.status::text, '_', ' '),
        'timestamp', mt.opened_at,
        'status', mt.status::text
      ) AS item
    FROM public.maintenance_tickets mt
    WHERE mt.asset_id = v_asset.id
    ORDER BY item_at DESC
    LIMIT 10
  ) sub;

  RETURN jsonb_build_object(
    'id', v_asset.id,
    'asset_tag', v_asset.asset_tag,
    'name', v_asset.name,
    'serial_number', v_asset.serial_number,
    'manufacturer', v_asset.manufacturer,
    'model', v_asset.model,
    'status', v_asset.status,
    'condition', v_asset.condition,
    'department_id', v_asset.department_id,
    'current_assignee_id', v_asset.current_assignee_id,
    'image_url', v_asset.image_url,
    'warranty_expiry', v_asset.warranty_expiry,
    'qr_code', v_asset.qr_code,
    'category_name', v_asset.category_name,
    'department_name', v_asset.department_name,
    'location_name', v_asset.location_name,
    'assignee_name', v_asset.assignee_name,
    'history', v_history
  );
END;
$$;

REVOKE ALL ON FUNCTION public.lookup_asset_by_tag(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.lookup_asset_by_tag(text) TO authenticated;
