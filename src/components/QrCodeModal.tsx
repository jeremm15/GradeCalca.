import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download, Printer, X } from 'lucide-react';

interface QrCodeModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle: string;
  metaLine: string;
  qrPayload: string;
  filename: string;
}

export function QrCodeModal({
  open,
  onClose,
  title,
  subtitle,
  metaLine,
  qrPayload,
  filename,
}: QrCodeModalProps) {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    if (!open || !qrPayload) return;
    let cancelled = false;
    QRCode.toDataURL(qrPayload, {
      width: 320,
      margin: 2,
      color: {
        dark: '#0D110F',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (!cancelled) setDataUrl(url);
      })
      .catch((err) => console.error('QR generation failed:', err));
    return () => {
      cancelled = true;
    };
  }, [open, qrPayload]);

  if (!open) return null;

  const handleDownload = () => {
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${filename}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-sm bg-[#141A17] border border-[#24302A] rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-[#24302A] flex items-center justify-between no-print">
          <h3 className="text-sm font-semibold text-[#F1F6F3]">QR Identification Card</h3>
          <button
            onClick={onClose}
            aria-label="Close modal"
            className="p-1 text-[#8A9C91] hover:text-white rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 flex flex-col items-center text-center space-y-4">
          <div className="text-xs font-mono tracking-wider text-emerald-400">ROOM 101</div>
          <div className="bg-white p-3 rounded-md border border-[#24302A]">
            {dataUrl ? (
              <img
                src={dataUrl}
                alt={`QR code for ${title}`}
                className="w-48 h-48 object-contain"
              />
            ) : (
              <div className="w-48 h-48 flex items-center justify-center text-xs text-slate-500">
                Generating QR...
              </div>
            )}
          </div>
          <div className="space-y-1">
            <div className="text-base font-semibold text-[#F1F6F3]">{title}</div>
            <div className="text-xs font-mono text-[#9FB0A5]">{subtitle}</div>
            <div className="text-xs text-[#7E9085]">{metaLine}</div>
          </div>
          <div className="text-[11px] font-mono text-[#6E8075] break-all">{qrPayload}</div>
        </div>

        <div className="px-5 py-4 border-t border-[#24302A] flex items-center gap-3 no-print">
          <button
            onClick={handleDownload}
            disabled={!dataUrl}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Download PNG
          </button>
          <button
            onClick={handlePrint}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md border border-[#24302A] bg-[#1A221E] hover:bg-[#222C27] text-[#E8EFEA] text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Badge
          </button>
        </div>
      </div>
    </div>
  );
}
