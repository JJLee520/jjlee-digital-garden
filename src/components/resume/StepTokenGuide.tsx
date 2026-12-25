// 第 1 步（极简版）：拿授权码 → 粘贴 → 下一步
import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import {
  buildPrefilledResumeTokenUrl,
  verifyResumeTokenApi,
  type VerifyResumeTokenData,
} from './resumeApi';

interface StepTokenGuideProps {
  token: string;
  onTokenChange: (val: string) => void;
  onVerified: (data: VerifyResumeTokenData) => void;
  t: (zh: string, en: string) => string;
}

export const StepTokenGuide: React.FC<StepTokenGuideProps> = ({
  token,
  onTokenChange,
  onVerified,
  t,
}) => {
  const [permMode, setPermMode] = useState<'full' | 'minimal'>('full');
  const [showToken, setShowToken] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const tokenUrl = buildPrefilledResumeTokenUrl(permMode);
  const isGlobalKey = useMemo(() => /^[a-f0-9]{37}$/.test(token.trim()), [token]);

  async function handleSubmit(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const cleaned = token.trim();
    if (!cleaned) {
      setError(t('请粘贴 API Token', 'Paste API Token first'));
      return;
    }

    setLoading(true);
    try {
      const data = await verifyResumeTokenApi(cleaned);
      onTokenChange(cleaned);
      onVerified(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('验证失败', 'Verification failed'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-white/[0.08] bg-[#0d121d] p-6 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-lg font-bold text-white">{t('获取 Cloudflare 授权码', 'Cloudflare API Token')}</h1>
          <div className="inline-flex rounded-lg border border-white/10 bg-[#07090f] p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setPermMode('full')}
              className={`rounded-md px-2.5 py-1 transition ${
                permMode === 'full' ? 'bg-orange-500 font-semibold text-white' : 'text-slate-400'
              }`}
            >
              {t('含域名权限', 'With Domain')}
            </button>
            <button
              type="button"
              onClick={() => setPermMode('minimal')}
              className={`rounded-md px-2.5 py-1 transition ${
                permMode === 'minimal' ? 'bg-orange-500 font-semibold text-white' : 'text-slate-400'
              }`}
            >
              {t('仅 .pages.dev', 'Pages Only')}
            </button>
          </div>
        </div>

        {/* 极简 1-2-3 操作条 */}
        <div className="mt-4 flex flex-col justify-between gap-4 rounded-xl border border-orange-500/25 bg-orange-500/[0.06] p-4 sm:flex-row sm:items-center">
          <div className="space-y-1 text-xs text-slate-300">
            <p>
              1.{' '}
              <a
                href="https://dash.cloudflare.com/"
                target="_blank"
                rel="noreferrer"
                className="text-sky-400 underline"
              >
                {t('先登录 Cloudflare', 'Sign in to Cloudflare')}
              </a>
            </p>
            <p>2. {t('点右侧按钮 → 底部 Continue → Create Token → Copy', 'Click button → Continue → Create Token → Copy')}</p>
          </div>
          <a
            href={tokenUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-orange-500 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-orange-400"
          >
            {t('去生成 Token', 'Create Token')}
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

        {/* Token 粘贴框 */}
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <label htmlFor="cf-resume-token" className="font-medium text-slate-300">
                API Token
              </label>
              <span className="inline-flex items-center gap-1 text-emerald-400">
                <ShieldCheck className="h-3.5 w-3.5" />
                {t('仅内存使用，不保存', 'Stateless')}
              </span>
            </div>

            <div className="relative">
              <input
                id="cf-resume-token"
                type={showToken ? 'text' : 'password'}
                value={token}
                onChange={(e) => {
                  onTokenChange(e.target.value);
                  if (error) setError(null);
                }}
                placeholder={t('粘贴 Token', 'Paste API Token')}
                autoComplete="off"
                spellCheck={false}
                className="w-full rounded-xl border border-white/10 bg-[#07090f] py-3 pl-4 pr-10 font-mono text-sm text-white placeholder-slate-500 focus:border-orange-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowToken(!showToken)}
                className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-white"
              >
                {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {isGlobalKey && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{t('不支持 Global API Key，请生成 API Token。', 'Global API Key is not accepted.')}</span>
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading || isGlobalKey}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-orange-500 py-3 text-sm font-semibold text-white transition hover:bg-orange-400 disabled:opacity-55"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            <span>{loading ? t('验证中...', 'Verifying...') : t('下一步', 'Next')}</span>
            {!loading && <ArrowRight className="h-4 w-4" />}
          </button>
        </form>
      </div>

      <div className="flex justify-between px-1 text-xs text-slate-500">
        <a href="https://dash.cloudflare.com/sign-up" target="_blank" rel="noreferrer" className="hover:text-slate-300">
          {t('注册免费 Cloudflare 账号 ↗', 'Free Cloudflare Account ↗')}
        </a>
        <span>{t('支持 A4 PDF 导出', 'A4 PDF Ready')}</span>
      </div>
    </div>
  );
};
