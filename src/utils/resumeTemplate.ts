// 线上个人简历静态页面模板生成器（零外部依赖，自适应手机/桌面，并内置专业 A4 PDF 打印排版）

export type ResumeThemeId = 'classic' | 'dark' | 'split';

export interface ResumeExperience {
  company: string;
  role: string;
  period: string;
  highlights: string[];
}

export interface ResumeProject {
  name: string;
  roleOrTag: string;
  summary: string;
  url?: string;
}

export interface ResumeEducation {
  school: string;
  degree: string;
  period: string;
}

export interface ResumeData {
  theme: ResumeThemeId;
  name: string;
  title: string;
  location: string;
  email: string;
  phone?: string;
  website?: string;
  github?: string;
  xHandle?: string;
  avatarUrl?: string;
  summary: string;
  skills: string[];
  experiences: ResumeExperience[];
  projects: ResumeProject[];
  educations: ResumeEducation[];
}

export const DEFAULT_RESUME_DATA: ResumeData = {
  theme: 'classic',
  name: 'Gary Lee',
  title: 'AI 全栈工程师 · AI Builder',
  location: '上海 · Remote',
  email: 'hi@example.com',
  website: 'https://garden.aaabbcc123.ccwu.cc',
  github: 'https://github.com/GaryLee1314',
  xHandle: 'GaryLee1314',
  avatarUrl: '',
  summary:
    '专注 AI 工作流工程化与现代 Web 边缘全栈开发。擅长使用 TypeScript、React、Astro 与 Cloudflare Serverless 架构以极低运维成本交付高可用产品。',
  skills: [
    'TypeScript',
    'React / Next.js',
    'Astro',
    'Cloudflare Workers / Pages',
    'Python / uv',
    'AI Agent 工作流',
    'Tailwind CSS',
    'SQLite / D1',
  ],
  experiences: [
    {
      company: '独立产品实验室',
      role: 'AI Builder / 全栈负责人',
      period: '2025.01 — 至今',
      highlights: [
        '主导多个 AI 自动化工具从 0 到 1 设计、开发与公开上线，构建零服务器运维成本的边缘基础设施。',
        '通过工程化优化将线上站点 Lighthouse 性能提升至 97+，SEO/可访问性满分。',
      ],
    },
    {
      company: '某互联网科技公司',
      role: '高级前端 / 全栈工程师',
      period: '2022.06 — 2024.12',
      highlights: [
        '负责核心 Web 应用架构升级与性能治理，推动首屏加载耗时降低 45%。',
        '搭建团队自动化 CI/CD 与内部低代码提效工具，显著缩短业务交付周期。',
      ],
    },
  ],
  projects: [
    {
      name: 'Edge Garden 数字花园与建站工作台',
      roleOrTag: 'Astro + Cloudflare D1',
      summary: '从 0 到 1 构建的零服务器成本开源个人网站底座，集成自动 OG 卡片生成与边缘数据库交互。',
      url: 'https://github.com/JJLee520/jjlee-digital-garden',
    },
    {
      name: 'Aurora Harbor 边缘编排工作台',
      roleOrTag: 'React + Hono + CF API',
      summary: '无状态三步可视化向导工具，通过 Direct Upload API 自动完成边缘部署与域名 SSL 签发。',
    },
  ],
  educations: [
    {
      school: '计算机科学与技术学院',
      degree: '本科 · 软件工程',
      period: '2018.09 — 2022.06',
    },
  ],
};

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeUrl(raw: string): string {
  const s = raw.trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s) || /^mailto:/i.test(s)) return s;
  return `https://${s}`;
}

