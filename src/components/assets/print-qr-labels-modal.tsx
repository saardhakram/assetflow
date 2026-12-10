'use client';

import { useEffect, useRef, useState } from 'react';
import { Printer, QrCode } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import {
  openQrLabelsPrintWindow,
  type AssetWithValueRow,
  type PrintableQrLabel,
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

interface PrintQrLabelsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  assets: AssetWithValueRow[];
  title?: string;
  description?: string;
}

export function PrintQrLabelsModal({
  open,
  onOpenChange,
  assets,
  title = 'Print QR labels',
  description,
}: PrintQrLabelsModalProps) {
  const [origin, setOrigin] = useState('https://assetflow.app');
  const [popupBlocked, setPopupBlocked] = useState(false);
  const gridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setOrigin(window.location.origin);
    }
  }, []);

  useEffect(() => {
    if (open) setPopupBlocked(false);
  }, [open]);

  const handlePrint = () => {
    if (!gridRef.current) return;
    const cards = Array.from(
      gridRef.current.querySelectorAll<HTMLElement>('[data-qr-label-index]')
    );

    const labels: PrintableQrLabel[] = cards
      .map((card) => {
        const idx = Number(card.dataset.qrLabelIndex);
        const asset = assets[idx];
        const svg = card.querySelector('svg');
        if (!asset || !svg) return null;
        return {
          assetTag: asset.asset_tag,
          name: asset.name,
          categoryName: asset.category_name,
          serialNumber: asset.serial_number,
          url: `${origin}/scan?tag=${encodeURIComponent(asset.asset_tag)}`,
          svgMarkup: svg.outerHTML,
        };
      })
      .filter((item): item is PrintableQrLabel => item !== null);

    const opened = openQrLabelsPrintWindow(labels);
    if (!opened) {
      setPopupBlocked(true);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[780px]">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E3F6EE] text-[#087F5B]">
              <QrCode className="h-4 w-4" />
            </span>
            <div>
              <DialogTitle>{title}</DialogTitle>
              <DialogDescription>
                {description ??
                  `${assets.length} asset label${
                    assets.length === 1 ? '' : 's'
                  } encoding mobile QR scan URLs (/scan?tag=...).`}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {assets.length === 0 ? (
          <div className="rounded-xl border border-[#E5ECE8] bg-[#F6F9F7] px-4 py-8 text-center text-xs text-[#5F6F68]">
            No assets selected to print.
          </div>
        ) : (
          <div
            ref={gridRef}
            className="grid max-h-[55vh] grid-cols-1 gap-3 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3"
          >
            {assets.map((asset, index) => {
              const assetUrl = `${origin}/scan?tag=${encodeURIComponent(asset.asset_tag)}`;
              return (
                <div
                  key={asset.id}
                  data-qr-label-index={index}
                  className="flex items-center gap-3 rounded-[14px] border border-[#E5ECE8] bg-white p-3"
                >
                  <div className="flex h-[74px] w-[74px] shrink-0 items-center justify-center rounded-lg border border-[#E5ECE8] bg-white p-1">
                    <QRCodeSVG
                      value={assetUrl}
                      size={64}
                      level="M"
                      bgColor="#FFFFFF"
                      fgColor="#1C2B26"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#087F5B]">
                      AssetFlow
                    </p>
                    <p className="font-mono text-xs font-bold text-[#1C2B26]">
                      {asset.asset_tag}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-xs font-medium text-[#1C2B26]">
                      {asset.name}
                    </p>
                    {asset.serial_number && (
                      <p className="mt-0.5 truncate text-[10px] text-[#5F6F68]">
                        S/N: {asset.serial_number}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {popupBlocked && (
          <div className="rounded-xl border border-[#F2805A]/40 bg-[#FFE9DE] px-3.5 py-2.5 text-xs font-medium text-[#B23A0E]">
            Pop-up window was blocked by your browser. Please allow pop-ups for
            this site to open the print sheet.
          </div>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Close
          </Button>
          <Button
            type="button"
            onClick={handlePrint}
            disabled={assets.length === 0}
          >
            <Printer className="h-4 w-4" />
            Print {assets.length} label{assets.length === 1 ? '' : 's'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
