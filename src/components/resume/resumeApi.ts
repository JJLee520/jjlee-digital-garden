// 极光简历前端 API 封装与 Cloudflare 预填授权链接构造器
import type { ResumeData, ResumeProject, ResumeThemeId } from '../../utils/resumeTemplate';

export interface ExistingPagesProjectSummary {
  name: string;
  subdomain: string;
  domains: string[];
  createdOn?: string;
}

export interface VerifyResumeTokenData {
  tokenStatus: string;
  accounts: Array<{ id: string; name: string }>;
  zones: Array<{ id: string; name: string; status: string }>;
  zonesCount: number;
  canManageZones: boolean;
  existingPagesProjects: ExistingPagesProjectSummary[];
}

export interface DeployStepLog {
  step: string;
  status: 'done' | 'warn';
  detail: string;
}

export interface DomainHealthReport {
  host: string;
  cfStatus: string;
  tlsReachable: boolean;
  readyState: 'ready' | 'ssl_pending' | 'checking';
  headline: string;
  detail: string;
}

export interface DomainBindingResult {
  bound: boolean;
  status: 'active' | 'pending_ns' | 'error';
  sslStatus?: string;
  domainHealth?: DomainHealthReport;
  hostname: string;
  zoneName: string;
  zoneId: string;
  nameServers?: string[];
  cnameTarget?: string;
  message: string;
}

export interface ResumeDeployResultData {
  accountId: string;
  accountName: string;
  projectName: string;
  pagesDevDomain: string;
  deploymentId?: string;
  createdOn?: string;
  activeHost: string;
  siteUrl: string;
  resumeName: string;
  resumeTitle: string;
  resumeTheme: ResumeThemeId;
  domainBinding: DomainBindingResult | null;
  steps: DeployStepLog[];
}

export interface ImportedSocialData {
  name: string;
  location: string;
  summary: string;
  avatarUrl: string;
  website: string;
  email: string;
  xHandle: string;
  github: string;
  projects: ResumeProject[];
  skills: string[];
  notice?: string;
}

// 构造 Cloudflare 官方预填权限 API Token 跳转链接（自动勾选 Pages + Account + Zone + DNS 权限）
export function buildPrefilledResumeTokenUrl(mode: 'minimal' | 'full' = 'full'): string {
  const minimalPermissions = [
    { key: 'account_settings', type: 'read' },
    { key: 'page', type: 'edit' },
  ];

  const fullPermissions = [
    ...minimalPermissions,
    { key: 'zone', type: 'edit' },
    { key: 'dns', type: 'edit' },
  ];

  const permissions = mode === 'full' ? fullPermissions : minimalPermissions;
  const tokenName = mode === 'full' ? 'ResumeHarbor-Pages' : 'ResumeHarbor-Quick';

  const params = new URLSearchParams({
    permissionGroupKeys: JSON.stringify(permissions),
    accountId: '*',
    zoneId: 'all',
    name: tokenName,
  });

  return `https://dash.cloudflare.com/profile/api-tokens?${params.toString()}`;
}

// 若用户输入根域名或常见免费二级后缀根域，自动补齐 cv. 次级前缀，避免直接占用根域影响主业务
export function resolveResumeDomainTarget(
  rawInput: string,
  knownZones: Array<{ name: string }> = []
): { cleanZone: string; hostname: string } {
  const cleaned = rawInput
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .split('/')[0]
    .split(':')[0];

  if (!cleaned) return { cleanZone: '', hostname: '' };

  const matchedZone = knownZones
    .filter((z) => cleaned === z.name || cleaned.endsWith(`.${z.name}`))
    .sort((a, b) => b.name.length - a.name.length)[0];

  if (matchedZone) {
    if (cleaned === matchedZone.name) {
      return { cleanZone: matchedZone.name, hostname: `cv.${matchedZone.name}` };
    }
    return { cleanZone: matchedZone.name, hostname: cleaned };
  }

  const freePublicSuffixes = [
    '.ccwu.cc',
    '.cc.cd',
    '.us.kg',
    '.dpdns.org',
    '.de5.net',
    '.eu.org',
    '.qzz.io',
    '.xx.kg',
  ];
  const parts = cleaned.split('.').filter(Boolean);
  if (parts.length <= 2 || (parts.length === 3 && freePublicSuffixes.some((s) => cleaned.endsWith(s)))) {
    return { cleanZone: cleaned, hostname: `cv.${cleaned}` };
  }

  return { cleanZone: '', hostname: cleaned };
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const json = (await resp.json().catch(() => null)) as
    | { ok: true; data: T }
    | { ok: false; error?: string }
    | null;

  if (!resp.ok || !json || !json.ok) {
    const errMsg = (json && 'error' in json && json.error) || `请求失败 (HTTP ${resp.status})`;
    throw new Error(errMsg);
  }
  return json.data;
}

export function verifyResumeTokenApi(token: string): Promise<VerifyResumeTokenData> {
  return postJson<VerifyResumeTokenData>('/api/resume/verify-token', { token });
}