// 生成完整、独立可部署、支持 A4 打印导出 PDF 的线上简历 index.html
export function renderResumeHtml(data: ResumeData, siteUrl: string): string {
  const safeSiteUrl = siteUrl.replace(/\/+$/, '');
  const cleanHandle = (data.xHandle || '').replace(/^@+/, '').trim();
  const initials = escapeHtml(
    (data.name.replace(/[^a-zA-Z0-9\u4e00-\u9fa5]/g, '').slice(0, 2) || 'CV').toUpperCase()
  );

  const avatarHtml = data.avatarUrl?.trim()
    ? `<img class="avatar" src="${escapeHtml(data.avatarUrl.trim())}" alt="${escapeHtml(data.name)}" />`
    : `<div class="avatar avatar-fallback">${initials}</div>`;

  const contactItems: string[] = [];
  if (data.location.trim()) contactItems.push(`<span>📍 ${escapeHtml(data.location.trim())}</span>`);
  if (data.email.trim()) {
    contactItems.push(
      `<a href="mailto:${escapeHtml(data.email.trim())}">✉️ ${escapeHtml(data.email.trim())}</a>`
    );
  }
  if (data.phone?.trim()) contactItems.push(`<span>📱 ${escapeHtml(data.phone.trim())}</span>`);
  if (data.website?.trim()) {
    const u = normalizeUrl(data.website);
    contactItems.push(
      `<a href="${escapeHtml(u)}" target="_blank" rel="noreferrer">🌐 ${escapeHtml(data.website.replace(/^https?:\/\//i, ''))}</a>`
    );
  }
  if (data.github?.trim()) {
    const u = normalizeUrl(data.github);
    contactItems.push(
      `<a href="${escapeHtml(u)}" target="_blank" rel="noreferrer">GitHub ↗</a>`
    );
  }
  if (cleanHandle) {
    contactItems.push(
      `<a href="https://x.com/${escapeHtml(cleanHandle)}" target="_blank" rel="noreferrer">𝕏 @${escapeHtml(cleanHandle)}</a>`
    );
  }

  const skillsHtml = data.skills
    .filter((s) => s.trim())
    .map((s) => `<span class="skill-tag">${escapeHtml(s.trim())}</span>`)
    .join('');

  const experiencesHtml = data.experiences
    .filter((exp) => exp.company.trim() || exp.role.trim())
    .map(
      (exp) => `<article class="item avoid-break">
        <div class="item-head">
          <div>
            <h3>${escapeHtml(exp.role)}</h3>
            <p class="org">${escapeHtml(exp.company)}</p>
          </div>
          <span class="period">${escapeHtml(exp.period)}</span>
        </div>
        <ul class="bullets">
          ${exp.highlights
            .filter((h) => h.trim())
            .map((h) => `<li>${escapeHtml(h.trim())}</li>`)
            .join('')}
        </ul>
      </article>`
    )
    .join('');

  const projectsHtml = data.projects
    .filter((p) => p.name.trim())
    .map(
      (p) => `<article class="project-card avoid-break">
        <div class="item-head">
          <h3>${
            p.url?.trim()
              ? `<a href="${escapeHtml(normalizeUrl(p.url))}" target="_blank" rel="noreferrer">${escapeHtml(p.name)} ↗</a>`
              : escapeHtml(p.name)
          }</h3>
          ${p.roleOrTag.trim() ? `<span class="tag-pill">${escapeHtml(p.roleOrTag)}</span>` : ''}
        </div>
        <p class="proj-desc">${escapeHtml(p.summary)}</p>
      </article>`
    )
    .join('');

  const educationsHtml = data.educations
    .filter((ed) => ed.school.trim())
    .map(
      (ed) => `<div class="edu-row avoid-break">
        <div>
          <strong>${escapeHtml(ed.school)}</strong>
          <span class="edu-deg"> · ${escapeHtml(ed.degree)}</span>
        </div>
        <span class="period">${escapeHtml(ed.period)}</span>
      </div>`
    )
    .join('');

  const isDark = data.theme === 'dark';
  const isSplit = data.theme === 'split';

  return `<!doctype html>
<html lang="zh-CN" class="${isDark ? 'theme-dark' : isSplit ? 'theme-split' : 'theme-classic'}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(data.name)} — ${escapeHtml(data.title)} | 在线个人简历</title>
  <meta name="description" content="${escapeHtml(data.summary)}" />
  <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
  <link rel="canonical" href="${escapeHtml(safeSiteUrl)}/" />
  <meta property="og:type" content="profile" />
  <meta property="og:title" content="${escapeHtml(data.name)} — ${escapeHtml(data.title)}" />
  <meta property="og:description" content="${escapeHtml(data.summary)}" />
  <meta property="og:url" content="${escapeHtml(safeSiteUrl)}/" />
  ${data.avatarUrl?.trim() ? `<meta property="og:image" content="${escapeHtml(data.avatarUrl.trim())}" />` : ''}
  <style>
    :root {
      --bg: #f3f4f6;
      --paper: #ffffff;
      --surface: #f8fafc;
      --border: #e2e8f0;
      --text: #0f172a;
      --text-sub: #334155;
      --text-muted: #64748b;
      --accent: #ea580c;
      --accent-soft: rgba(234, 88, 12, 0.08);
    }
    html.theme-dark {
      --bg: #07090f;
      --paper: #0d121d;
      --surface: #121a2a;
      --border: rgba(255, 255, 255, 0.09);
      --text: #f8fafc;
      --text-sub: #cbd5e1;
      --text-muted: #94a3b8;
      --accent: #f97316;
      --accent-soft: rgba(249, 115, 22, 0.14);
    }
    html.theme-split {
      --bg: #eef2f7;
      --paper: #ffffff;
      --surface: #f8fafc;
      --border: #e2e8f0;
      --text: #0f172a;
      --text-sub: #334155;
      --text-muted: #64748b;
      --accent: #0284c7;
      --accent-soft: rgba(2, 132, 199, 0.09);
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background: var(--bg);
      color: var(--text);
      font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif;
      line-height: 1.65;
      padding: 20px 14px 56px;
    }
    .toolbar {
      max-width: 880px;
      margin: 0 auto 14px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
    }
    .toolbar-note { font-size: 12px; color: var(--text-muted); }
    .toolbar-actions { display: flex; gap: 8px; }
    .btn {
      border: 1px solid var(--border);
      background: var(--paper);
      color: var(--text);
      padding: 7px 14px;
      border-radius: 10px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .btn-accent {
      background: var(--accent);
      border-color: var(--accent);
      color: #ffffff;
    }
    .paper {
      max-width: 880px;
      margin: 0 auto;
      background: var(--paper);
      border: 1px solid var(--border);
      border-radius: 20px;
      padding: 40px 42px;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.08);
    }
    html.theme-split .paper {
      display: grid;
      grid-template-columns: 260px 1fr;
      gap: 32px;
      padding: 36px;
    }
    .header {
      display: flex;
      align-items: flex-start;
      gap: 20px;
      padding-bottom: 24px;
      border-bottom: 1px solid var(--border);
    }
    html.theme-split .header {
      flex-direction: column;
      border-bottom: none;
      border-right: 1px solid var(--border);
      padding-right: 24px;
      padding-bottom: 0;
    }
    .avatar {
      width: 78px;
      height: 78px;
      border-radius: 18px;
      object-fit: cover;
      flex-shrink: 0;
      border: 1px solid var(--border);
    }
    .avatar-fallback {
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--accent-soft);
      color: var(--accent);
      font-size: 24px;
      font-weight: 800;
    }
    h1 { font-size: 28px; font-weight: 800; letter-spacing: -0.02em; line-height: 1.2; }
    .subtitle { margin-top: 4px; font-size: 15px; font-weight: 600; color: var(--accent); }
    .contacts {
      margin-top: 12px;
      display: flex;
      flex-wrap: wrap;
      gap: 8px 16px;
      font-size: 13px;
      color: var(--text-muted);
    }
    .contacts a { color: var(--text-sub); text-decoration: none; }
    .contacts a:hover { color: var(--accent); text-decoration: underline; }
    .main-col { min-width: 0; }
    .section { margin-top: 26px; }
    html.theme-split .main-col > .section:first-child { margin-top: 0; }
    .sec-title {
      font-size: 13px;
      font-weight: 800;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--accent);
      margin-bottom: 12px;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .sec-title::after {
      content: "";
      flex: 1;
      height: 1px;
      background: var(--border);
    }
    .summary { font-size: 14.5px; color: var(--text-sub); white-space: pre-line; }
    .skills { display: flex; flex-wrap: wrap; gap: 8px; }
    .skill-tag {
      padding: 4px 11px;
      border-radius: 8px;
      background: var(--surface);
      border: 1px solid var(--border);
      font-size: 12.5px;
      font-weight: 500;
      color: var(--text-sub);
    }
    .item { margin-bottom: 18px; }
    .item:last-child { margin-bottom: 0; }
    .item-head {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 12px;
      flex-wrap: wrap;
    }
    .item-head h3 { font-size: 15.5px; font-weight: 700; color: var(--text); }
    .item-head h3 a { color: inherit; text-decoration: none; }
    .item-head h3 a:hover { color: var(--accent); text-decoration: underline; }
    .org { font-size: 13.5px; font-weight: 600; color: var(--text-sub); margin-top: 2px; }
    .period {
      font-size: 12.5px;
      color: var(--text-muted);
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      white-space: nowrap;
    }
    .bullets { margin-top: 8px; padding-left: 18px; font-size: 14px; color: var(--text-sub); }
    .bullets li { margin-bottom: 4px; }
    .projects-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 12px; }
    .project-card {
      border: 1px solid var(--border);
      background: var(--surface);
      border-radius: 12px;
      padding: 14px 16px;
    }
    .tag-pill {
      font-size: 11px;
      padding: 2px 8px;
      border-radius: 999px;
      background: var(--accent-soft);
      color: var(--accent);
      font-weight: 600;
    }
    .proj-desc { margin-top: 6px; font-size: 13.5px; color: var(--text-sub); }
    .edu-row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 12px;
      padding: 6px 0;
      font-size: 14px;
    }
    .edu-deg { color: var(--text-sub); }
    .footer-sign {
      margin-top: 28px;
      padding-top: 16px;
      border-top: 1px solid var(--border);
      display: flex;
      justify-content: space-between;
      font-size: 12px;
      color: var(--text-muted);
    }
    .footer-sign a { color: var(--accent); text-decoration: none; }
    @media (max-width: 720px) {
      .paper { padding: 24px 20px; }
      html.theme-split .paper { grid-template-columns: 1fr; padding: 24px 20px; }
      html.theme-split .header { border-right: none; border-bottom: 1px solid var(--border); padding-right: 0; padding-bottom: 20px; }
      .header { flex-direction: column; }
    }
    /* 打印 / 导出 A4 PDF 专属优化样式 */
    @media print {
      @page { size: A4; margin: 12mm; }
      body { background: #ffffff !important; color: #0f172a !important; padding: 0; }
      .no-print { display: none !important; }
      .paper {
        max-width: none;
        border: none;
        box-shadow: none;
        padding: 0;
        background: #ffffff !important;
        --paper: #ffffff;
        --surface: #f8fafc;
        --border: #e2e8f0;
        --text: #0f172a;
        --text-sub: #334155;
        --text-muted: #64748b;
      }
      .avoid-break { break-inside: avoid; page-break-inside: avoid; }
    }
  </style>
</head>
<body>
  <div class="toolbar no-print">
    <span class="toolbar-note">在线简历 · 支持桌面/手机阅读与 A4 打印导出</span>
    <div class="toolbar-actions">
      <button class="btn" type="button" id="toggle-mode">切换深浅模式</button>
      <button class="btn btn-accent" type="button" onclick="window.print()">导出 PDF / 打印</button>
    </div>
  </div>

  <main class="paper">
    <header class="header">
      ${avatarHtml}
      <div>
        <h1>${escapeHtml(data.name)}</h1>
        <p class="subtitle">${escapeHtml(data.title)}</p>
        <div class="contacts">${contactItems.join('')}</div>
      </div>
    </header>

    <div class="main-col">
      ${
        data.summary.trim()
          ? `<section class="section"><h2 class="sec-title">个人简介</h2><p class="summary">${escapeHtml(data.summary)}</p></section>`
          : ''
      }

      ${
        data.skills.length > 0
          ? `<section class="section"><h2 class="sec-title">核心技能</h2><div class="skills">${skillsHtml}</div></section>`
          : ''
      }

      ${
        experiencesHtml
          ? `<section class="section"><h2 class="sec-title">工作经历</h2>${experiencesHtml}</section>`
          : ''
      }

      ${
        projectsHtml
          ? `<section class="section"><h2 class="sec-title">代表项目</h2><div class="projects-grid">${projectsHtml}</div></section>`
          : ''
      }

      ${
        educationsHtml
          ? `<section class="section"><h2 class="sec-title">教育背景</h2>${educationsHtml}</section>`
          : ''
      }

      <div class="footer-sign no-print">
        <span>在线网址：${escapeHtml(safeSiteUrl)}</span>
        <span><a href="/llms.txt">llms.txt (AI 可读履历)</a></span>
      </div>
    </div>
  </main>

  <script>
    document.getElementById('toggle-mode')?.addEventListener('click', () => {
      const html = document.documentElement;
      if (html.classList.contains('theme-dark')) {
        html.classList.remove('theme-dark');
        html.classList.add('theme-classic');
      } else {
        html.classList.remove('theme-classic', 'theme-split');
        html.classList.add('theme-dark');
      }
    });
  </script>
</body>
</html>`;
}

