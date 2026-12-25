// 极光简历前端 API 封装、本地头像压缩与 Cloudflare 预填授权链接构造器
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
  edgeReady?: boolean;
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

// 构造 Cloudflare 官方预填权限 API Token 跳转链接（支持最小仅 Pages 权限与含域名完整权限）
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
  const tokenName = mode === 'full' ? 'ResumeHarbor-Full' : 'ResumeHarbor-Pages';

  const params = new URLSearchParams({
    permissionGroupKeys: JSON.stringify(permissions),
    accountId: '*',
    zoneId: 'all',
    name: tokenName,
  });

  return `https://dash.cloudflare.com/profile/api-tokens?${params.toString()}`;
}

// 若输入根域或常见免费二级后缀根域，自动补齐 cv. 前缀，避免影响主站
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

// 浏览器端将上传的本地头像缩放裁切为 200x200 轻量 Data URL，无需外部图床
export async function compressAvatarFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('读取图片失败'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('无效的图片格式'));
      img.onload = () => {
        const size = 200;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('浏览器不支持画布处理'));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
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

export function loadExistingResumeApi(host: string): Promise<ResumeData> {
  return postJson<ResumeData>('/api/resume/load-existing', { host });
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
    throw new Error('请填写有效的 X 或 GitHub 用户名');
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
    xFailedNotice = `X 暂忙，`;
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

  if (!name && ghUser) {
    return postJson<ImportedSocialData>('/api/resume/import-social', {
      xHandle: xUser,
      githubHandle: ghUser,
    });
  }

  if (!name) {
    throw new Error(`${xFailedNotice}未拉取到公开资料，请核对用户名`);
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
    notice: xFailedNotice ? `${xFailedNotice}已导入 GitHub 资料` : undefined,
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
