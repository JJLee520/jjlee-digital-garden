// 独立个人主页静态模板生成器：同时供前端实时预览与边缘函数一键部署 Direct Upload 使用
// 产物零外部 JS/CSS 依赖，单文件 index.html + llms.txt + robots.txt + favicon.svg 即可直接上线
import { accentThemes, type AccentThemeId } from '../config/themes';

export interface XProfileData {
  screenName: string;
  name: string;
  description: string;
  location: string;
  avatarUrl: string;
  bannerUrl: string;
  followers: number;
  following: number;
  tweets: number;
  websiteUrl: string;
  websiteDisplay: string;
  verified: boolean;
  profileUrl: string;
}

export interface XTweetCard {
  id: string;
  url: string;
  authorName: string;
  authorHandle: string;
  text: string;
  articleTitle?: string;
  isArticle?: boolean;
  mediaUrl?: string;
  createdAt: string;
  likes: number;
  retweets: number;
  bookmarks: number;
  views: number;
}

export interface XSiteConfig {
  profile: XProfileData;
  tweets: XTweetCard[];
  accent: AccentThemeId;
  defaultMode: 'dark' | 'light';
  customHeadline?: string;
  ctaLabel?: string;
  ctaUrl?: string;
}

// HTML 特殊字符转义，防止用户 Bio 或推文文本破坏 DOM 结构
function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// 将数字格式化为紧凑形式（如 18.9K）
function formatMetric(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '0';
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
  return String(n);
}

