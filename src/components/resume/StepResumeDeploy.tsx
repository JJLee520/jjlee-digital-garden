// 第 2 步（极简全功能版）：导入或载入旧简历 + 完整履历编辑 + 草稿自动保存 + 重名防误覆盖 + 一键上线
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  Loader2,
  Plus,
  RefreshCw,
  Rocket,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  DEFAULT_RESUME_DATA,
  renderResumeHtml,
  type ResumeData,
  type ResumeEducation,
  type ResumeExperience,
  type ResumeProject,
  type ResumeThemeId,
} from '../../utils/resumeTemplate';
import {
  checkResumeDomainHealthApi,
  compressAvatarFile,
  deployResumePagesApi,
  importSocialProfileApi,
  loadExistingResumeApi,
  resolveResumeDomainTarget,
  type ResumeDeployResultData,
  type VerifyResumeTokenData,
} from './resumeApi';

const DRAFT_STORAGE_KEY = 'resume_harbor_draft_v1';

function loadDraft(): ResumeData {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ResumeData;
      if (parsed && typeof parsed.name === 'string') return parsed;
    }
  } catch {
    // 忽略读取异常
  }
  return DEFAULT_RESUME_DATA;
}

interface StepResumeDeployProps {
  token: string;
  verifyData: VerifyResumeTokenData;
  initialProjectName?: string;
  initialDomain?: string;
  onBack: () => void;
  onDeployed: (result: ResumeDeployResultData) => void;
  t: (zh: string, en: string) => string;
}

