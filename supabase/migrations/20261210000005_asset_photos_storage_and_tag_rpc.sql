-- =============================================================================
-- AssetFlow - Migration 0005: Asset Photos Storage Bucket & Auto Tag RPC
-- =============================================================================

-- 1. Create public bucket for asset photos (max 5 MB, image MIME types only)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'asset-photos',
  'asset-photos',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO NOTHING;

-- 2. Storage RLS policies (SELECT + INSERT + UPDATE required for upsert: true)
DROP POLICY IF EXISTS "asset_photos_select" ON storage.objects;
CREATE POLICY "asset_photos_select"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'asset-photos');

DROP POLICY IF EXISTS "asset_photos_insert" ON storage.objects;
CREATE POLICY "asset_photos_insert"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'asset-photos'
    AND (select private.get_my_role()) IN ('admin', 'manager')
  );

DROP POLICY IF EXISTS "asset_photos_update" ON storage.objects;
CREATE POLICY "asset_photos_update"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'asset-photos'
    AND (select private.get_my_role()) IN ('admin', 'manager')
  )
  WITH CHECK (
    bucket_id = 'asset-photos'
    AND (select private.get_my_role()) IN ('admin', 'manager')
  );

DROP POLICY IF EXISTS "asset_photos_delete" ON storage.objects;
CREATE POLICY "asset_photos_delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'asset-photos'
    AND (select private.get_my_role()) IN ('admin', 'manager')
  );

-- 3. Auto-generate next sequential AST-XXXX tag across all departments
CREATE OR REPLACE FUNCTION public.generate_next_asset_tag()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  v_caller_id uuid := auth.uid();
  v_caller_role public.user_role;
  v_max_num integer;
BEGIN
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT private.get_my_role() INTO v_caller_role;
  IF v_caller_role NOT IN ('admin', 'manager') THEN
    RAISE EXCEPTION 'Only admins and managers can generate asset tags';
  END IF;

  SELECT COALESCE(
    MAX(
      CASE
        WHEN a.asset_tag ~ '^AST-[0-9]+$'
          THEN substring(a.asset_tag FROM 5)::integer
        ELSE 0
      END
    ),
    0
  )
  INTO v_max_num
  FROM public.assets a;

  RETURN 'AST-' || lpad((v_max_num + 1)::text, 4, '0');
END;
$$;

REVOKE ALL ON FUNCTION public.generate_next_asset_tag() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.generate_next_asset_tag() TO authenticated;
