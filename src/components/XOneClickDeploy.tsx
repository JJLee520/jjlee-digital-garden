// 推特一键建站与 Cloudflare Direct Upload 部署工作台
// 流程：输入 X 用户名 + 可选推文链接 -> 实时抓取并渲染真实单页预览 -> 填入 Cloudflare API Token 10秒上线
import { useMemo, useState, type FC } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  HelpCircle,
  KeyRound,
  Loader2,
  Monitor,
  Palette,
  Rocket,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { accentThemes, type AccentThemeId } from '../config/themes';
import {
  renderStandaloneXSiteHtml,
  type XProfileData,
  type XSiteConfig,
  type XTweetCard,
} from '../utils/xSiteTemplate';

const DEFAULT_PROFILE: XProfileData = {
  screenName: 'GaryLee1314',
  name: 'Gary｜AI Dev',
  description: '程序员，用 AI 把想法做成工具｜全程公开：工作流、数据与踩坑\nBuilding AI systems & tools in public.',
  location: 'Shanghai',
  avatarUrl: '',
  bannerUrl: '',
  followers: 18852,
  following: 1721,
  tweets: 1428,
  websiteUrl: 'https://garden.aaabbcc123.ccwu.cc',
  websiteDisplay: 'garden.aaabbcc123.ccwu.cc',
  verified: true,
  profileUrl: 'https://x.com/GaryLee1314',
};

interface DeploySuccessResult {
  projectName: string;
  siteUrl: string;
  deploymentUrl: string;
  customDomainUrl: string | null;
  domainNote: string;
}

