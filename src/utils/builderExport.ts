// 可视化建站器导出与代码生成工具：纯前端生成配置代码、AI 定制 Prompt 与 ZIP 压缩包
import JSZip from 'jszip';
import type { AccentThemeId } from '../config/themes';

export interface BuilderProject {
  title: string;
  description: string;
  tagsText: string;
  status: 'Active' | 'Open Source' | 'Experiment';
  repoUrl: string;
  liveUrl: string;
}

export interface BuilderState {
  name: string;
  handle: string;
  tagline: string;
  heroEyebrow: string;
  heroTitle: string;
  heroLead: string;
  location: string;
  availability: string;
  githubUrl: string;
  xUrl: string;
  email: string;
  accent: AccentThemeId;
  defaultMode: 'dark' | 'light';
  enableCursor: boolean;
  domainMode: 'pages' | 'custom';
  projectSlug: string;
  customDomain: string;
  projects: BuilderProject[];
  includeWelcomePost: boolean;
  postTitle: string;
  postOgTitle: string;
  postDescription: string;
  postTagsText: string;
  postBody: string;
}

// 规范化项目标识，用于生成合法的 *.pages.dev 名称与 ZIP 文件名
export function sanitizeSlug(input: string): string {
  const cleaned = input
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'my-digital-garden';
}

// 根据域名模式计算出完整 HTTPS 站点地址
export function resolveSiteUrl(state: BuilderState): string {
  if (state.domainMode === 'custom') {
    const raw = state.customDomain.trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
    if (raw) return `https://${raw}`;
  }
  return `https://${sanitizeSlug(state.projectSlug)}.pages.dev`;
}

// 使用 JSON.stringify 安全格式化字符串字面量，防止引号或换行破坏 TS 语法
const q = (val: string): string => JSON.stringify(val.trim());

// 生成可直接替换 src/config/site.ts 的完整源码
export function generateSiteConfigCode(state: BuilderState): string {
  const siteTitle = `${state.name.trim() || 'MySite'} — ${state.tagline.trim() || 'Digital Garden'}`;
  const ogSubtitle = `${state.tagline.trim() || 'AI Builder'} / Edge Architecture / Digital Garden`;
  const description = `${state.name.trim()}（${state.tagline.trim()}）的数字花园，记录技术长文、开源项目与产品思考。`;

  const parsedProjects = state.projects.map((p, index) => ({
    title: p.title.trim() || `项目 ${index + 1}`,
    description: p.description.trim() || '项目简介待补充',
    tags: p.tagsText
      .split(/[,，]/)
      .map((t) => t.trim())
      .filter(Boolean),
    status: p.status,
    ...(p.repoUrl.trim() ? { repoUrl: p.repoUrl.trim() } : {}),
    ...(p.liveUrl.trim() ? { liveUrl: p.liveUrl.trim() } : {}),
    highlight: index < 3,
  }));

  return `// 全站核心配置文件：由在线可视化建站器生成，可直接替换原 src/config/site.ts
import type { AccentThemeId } from './themes';

export interface NavItem {
  label: string;
  href: string;
}

export interface ProjectItem {
  title: string;
  description: string;
  tags: string[];
  status: 'Active' | 'Open Source' | 'Experiment';
  repoUrl?: string;
  liveUrl?: string;
  highlight?: boolean;
}

export interface TimelineItem {
  period: string;
  role: string;
  organization: string;
  summary: string;
}

export interface UsesCategory {
  category: string;
  items: Array<{
    name: string;
    detail: string;
    url?: string;
  }>;
}

export const siteConfig = {
  // 基本身份信息
  name: ${q(state.name || 'MyName')},
  handle: ${q(state.handle || '@myhandle')},
  siteTitle: ${q(siteTitle)},
  ogSubtitle: ${q(ogSubtitle)},
  description: ${q(description)},
  heroEyebrow: ${q(state.heroEyebrow || '0 元服务器成本 · 全球边缘驱动')},
  heroTitle: ${q(state.heroTitle || '用工程化思维，打造你的数字基地。')},
  heroLead: ${q(state.heroLead)},
  location: ${q(state.location || '线上无边界')},
  availability: ${q(state.availability || '开放技术交流与合作')},
  // 社交链接
  socials: {
    github: ${q(state.githubUrl)},
    x: ${q(state.xUrl)},
    email: ${q(state.email)},
  },
  // 视觉主题与交互偏好
  theme: {
    accent: ${q(state.accent)} as AccentThemeId,
    defaultMode: ${q(state.defaultMode)} as 'dark' | 'light',
    enableCursor: ${state.enableCursor},
  },
  // 顶部导航项
  nav: [
    { label: '首页', href: '/' },
    { label: '文章', href: '/blog' },
    { label: '项目', href: '/projects' },
    { label: '关于', href: '/about' },
    { label: 'Now', href: '/now' },
    { label: '建站器', href: '/builder' },
    { label: '联系', href: '/contact' },
  ] satisfies NavItem[],

  // 核心工程能力展示
  architectureHighlights: [
    {
      badge: '01 · 零服务器托管',
      title: 'Cloudflare Pages 全球边缘节点',
      detail: '静态资产直出 CDN，无需维护 VPS、SSH 或续期证书，全球节点毫秒级响应，运行成本永久 0 元。',
    },
    {
      badge: '02 · 岛屿架构',
      title: 'Astro 按需水合',
      detail: '正文零多余 JS 负载，仅在需要交互的区域激活动态组件，兼顾极光视觉与高分加载速度。',
    },
    {
      badge: '03 · 边缘动态全栈',
      title: 'Pages Functions + D1 数据库',
      detail: '以无服务器边缘函数承接阅读统计、点赞与安全留言表单，真正做到静态站的速度、动态站的交互。',
    },
    {
      badge: '04 · 内容主权与 GEO',
      title: 'MDX + 自动 OG 图 + llms.txt',
      detail: '全部文字以本地 Markdown 持有，构建期自动绘制社交分享卡片，并提供面向大模型索引的 llms.txt。',
    },
  ],

  // 精选与全部项目列表
  projects: ${JSON.stringify(parsedProjects, null, 2)} satisfies ProjectItem[],

  // 个人经历时间线
  timeline: [
    {
      period: '2026 — 至今',
      role: ${q(state.tagline || 'AI Builder')},
      organization: 'Digital Garden',
      summary: '专注工程化实践、公开写作与个人数字资产建设。',
    },
  ] satisfies TimelineItem[],

  // 当前近况
  nowUpdatedAt: '${new Date().getFullYear()} 年 ${new Date().getMonth() + 1} 月',
  nowItems: [
    {
      title: '上线我的第一版个人数字花园',
      detail: '基于 Astro + Cloudflare Pages + D1 完成 0 元全栈部署。',
    },
  ],

  // 常用工具清单
  uses: [
    {
      category: '核心云基建',
      items: [
        { name: 'Cloudflare Pages & D1', detail: '全球免费静态托管 + 边缘 SQLite 数据库', url: 'https://dash.cloudflare.com' },
        { name: 'GitHub', detail: '代码托管与推送自动触发上线', url: 'https://github.com' },
      ],
    },
  ] satisfies UsesCategory[],
} as const;
`;
}

