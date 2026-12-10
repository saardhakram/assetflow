'use client';

import { useEffect, useRef, useState } from 'react';
import { Download, Printer, QrCode } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { openQrLabelsPrintWindow } from '@/lib/assets-data';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

interface AssetQrCardProps {
  assetId: string;
  assetTag: string;
  assetName: string;
  categoryName: string | null;
  serialNumber: string | null;
}

export function AssetQrCard({
  assetId,
  assetTag,
  assetName,
  categoryName,
  serialNumber,
}: AssetQrCardProps) {
  const [origin, setOrigin] = useState('https://assetflow.app');
  const [popupBlocked, setPopupBlocked] = useState(false);
  const svgContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setOrigin(window.location.origin);
    }
  }, []);

  const assetUrl = `${origin}/scan?tag=${encodeURIComponent(assetTag)}`;

  const handleDownloadPng = () => {
    const svgEl = svgContainerRef.current?.querySelector('svg');
    if (!svgEl) return;

    const svgData = new XMLSerializer().serializeToString(svgEl);
    const svgBlob = new Blob([svgData], {
      type: 'image/svg+xml;charset=utf-8',
    });
    const url = URL.createObjectURL(svgBlob);

    const img = new Image();
    img.onload = () => {
      const width = 420;
      const height = 500;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        return;
      }

      // White label card background
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);

      // Subtle border
      ctx.strokeStyle = '#D5E0DA';
      ctx.lineWidth = 4;
      ctx.strokeRect(10, 10, width - 20, height - 20);

      // Header text
      ctx.fillStyle = '#087F5B';
      ctx.font = '700 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('ASSETFLOW QR LABEL', width / 2, 46);

      // QR image
      ctx.drawImage(img, (width - 280) / 2, 70, 280, 280);

      // Asset tag
      ctx.fillStyle = '#1C2B26';
      ctx.font = '700 26px monospace';
      ctx.fillText(assetTag, width / 2, 392);

      // Asset name (truncated safely)
      ctx.fillStyle = '#5F6F68';
      ctx.font = '600 15px sans-serif';
      const displayName =
        assetName.length > 38 ? `${assetName.slice(0, 35)}...` : assetName;
      ctx.fillText(displayName, width / 2, 424);

      if (serialNumber) {
        ctx.font = '500 13px sans-serif';
        ctx.fillText(`S/N: ${serialNumber}`, width / 2, 450);
      }

      const pngUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = pngUrl;
      link.download = `${assetTag}-qr.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const handlePrint = () => {
    const svgEl = svgContainerRef.current?.querySelector('svg');
    if (!svgEl) return;
    const opened = openQrLabelsPrintWindow([
      {
        assetTag,
        name: assetName,
        categoryName,
        serialNumber,
        url: assetUrl,
        svgMarkup: svgEl.outerHTML,
      },
    ]);
    setPopupBlocked(!opened);
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#E3F6EE] text-[#087F5B]">
              <QrCode className="h-4 w-4" />
            </span>
            <div>
              <CardTitle>QR Asset Label</CardTitle>
              <CardDescription>Scan to open mobile scan view</CardDescription>
            </div>
          </div>
          <span className="rounded-md bg-[#F6F9F7] px-2 py-0.5 font-mono text-xs font-bold text-[#1C2B26] border border-[#E5ECE8]">
            {assetTag}
          </span>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-col items-center rounded-[14px] border border-[#E5ECE8] bg-[#F6F9F7] p-5">
          <div
            ref={svgContainerRef}
            className="rounded-2xl border border-[#E5ECE8] bg-white p-3"
          >
            <QRCodeSVG
              value={assetUrl}
              size={156}
              level="M"
              bgColor="#FFFFFF"
              fgColor="#1C2B26"
            />
          </div>
          <p className="mt-3 max-w-full truncate text-[11px] font-medium text-[#5F6F68]">
            {assetUrl}
          </p>
        </div>

        {popupBlocked && (
          <div className="rounded-xl border border-[#F2805A]/40 bg-[#FFE9DE] px-3 py-2 text-xs font-medium text-[#B23A0E]">
            Pop-up blocked — please allow pop-ups to print the QR label.
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <Button type="button" variant="outline" onClick={handlePrint}>
            <Printer className="h-4 w-4" />
            Print
          </Button>
          <Button type="button" variant="mint" onClick={handleDownloadPng}>
            <Download className="h-4 w-4" />
            Download
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
