// 第 2 步：一键导入 X/GitHub 资料 + 填写简历内容 + 一键部署至 Cloudflare Pages（含等待新域名 SSL 激活）
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  Loader2,
  Plus,
  RefreshCw,
  Rocket,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  DEFAULT_RESUME_DATA,
  renderResumeHtml,
  type ResumeData,
  type ResumeExperience,
  type ResumeProject,
  type ResumeThemeId,
} from '../../utils/resumeTemplate';
import {
  checkResumeDomainHealthApi,
  deployResumePagesApi,
  importSocialProfileApi,
  resolveResumeDomainTarget,
  type ResumeDeployResultData,
  type VerifyResumeTokenData,
} from './resumeApi';

interface StepResumeDeployProps {
  token: string;
  verifyData: VerifyResumeTokenData;
  onBack: () => void;
  onDeployed: (result: ResumeDeployResultData) => void;
  t: (zh: string, en: string) => string;
}

export const StepResumeDeploy: React.FC<StepResumeDeployProps> = ({
  token,
  verifyData,
  onBack,
  onDeployed,
  t,
}) => {
  const [accountId, setAccountId] = useState(verifyData.accounts[0]?.id || '');
  const [resume, setResume] = useState<ResumeData>(DEFAULT_RESUME_DATA);
  const [skillsInput, setSkillsInput] = useState(DEFAULT_RESUME_DATA.skills.join(', '));

  // 社交平台快速导入状态
  const [xImportInput, setXImportInput] = useState('');
  const [ghImportInput, setGhImportInput] = useState('');
  const [importing, setImporting] = useState(false);
  const [importFeedback, setImportFeedback] = useState<string | null>(null);

  // 部署目标与域名
  const [projectName, setProjectName] = useState('');
  const [zoneRoot, setZoneRoot] = useState('');
  const [showAdvancedDomain, setShowAdvancedDomain] = useState(false);
  const [showPreviewModal, setShowPreviewModal] = useState(false);

  const [deploying, setDeploying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 新域名 SSL 证书等待状态（完全复刻 Aurora Harbor 第二步拦截轮询机制）
  const [pendingSslResult, setPendingSslResult] = useState<ResumeDeployResultData | null>(null);
  const [waitSeconds, setWaitSeconds] = useState(0);
  const [checkingSsl, setCheckingSsl] = useState(false);

  const checkPendingSsl = useCallback(
    async (targetResult: ResumeDeployResultData, retryValidation = false) => {
      const targetHost = targetResult.domainBinding?.hostname;
      if (!targetHost) return;
      setCheckingSsl(true);
      try {
        const health = await checkResumeDomainHealthApi({
          host: targetHost,
          token,
          accountId: targetResult.accountId,
          projectName: targetResult.projectName,
          retryValidation,
        });
        const updated: ResumeDeployResultData = {
          ...targetResult,
          domainBinding: targetResult.domainBinding
            ? {
                ...targetResult.domainBinding,
                sslStatus: health.cfStatus,
                domainHealth: health,
              }
            : null,
        };
        setPendingSslResult(updated);
        if (health.readyState === 'ready') {
          onDeployed(updated);
        }
      } catch {
        // 忽略单次探测波动
      } finally {
        setCheckingSsl(false);
      }
    },
    [onDeployed, token]
  );

  useEffect(() => {
    if (!pendingSslResult) return;

    const secTimer = setInterval(() => setWaitSeconds((prev) => prev + 1), 1000);
    let round = 0;
    const pollTimer = setInterval(() => {
      round += 1;
      checkPendingSsl(pendingSslResult, round % 3 === 1);
    }, 5000);

    return () => {
      clearInterval(secTimer);
      clearInterval(pollTimer);
    };
  }, [pendingSslResult, checkPendingSsl]);

  const { cleanZone, hostname: customDomain } = resolveResumeDomainTarget(
    zoneRoot,
    verifyData.zones
  );

  const normalizedResume: ResumeData = useMemo(
    () => ({
      ...resume,
      skills: skillsInput
        .split(/[,，]/)
        .map((s) => s.trim())
        .filter(Boolean),
    }),
    [resume, skillsInput]
  );

  const previewHtml = useMemo(() => {
    const previewUrl = customDomain
      ? `https://${customDomain}`
      : `https://${projectName.trim() || 'your-resume'}.pages.dev`;
    return renderResumeHtml(normalizedResume, previewUrl);
  }, [normalizedResume, customDomain, projectName]);

  async function handleSocialImport() {
    setImportFeedback(null);
    setImporting(true);
    try {
      const data = await importSocialProfileApi({
        xHandle: xImportInput,
        githubHandle: ghImportInput,
      });
      setResume((prev) => ({
        ...prev,
        name: data.name || prev.name,
        location: data.location || prev.location,
        summary: data.summary || prev.summary,
        avatarUrl: data.avatarUrl || prev.avatarUrl,
        website: data.website || prev.website,
        email: data.email || prev.email,
        xHandle: data.xHandle || prev.xHandle,
        github: data.github || prev.github,
        projects: data.projects.length > 0 ? data.projects : prev.projects,
      }));
      if (data.skills.length > 0) {
        setSkillsInput((prev) => {
          const merged = new Set([
            ...data.skills,
            ...prev.split(/[,，]/).map((s) => s.trim()).filter(Boolean),
          ]);
          return Array.from(merged).slice(0, 12).join(', ');
        });
      }
      setImportFeedback(
        data.notice
          ? `${data.notice}（${data.name}，${data.projects.length} 个项目）`
          : t(
              `已自动填入 ${data.name} 的资料与 ${data.projects.length} 个项目，可在下方继续修改！`,
              `Imported profile for ${data.name} and ${data.projects.length} projects!`
            )
      );
    } catch (err) {
      setImportFeedback(err instanceof Error ? err.message : t('导入失败', 'Import failed'));
    } finally {
      setImporting(false);
    }
  }

  function updateExp(index: number, patch: Partial<ResumeExperience>) {
    setResume((prev) => {
      const next = [...prev.experiences];
      next[index] = { ...next[index], ...patch };
      return { ...prev, experiences: next };
    });
  }

  function updateProj(index: number, patch: Partial<ResumeProject>) {
    setResume((prev) => {
      const next = [...prev.projects];
      next[index] = { ...next[index], ...patch };
      return { ...prev, projects: next };
    });
  }

  async function handleDeploy(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setDeploying(true);

    try {
      const result = await deployResumePagesApi({
        token,
        accountId,
        projectName: projectName.trim() || undefined,
        customDomain,
        zoneRoot: cleanZone || undefined,
        resumeData: normalizedResume,
      });

      const sslState = result.domainBinding?.domainHealth?.readyState;
      if (result.domainBinding?.bound && (sslState === 'ssl_pending' || sslState === 'checking')) {
        setPendingSslResult(result);
        setWaitSeconds(0);
        return;
      }

      onDeployed(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('部署失败，请稍后重试', 'Deploy failed'));
    } finally {
      setDeploying(false);
    }
  }

  // 等待新域名 SSL 激活时的专有界面（对标 Aurora Harbor）
  if (pendingSslResult) {
    const targetHost = pendingSslResult.domainBinding?.hostname || pendingSslResult.activeHost;
    const cfStatus = pendingSslResult.domainBinding?.domainHealth?.cfStatus || 'initializing';
    return (
      <div className="rounded-2xl border border-orange-500/30 bg-[#0d121d] p-6 shadow-xl sm:p-8">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-500/15 text-orange-400">
            <Loader2 className="h-7 w-7 animate-spin" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-white sm:text-xl">
            {t('线上简历已部署，正在等待新域名证书生效...', 'Resume deployed! Waiting for domain SSL...')}
          </h2>
          <p className="mt-2 max-w-md text-xs leading-relaxed text-slate-400">
            {t(
              'Cloudflare 正在自动签发边缘 SSL 证书（通常需 30~90 秒）。证书激活后会自动跳到分享与扫码界面。',
              'Cloudflare is provisioning an edge SSL certificate (usually 30-90s). We will proceed automatically once ready.'
            )}
          </p>

          <div className="mt-5 w-full max-w-md rounded-xl border border-white/10 bg-[#07090f] p-4 text-left text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">{t('目标域名', 'Target Host')}</span>
              <span className="font-mono font-semibold text-white">{targetHost}</span>
            </div>
            <div className="mt-2 flex items-center justify-between">
              <span className="text-slate-400">{t('证书状态', 'SSL Status')}</span>
              <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 font-mono text-[11px] text-amber-300">
                {cfStatus} · {waitSeconds}s
              </span>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => checkPendingSsl(pendingSslResult, true)}
              disabled={checkingSsl}
              className="inline-flex items-center gap-1.5 rounded-xl bg-orange-500 px-4 py-2.5 text-xs font-semibold text-white hover:bg-orange-400 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${checkingSsl ? 'animate-spin' : ''}`} />
              {t('立即检查一次', 'Check Now')}
            </button>
            <button
              type="button"
              onClick={() => onDeployed(pendingSslResult)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-xs font-medium text-slate-300 hover:bg-white/[0.08]"
            >
              {t('先跳过等待，先用默认 .pages.dev 地址 →', 'Skip waiting & continue →')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const inputCls =
    'w-full rounded-xl border border-white/10 bg-[#07090f] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-orange-500 focus:outline-none';

  return (
    <div className="space-y-5">
      <form
        onSubmit={handleDeploy}
        className="rounded-2xl border border-white/[0.08] bg-[#0d121d] p-6 shadow-xl sm:p-7"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white sm:text-xl">
              {t('第 2 步：填写或导入简历，一键上线', 'Step 2: Edit Resume & Deploy')}
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              {t(
                `已连接账号：${verifyData.accounts[0]?.name} · 支持从 X / GitHub 一键抓取填充`,
                `Connected: ${verifyData.accounts[0]?.name} · Import from X or GitHub`
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowPreviewModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-orange-500/40 bg-orange-500/10 px-3.5 py-2 text-xs font-semibold text-orange-300 transition hover:bg-orange-500/20"
          >
            <Eye className="h-3.5 w-3.5" />
            {t('实时预览简历', 'Live Preview')}
          </button>
        </div>

        {/* 1. 一键从 X / GitHub 导入 */}
        <div className="mt-5 rounded-xl border border-white/[0.08] bg-[#07090f]/80 p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-400">
            <Sparkles className="h-3.5 w-3.5" />
            <span>{t('偷懒入口：输入你的 X 或 GitHub 用户名自动填充简历', 'Quick Import from X or GitHub')}</span>
          </div>
          <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
            <input
              type="text"
              value={xImportInput}
              onChange={(e) => setXImportInput(e.target.value)}
              placeholder={t('X 用户名（如 GaryLee1314）', 'X handle (e.g. GaryLee1314)')}
              className={inputCls}
            />
            <input
              type="text"
              value={ghImportInput}
              onChange={(e) => setGhImportInput(e.target.value)}
              placeholder={t('GitHub（如 JJLee520）', 'GitHub (e.g. octocat)')}
              className={inputCls}
            />
            <button
              type="button"
              onClick={handleSocialImport}
              disabled={importing}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-500 px-4 py-2.5 text-xs font-semibold text-slate-950 transition hover:bg-sky-400 disabled:opacity-60"
            >
              {importing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              {importing ? t('抓取中...', 'Importing...') : t('一键抓取填充', 'Auto Fill')}
            </button>
          </div>
          {importFeedback && (
            <p className="mt-2 text-xs text-emerald-400">{importFeedback}</p>
          )}
        </div>

        {/* 2. 基本信息与视觉主题 */}
        <div className="mt-6 space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">{t('姓名 / 昵称', 'Name')}</label>
              <input
                type="text"
                required
                value={resume.name}
                onChange={(e) => setResume((p) => ({ ...p, name: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">{t('求职头衔 / 定位', 'Title / Role')}</label>
              <input
                type="text"
                required
                value={resume.title}
                onChange={(e) => setResume((p) => ({ ...p, title: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">{t('城市 / 状态', 'Location')}</label>
              <input
                type="text"
                value={resume.location}
                onChange={(e) => setResume((p) => ({ ...p, location: e.target.value }))}
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">{t('联系邮箱', 'Email')}</label>
              <input
                type="email"
                value={resume.email}
                onChange={(e) => setResume((p) => ({ ...p, email: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">GitHub</label>
              <input
                type="text"
                value={resume.github || ''}
                onChange={(e) => setResume((p) => ({ ...p, github: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">{t('个人网站 / 作品集', 'Website')}</label>
              <input
                type="text"
                value={resume.website || ''}
                onChange={(e) => setResume((p) => ({ ...p, website: e.target.value }))}
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">{t('个人简介（Summary）', 'Summary')}</label>
            <textarea
              rows={3}
              value={resume.summary}
              onChange={(e) => setResume((p) => ({ ...p, summary: e.target.value }))}
              className={inputCls}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              {t('核心技能标签（用英文逗号隔开）', 'Skills (comma separated)')}
            </label>
            <input
              type="text"
              value={skillsInput}
              onChange={(e) => setSkillsInput(e.target.value)}
              className={inputCls}
            />
          </div>

          {/* 简历模板样式 3 选 1 */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              {t('简历版式风格', 'Resume Layout Theme')}
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              {(
                [
                  { id: 'classic', label: t('商务极简白', 'Classic Paper'), desc: t('最适合投递/打印', 'Best for HR & PDF') },
                  { id: 'dark', label: t('极客深空黑', 'Developer Dark'), desc: t('高对比技术感', 'Tech & Dark mode') },
                  { id: 'split', label: t('现代双栏', 'Split Column'), desc: t('杂志分栏排版', 'Two-column layout') },
                ] as Array<{ id: ResumeThemeId; label: string; desc: string }>
              ).map((theme) => (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => setResume((p) => ({ ...p, theme: theme.id }))}
                  className={`rounded-xl border p-3 text-left transition ${
                    resume.theme === theme.id
                      ? 'border-orange-500 bg-orange-500/10 text-white'
                      : 'border-white/10 bg-[#07090f] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <p className="text-xs font-bold">{theme.label}</p>
                  <p className="mt-0.5 text-[11px] opacity-75">{theme.desc}</p>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 3. 工作经历与代表项目 */}
        <div className="mt-6 space-y-4 border-t border-white/[0.08] pt-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-200">{t('工作经历', 'Work Experience')}</span>
            <button
              type="button"
              onClick={() =>
                setResume((p) => ({
                  ...p,
                  experiences: [
                    ...p.experiences,
                    { company: '新公司名称', role: '岗位名称', period: '2025 — 至今', highlights: ['负责核心研发与上线交付'] },
                  ],
                }))
              }
              className="inline-flex items-center gap-1 text-xs text-orange-400 hover:text-orange-300"
            >
              <Plus className="h-3.5 w-3.5" />
              {t('加一段经历', 'Add')}
            </button>
          </div>

          {resume.experiences.map((exp, idx) => (
            <div key={idx} className="space-y-2 rounded-xl border border-white/[0.08] bg-[#07090f]/70 p-3.5">
              <div className="grid gap-2 sm:grid-cols-3">
                <input
                  type="text"
                  value={exp.role}
                  onChange={(e) => updateExp(idx, { role: e.target.value })}
                  placeholder={t('职位', 'Role')}
                  className={inputCls}
                />
                <input
                  type="text"
                  value={exp.company}
                  onChange={(e) => updateExp(idx, { company: e.target.value })}
                  placeholder={t('公司 / 组织', 'Company')}
                  className={inputCls}
                />
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={exp.period}
                    onChange={(e) => updateExp(idx, { period: e.target.value })}
                    placeholder="2023.01 — 2025.12"
                    className={inputCls}
                  />
                  {resume.experiences.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setResume((p) => ({
                          ...p,
                          experiences: p.experiences.filter((_, i) => i !== idx),
                        }))
                      }
                      className="rounded-xl border border-white/10 px-2.5 text-rose-400 hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <textarea
                rows={2}
                value={exp.highlights.join('\n')}
                onChange={(e) =>
                  updateExp(idx, {
                    highlights: e.target.value.split('\n'),
                  })
                }
                placeholder={t('每行一条工作亮点成果', 'One bullet highlight per line')}
                className={`${inputCls} text-xs`}
              />
            </div>
          ))}

          <div className="flex items-center justify-between pt-2">
            <span className="text-xs font-bold text-slate-200">{t('代表项目', 'Key Projects')}</span>
            <button
              type="button"
              onClick={() =>
                setResume((p) => ({
                  ...p,
                  projects: [
                    ...p.projects,
                    { name: '新代表项目', roleOrTag: '核心贡献者', summary: '简述项目解决了什么问题与带来的量化效果。' },
                  ],
                }))
              }
              className="inline-flex items-center gap-1 text-xs text-orange-400 hover:text-orange-300"
            >
              <Plus className="h-3.5 w-3.5" />
              {t('加一个项目', 'Add')}
            </button>
          </div>

          {resume.projects.map((proj, idx) => (
            <div key={idx} className="space-y-2 rounded-xl border border-white/[0.08] bg-[#07090f]/70 p-3.5">
              <div className="grid gap-2 sm:grid-cols-3">
                <input
                  type="text"
                  value={proj.name}
                  onChange={(e) => updateProj(idx, { name: e.target.value })}
                  placeholder={t('项目名称', 'Project Name')}
                  className={inputCls}
                />
                <input
                  type="text"
                  value={proj.roleOrTag}
                  onChange={(e) => updateProj(idx, { roleOrTag: e.target.value })}
                  placeholder={t('技术栈或角色', 'Tech / Role')}
                  className={inputCls}
                />
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={proj.url || ''}
                    onChange={(e) => updateProj(idx, { url: e.target.value })}
                    placeholder={t('项目链接（选填）', 'URL (optional)')}
                    className={inputCls}
                  />
                  {resume.projects.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setResume((p) => ({
                          ...p,
                          projects: p.projects.filter((_, i) => i !== idx),
                        }))
                      }
                      className="rounded-xl border border-white/10 px-2.5 text-rose-400 hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <input
                type="text"
                value={proj.summary}
                onChange={(e) => updateProj(idx, { summary: e.target.value })}
                placeholder={t('项目成果介绍', 'Project summary')}
                className={`${inputCls} text-xs`}
              />
            </div>
          ))}
        </div>

        {/* 4. 域名与 Cloudflare 项目配置（可选，默认 0 元 *.pages.dev） */}
        <div className="mt-6 rounded-xl border border-white/[0.08] bg-[#07090f]/70 p-4">
          <button
            type="button"
            onClick={() => setShowAdvancedDomain(!showAdvancedDomain)}
            className="flex w-full items-center justify-between text-left text-xs font-semibold text-slate-200"
          >
            <span>
              {t('发布地址设置（选填：自定义项目名或绑定自己的域名）', 'Publish Settings (Optional: Custom Project or Domain)')}
            </span>
            {showAdvancedDomain ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>

          {showAdvancedDomain && (
            <div className="mt-3.5 space-y-3 border-t border-white/[0.06] pt-3.5">
              {verifyData.accounts.length > 1 && (
                <div>
                  <label className="mb-1 block text-xs text-slate-400">{t('目标 Cloudflare 账号', 'Account')}</label>
                  <select
                    value={accountId}
                    onChange={(e) => setAccountId(e.target.value)}
                    className={inputCls}
                  >
                    {verifyData.accounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-slate-400">
                    {t('Pages 项目名（留空则自动生成）', 'Project Name (auto if blank)')}
                  </label>
                  <input
                    type="text"
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    placeholder="cv-garylee"
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-400">
                    {t('绑定自有域名（如 cv.你的域名.com）', 'Custom Domain (optional)')}
                  </label>
                  <input
                    type="text"
                    value={zoneRoot}
                    onChange={(e) => setZoneRoot(e.target.value)}
                    placeholder={verifyData.zones[0] ? `cv.${verifyData.zones[0].name}` : 'cv.example.com'}
                    className={`${inputCls} font-mono`}
                  />
                </div>
              </div>

              {verifyData.zones.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                  <span>{t('检测到你的域名（点击快速填入）：', 'Your domains:')}</span>
                  {verifyData.zones.slice(0, 4).map((z) => (
                    <button
                      key={z.id}
                      type="button"
                      onClick={() => setZoneRoot(`cv.${z.name}`)}
                      className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-sky-400 hover:border-sky-400/50"
                    >
                      cv.{z.name}
                    </button>
                  ))}
                </div>
              )}

              {customDomain && (
                <p className="flex items-center gap-1.5 text-[11px] text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {t(
                    `将自动配置 CNAME 并申请 HTTPS 证书：https://${customDomain}`,
                    `Will bind & configure CNAME automatically: https://${customDomain}`
                  )}
                </p>
              )}
            </div>
          )}
        </div>

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="mt-6 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm font-medium text-slate-300 hover:bg-white/[0.08]"
          >
            <ArrowLeft className="h-4 w-4" />
            {t('上一步', 'Back')}
          </button>

          <button
            type="submit"
            disabled={deploying}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-orange-500 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-orange-500/20 transition hover:bg-orange-400 disabled:opacity-60"
          >
            {deploying ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {t('正在上传并生成线上简历...', 'Deploying resume to Cloudflare...')}
              </>
            ) : (
              <>
                <Rocket className="h-4 w-4" />
                {t('一键部署线上个人简历', 'Deploy Resume Now')}
              </>
            )}
          </button>
        </div>
      </form>

      {/* 1:1 真实简历预览弹窗 */}
      {showPreviewModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setShowPreviewModal(false)}
        >
          <div
            className="flex h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0d121d] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3">
              <span className="text-sm font-bold text-white">
                {t('1:1 真实线上简历预览（含一键打印 PDF）', 'Live Resume Preview')}
              </span>
              <button
                type="button"
                onClick={() => setShowPreviewModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <iframe
              title="Resume Preview"
              srcDoc={previewHtml}
              sandbox="allow-scripts allow-modals"
              className="h-full w-full flex-1 bg-white"
            />
          </div>
        </div>
      )}
    </div>
  );
};
