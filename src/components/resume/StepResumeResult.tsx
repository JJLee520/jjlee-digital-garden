// 第 3 步：线上个人简历交付面板（正式网址、扫码看简历、打印 PDF、补绑域名与执行日志）
import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  Loader2,
  Printer,
  QrCode,
  RefreshCw,
} from 'lucide-react';
import {
  bindResumeDomainApi,
  checkResumeDomainHealthApi,
  resolveResumeDomainTarget,
  type DomainHealthReport,
  type ResumeDeployResultData,
} from './resumeApi';
import { QrCodeModal } from './QrCodeModal';

interface StepResumeResultProps {
  token: string;
  initialResult: ResumeDeployResultData;
  onResultChange: (next: ResumeDeployResultData) => void;
  onResetAll: () => void;
  t: (zh: string, en: string) => string;
}

export const StepResumeResult: React.FC<StepResumeResultProps> = ({
  token,
  initialResult,
  onResultChange,
  onResetAll,
  t,
}) => {
  const [result, setResultState] = useState<ResumeDeployResultData>(initialResult);
  const [copied, setCopied] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);

  const [domainInput, setDomainInput] = useState(initialResult.domainBinding?.hostname || '');
  const [bindToken, setBindToken] = useState(token);
  const [binding, setBinding] = useState(false);
  const [bindMsg, setBindMsg] = useState<string | null>(null);
  const [bindErr, setBindErr] = useState<string | null>(null);

  const [health, setHealth] = useState<DomainHealthReport | null>(
    initialResult.domainBinding?.domainHealth || null
  );
  const [checkingHealth, setCheckingHealth] = useState(false);

  const updateResult = (next: ResumeDeployResultData) => {
    setResultState(next);
    onResultChange(next);
  };

  async function handleCopyUrl() {
    await navigator.clipboard.writeText(result.siteUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  async function handleBindDomain(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    setBindErr(null);
    setBindMsg(null);
    if (!bindToken.trim()) {
      setBindErr(t('请填入 Cloudflare API Token 以执行绑定', 'Please enter API Token'));
      return;
    }

    const { cleanZone, hostname } = resolveResumeDomainTarget(domainInput);
    if (!hostname) {
      setBindErr(t('请输入有效的域名，如 cv.example.com', 'Invalid domain'));
      return;
    }

    setBinding(true);
    try {
      const res = await bindResumeDomainApi({
        token: bindToken.trim(),
        accountId: result.accountId,
        projectName: result.projectName,
        pagesDevDomain: result.pagesDevDomain,
        customDomain: hostname,
        zoneRoot: cleanZone || undefined,
      });

      const b = res.domainBinding;
      const nextSiteUrl = b.bound ? `https://${b.hostname}` : result.siteUrl;
      const nextActiveHost = b.bound ? b.hostname : result.activeHost;
      setHealth(b.domainHealth || null);
      setBindMsg(b.message);

      updateResult({
        ...result,
        activeHost: nextActiveHost,
        siteUrl: nextSiteUrl,
        domainBinding: b,
      });
    } catch (err) {
      setBindErr(err instanceof Error ? err.message : t('绑定失败', 'Failed to bind domain'));
    } finally {
      setBinding(false);
    }
  }

  async function handleCheckHealth() {
    if (!result.domainBinding?.bound) return;
    setCheckingHealth(true);
    try {
      const report = await checkResumeDomainHealthApi({
        host: result.domainBinding.hostname,
        token: bindToken || token || undefined,
        accountId: result.accountId,
        projectName: result.projectName,
        retryValidation: true,
      });
      setHealth(report);
    } finally {
      setCheckingHealth(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* 成功横幅与主访问入口 */}
      <div className="rounded-2xl border border-emerald-500/30 bg-[#0d121d] p-6 shadow-xl sm:p-7">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white sm:text-xl">
              {t('你的线上个人简历已成功上线！', 'Your Online Resume Is Live!')}
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              {result.resumeName} · {result.resumeTitle} ·{' '}
              <span className="font-mono text-slate-300">{result.projectName}</span>
            </p>
          </div>
        </div>

        {/* 正式网址大卡片 */}
        <div className="mt-5 rounded-xl border border-white/10 bg-[#07090f] p-4">
          <p className="text-xs text-slate-400">{t('专属线上简历网址', 'Live Resume URL')}</p>
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-3">
            <a
              href={result.siteUrl}
              target="_blank"
              rel="noreferrer"
              className="break-all font-mono text-base font-bold text-orange-400 hover:underline sm:text-lg"
            >
              {result.siteUrl}
            </a>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleCopyUrl}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2 text-xs font-semibold text-white hover:bg-white/[0.1]"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? t('已复制', 'Copied') : t('复制链接', 'Copy')}
              </button>
              <button
                type="button"
                onClick={() => setQrOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2 text-xs font-semibold text-white hover:bg-white/[0.1]"
              >
                <QrCode className="h-3.5 w-3.5 text-sky-400" />
                {t('手机扫码 / 下载二维码', 'QR Code')}
              </button>
              <a
                href={result.siteUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-orange-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-orange-400"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                {t('打开简历 / 导出 PDF', 'Open & Export PDF')}
              </a>
            </div>
          </div>

          <p className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-500">
            <Printer className="h-3.5 w-3.5 text-slate-400" />
            {t(
              '提示：打开线上简历页面后，点击右上角「导出 PDF / 打印」即可保存标准 A4 排版求职简历。',
              'Tip: Open your resume page and click "Export PDF" for a clean A4 layout.'
            )}
          </p>
        </div>

        {/* 若已绑定自定义域名，展示 SSL 健康状态 */}
        {result.domainBinding?.bound && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3 text-xs">
            <div>
              <span className="font-semibold text-emerald-400">
                {health?.headline || t('自定义域名已绑定', 'Custom domain bound')}
              </span>
              <p className="mt-0.5 text-slate-400">{health?.detail}</p>
            </div>
            <button
              type="button"
              onClick={handleCheckHealth}
              disabled={checkingHealth}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.05] px-3 py-1.5 font-medium text-slate-200 hover:bg-white/[0.1]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${checkingHealth ? 'animate-spin' : ''}`} />
              {t('刷新域名状态', 'Refresh SSL')}
            </button>
          </div>
        )}

        {/* 执行流水线日志 */}
        {result.steps?.length > 0 && (
          <div className="mt-5 grid gap-2 sm:grid-cols-3">
            {result.steps.map((s, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-white/[0.06] bg-[#07090f]/60 p-3 text-xs"
              >
                <p className="font-semibold text-slate-200">
                  {s.status === 'done' ? '✓ ' : '⚠ '}
                  {s.step}
                </p>
                <p className="mt-1 text-[11px] text-slate-400">{s.detail}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 补绑/更换自定义域名 */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#0d121d] p-5 sm:p-6">
        <div className="flex items-center gap-2 text-sm font-bold text-white">
          <Globe className="h-4 w-4 text-sky-400" />
          <span>{t('绑定或更换专属个人域名（可选）', 'Bind Custom Domain (Optional)')}</span>
        </div>
        <p className="mt-1 text-xs text-slate-400">
          {t(
            `默认免费地址 ${result.pagesDevDomain} 已永久可用；如果你有托管在 Cloudflare 的域名，可随时绑定成 cv.你的域名。`,
            `Default ${result.pagesDevDomain} works forever; optionally bind your own Cloudflare domain.`
          )}
        </p>

        <form onSubmit={handleBindDomain} className="mt-3.5 grid gap-2.5 sm:grid-cols-3">
          <input
            type="text"
            value={domainInput}
            onChange={(e) => setDomainInput(e.target.value)}
            placeholder="cv.yourdomain.com"
            className="w-full rounded-xl border border-white/10 bg-[#07090f] px-3.5 py-2.5 font-mono text-xs text-white placeholder-slate-500 focus:border-orange-500 focus:outline-none"
          />
          {!token && (
            <input
              type="password"
              value={bindToken}
              onChange={(e) => setBindToken(e.target.value)}
              placeholder={t('重新粘贴 Cloudflare Token', 'Paste API Token')}
              className="w-full rounded-xl border border-white/10 bg-[#07090f] px-3.5 py-2.5 font-mono text-xs text-white placeholder-slate-500 focus:border-orange-500 focus:outline-none"
            />
          )}
          <button
            type="submit"
            disabled={binding}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-500 px-4 py-2.5 text-xs font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-60"
          >
            {binding && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {binding ? t('正在绑定...', 'Binding...') : t('自动绑定并配 CNAME', 'Bind Domain')}
          </button>
        </form>

        {bindMsg && <p className="mt-2.5 text-xs text-emerald-400">{bindMsg}</p>}
        {bindErr && <p className="mt-2.5 text-xs text-rose-400">{bindErr}</p>}
      </div>

      <div className="text-center">
        <button
          type="button"
          onClick={onResetAll}
          className="text-xs text-slate-400 underline hover:text-white"
        >
          {t('重新制作一份新简历 →', 'Create a new resume →')}
        </button>
      </div>

      <QrCodeModal
        open={qrOpen}
        title={t('扫码查看线上个人简历', 'Scan to View Resume')}
        subtitle={`${result.resumeName} · ${result.resumeTitle}`}
        value={result.siteUrl}
        onClose={() => setQrOpen(false)}
        t={t}
      />
    </div>
  );
};