// 生成完整、独立可部署的静态 index.html 字符串
export function renderStandaloneXSiteHtml(config: XSiteConfig, siteUrl: string): string {
  const { profile, tweets, accent, defaultMode } = config;
  const palette = accentThemes[accent] ?? accentThemes.cyan;
  const safeSiteUrl = siteUrl.replace(/\/+$/, '');
  const titleText = config.customHeadline?.trim() || `${profile.name} (@${profile.screenName})`;
  const ctaLabel = config.ctaLabel?.trim() || `在 X 上关注 @${profile.screenName}`;
  const ctaUrl = config.ctaUrl?.trim() || profile.profileUrl;
  const ogImage = profile.bannerUrl || profile.avatarUrl;
  const descText = profile.description.replace(/\s+/g, ' ').trim() || `${profile.name} 的个人主页`;

  const tweetCardsHtml = tweets
    .map((t) => {
      const displayTitle = t.articleTitle ? `<h3 class="card-title">${escapeHtml(t.articleTitle)}</h3>` : '';
      const badge = t.isArticle
        ? '<span class="pill pill-accent">X Article 长文</span>'
        : '<span class="pill">精选推文</span>';
      const mediaHtml = t.mediaUrl
        ? `<div class="card-media"><img src="${escapeHtml(t.mediaUrl)}" alt="推文配图" loading="lazy" /></div>`
        : '';

      return `<a class="card tweet-card" href="${escapeHtml(t.url)}" target="_blank" rel="noreferrer">
        <div class="card-top">
          ${badge}
          <span class="muted mono">${escapeHtml(t.createdAt.slice(0, 10))}</span>
        </div>
        ${displayTitle}
        <p class="card-body">${escapeHtml(t.text).replace(/\n/g, '<br />')}</p>
        ${mediaHtml}
        <div class="card-metrics mono">
          <span>❤ ${formatMetric(t.likes)}</span>
          <span>↻ ${formatMetric(t.retweets)}</span>
          <span>🔖 ${formatMetric(t.bookmarks)}</span>
          ${t.views > 0 ? `<span>👁 ${formatMetric(t.views)}</span>` : ''}
        </div>
      </a>`;
    })
    .join('\n');

  const websiteBtn = profile.websiteUrl
    ? `<a class="btn btn-secondary" href="${escapeHtml(profile.websiteUrl)}" target="_blank" rel="noreferrer">🌐 ${escapeHtml(profile.websiteDisplay || profile.websiteUrl)}</a>`
    : '';

  const locationTag = profile.location
    ? `<span class="meta-item">📍 ${escapeHtml(profile.location)}</span>`
    : '';

  const verifiedBadge = profile.verified
    ? '<span class="verified" title="Verified on X">✓</span>'
    : '';

  const initials = escapeHtml((profile.name.replace(/[^a-zA-Z0-9]/g, '').slice(0, 2) || 'X').toUpperCase());
  const avatarHtml = profile.avatarUrl
    ? `<img class="avatar" src="${escapeHtml(profile.avatarUrl)}" alt="${escapeHtml(profile.name)}" />`
    : `<div class="avatar avatar-fallback">${initials}</div>`;

  return `<!doctype html>
<html lang="zh-CN" class="${defaultMode === 'dark' ? 'dark' : ''}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(titleText)}</title>
  <meta name="description" content="${escapeHtml(descText)}" />
  <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
  <link rel="canonical" href="${escapeHtml(safeSiteUrl)}/" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="${escapeHtml(titleText)}" />
  <meta property="og:description" content="${escapeHtml(descText)}" />
  <meta property="og:url" content="${escapeHtml(safeSiteUrl)}/" />
  ${ogImage ? `<meta property="og:image" content="${escapeHtml(ogImage)}" />` : ''}
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(titleText)}" />
  <meta name="twitter:description" content="${escapeHtml(descText)}" />
  ${ogImage ? `<meta name="twitter:image" content="${escapeHtml(ogImage)}" />` : ''}
  <style>
    :root {
      --bg: #fafaf9;
      --surface: rgba(255, 255, 255, 0.86);
      --surface-solid: #ffffff;
      --border: rgba(15, 23, 42, 0.1);
      --text: #0f172a;
      --text-sub: #475569;
      --text-muted: #64748b;
      --accent: ${palette.primaryHex};
      --accent-2: ${palette.secondaryHex};
      --grid: rgba(15, 23, 42, 0.045);
    }
    html.dark {
      --bg: #060913;
      --surface: rgba(15, 23, 42, 0.68);
      --surface-solid: #0d1424;
      --border: rgba(148, 163, 184, 0.16);
      --text: #f8fafc;
      --text-sub: #cbd5e1;
      --text-muted: #94a3b8;
      --grid: rgba(148, 163, 184, 0.055);
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      min-height: 100vh;
      font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif;
      background-color: var(--bg);
      color: var(--text);
      background-image:
        radial-gradient(ellipse 65% 45% at 50% 0%, ${palette.primaryRgba}, transparent 70%),
        linear-gradient(to right, var(--grid) 1px, transparent 1px),
        linear-gradient(to bottom, var(--grid) 1px, transparent 1px);
      background-size: 100% 100%, 44px 44px, 44px 44px;
      line-height: 1.65;
    }
    .container { max-width: 880px; margin: 0 auto; padding: 32px 18px 72px; }
    .topbar { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; }
    .brand { font-weight: 700; font-size: 14px; color: var(--text-sub); text-decoration: none; }
    .theme-btn {
      border: 1px solid var(--border); background: var(--surface); color: var(--text);
      padding: 6px 12px; border-radius: 10px; font-size: 12px; cursor: pointer;
    }
    .hero-card {
      border: 1px solid var(--border); background: var(--surface); border-radius: 22px;
      overflow: hidden; backdrop-filter: blur(12px);
    }
    .banner {
      height: 180px; width: 100%; object-fit: cover; display: block;
      background: linear-gradient(135deg, ${palette.primaryRgba}, ${palette.tertiaryRgba});
    }
    .hero-body { padding: 0 26px 28px; position: relative; }
    .avatar-row { display: flex; justify-content: space-between; align-items: flex-end; margin-top: -48px; margin-bottom: 14px; gap: 12px; flex-wrap: wrap; }
    .avatar {
      width: 96px; height: 96px; border-radius: 24px; object-fit: cover;
      border: 4px solid var(--surface-solid); background: var(--surface-solid);
    }
    .avatar-fallback {
      display: flex; align-items: center; justify-content: center;
      background: linear-gradient(135deg, ${palette.primaryHex}, ${palette.secondaryHex});
      color: #060913; font-size: 28px; font-weight: 800;
    }
    .stats { display: flex; gap: 14px; font-size: 13px; color: var(--text-muted); flex-wrap: wrap; }
    .stats strong { color: var(--text); font-weight: 700; }
    .name-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    h1 { font-size: 26px; font-weight: 800; letter-spacing: -0.02em; }
    .verified {
      display: inline-flex; align-items: center; justify-content: center;
      width: 20px; height: 20px; border-radius: 999px; background: var(--accent);
      color: #060913; font-size: 12px; font-weight: 800;
    }
    .handle { color: var(--text-muted); font-size: 14px; font-family: ui-monospace, monospace; }
    .bio { margin-top: 12px; font-size: 15px; color: var(--text-sub); white-space: pre-line; }
    .meta-row { margin-top: 12px; display: flex; gap: 14px; flex-wrap: wrap; font-size: 13px; color: var(--text-muted); }
    .actions { margin-top: 20px; display: flex; flex-wrap: wrap; gap: 10px; }
    .btn {
      display: inline-flex; align-items: center; gap: 6px; padding: 10px 18px; border-radius: 12px;
      font-size: 14px; font-weight: 600; text-decoration: none; transition: opacity 0.2s;
    }
    .btn:hover { opacity: 0.9; }
    .btn-primary { background: var(--accent); color: #060913; }
    .btn-secondary { border: 1px solid var(--border); background: var(--surface-solid); color: var(--text); }
    .section-title { margin: 36px 0 16px; font-size: 13px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: var(--accent); }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 14px; }
    .card {
      display: flex; flex-direction: column; justify-content: space-between;
      border: 1px solid var(--border); background: var(--surface); border-radius: 18px;
      padding: 18px; text-decoration: none; color: inherit; transition: border-color 0.2s, transform 0.2s;
    }
    .card:hover { border-color: var(--accent); transform: translateY(-2px); }
    .card-top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; font-size: 12px; }
    .pill { padding: 2px 8px; border-radius: 999px; border: 1px solid var(--border); font-size: 11px; color: var(--text-muted); }
    .pill-accent { border-color: ${palette.primaryHex}55; color: var(--accent); background: ${palette.primaryHex}18; }
    .card-title { font-size: 16px; font-weight: 700; margin-bottom: 8px; color: var(--text); }
    .card-body { font-size: 14px; color: var(--text-sub); word-break: break-word; }
    .card-media img { width: 100%; border-radius: 12px; margin-top: 12px; max-height: 200px; object-fit: cover; }
    .card-metrics { margin-top: 14px; padding-top: 10px; border-top: 1px solid var(--border); display: flex; gap: 14px; font-size: 12px; color: var(--text-muted); }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
    .muted { color: var(--text-muted); }
    footer { margin-top: 48px; text-align: center; font-size: 12px; color: var(--text-muted); }
    footer a { color: var(--accent); text-decoration: none; }
  </style>
</head>
<body>
  <div class="container">
    <div class="topbar">
      <a class="brand" href="/">@${escapeHtml(profile.screenName)}</a>
      <button class="theme-btn" id="theme-btn" type="button">切换明暗</button>
    </div>

    <section class="hero-card">
      ${profile.bannerUrl ? `<img class="banner" src="${escapeHtml(profile.bannerUrl)}" alt="Banner" />` : '<div class="banner"></div>'}
      <div class="hero-body">
        <div class="avatar-row">
          ${avatarHtml}
          <div class="stats">
            <span><strong>${formatMetric(profile.followers)}</strong> 关注者</span>
            <span><strong>${formatMetric(profile.following)}</strong> 正在关注</span>
            <span><strong>${formatMetric(profile.tweets)}</strong> 推文</span>
          </div>
        </div>
        <div class="name-row">
          <h1>${escapeHtml(profile.name)}</h1>
          ${verifiedBadge}
          <span class="handle">@${escapeHtml(profile.screenName)}</span>
        </div>
        <p class="bio">${escapeHtml(profile.description)}</p>
        <div class="meta-row">${locationTag}</div>
        <div class="actions">
          <a class="btn btn-primary" href="${escapeHtml(ctaUrl)}" target="_blank" rel="noreferrer">${escapeHtml(ctaLabel)} ↗</a>
          ${websiteBtn}
        </div>
      </div>
    </section>

    ${
      tweets.length > 0
        ? `<p class="section-title">精选动态 & 长文</p><div class="grid">${tweetCardsHtml}</div>`
        : ''
    }

    <footer>
      <p>© ${new Date().getFullYear()} ${escapeHtml(profile.name)} · 部署于 Cloudflare Pages · <a href="/llms.txt">llms.txt</a></p>
    </footer>
  </div>
  <script>
    document.getElementById('theme-btn')?.addEventListener('click', () => {
      document.documentElement.classList.toggle('dark');
    });
  </script>
</body>
</html>`;
}