// 生成替换 astro.config.mjs 的源码
export function generateAstroConfigCode(state: BuilderState): string {
  const siteUrl = resolveSiteUrl(state);
  return `// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

// 读取部署环境变量或使用你在建站器设定的网址
const siteUrl = process.env.SITE_URL || ${q(siteUrl)};

export default defineConfig({
  site: siteUrl,
  output: 'static',
  build: {
    inlineStylesheets: 'always',
  },
  integrations: [react(), mdx(), sitemap()],
  vite: {
    plugins: [tailwindcss()],
  },
});
`;
}

// 生成替换 wrangler.toml 的配置（先保留 D1 注释引导，避免填错别人的 database_id 导致部署报错）
export function generateWranglerToml(state: BuilderState): string {
  const slug = sanitizeSlug(state.projectSlug);
  return `# Cloudflare Pages 配置（由在线建站器生成）
name = ${q(slug)}
compatibility_date = "2026-12-01"
pages_build_output_dir = "./dist"

# 在 Cloudflare 控制台创建名为 garden-db 的 D1 数据库后，
# 可在 Pages 设置 -> 绑定 中添加变量 DB，或取消下方注释并填入你自己的 database_id
# [[d1_databases]]
# binding = "DB"
# database_name = "garden-db"
# database_id = "替换为你的D1_Database_ID"
`;
}

// 生成首篇欢迎文章 MDX 内容
export function generateWelcomeMdx(state: BuilderState): string {
  const tags = state.postTagsText
    .split(/[,，]/)
    .map((t) => t.trim())
    .filter(Boolean);
  const safeTags = tags.length > 0 ? tags : ['数字花园', '上线记录'];
  const today = new Date().toISOString().slice(0, 10);

  return `---
title: ${q(state.postTitle || `你好，这是 ${state.name} 的数字花园`)}
ogTitle: ${q(state.postOgTitle || 'Hello Digital Garden')}
description: ${q(state.postDescription || '从 0 到 1 搭建个人网站的第一篇记录。')}
pubDate: ${today}
tags: ${JSON.stringify(safeTags)}
featured: true
---

${state.postBody.trim() || '欢迎来到我的个人网站。这是我使用零服务器成本方案上线的第一篇文章。'}
`;
}

