'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Camera,
  Check,
  Cpu,
  IndianRupee,
  Loader2,
  MapPin,
  Plus,
  RefreshCw,
  Tag,
  Trash2,
  Upload,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { UserRole } from '@/lib/auth';
import {
  ASSET_CONDITIONS,
  type AssetCondition,
  type AssetStatus,
  type CategoryOption,
  type DepartmentOption,
  type LocationOption,
} from '@/lib/assets-data';
import { formatINR } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { StatusChip, type AssetChipStatus } from '@/components/ui/status-chip';
import { Textarea } from '@/components/ui/textarea';

export interface EditableAssetRecord {
  id: string;
  asset_tag: string;
  name: string;
  description: string | null;
  serial_number: string | null;
  manufacturer: string | null;
  model: string | null;
  category_id: string;
  department_id: string | null;
  location_id: string | null;
  status: AssetStatus;
  condition: string;
  purchase_date: string;
  purchase_cost: number;
  salvage_value: number;
  useful_life_months: number;
  warranty_expiry: string | null;
  vendor: string | null;
  invoice_number: string | null;
  image_url: string | null;
  qr_code: string | null;
  specs: Record<string, unknown> | null;
  notes: string | null;
}

interface SpecPair {
  id: string;
  key: string;
  value: string;
}

interface AssetFormProps {
  mode: 'create' | 'edit';
  suggestedTag?: string;
  initialAsset?: EditableAssetRecord;
  categories: CategoryOption[];
  locations: LocationOption[];
  departments: DepartmentOption[];
  userId: string;
  userRole: UserRole;
  userDepartmentId: string | null;
}

const EDITABLE_STATUS_OPTIONS: Array<{ value: AssetStatus; label: string }> = [
  { value: 'available', label: 'In stock (Available)' },
  { value: 'under_maintenance', label: 'Under maintenance' },
  { value: 'retired', label: 'Retired' },
  { value: 'lost', label: 'Lost' },
  { value: 'disposed', label: 'Disposed' },
];

function initialSpecsToPairs(specs: Record<string, unknown> | null | undefined): SpecPair[] {
  if (!specs || typeof specs !== 'object') return [];
  return Object.entries(specs).map(([key, value], idx) => ({
    id: `spec-${idx}-${key}`,
    key,
    value: value === null || value === undefined ? '' : String(value),
  }));
}

