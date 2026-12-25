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

export function importSocialProfileApi(payload: {
  xHandle?: string;
  githubHandle?: string;
}): Promise<ImportedSocialData> {
  return postJson<ImportedSocialData>('/api/resume/import-social', payload);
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
