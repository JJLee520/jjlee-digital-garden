// 线上个人简历静态页面模板生成器（零外部依赖，自适应手机/桌面，内置裂图兜底与 A4 PDF 打印优化）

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
  phone: '',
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

// 限制并清洗前端传来的简历字段数量，防止异常超大载荷
export function sanitizeResumeData(raw: ResumeData): ResumeData {
  return {
    theme: raw.theme === 'dark' || raw.theme === 'split' ? raw.theme : 'classic',
    name: String(raw.name || '').trim().slice(0, 80) || 'My Resume',
    title: String(raw.title || '').trim().slice(0, 120),
    location: String(raw.location || '').trim().slice(0, 80),
    email: String(raw.email || '').trim().slice(0, 120),
    phone: String(raw.phone || '').trim().slice(0, 40),
    website: String(raw.website || '').trim().slice(0, 200),
    github: String(raw.github || '').trim().slice(0, 200),
    xHandle: String(raw.xHandle || '').trim().slice(0, 60),
    avatarUrl: String(raw.avatarUrl || '').trim().slice(0, 260000),
    summary: String(raw.summary || '').trim().slice(0, 1500),
    skills: Array.isArray(raw.skills)
      ? raw.skills.map((s) => String(s).trim().slice(0, 50)).filter(Boolean).slice(0, 40)
      : [],
    experiences: Array.isArray(raw.experiences)
      ? raw.experiences.slice(0, 15).map((e) => ({
          company: String(e.company || '').trim().slice(0, 100),
          role: String(e.role || '').trim().slice(0, 100),
          period: String(e.period || '').trim().slice(0, 60),
          highlights: Array.isArray(e.highlights)
            ? e.highlights.map((h) => String(h).trim().slice(0, 400)).filter(Boolean).slice(0, 12)
            : [],
        }))
      : [],
    projects: Array.isArray(raw.projects)
      ? raw.projects.slice(0, 15).map((p) => ({
          name: String(p.name || '').trim().slice(0, 120),
          roleOrTag: String(p.roleOrTag || '').trim().slice(0, 80),
          summary: String(p.summary || '').trim().slice(0, 500),
          url: p.url ? String(p.url).trim().slice(0, 240) : '',
        }))
      : [],
    educations: Array.isArray(raw.educations)
      ? raw.educations.slice(0, 10).map((ed) => ({
          school: String(ed.school || '').trim().slice(0, 120),
          degree: String(ed.degree || '').trim().slice(0, 120),
          period: String(ed.period || '').trim().slice(0, 60),
        }))
      : [],
  };
}