export function AssetForm({
  mode,
  suggestedTag = 'AST-0001',
  initialAsset,
  categories,
  locations,
  departments,
  userId,
  userRole,
  userDepartmentId,
}: AssetFormProps) {
  const router = useRouter();
  const isEdit = mode === 'edit' && Boolean(initialAsset);
  const defaultCategory = categories[0];

  // Section 1: Identification & Photo
  const [assetTag, setAssetTag] = useState(
    initialAsset?.asset_tag ?? suggestedTag
  );
  const [regeneratingTag, setRegeneratingTag] = useState(false);
  const [name, setName] = useState(initialAsset?.name ?? '');
  const [categoryId, setCategoryId] = useState(
    initialAsset?.category_id ?? defaultCategory?.id ?? ''
  );
  const [serialNumber, setSerialNumber] = useState(
    initialAsset?.serial_number ?? ''
  );
  const [manufacturer, setManufacturer] = useState(
    initialAsset?.manufacturer ?? ''
  );
  const [model, setModel] = useState(initialAsset?.model ?? '');
  const [description, setDescription] = useState(
    initialAsset?.description ?? ''
  );
  const [imageUrl, setImageUrl] = useState<string | null>(
    initialAsset?.image_url ?? null
  );
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  // Section 2: Organization, Status & Condition
  const [departmentId, setDepartmentId] = useState(
    initialAsset?.department_id ??
      (userRole === 'manager' && userDepartmentId ? userDepartmentId : '')
  );
  const [locationId, setLocationId] = useState(initialAsset?.location_id ?? '');
  const [status, setStatus] = useState<AssetStatus>(
    initialAsset?.status ?? 'available'
  );
  const [condition, setCondition] = useState<AssetCondition>(
    (initialAsset?.condition as AssetCondition) ?? 'good'
  );

  // Section 3: Purchase, Financial & Warranty
  const [purchaseDate, setPurchaseDate] = useState(
    initialAsset?.purchase_date ?? new Date().toISOString().slice(0, 10)
  );
  const [purchaseCost, setPurchaseCost] = useState(
    initialAsset ? String(initialAsset.purchase_cost) : ''
  );
  const [salvageValue, setSalvageValue] = useState(
    initialAsset ? String(initialAsset.salvage_value) : '0'
  );
  const [salvageTouched, setSalvageTouched] = useState(isEdit);
  const [usefulLifeMonths, setUsefulLifeMonths] = useState(
    initialAsset
      ? String(initialAsset.useful_life_months)
      : String((defaultCategory?.useful_life_years ?? 3) * 12)
  );
  const [warrantyExpiry, setWarrantyExpiry] = useState(
    initialAsset?.warranty_expiry ?? ''
  );
  const [vendor, setVendor] = useState(initialAsset?.vendor ?? '');
  const [invoiceNumber, setInvoiceNumber] = useState(
    initialAsset?.invoice_number ?? ''
  );

  // Section 4: Specs & Notes
  const [specPairs, setSpecPairs] = useState<SpecPair[]>(() =>
    initialSpecsToPairs(initialAsset?.specs)
  );
  const [notes, setNotes] = useState(initialAsset?.notes ?? '');

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === categoryId) ?? null,
    [categories, categoryId]
  );

  const handleCategoryChange = (nextCategoryId: string) => {
    setCategoryId(nextCategoryId);
    if (!isEdit) {
      const cat = categories.find((c) => c.id === nextCategoryId);
      if (cat) {
        setUsefulLifeMonths(String(cat.useful_life_years * 12));
        const costNum = Number(purchaseCost);
        if (!salvageTouched && Number.isFinite(costNum) && costNum > 0) {
          setSalvageValue(
            String(Math.round((costNum * cat.default_salvage_percent) / 100))
          );
        }
      }
    }
  };

  const handlePurchaseCostChange = (val: string) => {
    setPurchaseCost(val);
    if (!isEdit && !salvageTouched && selectedCategory) {
      const costNum = Number(val);
      if (Number.isFinite(costNum) && costNum >= 0) {
        setSalvageValue(
          String(
            Math.round(
              (costNum * selectedCategory.default_salvage_percent) / 100
            )
          )
        );
      }
    }
  };

  const handleRegenerateTag = async () => {
    setRegeneratingTag(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc('generate_next_asset_tag');
      if (!error && data) {
        setAssetTag(data);
      }
    } finally {
      setRegeneratingTag(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setPhotoError(null);
    if (!file.type.startsWith('image/')) {
      setPhotoError('Please choose a PNG, JPG, WebP, or GIF image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setPhotoError('Image must be 5 MB or smaller.');
      return;
    }

    setUploadingPhoto(true);
    try {
      const supabase = createClient();
      const ext = file.name.split('.').pop()?.toLowerCase() || 'png';
      const safeTag = (assetTag || 'asset')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-_]/g, '-');
      const path = `${safeTag}-${Date.now()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from('asset-photos')
        .upload(path, file, {
          upsert: true,
          contentType: file.type,
        });

      if (uploadError) {
        setPhotoError(uploadError.message);
        return;
      }

      const { data: publicUrlData } = supabase.storage
        .from('asset-photos')
        .getPublicUrl(path);

      setImageUrl(publicUrlData.publicUrl);
    } catch (err) {
      setPhotoError(
        err instanceof Error ? err.message : 'Photo upload failed.'
      );
    } finally {
      setUploadingPhoto(false);
    }
  };

  const addSpecRow = () => {
    setSpecPairs((prev) => [
      ...prev,
      { id: `spec-${Date.now()}-${prev.length}`, key: '', value: '' },
    ]);
  };

  const updateSpecRow = (id: string, field: 'key' | 'value', val: string) => {
    setSpecPairs((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: val } : row))
    );
  };

  const removeSpecRow = (id: string) => {
    setSpecPairs((prev) => prev.filter((row) => row.id !== id));
  };

  // Live depreciation preview
  const depreciationPreview = useMemo(() => {
    const cost = Number(purchaseCost);
    const salvage = Number(salvageValue || 0);
    const life = Number(usefulLifeMonths || 0);
    if (
      !Number.isFinite(cost) ||
      cost < 0 ||
      !Number.isFinite(salvage) ||
      salvage < 0 ||
      !Number.isFinite(life) ||
      life <= 0
    ) {
      return null;
    }
    const depreciable = Math.max(cost - salvage, 0);
    const monthly = depreciable / life;
    let monthsInService = 0;
    if (purchaseDate) {
      const pDate = new Date(`${purchaseDate}T00:00:00`);
      const now = new Date();
      if (!Number.isNaN(pDate.getTime())) {
        const diffMonths =
          (now.getFullYear() - pDate.getFullYear()) * 12 +
          (now.getMonth() - pDate.getMonth());
        monthsInService = Math.min(Math.max(diffMonths, 0), life);
      }
    }
    const accumulated = Math.min(depreciable, monthly * monthsInService);
    const currentVal = Math.max(salvage, cost - accumulated);
    return {
      monthly,
      currentVal,
      monthsInService,
    };
  }, [purchaseCost, salvageValue, usefulLifeMonths, purchaseDate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedTag = assetTag.trim().toUpperCase();
    const trimmedName = name.trim();
    const costNum = Number(purchaseCost);
    const salvageNum = Number(salvageValue || 0);
    const lifeNum = Math.round(Number(usefulLifeMonths));

    if (!trimmedTag) {
      setFormError('Asset tag is required.');
      return;
    }
    if (!trimmedName) {
      setFormError('Asset name is required.');
      return;
    }
    if (!categoryId) {
      setFormError('Please select a category.');
      return;
    }
    if (!purchaseDate) {
      setFormError('Purchase date is required.');
      return;
    }
    if (!Number.isFinite(costNum) || costNum < 0) {
      setFormError('Purchase cost must be a valid non-negative amount.');
      return;
    }
    if (!Number.isFinite(salvageNum) || salvageNum < 0 || salvageNum > costNum) {
      setFormError(
        'Salvage value must be between ₹0 and the purchase cost.'
      );
      return;
    }
    if (!Number.isFinite(lifeNum) || lifeNum <= 0) {
      setFormError('Useful life (months) must be greater than 0.');
      return;
    }

    const specsObject: Record<string, string> = {};
    for (const pair of specPairs) {
      const k = pair.key.trim();
      const v = pair.value.trim();
      if (k && v) {
        specsObject[k] = v;
      }
    }

    const resolvedDeptId =
      userRole === 'manager' && userDepartmentId
        ? userDepartmentId
        : departmentId || null;

    setSubmitting(true);

    try {
      const supabase = createClient();

      if (isEdit && initialAsset) {
        const updatePayload = {
          asset_tag: trimmedTag,
          name: trimmedName,
          description: description.trim() || null,
          serial_number: serialNumber.trim() || null,
          manufacturer: manufacturer.trim() || null,
          model: model.trim() || null,
          category_id: categoryId,
          department_id: resolvedDeptId,
          location_id: locationId || null,
          status: initialAsset.status === 'assigned' ? 'assigned' : status,
          condition,
          purchase_date: purchaseDate,
          purchase_cost: costNum,
          salvage_value: salvageNum,
          useful_life_months: lifeNum,
          warranty_expiry: warrantyExpiry || null,
          vendor: vendor.trim() || null,
          invoice_number: invoiceNumber.trim() || null,
          image_url: imageUrl || null,
          qr_code: initialAsset.qr_code || trimmedTag,
          specs: specsObject,
          notes: notes.trim() || null,
        };

        const { data: updated, error: updateError } = await supabase
          .from('assets')
          .update(updatePayload)
          .eq('id', initialAsset.id)
          .select('id')
          .single();

        if (updateError) {
          setFormError(
            updateError.code === '23505'
              ? `Duplicate asset tag or serial number (${updateError.message}).`
              : updateError.message
          );
          setSubmitting(false);
          return;
        }

        router.push(`/assets/${updated.id}`);
        router.refresh();
        return;
      }

      const insertPayload = {
        asset_tag: trimmedTag,
        qr_code: trimmedTag,
        name: trimmedName,
        description: description.trim() || null,
        serial_number: serialNumber.trim() || null,
        manufacturer: manufacturer.trim() || null,
        model: model.trim() || null,
        category_id: categoryId,
        department_id: resolvedDeptId,
        location_id: locationId || null,
        status,
        condition,
        purchase_date: purchaseDate,
        purchase_cost: costNum,
        salvage_value: salvageNum,
        useful_life_months: lifeNum,
        warranty_expiry: warrantyExpiry || null,
        vendor: vendor.trim() || null,
        invoice_number: invoiceNumber.trim() || null,
        image_url: imageUrl || null,
        specs: specsObject,
        notes: notes.trim() || null,
        created_by: userId,
      };

      const { data: created, error: insertError } = await supabase
        .from('assets')
        .insert(insertPayload)
        .select('id')
        .single();

      if (insertError) {
        setFormError(
          insertError.code === '23505'
            ? `Duplicate asset tag or serial number (${insertError.message}).`
            : insertError.message
        );
        setSubmitting(false);
        return;
      }

      router.push(`/assets/${created.id}`);
      router.refresh();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save asset.');
      setSubmitting(false);
    }
  };

  const backHref = isEdit && initialAsset ? `/assets/${initialAsset.id}` : '/assets';

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5F6F68] hover:text-[#087F5B]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{isEdit ? 'Back to asset details' : 'Back to asset register'}</span>
          </Link>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-[#1C2B26]">
            {isEdit ? `Edit ${initialAsset?.asset_tag}` : 'Add new asset'}
          </h1>
          <p className="mt-0.5 text-sm text-[#5F6F68]">
            {isEdit
              ? 'Update hardware specifications, location, financial settings, or photo.'
              : 'Register a new asset with auto-generated tag ID, depreciation terms, and photo.'}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button type="button" variant="outline" asChild>
            <Link href={backHref}>Cancel</Link>
          </Button>
          <Button type="submit" disabled={submitting || uploadingPhoto}>
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Check className="h-4 w-4" />
            )}
            <span>{isEdit ? 'Save changes' : 'Create asset'}</span>
          </Button>
        </div>
      </div>

      {formError && (
        <div className="rounded-[14px] border border-[#F2805A]/50 bg-[#FFE9DE] px-4 py-3 text-sm font-medium text-[#B23A0E]">
          {formError}
        </div>
      )}

      {/* Section 1: Identification & Photo */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#E3F6EE] text-[#087F5B]">
              <Tag className="h-4 w-4" />
            </span>
            <div>
              <CardTitle>1. Identification &amp; Photo</CardTitle>
              <CardDescription>
                Asset tag ID, model metadata, and device photograph in Supabase Storage
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Photo Upload Column */}
          <div className="space-y-3 lg:col-span-4">
            <Label>Asset photograph</Label>
            <div className="overflow-hidden rounded-[14px] border border-[#E5ECE8] bg-[#F6F9F7]">
              {imageUrl ? (
                <div className="relative aspect-[4/3] w-full bg-white">
                  <img
                    src={imageUrl}
                    alt={name || 'Asset preview'}
                    className="h-full w-full object-cover"
                  />
                </div>
              ) : (
                <div className="flex aspect-[4/3] flex-col items-center justify-center px-4 text-center">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#E3F6EE] text-[#087F5B]">
                    <Camera className="h-5 w-5" />
                  </span>
                  <p className="mt-2.5 text-xs font-semibold text-[#1C2B26]">
                    No photo uploaded
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#5F6F68]">
                    PNG, JPG, WebP or GIF up to 5 MB
                  </p>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 border-t border-[#E5ECE8] bg-white px-3 py-2.5">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#E3F6EE] px-3 py-1.5 text-xs font-semibold text-[#087F5B] transition-colors hover:bg-[#D2EFE2]">
                  {uploadingPhoto ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Upload className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {uploadingPhoto
                      ? 'Uploading...'
                      : imageUrl
                        ? 'Replace photo'
                        : 'Upload photo'}
                  </span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className="hidden"
                    disabled={uploadingPhoto}
                    onChange={handlePhotoUpload}
                  />
                </label>

                {imageUrl && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setImageUrl(null)}
                    className="text-[#B23A0E] hover:bg-[#FFE9DE]/60 hover:text-[#B23A0E]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </Button>
                )}
              </div>
            </div>
            {photoError && (
              <p className="text-xs font-medium text-[#B23A0E]">{photoError}</p>
            )}
          </div>

          {/* Core Identity Fields */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-8">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="asset-tag">
                  Asset Tag ID <span className="text-[#B23A0E]">*</span>
                </Label>
                {!isEdit && (
                  <span className="rounded-full bg-[#E3F6EE] px-2 py-0.5 text-[10px] font-semibold text-[#087F5B]">
                    Auto-generated
                  </span>
                )}
              </div>
              <div className="flex gap-2">
                <Input
                  id="asset-tag"
                  value={assetTag}
                  onChange={(e) => setAssetTag(e.target.value.toUpperCase())}
                  placeholder="AST-0061"
                  className="font-mono font-semibold"
                  required
                />
                {!isEdit && (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={handleRegenerateTag}
                    disabled={regeneratingTag}
                    title="Regenerate next asset tag"
                    className="h-10 w-10 shrink-0"
                  >
                    <RefreshCw
                      className={`h-4 w-4 ${regeneratingTag ? 'animate-spin' : ''}`}
                    />
                  </Button>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="asset-category">
                Category <span className="text-[#B23A0E]">*</span>
              </Label>
              <Select
                id="asset-category"
                value={categoryId}
                onChange={(e) => handleCategoryChange(e.target.value)}
                required
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name} ({cat.code})
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="asset-name">
                Asset Name <span className="text-[#B23A0E]">*</span>
              </Label>
              <Input
                id="asset-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder='e.g. MacBook Pro 14" M4 Pro'
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="asset-serial">Serial Number</Label>
              <Input
                id="asset-serial"
                value={serialNumber}
                onChange={(e) => setSerialNumber(e.target.value)}
                placeholder="SN-MBP-2026-061"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="asset-manufacturer">Manufacturer</Label>
              <Input
                id="asset-manufacturer"
                value={manufacturer}
                onChange={(e) => setManufacturer(e.target.value)}
                placeholder="Apple, Dell, Lenovo..."
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="asset-model">Model</Label>
              <Input
                id="asset-model"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="MacBook Pro 14 M4 Pro"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="asset-description">Description</Label>
              <Textarea
                id="asset-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Brief hardware summary or intended team use..."
                rows={2}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Section 2: Organization, Status & Condition */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#E0F1FF] text-[#1F5A94]">
              <MapPin className="h-4 w-4" />
            </span>
            <div>
              <CardTitle>2. Organization, Status &amp; Condition</CardTitle>
              <CardDescription>
                Department ownership, office location, lifecycle status, and physical state
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1.5">
            <Label htmlFor="asset-department">Department</Label>
            <Select
              id="asset-department"
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              disabled={userRole === 'manager'}
            >
              <option value="">Unassigned department</option>
              {departments.map((dept) => (
                <option key={dept.id} value={dept.id}>
                  {dept.name} ({dept.code})
                </option>
              ))}
            </Select>
            {userRole === 'manager' && (
              <p className="text-[11px] text-[#5F6F68]">
                Scoped to your department.
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="asset-location">Location</Label>
            <Select
              id="asset-location"
              value={locationId}
              onChange={(e) => setLocationId(e.target.value)}
            >
              <option value="">No location selected</option>
              {locations.map((loc) => (
                <option key={loc.id} value={loc.id}>
                  {loc.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="asset-status">Status</Label>
            {isEdit && initialAsset?.status === 'assigned' ? (
              <div className="flex h-10 items-center justify-between rounded-xl border border-[#E5ECE8] bg-[#F6F9F7] px-3">
                <StatusChip status={'assigned' as AssetChipStatus} />
                <span className="text-[11px] text-[#5F6F68]">
                  Use Check in / Transfer
                </span>
              </div>
            ) : (
              <Select
                id="asset-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as AssetStatus)}
              >
                {EDITABLE_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="asset-condition">Condition</Label>
            <Select
              id="asset-condition"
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
        </CardContent>
      </Card>

      {/* Section 3: Purchase, Financial & Warranty */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFF6DC] text-[#8A5A00]">
              <IndianRupee className="h-4 w-4" />
            </span>
            <div>
              <CardTitle>3. Purchase, Financial &amp; Warranty</CardTitle>
              <CardDescription>
                INR valuation, straight-line depreciation parameters, and vendor warranty
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="asset-purchase-date">
                Purchase Date <span className="text-[#B23A0E]">*</span>
              </Label>
              <Input
                id="asset-purchase-date"
                type="date"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="asset-purchase-cost">
                Purchase Cost (INR) <span className="text-[#B23A0E]">*</span>
              </Label>
              <Input
                id="asset-purchase-cost"
                type="number"
                min="0"
                step="0.01"
                value={purchaseCost}
                onChange={(e) => handlePurchaseCostChange(e.target.value)}
                placeholder="199900"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="asset-salvage">Salvage Value (INR)</Label>
              <Input
                id="asset-salvage"
                type="number"
                min="0"
                step="0.01"
                value={salvageValue}
                onChange={(e) => {
                  setSalvageTouched(true);
                  setSalvageValue(e.target.value);
                }}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="asset-useful-life">Useful Life (Months)</Label>
              <Input
                id="asset-useful-life"
                type="number"
                min="1"
                step="1"
                value={usefulLifeMonths}
                onChange={(e) => setUsefulLifeMonths(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="asset-warranty">Warranty Expiry</Label>
              <Input
                id="asset-warranty"
                type="date"
                value={warrantyExpiry}
                onChange={(e) => setWarrantyExpiry(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="asset-vendor">Vendor</Label>
              <Input
                id="asset-vendor"
                value={vendor}
                onChange={(e) => setVendor(e.target.value)}
                placeholder="Imagine Apple Business"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="asset-invoice">Invoice Number</Label>
              <Input
                id="asset-invoice"
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                placeholder="INV-2026-001"
              />
            </div>
          </div>

          {depreciationPreview && Number(purchaseCost) > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5ECE8] bg-[#F6F9F7] px-4 py-3 text-xs">
              <div>
                <span className="font-semibold text-[#1C2B26]">
                  Straight-line depreciation preview
                </span>
                <p className="mt-0.5 text-[#5F6F68]">
                  Monthly depreciation{' '}
                  <strong className="text-[#1C2B26]">
                    {formatINR(depreciationPreview.monthly)}/mo
                  </strong>{' '}
                  · {depreciationPreview.monthsInService} of {usefulLifeMonths}{' '}
                  months in service
                </p>
              </div>
              <div className="text-right">
                <p className="text-[11px] text-[#5F6F68]">Estimated book value</p>
                <p className="text-sm font-bold text-[#087F5B]">
                  {formatINR(depreciationPreview.currentVal)}
                </p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Section 4: Specifications & Notes */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#E3F6EE] text-[#087F5B]">
                <Cpu className="h-4 w-4" />
              </span>
              <div>
                <CardTitle>4. Technical Specifications &amp; Notes</CardTitle>
                <CardDescription>
                  Custom hardware specs (RAM, CPU, storage, ports) and internal notes
                </CardDescription>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addSpecRow}
            >
              <Plus className="h-3.5 w-3.5" />
              Add specification
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {specPairs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#D5E0DA] bg-[#F6F9F7]/60 px-4 py-4 text-center text-xs text-[#5F6F68]">
              No technical specifications added yet. Click &ldquo;Add specification&rdquo;
              to attach key/value metadata.
            </div>
          ) : (
            <div className="space-y-2.5">
              {specPairs.map((pair) => (
                <div
                  key={pair.id}
                  className="grid grid-cols-1 gap-2 sm:grid-cols-12 sm:items-center"
                >
                  <div className="sm:col-span-5">
                    <Input
                      value={pair.key}
                      onChange={(e) =>
                        updateSpecRow(pair.id, 'key', e.target.value)
                      }
                      placeholder="Key (e.g. cpu, ram, storage)"
                    />
                  </div>
                  <div className="sm:col-span-6">
                    <Input
                      value={pair.value}
                      onChange={(e) =>
                        updateSpecRow(pair.id, 'value', e.target.value)
                      }
                      placeholder="Value (e.g. M4 Pro, 24GB, 1TB SSD)"
                    />
                  </div>
                  <div className="flex justify-end sm:col-span-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => removeSpecRow(pair.id)}
                      aria-label="Remove specification"
                      className="text-[#B23A0E] hover:bg-[#FFE9DE]/60 hover:text-[#B23A0E]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="asset-notes">Internal Notes</Label>
            <Textarea
              id="asset-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Warranty coverage caveats, procurement reference, or special handling instructions..."
              rows={3}
            />
          </div>
        </CardContent>
      </Card>

      {/* Bottom Save Bar */}
      <div className="flex items-center justify-end gap-2.5 pb-4">
        <Button type="button" variant="outline" asChild>
          <Link href={backHref}>Cancel</Link>
        </Button>
        <Button type="submit" disabled={submitting || uploadingPhoto}>
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Check className="h-4 w-4" />
          )}
          <span>{isEdit ? 'Save changes' : 'Create asset'}</span>
        </Button>
      </div>
    </form>
  );
}
