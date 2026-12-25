// 第 3 步（极简版）：线上网址、一键复制、二维码、返回修改重发与可选域名绑定
import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  ExternalLink,
  Globe,
  Loader2,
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
  zones?: Array<{ id: string; name: string; status: string }>;
  initialResult: ResumeDeployResultData;
  onResultChange: (next: ResumeDeployResultData) => void;
  onEditAgain: () => void;
  onResetAll: () => void;
  t: (zh: string, en: string) => string;
}

export const StepResumeResult: React.FC<StepResumeResultProps> = ({
  token,
  zones = [],
  initialResult,
  onResultChange,
  onEditAgain,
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
      setBindErr(t('请填入 API Token', 'Paste API Token'));
      return;
    }

    const { cleanZone, hostname } = resolveResumeDomainTarget(domainInput, zones);
    if (!hostname) {
      setBindErr(t('请输入有效域名', 'Invalid domain'));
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
      setHealth(b.domainHealth || null);
      setBindMsg(b.message);

      updateResult({
        ...result,
        activeHost: b.bound ? b.hostname : result.activeHost,
        siteUrl: b.bound ? `https://${b.hostname}` : result.siteUrl,
        domainBinding: b,
      });
    } catch (err) {
      setBindErr(err instanceof Error ? err.message : t('绑定失败', 'Failed'));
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
    <div className="space-y-4">
      <div className="rounded-2xl border border-emerald-500/30 bg-[#0d121d] p-6 shadow-xl">
        <div className="flex items-center gap-3">
          <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-400" />
          <div>
            <h2 className="text-base font-bold text-white sm:text-lg">{t('已上线', 'Live')}</h2>
            <p className="text-xs text-slate-400">
              {result.resumeName} · {result.resumeTitle}
            </p>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-white/10 bg-[#07090f] p-4">
          <a
            href={result.siteUrl}
            target="_blank"
            rel="noreferrer"
            className="block break-all font-mono text-base font-bold text-orange-400 hover:underline"
          >
            {result.siteUrl}
          </a>

          <div className="mt-3.5 flex flex-wrap gap-2">
            <a
              href={result.siteUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-orange-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-orange-400"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              {t('打开 / 导出 PDF', 'Open / PDF')}
            </a>
            <button
              type="button"
              onClick={handleCopyUrl}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2 text-xs font-semibold text-white hover:bg-white/[0.1]"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? t('已复制', 'Copied') : t('复制', 'Copy')}
            </button>
            <button
              type="button"
              onClick={() => setQrOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2 text-xs font-semibold text-white hover:bg-white/[0.1]"
            >
              <QrCode className="h-3.5 w-3.5 text-sky-400" />
              {t('二维码', 'QR')}
            </button>
            <button
              type="button"
              onClick={onEditAgain}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.1]"
            >
              <Edit3 className="h-3.5 w-3.5 text-orange-400" />
              {t('修改重发', 'Edit')}
            </button>
          </div>

          {result.activeHost.endsWith('.pages.dev') && (
            <p className="mt-3 text-[11px] leading-relaxed text-slate-400">
              {t(
                '提示：新项目首次激活约需 10–30 秒；若浏览器打开报 ERR_CONNECTION_CLOSED，多因当地网络直连屏蔽 .pages.dev，可开启代理或直接在下方绑定自己的域名。',
                'Tip: First activation takes ~10-30s. If .pages.dev is blocked locally, enable a proxy or bind a custom domain below.'
              )}
            </p>
          )}
        </div>

        {result.domainBinding?.bound && (
          <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.02] px-3.5 py-2.5 text-xs">
            <span className="text-emerald-400">{health?.headline || t('域名已绑定', 'Bound')}</span>
            <button
              type="button"
              onClick={handleCheckHealth}
              disabled={checkingHealth}
              className="inline-flex items-center gap-1 text-slate-300 hover:text-white"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${checkingHealth ? 'animate-spin' : ''}`} />
              {t('刷新', 'Refresh')}
            </button>
          </div>
        )}
      </div>

      {/* 补绑或更换域名 */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#0d121d] p-5">
        <div className="mb-3 flex items-center gap-2 text-xs font-bold text-slate-200">
          <Globe className="h-3.5 w-3.5 text-sky-400" />
          <span>{t('绑定自定义域名（选填）', 'Custom Domain')}</span>
        </div>

        {zones.length > 0 && (
          <div className="mb-2.5 flex flex-wrap gap-1.5 text-[11px]">
            {zones.slice(0, 4).map((z) => (
              <button
                key={z.id}
                type="button"
                onClick={() => setDomainInput(`cv.${z.name}`)}
                className="rounded-md border border-white/10 bg-[#07090f] px-2 py-0.5 font-mono text-sky-400 hover:border-sky-400/40"
              >
                cv.{z.name}
              </button>
            ))}
          </div>
        )}

        <form onSubmit={handleBindDomain} className="grid gap-2 sm:grid-cols-3">
          <input
            type="text"
            value={domainInput}
            onChange={(e) => setDomainInput(e.target.value)}
            placeholder="cv.yourdomain.com"
            className="w-full rounded-xl border border-white/10 bg-[#07090f] px-3 py-2 font-mono text-xs text-white placeholder-slate-500 focus:border-orange-500 focus:outline-none"
          />
          {!token && (
            <input
              type="password"
              value={bindToken}
              onChange={(e) => setBindToken(e.target.value)}
              placeholder="API Token"
              className="w-full rounded-xl border border-white/10 bg-[#07090f] px-3 py-2 font-mono text-xs text-white placeholder-slate-500 focus:border-orange-500 focus:outline-none"
            />
          )}
          <button
            type="submit"
            disabled={binding}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-60"
          >
            {binding && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {binding ? t('绑定中...', 'Binding...') : t('绑定域名', 'Bind')}
          </button>
        </form>

        {bindMsg && <p className="mt-2 text-xs text-emerald-400">{bindMsg}</p>}
        {bindErr && <p className="mt-2 text-xs text-rose-400">{bindErr}</p>}
      </div>

      <div className="text-center">
        <button type="button" onClick={onResetAll} className="text-xs text-slate-500 hover:text-slate-300">
          {t('重新开始', 'Reset')}
        </button>
      </div>

      <QrCodeModal
        open={qrOpen}
        title={t('扫码查看简历', 'Resume QR')}
        subtitle={result.resumeName}
        value={result.siteUrl}
        onClose={() => setQrOpen(false)}
        t={t}
      />
    </div>
  );
};