export const StepResumeDeploy: React.FC<StepResumeDeployProps> = ({
  token,
  verifyData,
  initialProjectName = '',
  initialDomain = '',
  onBack,
  onDeployed,
  t,
}) => {
  const [accountId, setAccountId] = useState(verifyData.accounts[0]?.id || '');
  const [resume, setResume] = useState<ResumeData>(loadDraft);
  const [skillsInput, setSkillsInput] = useState(() => loadDraft().skills.join(', '));

  const [xInput, setXInput] = useState('');
  const [ghInput, setGhInput] = useState('');
  const [importing, setImporting] = useState(false);
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const [selectedExistingHost, setSelectedExistingHost] = useState('');
  const [loadingExisting, setLoadingExisting] = useState(false);

  const [projectName, setProjectName] = useState(initialProjectName);
  const [confirmOverwrite, setConfirmOverwrite] = useState(false);
  const [zoneRoot, setZoneRoot] = useState(initialDomain);
  const [showPreviewModal, setShowPreviewModal] = useState(false);

  const [deploying, setDeploying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // 自动保存第 2 步草稿到本地，刷新不丢数据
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

  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(normalizedResume));
    } catch {
      // 忽略本地存储容量限制
    }
  }, [normalizedResume]);

  // 检测是否与用户账号下已有的 Pages 项目重名，防误覆盖博客等主站
  const cleanProjectName = projectName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');

  const matchedExistingProject = useMemo(
    () =>
      cleanProjectName
        ? verifyData.existingPagesProjects.find((p) => p.name.toLowerCase() === cleanProjectName)
        : undefined,
    [cleanProjectName, verifyData.existingPagesProjects]
  );

  // 新域名 SSL 等待状态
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
          edgeReady: health.readyState === 'ready' ? true : targetResult.edgeReady,
          domainBinding: targetResult.domainBinding
            ? { ...targetResult.domainBinding, sslStatus: health.cfStatus, domainHealth: health }
            : null,
        };
        setPendingSslResult(updated);
        if (health.readyState === 'ready') onDeployed(updated);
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

  const { cleanZone, hostname: customDomain } = resolveResumeDomainTarget(zoneRoot, verifyData.zones);

  const previewHtml = useMemo(() => {
    const previewUrl = customDomain
      ? `https://${customDomain}`
      : `https://${cleanProjectName || 'your-resume'}.pages.dev`;
    return renderResumeHtml(normalizedResume, previewUrl);
  }, [normalizedResume, customDomain, cleanProjectName]);

  async function handleSocialImport() {
    setImportMsg(null);
    setImporting(true);
    try {
      const data = await importSocialProfileApi({ xHandle: xInput, githubHandle: ghInput });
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
      setImportMsg(data.notice || t(`已填入 ${data.name}`, `Imported ${data.name}`));
    } catch (err) {
      setImportMsg(err instanceof Error ? err.message : t('导入失败', 'Import failed'));
    } finally {
      setImporting(false);
    }
  }

  async function handleLoadExisting(projName: string) {
    const proj = verifyData.existingPagesProjects.find((p) => p.name === projName);
    if (!proj) return;
    setSelectedExistingHost(proj.name);
    setProjectName(proj.name);
    setConfirmOverwrite(true);
    setImportMsg(null);
    setLoadingExisting(true);
    try {
      const loaded = await loadExistingResumeApi(proj.subdomain);
      setResume(loaded);
      setSkillsInput((loaded.skills || []).join(', '));
      setImportMsg(t(`已从 ${proj.name} 载入旧简历`, `Loaded from ${proj.name}`));
    } catch (err) {
      setImportMsg(err instanceof Error ? err.message : t('未能读取旧简历', 'Cannot load'));
    } finally {
      setLoadingExisting(false);
    }
  }

  async function handleAvatarUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressAvatarFile(file);
      setResume((p) => ({ ...p, avatarUrl: dataUrl }));
    } catch (err) {
      setError(err instanceof Error ? err.message : t('图片处理失败', 'Image error'));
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

  function updateEdu(index: number, patch: Partial<ResumeEducation>) {
    setResume((prev) => {
      const next = [...prev.educations];
      next[index] = { ...next[index], ...patch };
      return { ...prev, educations: next };
    });
  }

  async function handleDeploy(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (matchedExistingProject && !confirmOverwrite) {
      setError(
        t(
          `项目 "${matchedExistingProject.name}" 已存在，请先勾选下方“确认覆盖”或更换项目名称。`,
          `Project "${matchedExistingProject.name}" already exists. Check overwrite or rename.`
        )
      );
      return;
    }

    setDeploying(true);
    try {
      const result = await deployResumePagesApi({
        token,
        accountId,
        projectName: cleanProjectName || undefined,
        customDomain,
        zoneRoot: cleanZone || undefined,
        resumeData: normalizedResume,
      });

      const sslState = result.domainBinding?.domainHealth?.readyState;
      const needsDomainWait =
        Boolean(result.domainBinding?.bound) &&
        (sslState === 'ssl_pending' || sslState === 'checking');
      const needsPagesWarmup = !result.domainBinding?.bound && result.edgeReady === false;

      if (needsDomainWait || needsPagesWarmup) {
        setPendingSslResult(result);
        setWaitSeconds(0);
        return;
      }

      onDeployed(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('部署失败', 'Deploy failed'));
    } finally {
      setDeploying(false);
    }
  }

  if (pendingSslResult) {
    const isCustomPending = Boolean(pendingSslResult.domainBinding?.bound);
    const targetHost = pendingSslResult.domainBinding?.hostname || pendingSslResult.activeHost;
    const cfStatus = isCustomPending
      ? pendingSslResult.domainBinding?.domainHealth?.cfStatus || 'initializing'
      : 'activating_edge';
    return (
      <div className="rounded-2xl border border-orange-500/30 bg-[#0d121d] p-7 text-center shadow-xl">
        <Loader2 className="mx-auto h-8 w-8 animate-spin text-orange-400" />
        <h2 className="mt-4 text-lg font-bold text-white">
          {isCustomPending
            ? t('等待域名 SSL 证书生效...', 'Waiting for Domain SSL...')
            : t('等待 Cloudflare 边缘节点生效...', 'Activating Cloudflare Edge...')}
        </h2>
        <p className="mt-2 font-mono text-xs text-slate-300">
          {targetHost} · {cfStatus} · {waitSeconds}s
        </p>
        <p className="mt-1 text-[11px] text-slate-400">
          {t(
            '新项目首次创建通常需要 10～30 秒完成边缘路由与证书分发，就绪后会自动跳转',
            'First deployment takes ~10-30s for edge routing & SSL activation'
          )}
        </p>
        <div className="mt-5 flex justify-center gap-3">
          <button
            type="button"
            onClick={() => checkPendingSsl(pendingSslResult, true)}
            disabled={checkingSsl}
            className="inline-flex items-center gap-1.5 rounded-xl bg-orange-500 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-400"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${checkingSsl ? 'animate-spin' : ''}`} />
            {t('立即检查', 'Check')}
          </button>
          <button
            type="button"
            onClick={() => onDeployed(pendingSslResult)}
            className="rounded-xl border border-white/10 px-4 py-2 text-xs text-slate-300 hover:bg-white/[0.06]"
          >
            {isCustomPending ? t('先用 .pages.dev →', 'Skip →') : t('仍然继续 →', 'Continue →')}
          </button>
        </div>
      </div>
    );
  }

  const inputCls =
    'w-full rounded-xl border border-white/10 bg-[#07090f] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-orange-500 focus:outline-none sm:text-sm';

  return (
    <div className="space-y-4">
      <form onSubmit={handleDeploy} className="space-y-5 rounded-2xl border border-white/[0.08] bg-[#0d121d] p-5 shadow-xl sm:p-6">
        {/* 顶栏 */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-bold text-white">
            {t('编辑简历并部署', 'Edit & Deploy')}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowPreviewModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-orange-500/40 bg-orange-500/10 px-3 py-1.5 text-xs font-semibold text-orange-300 hover:bg-orange-500/20"
            >
              <Eye className="h-3.5 w-3.5" />
              {t('预览简历', 'Preview')}
            </button>
          </div>
        </div>

        {/* 快捷导入 / 回溯加载 */}
        <div className="space-y-2.5 rounded-xl border border-white/[0.07] bg-[#07090f]/80 p-3.5">
          <div className="grid gap-2 sm:grid-cols-3">
            <input
              type="text"
              value={xInput}
              onChange={(e) => setXInput(e.target.value)}
              placeholder={t('X 用户名', 'X handle')}
              className={inputCls}
            />
            <input
              type="text"
              value={ghInput}
              onChange={(e) => setGhInput(e.target.value)}
              placeholder={t('GitHub 用户名', 'GitHub username')}
              className={inputCls}
            />
            <button
              type="button"
              onClick={handleSocialImport}
              disabled={importing}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-60"
            >
              {importing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              {t('抓取导入', 'Import')}
            </button>
          </div>

          {verifyData.existingPagesProjects.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-2.5">
              <select
                value={selectedExistingHost}
                onChange={(e) => handleLoadExisting(e.target.value)}
                disabled={loadingExisting}
                className="flex-1 rounded-xl border border-white/10 bg-[#07090f] px-3 py-1.5 text-xs text-slate-300 focus:border-orange-500 focus:outline-none"
              >
                <option value="">{t('或从已有简历项目加载回溯更新...', 'Or load from existing project...')}</option>
                {verifyData.existingPagesProjects.map((p) => (
                  <option key={p.name} value={p.name}>
                    {p.name} ({p.subdomain})
                  </option>
                ))}
              </select>
              {loadingExisting && <Loader2 className="h-4 w-4 animate-spin text-orange-400" />}
            </div>
          )}

          {importMsg && <p className="text-xs text-emerald-400">{importMsg}</p>}
        </div>

        {/* 基本信息 */}
        <div className="space-y-3">
          <div className="grid gap-2.5 sm:grid-cols-3">
            <input
              type="text"
              required
              value={resume.name}
              onChange={(e) => setResume((p) => ({ ...p, name: e.target.value }))}
              placeholder={t('姓名', 'Name')}
              className={inputCls}
            />
            <input
              type="text"
              required
              value={resume.title}
              onChange={(e) => setResume((p) => ({ ...p, title: e.target.value }))}
              placeholder={t('职位 / 头衔', 'Title')}
              className={inputCls}
            />
            <input
              type="text"
              value={resume.location}
              onChange={(e) => setResume((p) => ({ ...p, location: e.target.value }))}
              placeholder={t('城市', 'Location')}
              className={inputCls}
            />
          </div>

          <div className="grid gap-2.5 sm:grid-cols-3">
            <input
              type="email"
              value={resume.email}
              onChange={(e) => setResume((p) => ({ ...p, email: e.target.value }))}
              placeholder={t('邮箱', 'Email')}
              className={inputCls}
            />
            <input
              type="text"
              value={resume.phone || ''}
              onChange={(e) => setResume((p) => ({ ...p, phone: e.target.value }))}
              placeholder={t('电话（选填）', 'Phone (optional)')}
              className={inputCls}
            />
            <input
              type="text"
              value={resume.xHandle || ''}
              onChange={(e) => setResume((p) => ({ ...p, xHandle: e.target.value }))}
              placeholder={t('X 用户名（选填）', 'X Handle')}
              className={inputCls}
            />
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <input
              type="text"
              value={resume.github || ''}
              onChange={(e) => setResume((p) => ({ ...p, github: e.target.value }))}
              placeholder="GitHub URL"
              className={inputCls}
            />
            <input
              type="text"
              value={resume.website || ''}
              onChange={(e) => setResume((p) => ({ ...p, website: e.target.value }))}
              placeholder={t('个人网站（选填）', 'Website')}
              className={inputCls}
            />
          </div>

          {/* 头像上传与开关 */}
          <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-white/[0.06] bg-[#07090f]/60 px-3 py-2">
            {resume.avatarUrl ? (
              <img src={resume.avatarUrl} alt="avatar" className="h-8 w-8 rounded-lg object-cover" />
            ) : (
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-500/15 text-xs font-bold text-orange-400">
                {(resume.name || 'CV').slice(0, 2).toUpperCase()}
              </span>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleAvatarUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1 text-xs text-slate-200 hover:bg-white/[0.06]"
            >
              <Upload className="h-3 w-3" />
              {t('上传头像', 'Upload Avatar')}
            </button>
            {resume.avatarUrl && (
              <button
                type="button"
                onClick={() => setResume((p) => ({ ...p, avatarUrl: '' }))}
                className="text-xs text-slate-400 hover:text-rose-400"
              >
                {t('隐藏头像', 'Hide')}
              </button>
            )}
          </div>

          <textarea
            rows={2}
            value={resume.summary}
            onChange={(e) => setResume((p) => ({ ...p, summary: e.target.value }))}
            placeholder={t('一句话个人总结', 'Summary')}
            className={inputCls}
          />

          <input
            type="text"
            value={skillsInput}
            onChange={(e) => setSkillsInput(e.target.value)}
            placeholder={t('技能标签（英文逗号分隔）', 'Skills (comma separated)')}
            className={inputCls}
          />

          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'classic', label: t('商务白', 'Classic') },
                { id: 'dark', label: t('深空黑', 'Dark') },
                { id: 'split', label: t('双栏', 'Split') },
              ] as Array<{ id: ResumeThemeId; label: string }>
            ).map((th) => (
              <button
                key={th.id}
                type="button"
                onClick={() => setResume((p) => ({ ...p, theme: th.id }))}
                className={`rounded-xl border py-2 text-xs font-semibold transition ${
                  resume.theme === th.id
                    ? 'border-orange-500 bg-orange-500/15 text-white'
                    : 'border-white/10 bg-[#07090f] text-slate-400'
                }`}
              >
                {th.label}
              </button>
            ))}
          </div>
        </div>

        {/* 工作经历 */}
        <div className="space-y-2.5 border-t border-white/[0.06] pt-4">
          <div className="flex items-center justify-between text-xs font-bold text-slate-300">
            <span>{t('工作经历', 'Experience')}</span>
            <button
              type="button"
              onClick={() =>
                setResume((p) => ({
                  ...p,
                  experiences: [...p.experiences, { company: '', role: '', period: '', highlights: [''] }],
                }))
              }
              className="inline-flex items-center gap-1 text-orange-400"
            >
              <Plus className="h-3.5 w-3.5" /> {t('新增', 'Add')}
            </button>
          </div>
          {resume.experiences.map((exp, idx) => (
            <div key={idx} className="space-y-2 rounded-xl border border-white/[0.06] bg-[#07090f]/60 p-3">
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
                  placeholder={t('公司', 'Company')}
                  className={inputCls}
                />
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={exp.period}
                    onChange={(e) => updateExp(idx, { period: e.target.value })}
                    placeholder={t('时间段', 'Period')}
                    className={inputCls}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setResume((p) => ({ ...p, experiences: p.experiences.filter((_, i) => i !== idx) }))
                    }
                    className="rounded-xl border border-white/10 px-2.5 text-rose-400 hover:bg-rose-500/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <textarea
                rows={2}
                value={exp.highlights.join('\n')}
                onChange={(e) => updateExp(idx, { highlights: e.target.value.split('\n') })}
                placeholder={t('工作成果（每行一条）', 'Highlights')}
                className={inputCls}
              />
            </div>
          ))}
        </div>

        {/* 代表项目 */}
        <div className="space-y-2.5 border-t border-white/[0.06] pt-4">
          <div className="flex items-center justify-between text-xs font-bold text-slate-300">
            <span>{t('代表项目', 'Projects')}</span>
            <button
              type="button"
              onClick={() =>
                setResume((p) => ({
                  ...p,
                  projects: [...p.projects, { name: '', roleOrTag: '', summary: '', url: '' }],
                }))
              }
              className="inline-flex items-center gap-1 text-orange-400"
            >
              <Plus className="h-3.5 w-3.5" /> {t('新增', 'Add')}
            </button>
          </div>
          {resume.projects.map((proj, idx) => (
            <div key={idx} className="space-y-2 rounded-xl border border-white/[0.06] bg-[#07090f]/60 p-3">
              <div className="grid gap-2 sm:grid-cols-3">
                <input
                  type="text"
                  value={proj.name}
                  onChange={(e) => updateProj(idx, { name: e.target.value })}
                  placeholder={t('项目名', 'Project')}
                  className={inputCls}
                />
                <input
                  type="text"
                  value={proj.roleOrTag}
                  onChange={(e) => updateProj(idx, { roleOrTag: e.target.value })}
                  placeholder={t('技术栈', 'Stack')}
                  className={inputCls}
                />
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={proj.url || ''}
                    onChange={(e) => updateProj(idx, { url: e.target.value })}
                    placeholder="URL"
                    className={inputCls}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setResume((p) => ({ ...p, projects: p.projects.filter((_, i) => i !== idx) }))
                    }
                    className="rounded-xl border border-white/10 px-2.5 text-rose-400 hover:bg-rose-500/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <input
                type="text"
                value={proj.summary}
                onChange={(e) => updateProj(idx, { summary: e.target.value })}
                placeholder={t('项目简述', 'Summary')}
                className={inputCls}
              />
            </div>
          ))}
        </div>

        {/* 教育背景 */}
        <div className="space-y-2.5 border-t border-white/[0.06] pt-4">
          <div className="flex items-center justify-between text-xs font-bold text-slate-300">
            <span>{t('教育背景', 'Education')}</span>
            <button
              type="button"
              onClick={() =>
                setResume((p) => ({
                  ...p,
                  educations: [...p.educations, { school: '', degree: '', period: '' }],
                }))
              }
              className="inline-flex items-center gap-1 text-orange-400"
            >
              <Plus className="h-3.5 w-3.5" /> {t('新增', 'Add')}
            </button>
          </div>
          {resume.educations.map((ed, idx) => (
            <div key={idx} className="grid gap-2 rounded-xl border border-white/[0.06] bg-[#07090f]/60 p-3 sm:grid-cols-3">
              <input
                type="text"
                value={ed.school}
                onChange={(e) => updateEdu(idx, { school: e.target.value })}
                placeholder={t('学校', 'School')}
                className={inputCls}
              />
              <input
                type="text"
                value={ed.degree}
                onChange={(e) => updateEdu(idx, { degree: e.target.value })}
                placeholder={t('学历 / 专业', 'Degree')}
                className={inputCls}
              />
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={ed.period}
                  onChange={(e) => updateEdu(idx, { period: e.target.value })}
                  placeholder="2018 — 2022"
                  className={inputCls}
                />
                <button
                  type="button"
                  onClick={() =>
                    setResume((p) => ({ ...p, educations: p.educations.filter((_, i) => i !== idx) }))
                  }
                  className="rounded-xl border border-white/10 px-2.5 text-rose-400 hover:bg-rose-500/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* 部署目标与重名提醒 */}
        <div className="space-y-3 border-t border-white/[0.06] pt-4">
          {verifyData.accounts.length > 1 && (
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
          )}

          <div className="grid gap-2.5 sm:grid-cols-2">
            <input
              type="text"
              value={projectName}
              onChange={(e) => {
                setProjectName(e.target.value);
                setConfirmOverwrite(false);
              }}
              placeholder={t('Pages 项目名（留空自动生成）', 'Project name (auto)')}
              className={`${inputCls} font-mono`}
            />
            <input
              type="text"
              value={zoneRoot}
              onChange={(e) => setZoneRoot(e.target.value)}
              placeholder={
                verifyData.zones[0]
                  ? `${t('自定义域名，如', 'Domain e.g.')} cv.${verifyData.zones[0].name}`
                  : t('自定义域名（选填）', 'Custom domain (optional)')
              }
              className={`${inputCls} font-mono`}
            />
          </div>

          {verifyData.zones.length > 0 && (
            <div className="flex flex-wrap gap-1.5 text-[11px]">
              {verifyData.zones.slice(0, 4).map((z) => (
                <button
                  key={z.id}
                  type="button"
                  onClick={() => setZoneRoot(`cv.${z.name}`)}
                  className="rounded-md border border-white/10 bg-[#07090f] px-2 py-0.5 font-mono text-sky-400 hover:border-sky-400/40"
                >
                  cv.{z.name}
                </button>
              ))}
            </div>
          )}

          {matchedExistingProject && (
            <label className="flex items-center gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
              <input
                type="checkbox"
                checked={confirmOverwrite}
                onChange={(e) => setConfirmOverwrite(e.target.checked)}
                className="h-3.5 w-3.5 accent-orange-500"
              />
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <span>
                {t(
                  `项目 "${matchedExistingProject.name}" 已存在，勾选确认覆盖`,
                  `Overwrite existing "${matchedExistingProject.name}"`
                )}
              </span>
            </label>
          )}

          {customDomain && (
            <p className="flex items-center gap-1.5 text-[11px] text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" />
              https://{customDomain}
            </p>
          )}
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1 rounded-xl border border-white/10 px-4 py-3 text-xs font-medium text-slate-300 hover:bg-white/[0.06]"
          >
            <ArrowLeft className="h-4 w-4" />
            {t('返回', 'Back')}
          </button>

          <button
            type="submit"
            disabled={deploying}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-orange-500 py-3 text-sm font-bold text-white transition hover:bg-orange-400 disabled:opacity-60"
          >
            {deploying ? <Loader2 className="h-4 w-4 animate-spin" /> : <Rocket className="h-4 w-4" />}
            {deploying ? t('部署中...', 'Deploying...') : t('一键上线', 'Deploy')}
          </button>
        </div>
      </form>

      {showPreviewModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setShowPreviewModal(false)}
        >
          <div
            className="flex h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0d121d]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
              <span className="text-xs font-bold text-white">{t('简历预览', 'Preview')}</span>
              <button
                type="button"
                onClick={() => setShowPreviewModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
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