export const XOneClickDeploy: FC = () => {
  const [handleInput, setHandleInput] = useState('GaryLee1314');
  const [tweetUrlsText, setTweetUrlsText] = useState('');
  const [profile, setProfile] = useState<XProfileData>(DEFAULT_PROFILE);
  const [tweets, setTweets] = useState<XTweetCard[]>([]);
  const [hasFetched, setHasFetched] = useState(false);

  const [accent, setAccent] = useState<AccentThemeId>('cyan');
  const [defaultMode, setDefaultMode] = useState<'dark' | 'light'>('dark');
  const [customHeadline, setCustomHeadline] = useState('');
  const [ctaLabel, setCtaLabel] = useState('');
  const [ctaUrl, setCtaUrl] = useState('');

  const [projectName, setProjectName] = useState('garylee1314');
  const [customDomain, setCustomDomain] = useState('');
  const [apiToken, setApiToken] = useState('');
  const [accountId, setAccountId] = useState('');
  const [showAdvancedToken, setShowAdvancedToken] = useState(false);
  const [showTokenGuide, setShowTokenGuide] = useState(false);

  const [fetching, setFetching] = useState(false);
  const [fetchError, setFetchError] = useState('');
  const [deploying, setDeploying] = useState(false);
  const [deployError, setDeployError] = useState('');
  const [deployResult, setDeployResult] = useState<DeploySuccessResult | null>(null);
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');

  const siteConfig: XSiteConfig = useMemo(
    () => ({
      profile,
      tweets,
      accent,
      defaultMode,
      customHeadline,
      ctaLabel,
      ctaUrl,
    }),
    [profile, tweets, accent, defaultMode, customHeadline, ctaLabel, ctaUrl]
  );

  const targetPreviewUrl = useMemo(() => {
    const cleanDomain = customDomain.trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
    if (cleanDomain) return `https://${cleanDomain}`;
    const cleanProj =
      projectName
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'my-x-site';
    return `https://${cleanProj}.pages.dev`;
  }, [projectName, customDomain]);

  // 实时生成与线上完全一致的独立 HTML（直接在 iframe 中 1:1 渲染）
  const liveHtml = useMemo(
    () => renderStandaloneXSiteHtml(siteConfig, targetPreviewUrl),
    [siteConfig, targetPreviewUrl]
  );

  // 拉取 X 公开资料与精选推文
  const handleFetchX = async () => {
    setFetching(true);
    setFetchError('');
    try {
      const tweetUrls = tweetUrlsText
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 6);

      const res = await fetch('/api/x-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ handle: handleInput, tweetUrls }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        profile?: XProfileData;
        tweets?: XTweetCard[];
      };

      if (!res.ok || !data.profile) {
        setFetchError(data.error || '读取 X 信息失败，请检查用户名拼写是否正确。');
        return;
      }

      setProfile(data.profile);
      setTweets(data.tweets ?? []);
      setHasFetched(true);
      const suggestedSlug = data.profile.screenName
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-+|-+$/g, '');
      if (suggestedSlug) {
        setProjectName(`${suggestedSlug}-site`);
      }
    } catch {
      setFetchError('当前处于纯本地静态预览模式，请使用 `pnpm run dev:edge` 或访问线上版本联调抓取接口。');
    } finally {
      setFetching(false);
    }
  };

  // 一键 Direct Upload 部署到用户自己的 Cloudflare Pages
  const handleDeploy = async () => {
    setDeploying(true);
    setDeployError('');
    setDeployResult(null);

    try {
      const res = await fetch('/api/x-deploy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiToken,
          accountId,
          projectName,
          customDomain,
          siteConfig,
        }),
      });

      const data = (await res.json()) as DeploySuccessResult & { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setDeployError(data.error || '部署失败，请核对 API Token 权限和项目名称。');
        return;
      }

      setDeployResult(data);
    } catch {
      setDeployError('无法连接边缘部署接口，请在已启用 Functions 的线上地址使用。');
    } finally {
      setDeploying(false);
    }
  };

  // 浏览器直接下载生成的单文件 index.html
  const handleDownloadHtml = () => {
    const blob = new Blob([liveHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${projectName || 'index'}.html`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const inputClass =
    'w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-strong)] px-3.5 py-2 text-sm text-[var(--text-primary)] outline-none transition focus:border-sky-400';

  return (
    <div className="grid items-start gap-6 lg:grid-cols-12">
      {/* 左侧操作台：抓取推特 + 风格微调 + 一键部署 */}
      <div className="space-y-5 lg:col-span-5">
        {/* Step 1: 抓取推特 */}
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 backdrop-blur-md">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs font-bold text-sky-400">STEP 1 · 导入 X 个人资料</span>
            {hasFetched && (
              <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-400">
                已同步 @{profile.screenName}
              </span>
            )}
          </div>

          <div className="mt-3.5 space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                输入 X (Twitter) 用户名或主页链接
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={handleInput}
                  onChange={(e) => setHandleInput(e.target.value)}
                  placeholder="例如：GaryLee1314"
                  className={inputClass}
                />
                <button
                  type="button"
                  onClick={handleFetchX}
                  disabled={fetching}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-sky-400 disabled:opacity-60"
                >
                  {fetching ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  <span>{fetching ? '抓取中...' : '生成预览'}</span>
                </button>
              </div>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  精选推文 / X 长文链接（可选，每行一条，最多 6 条）
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setTweetUrlsText('https://x.com/Chchenhao0129/status/2106257023910441081')
                  }
                  className="text-[11px] text-sky-400 hover:underline"
                >
                  填一条长文示例
                </button>
              </div>
              <textarea
                rows={3}
                value={tweetUrlsText}
                onChange={(e) => setTweetUrlsText(e.target.value)}
                placeholder={'https://x.com/你的用户名/status/123456789\n留空则生成极简个人名片主页'}
                className={`${inputClass} font-mono text-xs`}
              />
            </div>

            {fetchError && (
              <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-400">
                {fetchError}
              </p>
            )}
          </div>
        </div>

        {/* Step 2: 视觉微调 */}
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 backdrop-blur-md">
          <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-sky-400">
            <Palette className="h-3.5 w-3.5" />
            <span>STEP 2 · 外观与 CTA 微调</span>
          </div>

          <div className="mt-3.5 space-y-3">
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(accentThemes) as AccentThemeId[]).map((id) => {
                const preset = accentThemes[id];
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setAccent(id)}
                    className={`flex flex-col items-center gap-1.5 rounded-xl border p-2.5 text-xs font-medium transition ${
                      accent === id
                        ? 'border-sky-400 bg-sky-500/10 text-[var(--text-primary)]'
                        : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    <span
                      className="h-3.5 w-8 rounded-full"
                      style={{
                        background: `linear-gradient(135deg, ${preset.primaryHex}, ${preset.secondaryHex})`,
                      }}
                    />
                    <span>{preset.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDefaultMode('dark')}
                className={`rounded-xl border py-2 text-xs font-semibold transition ${
                  defaultMode === 'dark'
                    ? 'border-sky-400 bg-sky-500/15 text-sky-400'
                    : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                深色极客风
              </button>
              <button
                type="button"
                onClick={() => setDefaultMode('light')}
                className={`rounded-xl border py-2 text-xs font-semibold transition ${
                  defaultMode === 'light'
                    ? 'border-sky-400 bg-sky-500/15 text-sky-400'
                    : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                浅色名片风
              </button>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <input
                type="text"
                value={customHeadline}
                onChange={(e) => setCustomHeadline(e.target.value)}
                placeholder="网页标题（默认用 X 昵称）"
                className={inputClass}
              />
              <input
                type="text"
                value={ctaLabel}
                onChange={(e) => setCtaLabel(e.target.value)}
                placeholder="主按钮文字（默认关注我）"
                className={inputClass}
              />
            </div>
            {ctaLabel.trim() && (
              <input
                type="url"
                value={ctaUrl}
                onChange={(e) => setCtaUrl(e.target.value)}
                placeholder="主按钮跳转链接（默认跳转你的 X 主页）"
                className={inputClass}
              />
            )}
          </div>
        </div>

        {/* Step 3: 一键部署到 Cloudflare */}
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 backdrop-blur-md">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-mono text-xs font-bold text-emerald-400">
              <Rocket className="h-3.5 w-3.5" />
              <span>STEP 3 · 一键部署到 CLOUDFLARE</span>
            </span>
            <button
              type="button"
              onClick={() => setShowTokenGuide((v) => !v)}
              className="inline-flex items-center gap-1 text-[11px] text-sky-400 hover:underline"
            >
              <HelpCircle className="h-3 w-3" />
              <span>怎么拿 Token？</span>
            </button>
          </div>

          {showTokenGuide && (
            <div className="mt-3 space-y-1.5 rounded-xl border border-sky-400/30 bg-sky-500/10 p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
              <p className="font-semibold text-[var(--text-primary)]">30 秒获取最小权限 API Token：</p>
              <p>
                1. 打开{' '}
                <a
                  href="https://dash.cloudflare.com/profile/api-tokens"
                  target="_blank"
                  rel="noreferrer"
                  className="text-sky-400 underline"
                >
                  Cloudflare API Tokens 页面 ↗
                </a>
                ，点 <strong>创建令牌 (Create Token)</strong>。
              </p>
              <p>
                2. 选 <strong>创建自定义令牌</strong>，添加两条账户权限：
                <code className="mx-1 rounded bg-slate-900/60 px-1 py-0.5 text-[11px] text-sky-300">
                  账户 · Cloudflare Pages · 编辑
                </code>
                与
                <code className="mx-1 rounded bg-slate-900/60 px-1 py-0.5 text-[11px] text-sky-300">
                  账户 · 账户设置 · 读取
                </code>
                （或直接使用「编辑 Cloudflare Workers」预设模板）。
              </p>
              <p>3. 生成后复制粘贴到下方即可，无需查找 Account ID。</p>
            </div>
          )}

          <div className="mt-3.5 space-y-3">
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                  Pages 项目名（分配 *.pages.dev）
                </label>
                <input
                  type="text"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  placeholder="garylee1314"
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                  自定义域名（选填，留空即 0 元）
                </label>
                <input
                  type="text"
                  value={customDomain}
                  onChange={(e) => setCustomDomain(e.target.value)}
                  placeholder="me.yourdomain.com"
                  className={`${inputClass} font-mono`}
                />
              </div>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="flex items-center gap-1 text-xs font-medium text-[var(--text-secondary)]">
                  <KeyRound className="h-3 w-3 text-amber-400" />
                  <span>Cloudflare API Token</span>
                </label>
                <button
                  type="button"
                  onClick={() => setShowAdvancedToken((v) => !v)}
                  className="text-[11px] text-[var(--text-muted)] hover:text-sky-400"
                >
                  {showAdvancedToken ? '收起 Account ID' : '手动填 Account ID（可选）'}
                </button>
              </div>
              <input
                type="password"
                autoComplete="off"
                value={apiToken}
                onChange={(e) => setApiToken(e.target.value)}
                placeholder="粘贴 Cloudflare API Token"
                className={`${inputClass} font-mono`}
              />
            </div>

            {showAdvancedToken && (
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                  Cloudflare Account ID（多账号时可指定）
                </label>
                <input
                  type="text"
                  value={accountId}
                  onChange={(e) => setAccountId(e.target.value)}
                  placeholder="留空则自动识别首个账户"
                  className={`${inputClass} font-mono`}
                />
              </div>
            )}

            <p className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <span>Token 仅在当次请求内存中直连 Cloudflare 官方部署接口，绝不落库保存。</span>
            </p>

            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleDeploy}
                disabled={deploying}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-400 px-4 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-emerald-300 disabled:opacity-60"
              >
                {deploying ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Rocket className="h-4 w-4" />
                )}
                <span>{deploying ? '正在上传部署到全球节点...' : '一键部署到 Cloudflare'}</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadHtml}
                title="也可以直接下载纯静态 HTML 文件"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-strong)] px-3.5 py-2.5 text-xs font-medium text-[var(--text-primary)] hover:border-sky-400/50"
              >
                <Download className="h-3.5 w-3.5" />
                <span>下载 HTML</span>
              </button>
            </div>

            {deployError && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-400">
                {deployError}
              </div>
            )}

            {deployResult && (
              <div className="space-y-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-4 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>恭喜！个人网站已成功上线 Cloudflare Pages</span>
                </div>
                <div className="space-y-1 text-[var(--text-secondary)]">
                  <p>
                    正式地址：
                    <a
                      href={deployResult.siteUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="ml-1 inline-flex items-center gap-1 font-mono font-semibold text-sky-400 underline"
                    >
                      {deployResult.siteUrl}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </p>
                  {deployResult.domainNote && (
                    <p className="text-[11px] text-[var(--text-muted)]">{deployResult.domainNote}</p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 右侧：真实单页 HTML 1:1 实时预览框 */}
      <div className="lg:sticky lg:top-20 lg:col-span-7">
        <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-strong)] shadow-xl">
          <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5">
            <div className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
            </div>

            <div className="flex-1 truncate rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-strong)] px-3 py-1 text-center font-mono text-xs text-[var(--text-secondary)]">
              {targetPreviewUrl}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setPreviewDevice('desktop')}
                aria-label="桌面端预览"
                className={`rounded-lg p-1.5 transition ${
                  previewDevice === 'desktop' ? 'bg-sky-500/15 text-sky-400' : 'text-[var(--text-muted)]'
                }`}
              >
                <Monitor className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setPreviewDevice('mobile')}
                aria-label="手机端预览"
                className={`rounded-lg p-1.5 transition ${
                  previewDevice === 'mobile' ? 'bg-sky-500/15 text-sky-400' : 'text-[var(--text-muted)]'
                }`}
              >
                <Smartphone className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex justify-center bg-slate-950/60 p-3">
            <iframe
              title="推特个人网站实时预览"
              srcDoc={liveHtml}
              sandbox="allow-scripts"
              className={`h-[680px] rounded-xl border border-white/10 bg-[#060913] transition-all duration-300 ${
                previewDevice === 'mobile' ? 'w-[390px]' : 'w-full'
              }`}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
