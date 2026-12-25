// 全站核心配置文件：所有个人信息、项目、工具栈与导航均集中在此管理
// 只需要修改此文件，即可将整站切换为你自己的个人品牌信息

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
  name: 'GaryLee1314',
  handle: '@GaryLee1314',
  siteTitle: 'GaryLee1314 — AI Builder 数字花园',
  ogSubtitle: 'AI Builder / Edge Architecture / Digital Garden',
  description:
    'GaryLee1314（AI Builder）的数字基地，记录 AI 工程化实践、零成本边缘架构与独立产品思考。使用 Astro + React + Cloudflare Pages 构建。',
  heroEyebrow: '0 元服务器成本 · 全球边缘驱动',
  heroTitle: '用工程化思维，打造你的数字基地。',
  heroLead:
    '你好，我是 GaryLee1314，一名 AI Builder。这里存放我的技术长文、开源实验与产品思考。全站跑在 Cloudflare 全球边缘节点上，追求极致的阅读体验与长期的内容主权。',
  location: '中国 · 线上无边界',
  availability: '开放技术交流与 AI 产品共创',
  // 社交链接（如暂时没有可留空或注释）
  socials: {
    github: 'https://github.com/GaryLee1314',
    x: 'https://x.com',
    email: 'hi@example.com',
  },
  // 视觉主题与交互偏好（支持通过 /builder 在线可视化生成替换）
  theme: {
    accent: 'cyan' as AccentThemeId,
    defaultMode: 'dark' as 'dark' | 'light',
    enableCursor: true,
  },
  // 顶部导航项
  nav: [
    { label: '首页', href: '/' },
    { label: '文章', href: '/blog' },
    { label: '项目', href: '/projects' },
    { label: '关于', href: '/about' },
    { label: 'Now', href: '/now' },
    { label: '极光简历', href: '/resume' },
    { label: '联系', href: '/contact' },
  ] satisfies NavItem[],

  // 核心工程能力展示（首页展示）
  architectureHighlights: [
    {
      badge: '01 · 零服务器托管',
      title: 'Cloudflare Pages 全球边缘节点',
      detail: '静态资产直出 CDN，无需维护 VPS、SSH 或续期证书，全球节点毫秒级响应，运行成本永久 0 元。',
    },
    {
      badge: '02 · 岛屿架构',
      title: 'Astro + React 按需水合',
      detail: '正文零多余 JS 负载，仅在需要交互的卡片与点赞区激活 React 组件，兼顾极光动效与 Lighthouse 满分。',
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
  projects: [
    {
      title: 'Edge Garden 个人数字花园底座',
      description:
        '一套从 0 到 1 开源的现代化个人网站模板。集成 Astro 7 岛屿架构、React Bits 风格交互、Satori 自动 OG 图生成与 Cloudflare D1 边缘后端。',
      tags: ['Astro', 'React 19', 'Tailwind v4', 'Cloudflare D1'],
      status: 'Open Source',
      repoUrl: 'https://github.com/JJLee520/jjlee-digital-garden',
      liveUrl: '/',
      highlight: true,
    },
    {
      title: 'AI 工作流自动化实验台',
      description:
        '探索大模型 Agent 与本地开发工具链的深度协同，沉淀可复用的提示词工程模板与端到端自动化验证脚本。',
      tags: ['TypeScript', 'Agents', 'Automation'],
      status: 'Active',
      repoUrl: 'https://github.com/GaryLee1314',
      highlight: true,
    },
    {
      title: 'GEO / llms.txt 个人站点规范工具',
      description:
        '自动扫描站内文章与结构化元数据，为 AI 搜索引擎生成清晰、高信噪比的 Markdown 索引清单。',
      tags: ['SEO/GEO', 'Markdown', 'Edge'],
      status: 'Experiment',
      liveUrl: '/llms.txt',
      highlight: true,
    },
  ] satisfies ProjectItem[],

  // 个人经历时间线（/about 页面）
  timeline: [
    {
      period: '2026 — 至今',
      role: 'AI Builder / 独立开发者',
      organization: 'Digital Garden',
      summary: '专注 AI 原生应用探索、边缘计算架构与公开写作（Build in Public）。',
    },
    {
      period: '2024 — 2025',
      role: '全栈工程探索者',
      organization: '个人开源实验',
      summary: '实践 Serverless 与现代化前端工程栈，追求更少依赖、更高可维护性的个人工具链。',
    },
  ] satisfies TimelineItem[],

  // 当前近况（/now 页面）
  nowUpdatedAt: '2026 年 12 月',
  nowItems: [
    {
      title: '正在构建并开源这套 0 元边缘个人网站',
      detail: '验证从域名接入 Cloudflare、本地开发、D1 边缘数据库绑定到推特长文分享的全链路体验。',
    },
    {
      title: '系统整理 AI 辅助开发的工程化实战经验',
      detail: '把繁琐的配置与踩坑转化为小白也能直接照做的结构化流程。',
    },
    {
      title: '坚持每周输出至少一篇深度长文',
      detail: '用公开写作倒逼思考深度，沉淀能穿越周期的内容资产。',
    },
  ],

  // 常用软硬件工具清单（/uses 页面）
  uses: [
    {
      category: '核心云基建',
      items: [
        { name: 'Cloudflare Pages & D1', detail: '全球免费静态托管 + 边缘 SQLite 数据库', url: 'https://dash.cloudflare.com' },
        { name: 'GitHub', detail: '代码托管与 git push 自动触发部署流水线', url: 'https://github.com' },
      ],
    },
    {
      category: '开发与写作栈',
      items: [
        { name: 'Astro + Tailwind CSS v4', detail: '内容驱动网站的最佳平衡点，极快构建与零多余 JS' },
        { name: 'React Bits 交互灵感', detail: '用轻量可控的动效提升首屏质感，同时严格做降级处理', url: 'https://reactbits.dev' },
        { name: 'uv + Python 3.12', detail: '极速脚本与自动化辅助工具管理' },
      ],
    },
  ] satisfies UsesCategory[],
} as const;