// 生成完整、独立可部署、支持 A4 打印导出 PDF 的线上简历 index.html
export function renderResumeHtml(rawData: ResumeData, siteUrl: string): string {
  const data = sanitizeResumeData(rawData);
  const safeSiteUrl = siteUrl.replace(/\/+$/, '');
  const cleanHandle = (data.xHandle || '').replace(/^@+/, '').trim();
  const initials = escapeHtml(
    (data.name.replace(/[^a-zA-Z0-9\u4e00-\u9fa5]/g, '').slice(0, 2) || 'CV').toUpperCase()
  );

  // 外链头像支持加载失败时自动隐藏并无缝展示首字母徽章，避免出现裂图
  const avatarHtml = data.avatarUrl?.trim()
    ? `<img class="avatar" src="${escapeHtml(data.avatarUrl.trim())}" alt="${escapeHtml(data.name)}" onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='flex';" /><div class="avatar avatar-fallback" style="display:none;">${initials}</div>`
    : `<div class="avatar avatar-fallback">${initials}</div>`;

  const contactItems: string[] = [];
  if (data.location) contactItems.push(`<span>📍 ${escapeHtml(data.location)}</span>`);
  if (data.email) {
    contactItems.push(`<a href="mailto:${escapeHtml(data.email)}">✉️ ${escapeHtml(data.email)}</a>`);
  }
  if (data.phone) contactItems.push(`<span>📱 ${escapeHtml(data.phone)}</span>`);
  if (data.website) {
    const u = normalizeUrl(data.website);
    contactItems.push(
      `<a href="${escapeHtml(u)}" target="_blank" rel="noreferrer">🌐 ${escapeHtml(data.website.replace(/^https?:\/\//i, ''))}</a>`
    );
  }
  if (data.github) {
    const u = normalizeUrl(data.github);
    contactItems.push(`<a href="${escapeHtml(u)}" target="_blank" rel="noreferrer">GitHub ↗</a>`);
  }
  if (cleanHandle) {
    contactItems.push(
      `<a href="https://x.com/${escapeHtml(cleanHandle)}" target="_blank" rel="noreferrer">𝕏 @${escapeHtml(cleanHandle)}</a>`
    );
  }

  const skillsHtml = data.skills
    .map((s) => `<span class="skill-tag">${escapeHtml(s)}</span>`)
    .join('');

  const experiencesHtml = data.experiences
    .filter((exp) => exp.company || exp.role)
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
          ${exp.highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join('')}
        </ul>
      </article>`
    )
    .join('');

  const projectsHtml = data.projects
    .filter((p) => p.name)
    .map(
      (p) => `<article class="project-card avoid-break">
        <div class="item-head">
          <h3>${
            p.url
              ? `<a href="${escapeHtml(normalizeUrl(p.url))}" target="_blank" rel="noreferrer">${escapeHtml(p.name)} ↗</a>`
              : escapeHtml(p.name)
          }</h3>
          ${p.roleOrTag ? `<span class="tag-pill">${escapeHtml(p.roleOrTag)}</span>` : ''}
        </div>
        <p class="proj-desc">${escapeHtml(p.summary)}</p>
      </article>`
    )
    .join('');

  const educationsHtml = data.educations
    .filter((ed) => ed.school)
    .map(
      (ed) => `<div class="edu-row avoid-break">
        <div>
          <strong>${escapeHtml(ed.school)}</strong>
          ${ed.degree ? `<span class="edu-deg"> · ${escapeHtml(ed.degree)}</span>` : ''}
        </div>
        <span class="period">${escapeHtml(ed.period)}</span>
      </div>`
    )
    .join('');

  const isDark = data.theme === 'dark';
  const isSplit = data.theme === 'split';
  const ogAvatar =
    data.avatarUrl && /^https?:\/\//i.test(data.avatarUrl) ? data.avatarUrl : '';

  return `<!doctype html>
<html lang="zh-CN" class="${isDark ? 'theme-dark' : isSplit ? 'theme-split' : 'theme-classic'}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(data.name)}${data.title ? ` — ${escapeHtml(data.title)}` : ''}</title>
  <meta name="description" content="${escapeHtml(data.summary)}" />
  <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
  <link rel="canonical" href="${escapeHtml(safeSiteUrl)}/" />
  <meta property="og:type" content="profile" />
  <meta property="og:title" content="${escapeHtml(data.name)}${data.title ? ` — ${escapeHtml(data.title)}` : ''}" />
  <meta property="og:description" content="${escapeHtml(data.summary)}" />
  <meta property="og:url" content="${escapeHtml(safeSiteUrl)}/" />
  ${ogAvatar ? `<meta property="og:image" content="${escapeHtml(ogAvatar)}" />` : ''}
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
      justify-content: flex-end;
      gap: 8px;
    }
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
    /* 打印 / 导出 A4 PDF 专属优化样式（双栏自动回退为流式单栏，避免浏览器分页裁切） */
    @media print {
      @page { size: A4; margin: 12mm; }
      body { background: #ffffff !important; color: #0f172a !important; padding: 0; }
      .no-print { display: none !important; }
      .paper,
      html.theme-split .paper {
        display: block !important;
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
      html.theme-split .header {
        flex-direction: row !important;
        border-right: none !important;
        border-bottom: 1px solid #e2e8f0 !important;
        padding-right: 0 !important;
        padding-bottom: 20px !important;
        margin-bottom: 20px !important;
      }
      .avoid-break { break-inside: avoid; page-break-inside: avoid; }
    }
  </style>
</head>
<body>
  <div class="toolbar no-print">
    <button class="btn" type="button" id="toggle-mode">切换深浅</button>
    <button class="btn btn-accent" type="button" onclick="window.print()">导出 PDF</button>
  </div>

  <main class="paper">
    <header class="header">
      ${avatarHtml}
      <div>
        <h1>${escapeHtml(data.name)}</h1>
        ${data.title ? `<p class="subtitle">${escapeHtml(data.title)}</p>` : ''}
        <div class="contacts">${contactItems.join('')}</div>
      </div>
    </header>

    <div class="main-col">
      ${
        data.summary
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
        <span>${escapeHtml(safeSiteUrl)}</span>
        <span><a href="/llms.txt">llms.txt</a></span>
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

export function renderResumeLlmsTxt(rawData: ResumeData, siteUrl: string): string {
  const data = sanitizeResumeData(rawData);
  const safeSiteUrl = siteUrl.replace(/\/+$/, '');
  const lines = [
    `# ${data.name}${data.title ? ` — ${data.title}` : ''}`,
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
    '',
    '## 教育背景',
    ...data.educations.map((ed) => `- ${ed.school} · ${ed.degree} (${ed.period})`),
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
