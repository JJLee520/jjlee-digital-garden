// 在线可视化建站器核心交互组件：左侧分步表单配置 + 右侧实时桌面/手机预览 + 一键打包导出与 AI Prompt 生成
import { useMemo, useState, type FC } from 'react';
import {
  Check,
  Code2,
  Download,
  ExternalLink,
  Globe,
  Monitor,
  Palette,
  Plus,
  Rocket,
  Smartphone,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { accentThemes, type AccentThemeId } from '../config/themes';
import {
  downloadStarterBundle,
  generateAiPrompt,
  generateSiteConfigCode,
  resolveSiteUrl,
  sanitizeSlug,
  type BuilderProject,
  type BuilderState,
} from '../utils/builderExport';

type EditorTab = 'profile' | 'theme' | 'projects' | 'post';

const initialState: BuilderState = {
  name: 'AlexChen',
  handle: '@AlexChen_AI',
  tagline: 'AI Builder & 独立开发者',
  heroEyebrow: '0 元服务器成本 · 全球边缘驱动',
  heroTitle: '用工程化思维，打造你的数字基地。',
  heroLead:
    '你好，我是 AlexChen。这里记录我的 AI 实验、开源工具与产品思考。全站运行在 Cloudflare 全球边缘节点上，追求极致速度与长期内容主权。',
  location: '上海 · Remote',
  availability: '开放技术交流与产品共创',
  githubUrl: 'https://github.com/your-name',
  xUrl: 'https://x.com/your-handle',
  email: 'hi@yourdomain.com',
  accent: 'cyan',
  defaultMode: 'dark',
  enableCursor: true,
  domainMode: 'pages',
  projectSlug: 'alex-digital-garden',
  customDomain: 'garden.yourdomain.com',
  projects: [
    {
      title: 'AI 知识库阅读助手',
      description: '将个人博客与文档转为结构化索引，支持毫秒级语义检索与引用溯源。',
      tagsText: 'Astro, TypeScript, Cloudflare',
      status: 'Open Source',
      repoUrl: 'https://github.com/your-name/ai-reader',
      liveUrl: '/',
    },
    {
      title: '零成本边缘短链服务',
      description: '基于 Cloudflare Workers + D1 构建的超轻量短链接生成器，自带访问统计。',
      tagsText: 'Workers, D1, Edge',
      status: 'Active',
      repoUrl: 'https://github.com/your-name/edge-links',
      liveUrl: '',
    },
  ],
  includeWelcomePost: true,
  postTitle: '你好，这是我用 0 元服务器成本搭建的数字花园',
  postOgTitle: 'Hello World from My Zero-Cost Digital Garden',
  postDescription: '记录我从 0 到 1 部署 Astro + Cloudflare Pages + D1 个人网站的第一天。',
  postTagsText: '数字花园, 建站日记',
  postBody:
    '## 为什么搭建这个网站\n\n在社交平台发内容很容易被算法埋没，我希望拥有一个长期属于自己的公开基地。\n\n- 代码托管在 GitHub\n- 页面与边缘函数跑在 Cloudflare Pages + D1\n- **每月服务器账单：¥0**',
};

const TEMPLATE_REPO_URL = 'https://github.com/JJLee520/jjlee-digital-garden';
const CF_PAGES_NEW_URL = 'https://dash.cloudflare.com/?to=/:account/pages/new/provider/github';

export const SiteBuilder: FC = () => {
  const [state, setState] = useState<BuilderState>(initialState);
  const [activeTab, setActiveTab] = useState<EditorTab>('profile');
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [copiedType, setCopiedType] = useState<'config' | 'prompt' | null>(null);
  const [downloading, setDownloading] = useState(false);

  const previewUrl = useMemo(() => resolveSiteUrl(state), [state]);
  const palette = accentThemes[state.accent];
  const isDarkPreview = state.defaultMode === 'dark';

  const updateField = <K extends keyof BuilderState>(key: K, value: BuilderState[K]) => {
    setState((prev) => ({ ...prev, [key]: value }));
  };

  const updateProject = (index: number, patch: Partial<BuilderProject>) => {
    setState((prev) => {
      const next = [...prev.projects];
      next[index] = { ...next[index], ...patch };
      return { ...prev, projects: next };
    });
  };

  const addProject = () => {
    setState((prev) => ({
      ...prev,
      projects: [
        ...prev.projects,
        {
          title: `新作品 ${prev.projects.length + 1}`,
          description: '一句话介绍这个项目解决了什么问题。',
          tagsText: 'Astro, AI',
          status: 'Experiment',
          repoUrl: '',
          liveUrl: '',
        },
      ],
    }));
  };

  const removeProject = (index: number) => {
    setState((prev) => ({
      ...prev,
      projects: prev.projects.filter((_, i) => i !== index),
    }));
  };

  const handleCopy = async (type: 'config' | 'prompt') => {
    const text =
      type === 'config' ? generateSiteConfigCode(state) : generateAiPrompt(state);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(type);
      setTimeout(() => setCopiedType(null), 2200);
    } catch {
      // 剪贴板不可用时退回提示
    }
  };

  const handleDownloadZip = async () => {
    setDownloading(true);
    try {
      await downloadStarterBundle(state);
    } finally {
      setDownloading(false);
    }
  };

  const tabs: Array<{ id: EditorTab; label: string }> = [
    { id: 'profile', label: '1. 身份资料' },
    { id: 'theme', label: '2. 主题与域名' },
    { id: 'projects', label: '3. 精选项目' },
    { id: 'post', label: '4. 首篇文章' },
  ];

  const inputClass =
    'w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-strong)] px-3.5 py-2 text-sm text-[var(--text-primary)] outline-none transition focus:border-sky-400';

  return (
    <div className="space-y-8">
      {/* 顶部双栏主工作区 */}
      <div className="grid items-start gap-6 lg:grid-cols-12">
        {/* 左侧：配置表单区 */}
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 backdrop-blur-md lg:col-span-5">
          {/* 选项卡切换条 */}
          <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1.5 sm:grid-cols-4">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`rounded-lg px-2 py-2 text-xs font-semibold transition ${
                    active
                      ? 'bg-sky-500 text-slate-950 shadow-sm'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="mt-5 space-y-4">
            {activeTab === 'profile' && (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                      显示名称 / 昵称
                    </label>
                    <input
                      type="text"
                      value={state.name}
                      onChange={(e) => updateField('name', e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                      社交 Handle
                    </label>
                    <input
                      type="text"
                      value={state.handle}
                      onChange={(e) => updateField('handle', e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                    一句话职业 / 身份定位
                  </label>
                  <input
                    type="text"
                    value={state.tagline}
                    onChange={(e) => updateField('tagline', e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                    Hero 顶部胶囊标语
                  </label>
                  <input
                    type="text"
                    value={state.heroEyebrow}
                    onChange={(e) => updateField('heroEyebrow', e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                    首屏主标题
                  </label>
                  <input
                    type="text"
                    value={state.heroTitle}
                    onChange={(e) => updateField('heroTitle', e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                    个人简介（首屏副标题）
                  </label>
                  <textarea
                    rows={3}
                    value={state.heroLead}
                    onChange={(e) => updateField('heroLead', e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                      GitHub 链接
                    </label>
                    <input
                      type="url"
                      value={state.githubUrl}
                      onChange={(e) => updateField('githubUrl', e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                      X (Twitter) 链接
                    </label>
                    <input
                      type="url"
                      value={state.xUrl}
                      onChange={(e) => updateField('xUrl', e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>
              </>
            )}

            {activeTab === 'theme' && (
              <>
                <div>
                  <label className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                    <Palette className="h-3.5 w-3.5 text-sky-400" />
                    <span>选择极光主色调</span>
                  </label>
                  <div className="grid gap-2.5">
                    {(Object.keys(accentThemes) as AccentThemeId[]).map((id) => {
                      const preset = accentThemes[id];
                      const selected = state.accent === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => updateField('accent', id)}
                          className={`flex items-center justify-between rounded-xl border p-3 text-left transition ${
                            selected
                              ? 'border-sky-400 bg-sky-500/10'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-surface-strong)] hover:border-[var(--border-strong)]'
                          }`}
                        >
                          <div>
                            <p className="text-sm font-semibold text-[var(--text-primary)]">
                              {preset.label}
                            </p>
                            <p className="text-xs text-[var(--text-muted)]">
                              {preset.description}
                            </p>
                          </div>
                          <span
                            className="h-6 w-12 shrink-0 rounded-full border border-white/20"
                            style={{
                              background: `linear-gradient(135deg, ${preset.primaryHex}, ${preset.secondaryHex})`,
                            }}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                      默认外观模式
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {(['dark', 'light'] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => updateField('defaultMode', mode)}
                          className={`rounded-xl border py-2 text-xs font-semibold transition ${
                            state.defaultMode === mode
                              ? 'border-sky-400 bg-sky-500/15 text-sky-400'
                              : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                          }`}
                        >
                          {mode === 'dark' ? '深色极客' : '浅色阅读'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                      桌面准星跟随光标
                    </label>
                    <button
                      type="button"
                      onClick={() => updateField('enableCursor', !state.enableCursor)}
                      className={`w-full rounded-xl border py-2 text-xs font-semibold transition ${
                        state.enableCursor
                          ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-400'
                          : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {state.enableCursor ? '已开启（触屏自动降级）' : '已关闭'}
                    </button>
                  </div>
                </div>

                <div className="border-t border-[var(--border-subtle)] pt-4">
                  <label className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                    <Globe className="h-3.5 w-3.5 text-sky-400" />
                    <span>访问域名策略</span>
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => updateField('domainMode', 'pages')}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                        state.domainMode === 'pages'
                          ? 'border-sky-400 bg-sky-500/15 text-sky-400'
                          : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                      }`}
                    >
                      0 元免绑 (*.pages.dev)
                    </button>
                    <button
                      type="button"
                      onClick={() => updateField('domainMode', 'custom')}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                        state.domainMode === 'custom'
                          ? 'border-sky-400 bg-sky-500/15 text-sky-400'
                          : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                      }`}
                    >
                      绑定自定义域名
                    </button>
                  </div>

                  <div className="mt-3 space-y-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                        Cloudflare Pages 项目名（英文小写/连字符）
                      </label>
                      <input
                        type="text"
                        value={state.projectSlug}
                        onChange={(e) => updateField('projectSlug', e.target.value)}
                        onBlur={(e) => updateField('projectSlug', sanitizeSlug(e.target.value))}
                        className={inputClass}
                      />
                    </div>

                    {state.domainMode === 'custom' && (
                      <div>
                        <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                          你的自定义域名（不含 https://）
                        </label>
                        <input
                          type="text"
                          value={state.customDomain}
                          onChange={(e) => updateField('customDomain', e.target.value)}
                          placeholder="garden.yourdomain.com"
                          className={inputClass}
                        />
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}

            {activeTab === 'projects' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-[var(--text-secondary)]">
                    首页展示前 3 个项目，全部列表展示在 /projects 页
                  </p>
                  <button
                    type="button"
                    onClick={addProject}
                    className="inline-flex items-center gap-1 rounded-lg bg-sky-500/15 px-2.5 py-1.5 text-xs font-semibold text-sky-400 hover:bg-sky-500/25"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>添加项目</span>
                  </button>
                </div>

                {state.projects.map((project, idx) => (
                  <div
                    key={idx}
                    className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-sky-400">
                        项目 #{idx + 1}
                      </span>
                      {state.projects.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeProject(idx)}
                          aria-label="删除项目"
                          className="text-xs text-rose-400 hover:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="grid gap-2 sm:grid-cols-3">
                      <input
                        type="text"
                        value={project.title}
                        onChange={(e) => updateProject(idx, { title: e.target.value })}
                        placeholder="项目名称"
                        className={`${inputClass} sm:col-span-2`}
                      />
                      <select
                        value={project.status}
                        onChange={(e) =>
                          updateProject(idx, {
                            status: e.target.value as BuilderProject['status'],
                          })
                        }
                        className={inputClass}
                      >
                        <option value="Open Source">Open Source</option>
                        <option value="Active">Active</option>
                        <option value="Experiment">Experiment</option>
                      </select>
                    </div>

                    <textarea
                      rows={2}
                      value={project.description}
                      onChange={(e) => updateProject(idx, { description: e.target.value })}
                      placeholder="一句话简介"
                      className={inputClass}
                    />

                    <input
                      type="text"
                      value={project.tagsText}
                      onChange={(e) => updateProject(idx, { tagsText: e.target.value })}
                      placeholder="标签，用逗号隔开，如：Astro, React, D1"
                      className={inputClass}
                    />
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'post' && (
              <div className="space-y-3.5">
                <label className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5">
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    附带生成第一篇欢迎文章（welcome.mdx）
                  </span>
                  <input
                    type="checkbox"
                    checked={state.includeWelcomePost}
                    onChange={(e) => updateField('includeWelcomePost', e.target.checked)}
                    className="h-4 w-4 accent-sky-400"
                  />
                </label>

                {state.includeWelcomePost && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                        文章标题
                      </label>
                      <input
                        type="text"
                        value={state.postTitle}
                        onChange={(e) => updateField('postTitle', e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                        英文 OG 社交卡片标题（防止云端无中文字体缺字）
                      </label>
                      <input
                        type="text"
                        value={state.postOgTitle}
                        onChange={(e) => updateField('postOgTitle', e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                        文章摘要
                      </label>
                      <input
                        type="text"
                        value={state.postDescription}
                        onChange={(e) => updateField('postDescription', e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                        Markdown 正文
                      </label>
                      <textarea
                        rows={6}
                        value={state.postBody}
                        onChange={(e) => updateField('postBody', e.target.value)}
                        className={`${inputClass} font-mono text-xs`}
                      />
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {/* 右侧：高保真实时预览与一键导出 */}
        <div className="space-y-5 lg:col-span-7">
          {/* 模拟浏览器外框 */}
          <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-strong)] shadow-xl">
            {/* 浏览器控制栏 */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
              </div>

              <div className="flex-1 truncate rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-strong)] px-3 py-1 text-center font-mono text-xs text-[var(--text-secondary)]">
                {previewUrl}
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setPreviewDevice('desktop')}
                  aria-label="桌面端预览"
                  className={`rounded-lg p-1.5 transition ${
                    previewDevice === 'desktop'
                      ? 'bg-sky-500/15 text-sky-400'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  <Monitor className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDevice('mobile')}
                  aria-label="手机端预览"
                  className={`rounded-lg p-1.5 transition ${
                    previewDevice === 'mobile'
                      ? 'bg-sky-500/15 text-sky-400'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  <Smartphone className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* 实时预览画布 */}
            <div
              className="flex justify-center overflow-x-auto p-4 transition-colors duration-300"
              style={{
                backgroundColor: isDarkPreview ? '#05070e' : '#e2e8f0',
              }}
            >
              <div
                className={`relative overflow-hidden rounded-xl border transition-all duration-300 ${
                  previewDevice === 'mobile' ? 'w-[360px]' : 'w-full'
                }`}
                style={{
                  backgroundColor: isDarkPreview ? '#060913' : '#fafaf9',
                  borderColor: isDarkPreview
                    ? 'rgba(148, 163, 184, 0.16)'
                    : 'rgba(15, 23, 42, 0.12)',
                  color: isDarkPreview ? '#f8fafc' : '#0f172a',
                  backgroundImage: `radial-gradient(ellipse 65% 45% at 50% 0%, ${palette.primaryRgba}, transparent 70%)`,
                }}
              >
                <div className="p-5 sm:p-6">
                  {/* 迷你胶囊导航 */}
                  <div
                    className="flex items-center justify-between rounded-xl border px-3.5 py-2 text-xs"
                    style={{
                      borderColor: isDarkPreview
                        ? 'rgba(148, 163, 184, 0.16)'
                        : 'rgba(15, 23, 42, 0.1)',
                      backgroundColor: isDarkPreview
                        ? 'rgba(15, 23, 42, 0.65)'
                        : 'rgba(255, 255, 255, 0.8)',
                    }}
                  >
                    <div className="flex items-center gap-2 font-bold">
                      <span
                        className="flex h-5 w-5 items-center justify-center rounded-md text-[10px] font-extrabold text-slate-950"
                        style={{
                          background: `linear-gradient(135deg, ${palette.primaryHex}, ${palette.secondaryHex})`,
                        }}
                      >
                        {(state.name || 'MY').slice(0, 2).toUpperCase()}
                      </span>
                      <span>{state.name || 'MyName'}</span>
                    </div>
                    <div
                      className="flex items-center gap-3 text-[11px]"
                      style={{ color: isDarkPreview ? '#94a3b8' : '#64748b' }}
                    >
                      <span>首页</span>
                      <span>文章</span>
                      <span>项目</span>
                      {previewDevice === 'desktop' && (
                        <>
                          <span>关于</span>
                          <span>联系</span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Hero 实时预览 */}
                  <div className="mt-7">
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold"
                      style={{
                        borderColor: `${palette.primaryHex}55`,
                        backgroundColor: `${palette.primaryHex}18`,
                        color: palette.primaryHex,
                      }}
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: palette.secondaryHex }}
                      />
                      {state.heroEyebrow}
                    </span>

                    <h2
                      className={`mt-3 font-bold tracking-tight ${
                        previewDevice === 'mobile' ? 'text-xl' : 'text-2xl'
                      }`}
                    >
                      {state.heroTitle}
                    </h2>

                    <p
                      className="mt-2.5 text-xs leading-relaxed"
                      style={{ color: isDarkPreview ? '#cbd5e1' : '#475569' }}
                    >
                      {state.heroLead}
                    </p>

                    <div className="mt-4 flex flex-wrap gap-2">
                      <span
                        className="rounded-lg px-3.5 py-1.5 text-xs font-semibold text-slate-950"
                        style={{ backgroundColor: palette.primaryHex }}
                      >
                        阅读深度文章 →
                      </span>
                      <span
                        className="rounded-lg border px-3.5 py-1.5 text-xs font-medium"
                        style={{
                          borderColor: isDarkPreview
                            ? 'rgba(148, 163, 184, 0.22)'
                            : 'rgba(15, 23, 42, 0.14)',
                        }}
                      >
                        查看项目作品
                      </span>
                    </div>
                  </div>

                  {/* 精选项目实时预览 */}
                  <div className="mt-7">
                    <p
                      className="text-[10px] font-bold tracking-wider uppercase"
                      style={{ color: palette.primaryHex }}
                    >
                      Projects · {state.projects.length}
                    </p>
                    <div
                      className={`mt-2.5 grid gap-2.5 ${
                        previewDevice === 'mobile' ? 'grid-cols-1' : 'grid-cols-2'
                      }`}
                    >
                      {state.projects.slice(0, 2).map((p, idx) => (
                        <div
                          key={idx}
                          className="rounded-xl border p-3"
                          style={{
                            borderColor: isDarkPreview
                              ? 'rgba(148, 163, 184, 0.16)'
                              : 'rgba(15, 23, 42, 0.1)',
                            backgroundColor: isDarkPreview
                              ? 'rgba(15, 23, 42, 0.55)'
                              : 'rgba(255, 255, 255, 0.85)',
                          }}
                        >
                          <span
                            className="font-mono text-[10px] font-semibold"
                            style={{ color: palette.secondaryHex }}
                          >
                            {p.status}
                          </span>
                          <p className="mt-1 text-xs font-bold">{p.title}</p>
                          <p
                            className="mt-1 line-clamp-2 text-[11px]"
                            style={{ color: isDarkPreview ? '#94a3b8' : '#64748b' }}
                          >
                            {p.description}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* 文章卡片预览 */}
                  {state.includeWelcomePost && (
                    <div
                      className="mt-5 rounded-xl border p-3.5"
                      style={{
                        borderColor: isDarkPreview
                          ? 'rgba(148, 163, 184, 0.16)'
                          : 'rgba(15, 23, 42, 0.1)',
                        backgroundColor: isDarkPreview
                          ? 'rgba(15, 23, 42, 0.55)'
                          : 'rgba(255, 255, 255, 0.85)',
                      }}
                    >
                      <p
                        className="text-[10px] font-bold tracking-wider uppercase"
                        style={{ color: palette.primaryHex }}
                      >
                        Latest Writing
                      </p>
                      <p className="mt-1 text-xs font-bold">{state.postTitle}</p>
                      <p
                        className="mt-1 text-[11px]"
                        style={{ color: isDarkPreview ? '#94a3b8' : '#64748b' }}
                      >
                        {state.postDescription}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* 交付与一键部署行动区 */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 backdrop-blur-md">
            <div className="flex items-center gap-2">
              <Rocket className="h-4 w-4 text-sky-400" />
              <h3 className="text-base font-bold text-[var(--text-primary)]">
                导出定制文件，3 分钟一键上线
              </h3>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
              所有配置纯在你的浏览器本地生成，不上传任何隐私数据。下载覆盖包并按以下两步点击即可免费上线：
            </p>

            {/* 导出动作按钮组 */}
            <div className="mt-4 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={handleDownloadZip}
                disabled={downloading}
                className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-xs font-semibold text-slate-950 transition hover:bg-sky-400 disabled:opacity-60"
              >
                <Download className="h-4 w-4" />
                <span>{downloading ? '正在打包...' : '下载定制配置包 (.zip)'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleCopy('config')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-strong)] px-3.5 py-2.5 text-xs font-medium text-[var(--text-primary)] transition hover:border-sky-400/50"
              >
                {copiedType === 'config' ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Code2 className="h-3.5 w-3.5 text-sky-400" />
                )}
                <span>{copiedType === 'config' ? '已复制 site.ts' : '复制 site.ts 代码'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleCopy('prompt')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-strong)] px-3.5 py-2.5 text-xs font-medium text-[var(--text-primary)] transition hover:border-emerald-400/50"
              >
                {copiedType === 'prompt' ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                )}
                <span>{copiedType === 'prompt' ? '已复制 AI Prompt' : '复制专属 AI 建站 Prompt'}</span>
              </button>
            </div>

            {/* 外部一键直达部署通道 */}
            <div className="mt-4 grid gap-2.5 border-t border-[var(--border-subtle)] pt-4 sm:grid-cols-2">
              <a
                href={TEMPLATE_REPO_URL}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-xs transition hover:border-sky-400/50"
              >
                <div>
                  <p className="font-semibold text-[var(--text-primary)]">Step 1 · 获取开源模板</p>
                  <p className="text-[11px] text-[var(--text-muted)]">Fork 或 Use template 建仓</p>
                </div>
                <ExternalLink className="h-3.5 w-3.5 text-sky-400" />
              </a>

              <a
                href={CF_PAGES_NEW_URL}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-xs transition hover:border-emerald-400/50"
              >
                <div>
                  <p className="font-semibold text-[var(--text-primary)]">Step 2 · 导入 Cloudflare Pages</p>
                  <p className="text-[11px] text-[var(--text-muted)]">选仓库并填 pnpm run build</p>
                </div>
                <ExternalLink className="h-3.5 w-3.5 text-emerald-400" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