// 生成独立的 llms.txt 索引，便于 AI 搜索引擎引用
export function renderStandaloneLlmsTxt(config: XSiteConfig, siteUrl: string): string {
  const { profile, tweets } = config;
  const safeSiteUrl = siteUrl.replace(/\/+$/, '');
  const lines = [
    `# ${profile.name} (@${profile.screenName})`,
    '',
    `> ${profile.description.replace(/\s+/g, ' ').trim()}`,
    '',
    `- 主页地址: ${safeSiteUrl}/`,
    `- X (Twitter): ${profile.profileUrl}`,
    ...(profile.websiteUrl ? [`- 个人网站: ${profile.websiteUrl}`] : []),
    '',
  ];

  if (tweets.length > 0) {
    lines.push('## 精选内容');
    for (const t of tweets) {
      const label = t.articleTitle || t.text.slice(0, 60).replace(/\s+/g, ' ');
      lines.push(`- [${label}](${t.url})`);
    }
  }
  return lines.join('\n');
}

export function renderStandaloneRobotsTxt(siteUrl: string): string {
  const safeSiteUrl = siteUrl.replace(/\/+$/, '');
  return `User-agent: *\nAllow: /\n\n# llms.txt: ${safeSiteUrl}/llms.txt\n`;
}

export function renderStandaloneFaviconSvg(name: string, accent: AccentThemeId): string {
  const palette = accentThemes[accent] ?? accentThemes.cyan;
  const initials = (name.replace(/[^a-zA-Z0-9]/g, '').slice(0, 2) || 'X').toUpperCase();
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="16" fill="#060913"/>
  <rect x="2" y="2" width="60" height="60" rx="14" fill="none" stroke="${palette.primaryHex}" stroke-opacity="0.5" stroke-width="2"/>
  <text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="${palette.primaryHex}" font-family="sans-serif" font-weight="800" font-size="24">${escapeHtml(initials)}</text>
</svg>`;
}