function cleanSocialInput(raw: string | undefined, platform: 'x' | 'github'): string {
  if (!raw) return '';
  let s = raw.trim();
  if (platform === 'x') {
    s = s.replace(/^https?:\/\/(www\.)?(x\.com|twitter\.com)\//i, '');
  } else {
    s = s.replace(/^https?:\/\/(www\.)?github\.com\//i, '');
  }
  s = (s.split(/[/?#]/)[0] ?? '').replace(/^@+/, '');
  return /^[a-zA-Z0-9_-]{1,39}$/.test(s) ? s : '';
}

export async function importSocialProfileApi(payload: {
  xHandle?: string;
  githubHandle?: string;
}): Promise<ImportedSocialData> {
  const xUser = cleanSocialInput(payload.xHandle, 'x');
  const ghUser = cleanSocialInput(payload.githubHandle, 'github');
  if (!xUser && !ghUser) {
    throw new Error('请至少填写一个有效的 X 或 GitHub 用户名');
  }

  let name = '';
  let location = '';
  let summary = '';
  let avatarUrl = '';
  let website = '';
  let email = '';
  let xHandle = xUser;
  let github = ghUser ? `https://github.com/${ghUser}` : '';
  const projects: ResumeProject[] = [];
  const skillsSet = new Set<string>();
  let xFailedNotice = '';

  // 1. 优先由浏览器直接调用 GitHub 公开 API（支持 CORS，避免 Cloudflare 边缘共享 IP 触发限流）
  const ghBrowserPromise = ghUser
    ? Promise.all([
        fetch(`https://api.github.com/users/${encodeURIComponent(ghUser)}`, {
          headers: { Accept: 'application/vnd.github+json' },
        }).then((r) => (r.ok ? r.json() : null)),
        fetch(
          `https://api.github.com/users/${encodeURIComponent(ghUser)}/repos?sort=stars&per_page=4&type=owner`,
          { headers: { Accept: 'application/vnd.github+json' } }
        ).then((r) => (r.ok ? r.json() : null)),
      ]).catch(() => [null, null])
    : Promise.resolve([null, null]);

  // 2. X 资料走边缘接口拉取（避免浏览器 CORS 限制）
  const xServerPromise = xUser
    ? fetch('/api/resume/import-social', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ xHandle: xUser, githubHandle: ghUser }),
      })
        .then(async (r) => {
          if (!r.ok) return null;
          const j = (await r.json().catch(() => null)) as { ok?: boolean; data?: ImportedSocialData } | null;
          return j?.ok ? j.data : null;
        })
        .catch(() => null)
    : Promise.resolve(null);

  const [[ghUserJson, ghReposJson], xData] = await Promise.all([ghBrowserPromise, xServerPromise]);

  if (xData) {
    name = xData.name || name;
    location = xData.location || location;
    summary = xData.summary || summary;
    avatarUrl = xData.avatarUrl || avatarUrl;
    website = xData.website || website;
    email = xData.email || email;
    xHandle = xData.xHandle || xHandle;
  } else if (xUser) {
    xFailedNotice = `X (@${xUser}) 公开接口暂忙，`;
  }

  const gh = ghUserJson as {
    login?: string;
    name?: string;
    bio?: string;
    location?: string;
    avatar_url?: string;
    blog?: string;
    email?: string;
    twitter_username?: string;
    html_url?: string;
  } | null;

  if (gh?.login) {
    if (!name) name = gh.name || gh.login;
    if (!location && gh.location) location = gh.location;
    if (!summary && gh.bio) summary = gh.bio;
    if (!avatarUrl && gh.avatar_url) avatarUrl = gh.avatar_url;
    if (!website && gh.blog) website = gh.blog;
    if (!email && gh.email) email = gh.email;
    if (!xHandle && gh.twitter_username) xHandle = gh.twitter_username;
    github = gh.html_url || github;
  }

  if (Array.isArray(ghReposJson)) {
    for (const repo of ghReposJson as Array<{
      name?: string;
      description?: string;
      language?: string;
      stargazers_count?: number;
      html_url?: string;
      fork?: boolean;
    }>) {
      if (!repo?.name || repo.fork) continue;
      if (repo.language) skillsSet.add(repo.language);
      projects.push({
        name: repo.name,
        roleOrTag: [repo.language, repo.stargazers_count ? `★ ${repo.stargazers_count}` : '']
          .filter(Boolean)
          .join(' · '),
        summary: repo.description || 'GitHub 开源项目',
        url: repo.html_url,
      });
    }
  }

  // 若浏览器端 GitHub API 也被限流，退回由服务端 HTML 兜底解析
  if (!name && ghUser) {
    const serverFallback = await postJson<ImportedSocialData>('/api/resume/import-social', {
      xHandle: xUser,
      githubHandle: ghUser,
    });
    return serverFallback;
  }

  if (!name) {
    throw new Error(`${xFailedNotice}未能拉取到公开个人资料，请确认用户名拼写或直接手动填写`);
  }

  return {
    name,
    location,
    summary,
    avatarUrl,
    website,
    email,
    xHandle,
    github,
    projects,
    skills: Array.from(skillsSet),
    notice: xFailedNotice ? `${xFailedNotice}已自动优先导入 GitHub 资料` : undefined,
  };
}

export function deployResumePagesApi(payload: {
  token: string;
  accountId?: string;
  projectName?: string;
  customDomain?: string;
  zoneRoot?: string;
  resumeData: ResumeData;
}): Promise<ResumeDeployResultData> {
  return postJson<ResumeDeployResultData>('/api/resume/deploy', payload);
}

export function bindResumeDomainApi(payload: {
  token: string;
  accountId: string;
  projectName: string;
  pagesDevDomain: string;
  customDomain: string;
  zoneRoot?: string;
}): Promise<{ domainBinding: DomainBindingResult }> {
  return postJson<{ domainBinding: DomainBindingResult }>('/api/resume/bind-domain', payload);
}

export function checkResumeDomainHealthApi(payload: {
  host: string;
  token?: string;
  accountId?: string;
  projectName?: string;
  retryValidation?: boolean;
}): Promise<DomainHealthReport> {
  return postJson<DomainHealthReport>('/api/resume/domain-health', payload);
}