export function renderResumeLlmsTxt(data: ResumeData, siteUrl: string): string {
  const safeSiteUrl = siteUrl.replace(/\/+$/, '');
  const lines = [
    `# ${data.name} — ${data.title}`,
    '',
    `> ${data.summary.replace(/\s+/g, ' ').trim()}`,
    '',
    `- 在线简历: ${safeSiteUrl}/`,
    ...(data.email ? [`- 联系邮箱: ${data.email}`] : []),
    ...(data.github ? [`- GitHub: ${data.github}`] : []),
    ...(data.skills.length > 0 ? [`- 核心技能: ${data.skills.join(', ')}`] : []),
    '',
    '## 工作经历',
    ...data.experiences.map(
      (e) => `- ${e.role} @ ${e.company} (${e.period}): ${e.highlights.join('；')}`
    ),
    '',
    '## 代表项目',
    ...data.projects.map(
      (p) => `- ${p.name} [${p.roleOrTag}]: ${p.summary}${p.url ? ` (${p.url})` : ''}`
    ),
  ];
  return lines.join('\n');
}

export function renderResumeRobotsTxt(siteUrl: string): string {
  const safeSiteUrl = siteUrl.replace(/\/+$/, '');
  return `User-agent: *\nAllow: /\n\n# llms.txt: ${safeSiteUrl}/llms.txt\n`;
}

export function renderResumeFaviconSvg(name: string, theme: ResumeThemeId): string {
  const accent = theme === 'split' ? '#0284c7' : '#f97316';
  const initials = escapeHtml(
    (name.replace(/[^a-zA-Z0-9]/g, '').slice(0, 2) || 'CV').toUpperCase()
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="16" fill="#07090f"/>
  <rect x="2" y="2" width="60" height="60" rx="14" fill="none" stroke="${accent}" stroke-opacity="0.6" stroke-width="2"/>
  <text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="${accent}" font-family="sans-serif" font-weight="800" font-size="22">${initials}</text>
</svg>`;
}