// 生成手把手部署说明文档
export function generateDeployReadme(state: BuilderState): string {
  const siteUrl = resolveSiteUrl(state);
  const slug = sanitizeSlug(state.projectSlug);
  return `# ${state.name} 个人网站 · 快速上线指南

恭喜！你已经通过在线建站器生成好了全部个性化配置文件。按以下 4 步即可免费上线：

## 第 1 步：用模板创建自己的 GitHub 仓库
1. 打开模板仓库：https://github.com/JJLee520/jjlee-digital-garden
2. 点击右上角 **Use this template**（或 Fork）创建一个属于你自己的仓库，建议命名：\`${slug}\`。

## 第 2 步：覆盖本压缩包内的配置文件
把压缩包里的以下文件覆盖到你的仓库对应路径（直接在 GitHub 网页端上传替换或本地 \`git push\` 均可）：
- \`src/config/site.ts\`（你的个人资料、主题配色与项目列表）
- \`astro.config.mjs\`（你的网址配置：\`${siteUrl}\`）
- \`wrangler.toml\`（Cloudflare Pages 项目名配置）
${state.includeWelcomePost ? '- `src/content/blog/welcome.mdx`（你的第一篇置顶文章）\n' : ''}
## 第 3 步：连接 Cloudflare Pages 一键构建
1. 登录 https://dash.cloudflare.com → **Workers 和 Pages** → **创建应用程序** → **Pages** → 导入你刚才新建的 GitHub 仓库。
2. 构建命令填：\`pnpm run build\`
3. 构建输出目录填：\`dist\`
4. 环境变量添加：\`NODE_VERSION\` = \`24\`
5. 点击 **保存并部署**，等待约 1 分钟即刻上线！

## 第 4 步：（可选）启用 D1 数据库真实点赞与留言
1. 在 Cloudflare 左侧 **存储和数据库 → D1 SQLite 数据库** 创建 \`garden-db\`，在控制台执行仓库根目录 \`schema.sql\` 里的建表语句。
2. 在 Pages 项目的 **设置 → 绑定** 添加 D1 数据库：变量名称填 \`DB\`，选择 \`garden-db\`，保存后重试部署一次即可生效。
`;
}

// 生成面向 AI 编程助手（Antigravity / Codex / Cursor）的结构化一键 Prompt
export function generateAiPrompt(state: BuilderState): string {
  const siteUrl = resolveSiteUrl(state);
  const slug = sanitizeSlug(state.projectSlug);
  const projectsDesc = state.projects
    .map(
      (p, i) =>
        `   ${i + 1}) ${p.title}（${p.status}）：${p.description}｜标签：${p.tagsText}｜源码：${p.repoUrl || '无'}｜演示：${p.liveUrl || '无'}`
    )
    .join('\n');

  return `请基于开源模板 https://github.com/JJLee520/jjlee-digital-garden 帮我在本地创建并定制我的个人网站：
1. 克隆仓库到文件夹 ${slug}，安装依赖并跑通本地预览。
2. 修改 src/config/site.ts，替换为我的真实资料：
   - 昵称：${state.name}
   - Handle：${state.handle}
   - 定位：${state.tagline}
   - Hero 主标题：${state.heroTitle}
   - 个人简介：${state.heroLead}
   - 所在地与状态：${state.location} / ${state.availability}
   - 社交链接：GitHub(${state.githubUrl || '无'}) / X(${state.xUrl || '无'}) / 邮箱(${state.email || '无'})
   - 主题配色：accent='${state.accent}'，defaultMode='${state.defaultMode}'，enableCursor=${state.enableCursor}
3. 将精选项目列表替换为：
${projectsDesc}
4. 将 astro.config.mjs 中的 siteUrl 更新为 ${siteUrl}，将 wrangler.toml 中的 name 设为 "${slug}"（注释或替换为我自己的 D1 database_id）。
${
  state.includeWelcomePost
    ? `5. 在 src/content/blog/welcome.mdx 创建我的第一篇文章：标题《${state.postTitle}》，ogTitle "${state.postOgTitle}"，摘要“${state.postDescription}”。\n`
    : ''
}6. 运行 pnpm run check 和 pnpm run build 确保零报错后，给我本地预览地址并指导我推送到 GitHub 部署至 Cloudflare Pages。`;
}

// 在浏览器端打包生成可下载的 ZIP 文件
export async function downloadStarterBundle(state: BuilderState): Promise<void> {
  const zip = new JSZip();
  zip.file('src/config/site.ts', generateSiteConfigCode(state));
  zip.file('astro.config.mjs', generateAstroConfigCode(state));
  zip.file('wrangler.toml', generateWranglerToml(state));
  zip.file('README-DEPLOY.md', generateDeployReadme(state));

  if (state.includeWelcomePost) {
    zip.file('src/content/blog/welcome.mdx', generateWelcomeMdx(state));
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${sanitizeSlug(state.projectSlug)}-starter-config.zip`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
