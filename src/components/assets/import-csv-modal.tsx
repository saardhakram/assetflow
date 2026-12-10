'use client';

import { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { UserRole } from '@/lib/auth';
import {
  ASSET_CSV_TEMPLATE,
  parseCsvText,
  type AssetCondition,
  type CategoryOption,
  type DepartmentOption,
  type LocationOption,
} from '@/lib/assets-data';
import { formatINR } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface ParsedImportRow {
  rowNumber: number;
  assetTag: string;
  name: string;
  categoryId: string | null;
  categoryLabel: string;
  serialNumber: string | null;
  manufacturer: string | null;
  model: string | null;
  departmentId: string | null;
  locationId: string | null;
  condition: AssetCondition;
  purchaseDate: string;
  purchaseCost: number;
  salvageValue: number;
  usefulLifeMonths: number;
  warrantyExpiry: string | null;
  vendor: string | null;
  invoiceNumber: string | null;
  notes: string | null;
  errors: string[];
}

interface ImportCsvModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: CategoryOption[];
  locations: LocationOption[];
  departments: DepartmentOption[];
  userId: string;
  userRole: UserRole;
  userDepartmentId: string | null;
  onImported: () => void;
}

const VALID_CONDITIONS = new Set<AssetCondition>([
  'new',
  'good',
  'fair',
  'poor',
  'damaged',
]);

function formatTagFromNumber(num: number): string {
  return `AST-${String(num).padStart(4, '0')}`;
}

