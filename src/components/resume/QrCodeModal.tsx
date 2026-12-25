// 离线二维码弹窗：本地直接把线上简历网址绘成清晰二维码，支持扫码预览与保存 PNG
import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, X } from 'lucide-react';
import QRCode from 'qrcode';

interface QrCodeModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  value: string;
  onClose: () => void;
  t: (zh: string, en: string) => string;
}

export const QrCodeModal: React.FC<QrCodeModalProps> = ({
  open,
  title,
  subtitle,
  value,
  onClose,
  t,
}) => {
  const [dataUrl, setDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open || !value) return;
    let cancelled = false;
    QRCode.toDataURL(value, {
      width: 320,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' },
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
  }, [open, value]);

  if (!open) return null;

  async function handleCopy() {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  function handleDownloadPng() {
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = 'resume-qrcode.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#0d121d] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-white">{title}</h3>
            {subtitle && <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 flex justify-center rounded-xl bg-white p-4">
          {dataUrl ? (
            <img src={dataUrl} alt="线上简历二维码" className="h-56 w-56" />
          ) : (
            <div className="flex h-56 w-56 items-center justify-center text-xs text-slate-500">
              {t('生成二维码中...', 'Generating QR...')}
            </div>
          )}
        </div>

        <p className="mt-3 truncate text-center font-mono text-[11px] text-slate-400">{value}</p>

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.05] py-2.5 text-xs font-semibold text-white hover:bg-white/[0.1]"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                {t('已复制链接', 'Copied')}
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                {t('复制网址', 'Copy URL')}
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleDownloadPng}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-orange-500 py-2.5 text-xs font-semibold text-white hover:bg-orange-400"
          >
            <Download className="h-3.5 w-3.5" />
            {t('保存二维码', 'Save PNG')}
          </button>
        </div>
      </div>
    </div>
  );
};
