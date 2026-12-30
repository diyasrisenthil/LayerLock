import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Copy, Check, Download } from 'lucide-react';

interface QrCodeDisplayProps {
  value: string;
  label?: string;
  size?: number;
  showActions?: boolean;
}

export const QrCodeDisplay: React.FC<QrCodeDisplayProps> = ({
  value,
  label,
  size = 148,
  showActions = false,
}) => {
  const [dataUrl, setDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(value, {
      width: size * 2,
      margin: 1,
      color: {
        dark: '#0D3B3E',
        light: '#FFFFFF',
      },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (!cancelled) setDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [value, size]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleDownload = () => {
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${label || 'layerlock-section'}-qr.png`;
    a.click();
  };

  return (
    <div className="inline-flex flex-col items-center gap-2">
      <div
        className="bg-white border border-[#E5E0D5] rounded-md p-2 flex items-center justify-center"
        style={{ width: size + 16, height: size + 16 }}
      >
        {dataUrl ? (
          <img
            src={dataUrl}
            alt={`QR code for ${label || value}`}
            width={size}
            height={size}
            className="block"
          />
        ) : (
          <div className="text-[11px] text-[#687377] font-mono">Generating…</div>
        )}
      </div>
      {label && (
        <span className="font-mono text-xs text-[#4A5458] tracking-wide">{label}</span>
      )}
      {showActions && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#1C2224] bg-[#F2EFE7] hover:bg-[#E5E0D5] rounded transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#156E4F]" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy payload'}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            disabled={!dataUrl}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#0D3B3E] bg-[#EBF2F2] hover:bg-[#DCE7E7] rounded transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Save PNG
          </button>
        </div>
      )}
    </div>
  );
};