export function ImportCsvModal({
  open,
  onOpenChange,
  categories,
  locations,
  departments,
  userId,
  userRole,
  userDepartmentId,
  onImported,
}: ImportCsvModalProps) {
  const [fileName, setFileName] = useState<string | null>(null);
  const [rows, setRows] = useState<ParsedImportRow[]>([]);
  const [parseError, setParseError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importedCount, setImportedCount] = useState<number | null>(null);

  const validRows = rows.filter((r) => r.errors.length === 0);
  const invalidRows = rows.filter((r) => r.errors.length > 0);

  const resetState = () => {
    setFileName(null);
    setRows([]);
    setParseError(null);
    setImportError(null);
    setImportedCount(null);
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      resetState();
    }
    onOpenChange(nextOpen);
  };

  const handleDownloadTemplate = () => {
    const blob = new Blob([ASSET_CSV_TEMPLATE], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'assetflow-import-template.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setParseError(null);
    setImportError(null);
    setImportedCount(null);
    setFileName(file.name);

    try {
      const text = await file.text();
      const { headers, rows: rawRows } = parseCsvText(text);

      if (headers.length === 0 || rawRows.length === 0) {
        setParseError('The CSV file appears empty or has no data rows.');
        setRows([]);
        return;
      }

      const idx = (name: string) => headers.indexOf(name);
      const nameCol = idx('name');
      const categoryCol = idx('category');
      const purchaseDateCol = idx('purchase_date');
      const purchaseCostCol = idx('purchase_cost');

      if (
        nameCol === -1 ||
        categoryCol === -1 ||
        purchaseDateCol === -1 ||
        purchaseCostCol === -1
      ) {
        setParseError(
          'Missing required columns: name, category, purchase_date, purchase_cost.'
        );
        setRows([]);
        return;
      }

      const getVal = (row: string[], colName: string): string => {
        const col = idx(colName);
        return col >= 0 ? (row[col] ?? '').trim() : '';
      };

      const parsed: ParsedImportRow[] = rawRows.map((raw, i) => {
        const rowNumber = i + 2;
        const errors: string[] = [];

        const assetTag = getVal(raw, 'asset_tag').toUpperCase();
        const name = getVal(raw, 'name');
        if (!name) errors.push('Name is required');

        const categoryInput = getVal(raw, 'category');
        const matchedCat = categories.find(
          (c) =>
            c.name.toLowerCase() === categoryInput.toLowerCase() ||
            c.code.toLowerCase() === categoryInput.toLowerCase()
        );
        if (!matchedCat) {
          errors.push(
            categoryInput
              ? `Unknown category "${categoryInput}"`
              : 'Category is required'
          );
        }

        const locationInput = getVal(raw, 'location');
        const matchedLoc = locationInput
          ? locations.find(
              (l) =>
                l.name.toLowerCase() === locationInput.toLowerCase() ||
                l.code.toLowerCase() === locationInput.toLowerCase()
            )
          : undefined;
        if (locationInput && !matchedLoc) {
          errors.push(`Unknown location "${locationInput}"`);
        }

        const deptInput = getVal(raw, 'department');
        let departmentId: string | null = null;
        if (userRole === 'manager') {
          departmentId = userDepartmentId;
        } else if (deptInput) {
          const matchedDept = departments.find(
            (d) =>
              d.name.toLowerCase() === deptInput.toLowerCase() ||
              d.code.toLowerCase() === deptInput.toLowerCase()
          );
          if (!matchedDept) {
            errors.push(`Unknown department "${deptInput}"`);
          } else {
            departmentId = matchedDept.id;
          }
        }

        const conditionRaw = (getVal(raw, 'condition') || 'good').toLowerCase();
        const condition = VALID_CONDITIONS.has(conditionRaw as AssetCondition)
          ? (conditionRaw as AssetCondition)
          : 'good';
        if (getVal(raw, 'condition') && !VALID_CONDITIONS.has(conditionRaw as AssetCondition)) {
          errors.push(`Invalid condition "${conditionRaw}"`);
        }

        const purchaseDate = getVal(raw, 'purchase_date');
        if (!/^\d{4}-\d{2}-\d{2}$/.test(purchaseDate)) {
          errors.push('purchase_date must be YYYY-MM-DD');
        }

        const purchaseCost = Number(getVal(raw, 'purchase_cost'));
        if (!Number.isFinite(purchaseCost) || purchaseCost < 0) {
          errors.push('purchase_cost must be >= 0');
        }

        const salvageRaw = getVal(raw, 'salvage_value');
        const salvageValue = salvageRaw
          ? Number(salvageRaw)
          : matchedCat
            ? Math.round(
                (Math.max(purchaseCost, 0) * matchedCat.default_salvage_percent) /
                  100
              )
            : 0;
        if (!Number.isFinite(salvageValue) || salvageValue < 0 || salvageValue > purchaseCost) {
          errors.push('salvage_value must be between 0 and purchase_cost');
        }

        const lifeRaw = getVal(raw, 'useful_life_months');
        const usefulLifeMonths = lifeRaw
          ? Number(lifeRaw)
          : (matchedCat?.useful_life_years ?? 3) * 12;
        if (!Number.isFinite(usefulLifeMonths) || usefulLifeMonths <= 0) {
          errors.push('useful_life_months must be > 0');
        }

        const warrantyRaw = getVal(raw, 'warranty_expiry');
        if (warrantyRaw && !/^\d{4}-\d{2}-\d{2}$/.test(warrantyRaw)) {
          errors.push('warranty_expiry must be YYYY-MM-DD');
        }

        return {
          rowNumber,
          assetTag,
          name,
          categoryId: matchedCat?.id ?? null,
          categoryLabel: matchedCat?.name ?? (categoryInput || '—'),
          serialNumber: getVal(raw, 'serial_number') || null,
          manufacturer: getVal(raw, 'manufacturer') || null,
          model: getVal(raw, 'model') || null,
          departmentId,
          locationId: matchedLoc?.id ?? null,
          condition,
          purchaseDate,
          purchaseCost: Number.isFinite(purchaseCost) ? purchaseCost : 0,
          salvageValue: Number.isFinite(salvageValue) ? salvageValue : 0,
          usefulLifeMonths: Number.isFinite(usefulLifeMonths)
            ? Math.round(usefulLifeMonths)
            : 36,
          warrantyExpiry: warrantyRaw || null,
          vendor: getVal(raw, 'vendor') || null,
          invoiceNumber: getVal(raw, 'invoice_number') || null,
          notes: getVal(raw, 'notes') || null,
          errors,
        };
      });

      setRows(parsed);
    } catch (err) {
      setParseError(
        err instanceof Error ? err.message : 'Unable to parse CSV file.'
      );
    }
  };

  const handleImport = async () => {
    if (validRows.length === 0) return;

    setImporting(true);
    setImportError(null);

    try {
      const supabase = createClient();

      // Allocate sequential tags for rows missing asset_tag
      const missingTagCount = validRows.filter((r) => !r.assetTag).length;
      let nextNum = 1;
      if (missingTagCount > 0) {
        const { data: nextTag, error: tagError } = await supabase.rpc(
          'generate_next_asset_tag'
        );
        if (tagError || !nextTag) {
          setImportError(
            tagError?.message ?? 'Could not generate asset tags for CSV rows.'
          );
          setImporting(false);
          return;
        }
        const parsedNum = Number(String(nextTag).replace(/^AST-/i, ''));
        nextNum = Number.isFinite(parsedNum) && parsedNum > 0 ? parsedNum : 1;
      }

      const usedTags = new Set(
        validRows.map((r) => r.assetTag).filter(Boolean)
      );

      const payload = validRows.map((row) => {
        let tag = row.assetTag;
        if (!tag) {
          while (usedTags.has(formatTagFromNumber(nextNum))) {
            nextNum += 1;
          }
          tag = formatTagFromNumber(nextNum);
          usedTags.add(tag);
          nextNum += 1;
        }

        return {
          asset_tag: tag,
          qr_code: tag,
          name: row.name,
          category_id: row.categoryId!,
          serial_number: row.serialNumber,
          manufacturer: row.manufacturer,
          model: row.model,
          department_id: row.departmentId,
          location_id: row.locationId,
          status: 'available' as const,
          condition: row.condition,
          purchase_date: row.purchaseDate,
          purchase_cost: row.purchaseCost,
          salvage_value: row.salvageValue,
          useful_life_months: row.usefulLifeMonths,
          warranty_expiry: row.warrantyExpiry,
          vendor: row.vendor,
          invoice_number: row.invoiceNumber,
          notes: row.notes,
          created_by: userId,
        };
      });

      const { error: insertError } = await supabase.from('assets').insert(payload);

      if (insertError) {
        setImportError(
          insertError.code === '23505'
            ? `Duplicate asset tag or serial number detected (${insertError.message}).`
            : insertError.message
        );
        setImporting(false);
        return;
      }

      setImportedCount(payload.length);
      onImported();
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Import failed.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[740px]">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E3F6EE] text-[#087F5B]">
              <FileSpreadsheet className="h-4 w-4" />
            </span>
            <div>
              <DialogTitle>Import assets from CSV</DialogTitle>
              <DialogDescription>
                Upload a CSV file to bulk register assets. Blank asset tags are
                auto-generated sequentially.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5ECE8] bg-[#F6F9F7] px-4 py-3">
            <div className="text-xs text-[#5F6F68]">
              <p className="font-semibold text-[#1C2B26]">Need a starting template?</p>
              <p>
                Required: <span className="font-medium">name</span>,{' '}
                <span className="font-medium">category</span>,{' '}
                <span className="font-medium">purchase_date</span>,{' '}
                <span className="font-medium">purchase_cost</span>
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDownloadTemplate}
            >
              <Download className="h-3.5 w-3.5" />
              Download template
            </Button>
          </div>

          <label className="flex cursor-pointer flex-col items-center justify-center rounded-[14px] border-2 border-dashed border-[#D5E0DA] bg-white px-4 py-6 text-center transition-colors hover:border-[#34C79A] hover:bg-[#F6F9F7]/60">
            <Upload className="h-6 w-6 text-[#087F5B]" />
            <p className="mt-2 text-sm font-semibold text-[#1C2B26]">
              {fileName ? fileName : 'Choose a .csv file to upload'}
            </p>
            <p className="mt-0.5 text-xs text-[#5F6F68]">
              UTF-8 CSV with header row · Categories and locations match by name or code
            </p>
            <input
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={handleFileChange}
            />
          </label>

          {parseError && (
            <div className="flex items-center gap-2 rounded-xl border border-[#F2805A]/40 bg-[#FFE9DE] px-3.5 py-2.5 text-xs font-medium text-[#B23A0E]">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{parseError}</span>
            </div>
          )}

          {importedCount !== null && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[#34C79A]/50 bg-[#E3F6EE] px-3.5 py-2.5 text-xs font-semibold text-[#087F5B]">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  Successfully imported {importedCount} asset
                  {importedCount === 1 ? '' : 's'} into inventory.
                </span>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={() => handleOpenChange(false)}
              >
                Done
              </Button>
            </div>
          )}

          {rows.length > 0 && importedCount === null && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-[#E3F6EE] px-2.5 py-0.5 font-semibold text-[#087F5B]">
                    {validRows.length} valid
                  </span>
                  {invalidRows.length > 0 && (
                    <span className="rounded-full bg-[#FFE9DE] px-2.5 py-0.5 font-semibold text-[#B23A0E]">
                      {invalidRows.length} with errors (will be skipped)
                    </span>
                  )}
                </div>
                <span className="text-[#5F6F68]">
                  Previewing {Math.min(rows.length, 50)} of {rows.length} rows
                </span>
              </div>

              <div className="max-h-60 overflow-auto rounded-xl border border-[#E5ECE8]">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-[#F6F9F7] text-[#5F6F68]">
                    <tr className="border-b border-[#E5ECE8]">
                      <th className="px-3 py-2 font-semibold">Row</th>
                      <th className="px-3 py-2 font-semibold">Tag</th>
                      <th className="px-3 py-2 font-semibold">Name</th>
                      <th className="px-3 py-2 font-semibold">Category</th>
                      <th className="px-3 py-2 font-semibold">Cost</th>
                      <th className="px-3 py-2 font-semibold">Validation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5ECE8] bg-white">
                    {rows.slice(0, 50).map((row) => (
                      <tr key={row.rowNumber}>
                        <td className="px-3 py-2 text-[#5F6F68]">{row.rowNumber}</td>
                        <td className="px-3 py-2 font-mono text-[11px] text-[#1C2B26]">
                          {row.assetTag || 'Auto'}
                        </td>
                        <td className="px-3 py-2 font-medium text-[#1C2B26]">
                          {row.name || '—'}
                        </td>
                        <td className="px-3 py-2 text-[#5F6F68]">
                          {row.categoryLabel}
                        </td>
                        <td className="px-3 py-2 text-[#1C2B26]">
                          {formatINR(row.purchaseCost)}
                        </td>
                        <td className="px-3 py-2">
                          {row.errors.length === 0 ? (
                            <span className="rounded-full bg-[#E3F6EE] px-2 py-0.5 text-[11px] font-semibold text-[#087F5B]">
                              Ready
                            </span>
                          ) : (
                            <span className="text-[11px] font-medium text-[#B23A0E]">
                              {row.errors.join('; ')}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {importError && (
            <div className="rounded-xl border border-[#F2805A]/40 bg-[#FFE9DE] px-3.5 py-2.5 text-xs font-medium text-[#B23A0E]">
              {importError}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => handleOpenChange(false)}
            disabled={importing}
          >
            Close
          </Button>
          {importedCount === null && (
            <Button
              type="button"
              disabled={importing || validRows.length === 0}
              onClick={handleImport}
            >
              {importing && <Loader2 className="h-4 w-4 animate-spin" />}
              Import {validRows.length} valid asset
              {validRows.length === 1 ? '' : 's'}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
