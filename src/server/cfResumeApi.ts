// Cloudflare 官方 REST API v4 编排层（对标 Aurora Harbor 架构，运行在 Cloudflare Pages Functions 边缘环境）
// 所有操作均在单次请求内存中流转，绝不持久化保存任何用户的 API Token

import { blake3 } from '@noble/hashes/blake3.js';
import {
  renderResumeFaviconSvg,
  renderResumeHtml,
  renderResumeLlmsTxt,
  renderResumeRobotsTxt,
  sanitizeResumeData,
  type ResumeData,
} from '../utils/resumeTemplate';

// 统一返回 JSON 响应头，避免各 API 路由重复编写响应构造逻辑
export function jsonApiResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

const CF_API_BASE = 'https://api.cloudflare.com/client/v4';

export interface CfApiErrorDetail {
  code?: number;
  message: string;
}

export class CloudflareApiError extends Error {
  status: number;
  errors: CfApiErrorDetail[];

  constructor(message: string, status = 400, errors: CfApiErrorDetail[] = []) {
    super(message);
    this.name = 'CloudflareApiError';
    this.status = status;
    this.errors = errors;
  }
}

interface CfEnvelope<T> {
  success: boolean;
  errors?: CfApiErrorDetail[];
  result: T;
}

export interface ZoneInfo {
  id: string;
  name: string;
  status: string;
  name_servers?: string[];
}

export interface ExistingPagesProjectSummary {
  name: string;
  subdomain: string;
  domains: string[];
  createdOn?: string;
}

export interface VerifyResumeTokenResult {
  tokenStatus: string;
  accounts: Array<{ id: string; name: string }>;
  zones: Array<{ id: string; name: string; status: string }>;
  zonesCount: number;
  canManageZones: boolean;
  existingPagesProjects: ExistingPagesProjectSummary[];
}

export interface DomainHealthReport {
  host: string;
  cfStatus: string;
  tlsReachable: boolean;
  readyState: 'ready' | 'ssl_pending' | 'checking';
  headline: string;
  detail: string;
}

export interface BindDomainResult {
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

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function computePagesAssetHash(textContent: string, extWithoutDot: string): {
  base64Value: string;
  hashHex: string;
} {
  const bytes = new TextEncoder().encode(textContent);
  const base64Value = bytesToBase64(bytes);
  const inputBytes = new TextEncoder().encode(base64Value + extWithoutDot);
  const digest = blake3(inputBytes, { dkLen: 32 });
  const fullHex = Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('');
  return {
    base64Value,
    hashHex: fullHex.slice(0, 32),
  };
}

function translateCfErrorMessage(
  raw: string,
  status: number,
  path: string,
  code?: number
): string {
  const lower = raw.toLowerCase();
  if (path === '/user/tokens/verify' || lower.includes('invalid access token')) {
    return `API Token 无效或已过期，请检查是否复制完整（${raw}）`;
  }
  if (
    status === 403 ||
    lower.includes('not authorized') ||
    lower.includes('permission') ||
    lower.includes('authentication error')
  ) {
    return `权限不足（接口 ${path} 返回 HTTP ${status}${code ? ` / code ${code}` : ''}：${raw}）。请使用本页预填链接重新生成包含 Cloudflare Pages 权限的 Token`;
  }
  if (lower.includes('exceeded') && lower.includes('limit')) {
    return `已触发 Cloudflare 账号资源上限（${raw}），请先清理闲置的 Pages 项目`;
  }
  return `${raw} [${path} | HTTP ${status}]`;
}

async function cfRequest<T>(
  bearerToken: string,
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const cleanToken = bearerToken.trim();
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${cleanToken}`);

  if (init.body && typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const resp = await fetch(`${CF_API_BASE}${path}`, { ...init, headers });
  const rawText = await resp.text();
  let parsed: CfEnvelope<T> | null = null;
  try {
    parsed = JSON.parse(rawText) as CfEnvelope<T>;
  } catch {
    throw new CloudflareApiError(`Cloudflare 接口返回异常响应 (HTTP ${resp.status})`, resp.status);
  }

  if (!resp.ok || !parsed.success) {
    const firstMsg =
      parsed.errors?.[0]?.message || `Cloudflare API 请求失败 (HTTP ${resp.status})`;
    const firstCode = parsed.errors?.[0]?.code;
    throw new CloudflareApiError(
      translateCfErrorMessage(firstMsg, resp.status, path, firstCode),
      resp.status,
      parsed.errors || []
    );
  }

  return parsed.result;
}

// 校验 Token 格式并主动拦截 Global API Key（37位十六进制全局密钥）
export function assertValidApiTokenFormat(rawToken: string): string {
  const token = rawToken.trim();
  if (!token) {
    throw new CloudflareApiError('请先填写 Cloudflare API Token', 400);
  }
  if (/[\s\r\n]/.test(token)) {
    throw new CloudflareApiError('Token 中包含空格或换行符，请重新粘贴', 400);
  }
  if (/^[a-f0-9]{37}$/.test(token)) {
    throw new CloudflareApiError(
      '检测到你输入的是 Global API Key（最高全局权限密钥）。出于安全考虑本站拒绝接收全局密钥，请点击上方按钮创建受限的 API Token！',
      400
    );
  }
  return token;
}

export function generateResumeProjectName(nameHint?: string): string {
  const cleaned = (nameHint || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 20);
  const rand = Math.random().toString(36).slice(2, 6);
  return cleaned ? `cv-${cleaned}-${rand}` : `resume-harbor-${rand}`;
}

// 第 1 步：验证 Token、拉取账号、已有 Pages 项目及可用域名列表
export async function inspectResumeToken(rawToken: string): Promise<VerifyResumeTokenResult> {
  const token = assertValidApiTokenFormat(rawToken);

  const verifyInfo = await cfRequest<{ id: string; status: string }>(token, '/user/tokens/verify');
  if (verifyInfo.status !== 'active') {
    throw new CloudflareApiError(`该 API Token 当前状态为 ${verifyInfo.status}，无法使用`, 400);
  }

  const accounts = await cfRequest<Array<{ id: string; name: string }>>(
    token,
    '/accounts?per_page=20'
  );
  if (!accounts || accounts.length === 0) {
    throw new CloudflareApiError(
      '未获取到 Cloudflare 账号信息，请确认已授予账户读取权限',
      403
    );
  }

  const primaryAccountId = accounts[0].id;
  let zones: Array<{ id: string; name: string; status: string }> = [];
  let canManageZones = false;
  try {
    const zList = await cfRequest<ZoneInfo[]>(token, '/zones?per_page=50');
    zones = (zList || []).map((z) => ({ id: z.id, name: z.name, status: z.status }));
    canManageZones = true;
  } catch {
    canManageZones = false;
  }

  const projects = await cfRequest<
    Array<{
      name: string;
      subdomain?: string;
      domains?: string[];
      created_on?: string;
    }>
  >(token, `/accounts/${primaryAccountId}/pages/projects`);

  const existingPagesProjects: ExistingPagesProjectSummary[] = (projects || []).map((p) => ({
    name: p.name,
    subdomain: p.subdomain || `${p.name}.pages.dev`,
    domains: p.domains || [],
    createdOn: p.created_on,
  }));

  return {
    tokenStatus: verifyInfo.status,
    accounts: accounts.map((a) => ({ id: a.id, name: a.name })),
    zones,
    zonesCount: zones.length,
    canManageZones,
    existingPagesProjects,
  };
}

// 第 2 步：通过 Cloudflare Pages Direct Upload 上传生成的纯静态简历包
export async function deployResumePagesProject(params: {
  token: string;
  accountId: string;
  projectName: string;
  resumeData: ResumeData;
  siteUrlForMeta: string;
}): Promise<{
  projectName: string;
  pagesDevDomain: string;
  deploymentId: string;
  deploymentUrl: string;
  edgeReady: boolean;
  createdOn?: string;
}> {
  const token = assertValidApiTokenFormat(params.token);
  const projectPath = `/accounts/${params.accountId}/pages/projects/${encodeURIComponent(params.projectName)}`;
  let subdomain = `${params.projectName}.pages.dev`;

  let projectExists = false;
  try {
    const existing = await cfRequest<{ name: string; subdomain?: string }>(token, projectPath);
    projectExists = Boolean(existing?.name);
    if (existing?.subdomain) subdomain = existing.subdomain;
  } catch (err) {
    if (!(err instanceof CloudflareApiError && err.status === 404)) {
      throw err;
    }
  }

  if (!projectExists) {
    const created = await cfRequest<{ name: string; subdomain?: string }>(
      token,
      `/accounts/${params.accountId}/pages/projects`,
      {
        method: 'POST',
        body: JSON.stringify({
          name: params.projectName,
          production_branch: 'main',
        }),
      }
    );
    if (created?.subdomain) subdomain = created.subdomain;
  }

  const cleanResume = sanitizeResumeData(params.resumeData);
  const targetMetaUrl = params.siteUrlForMeta || `https://${subdomain}`;
  const filesToDeploy = [
    {
      route: '/index.html',
      ext: 'html',
      contentType: 'text/html; charset=utf-8',
      content: renderResumeHtml(cleanResume, targetMetaUrl),
    },
    {
      // 同步上传结构化简历 JSON，方便后续免数据库直接拉回旧简历更新
      route: '/resume-data.json',
      ext: 'json',
      contentType: 'application/json; charset=utf-8',
      content: JSON.stringify(cleanResume, null, 2),
    },
    {
      route: '/llms.txt',
      ext: 'txt',
      contentType: 'text/plain; charset=utf-8',
      content: renderResumeLlmsTxt(cleanResume, targetMetaUrl),
    },
    {
      route: '/robots.txt',
      ext: 'txt',
      contentType: 'text/plain; charset=utf-8',
      content: renderResumeRobotsTxt(targetMetaUrl),
    },
    {
      route: '/favicon.svg',
      ext: 'svg',
      contentType: 'image/svg+xml',
      content: renderResumeFaviconSvg(cleanResume.name, cleanResume.theme),
    },
  ];

  const manifest: Record<string, string> = {};
  const assetEntries = filesToDeploy.map((f) => {
    const { base64Value, hashHex } = computePagesAssetHash(f.content, f.ext);
    manifest[f.route] = hashHex;
    return { ...f, base64Value, hashHex };
  });

  const tokenRes = await cfRequest<{ jwt: string }>(token, `${projectPath}/upload-token`);
  const uploadJwt = tokenRes.jwt;
  const hashes = assetEntries.map((a) => a.hashHex);

  const missingHashes = await cfRequest<string[]>(uploadJwt, '/pages/assets/check-missing', {
    method: 'POST',
    body: JSON.stringify({ hashes }),
  }).catch(() => hashes);

  const missingSet = new Set(Array.isArray(missingHashes) ? missingHashes : hashes);
  const toUpload = assetEntries.filter((a) => missingSet.has(a.hashHex));

  if (toUpload.length > 0) {
    const payload = toUpload.map((a) => ({
      key: a.hashHex,
      value: a.base64Value,
      metadata: { contentType: a.contentType },
      base64: true,
    }));
    await cfRequest<boolean>(uploadJwt, '/pages/assets/upload', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  await cfRequest<unknown>(uploadJwt, '/pages/assets/upsert-hashes', {
    method: 'POST',
    body: JSON.stringify({ hashes }),
  }).catch(() => null);

  // 注意：manifest 必须作为纯文本表单字段提交，否则 Cloudflare 会报 400
  const formData = new FormData();
  formData.append('manifest', JSON.stringify(manifest));

  const deployment = await cfRequest<{
    id: string;
    url: string;
    created_on?: string;
    latest_stage?: { name?: string; status?: string };
  }>(token, `${projectPath}/deployments`, {
    method: 'POST',
    body: formData,
  });

  // 新建项目的 *.pages.dev 边缘路由与通用证书首次激活通常需要数秒，部署提交后做短暂就绪探测避免用户首击报错
  let edgeReady = false;
  let stageStatus = deployment.latest_stage?.status || '';
  for (let attempt = 0; attempt < 5; attempt++) {
    if (stageStatus === 'failure') {
      throw new CloudflareApiError('Cloudflare Pages 部署阶段失败，请稍后重试', 502);
    }
    if (stageStatus === 'success') {
      edgeReady = await probeHttpsReachable(subdomain);
      if (edgeReady) break;
    }
    await new Promise((resolve) => setTimeout(resolve, 1500));
    try {
      const detail = await cfRequest<{
        latest_stage?: { name?: string; status?: string };
      }>(token, `${projectPath}/deployments/${encodeURIComponent(deployment.id)}`);
      stageStatus = detail.latest_stage?.status || stageStatus;
    } catch {
      // 忽略单次查询波动，继续尝试 HTTP 探测
    }
    if (stageStatus === 'success' || attempt >= 1) {
      edgeReady = await probeHttpsReachable(subdomain);
      if (edgeReady) break;
    }
  }

  return {
    projectName: params.projectName,
    pagesDevDomain: subdomain,
    deploymentId: deployment.id,
    deploymentUrl: deployment.url || `https://${subdomain}`,
    edgeReady,
    createdOn: deployment.created_on,
  };
}

async function probeHttpsReachable(host: string): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const resp = await fetch(`https://${host}/?probe=${Date.now()}`, {
      signal: controller.signal,
    });
    clearTimeout(timer);
    return resp.ok;
  } catch {
    return false;
  }
}

// 推导常见根域（支持传统双后缀与免费二级域后缀）
function inferRootDomain(hostname: string): string {
  const clean = hostname.trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0].split(':')[0];
  const parts = clean.split('.').filter(Boolean);
  if (parts.length <= 2) return clean;

  const sldSet = new Set(['com', 'net', 'org', 'gov', 'edu', 'co', 'ac']);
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
  if (
    (parts.length >= 3 && sldSet.has(parts[parts.length - 2]) && parts[parts.length - 1].length === 2) ||
    freePublicSuffixes.some((suffix) => clean.endsWith(suffix))
  ) {
    return parts.slice(-3).join('.');
  }
  return parts.slice(-2).join('.');
}

// 为简历 Pages 项目绑定自定义域名并自动配置 CNAME 记录
export async function bindCustomDomainToResumePages(
  rawToken: string,
  accountId: string,
  projectName: string,
  pagesDevDomain: string,
  rawHostname: string,
  explicitZoneRoot?: string
): Promise<BindDomainResult> {
  const token = assertValidApiTokenFormat(rawToken);
  let hostname = rawHostname
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .split('/')[0]
    .split(':')[0];

  if (!hostname || !hostname.includes('.') || /\s/.test(hostname)) {
    throw new CloudflareApiError('请输入合法的自定义域名（例如 cv.example.com）', 400);
  }
  if (hostname.endsWith('.pages.dev') || hostname.endsWith('.workers.dev')) {
    throw new CloudflareApiError('请填写你自己的域名，无需填写 pages.dev 或 workers.dev', 400);
  }

  const zones = await cfRequest<ZoneInfo[]>(token, '/zones?per_page=50');
  const matchedZones = zones
    .filter((z) => hostname === z.name || hostname.endsWith(`.${z.name}`))
    .sort((a, b) => b.name.length - a.name.length);

  let targetZone = matchedZones[0];
  if (!targetZone) {
    const rootDomain = (explicitZoneRoot || '').trim().toLowerCase() || inferRootDomain(hostname);
    targetZone = await cfRequest<ZoneInfo>(token, '/zones', {
      method: 'POST',
      body: JSON.stringify({
        account: { id: accountId },
        name: rootDomain,
        type: 'full',
      }),
    });
  }

  if (targetZone.status !== 'active') {
    try {
      await cfRequest<unknown>(token, `/zones/${targetZone.id}/activation_check`, {
        method: 'PUT',
      });
      const refreshed = await cfRequest<ZoneInfo>(token, `/zones/${targetZone.id}`);
      if (refreshed?.id) targetZone = refreshed;
    } catch {
      // 忽略激活频率限制
    }
  }

  if (targetZone.status !== 'active') {
    return {
      bound: false,
      status: 'pending_ns',
      hostname,
      zoneName: targetZone.name,
      zoneId: targetZone.id,
      nameServers: targetZone.name_servers || [],
      cnameTarget: pagesDevDomain,
      message: `域名 ${targetZone.name} 的 NS 尚未正式生效，请先到注册商设置 Cloudflare 分配的 NS 后再试。`,
    };
  }

  if (hostname === targetZone.name) {
    hostname = `cv.${targetZone.name}`;
  }

  let sslStatus = 'initializing';
  const projectDomainsPath = `/accounts/${accountId}/pages/projects/${encodeURIComponent(projectName)}/domains`;
  const existingDomains = await cfRequest<Array<{ name: string; status?: string }>>(
    token,
    projectDomainsPath
  ).catch(() => []);

  const matchedDomain = existingDomains.find(
    (d) => d.name.toLowerCase() === hostname.toLowerCase()
  );

  if (matchedDomain) {
    sslStatus = matchedDomain.status || 'active';
  } else {
    try {
      const added = await cfRequest<{ name?: string; status?: string }>(
        token,
        projectDomainsPath,
        {
          method: 'POST',
          body: JSON.stringify({ name: hostname }),
        }
      );
      sslStatus = added?.status || 'initializing';
    } catch (err) {
      if (err instanceof CloudflareApiError) {
        const lower = err.message.toLowerCase();
        if (lower.includes('another') || lower.includes('in use') || lower.includes('associated')) {
          throw new CloudflareApiError(
            `域名 ${hostname} 已被账号下另一个 Pages 项目占用，请换一个前缀（例如 cv2.${targetZone.name}）再绑！`,
            409,
            err.errors
          );
        }
      }
      throw err;
    }
  }

  // 自动创建或更新 CNAME 指向 <project>.pages.dev
  const existingRecords = await cfRequest<
    Array<{ id: string; type: string; name: string; content: string; proxied?: boolean }>
  >(token, `/zones/${targetZone.id}/dns_records?name=${encodeURIComponent(hostname)}`);

  const cnameRecord = existingRecords.find((r) => r.type === 'CNAME');
  if (!cnameRecord) {
    await cfRequest<unknown>(token, `/zones/${targetZone.id}/dns_records`, {
      method: 'POST',
      body: JSON.stringify({
        type: 'CNAME',
        name: hostname,
        content: pagesDevDomain,
        ttl: 1,
        proxied: true,
      }),
    });
  } else if (cnameRecord.content !== pagesDevDomain || !cnameRecord.proxied) {
    await cfRequest<unknown>(token, `/zones/${targetZone.id}/dns_records/${cnameRecord.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        type: 'CNAME',
        name: hostname,
        content: pagesDevDomain,
        ttl: 1,
        proxied: true,
      }),
    });
  }

  if (sslStatus !== 'active') {
    await cfRequest<unknown>(token, `${projectDomainsPath}/${encodeURIComponent(hostname)}`, {
      method: 'PATCH',
      body: JSON.stringify({}),
    }).catch(() => null);
  }

  const domainHealth = await diagnoseResumeDomainHealth({
    host: hostname,
    rawToken: token,
    accountId,
    projectName,
    knownCfStatus: sslStatus,
  });

  return {
    bound: true,
    status: 'active',
    sslStatus: domainHealth.cfStatus,
    domainHealth,
    hostname,
    zoneName: targetZone.name,
    zoneId: targetZone.id,
    cnameTarget: pagesDevDomain,
    message: domainHealth.headline,
  };
}

// 精准检测自定义域名 SSL 签发状态与 .pages.dev 边缘路由 HTTPS 可达性
export async function diagnoseResumeDomainHealth(params: {
  host: string;
  rawToken?: string;
  accountId?: string;
  projectName?: string;
  knownCfStatus?: string;
  retryValidation?: boolean;
}): Promise<DomainHealthReport> {
  const cleanHost = params.host.trim().toLowerCase();
  const isPagesDev = cleanHost.endsWith('.pages.dev');

  if (isPagesDev) {
    const httpsOk = await probeHttpsReachable(cleanHost);
    if (httpsOk) {
      return {
        host: cleanHost,
        cfStatus: 'active',
        tlsReachable: true,
        readyState: 'ready',
        headline: 'Cloudflare 边缘节点已就绪',
        detail: '页面已通过 HTTPS 连通性检测，可以直接打开或扫码查看。',
      };
    }
    return {
      host: cleanHost,
      cfStatus: 'propagating',
      tlsReachable: false,
      readyState: 'ssl_pending',
      headline: '新站路由与边缘证书正在生效中（约 10～30 秒）',
      detail: 'Cloudflare 首次创建 .pages.dev 项目时需同步边缘节点，若稍后仍打不开可检查代理或绑定自定义域名。',
    };
  }

  let cfStatus = params.knownCfStatus || 'unknown';

  if (params.rawToken?.trim() && params.accountId && params.projectName) {
    try {
      const token = assertValidApiTokenFormat(params.rawToken);
      const domainPath = `/accounts/${params.accountId}/pages/projects/${encodeURIComponent(params.projectName)}/domains/${encodeURIComponent(cleanHost)}`;
      let info = await cfRequest<{ name?: string; status?: string }>(token, domainPath);
      if (info?.status) cfStatus = info.status.toLowerCase();

      if (params.retryValidation && cfStatus !== 'active') {
        await cfRequest<unknown>(token, domainPath, {
          method: 'PATCH',
          body: JSON.stringify({}),
        }).catch(() => null);
        info = await cfRequest<{ name?: string; status?: string }>(token, domainPath);
        if (info?.status) cfStatus = info.status.toLowerCase();
      }
    } catch {
      // 忽略查询权限受限，继续 HTTPS 探测
    }
  }

  if (cfStatus !== 'unknown' && cfStatus !== 'active') {
    return {
      host: cleanHost,
      cfStatus,
      tlsReachable: false,
      readyState: 'ssl_pending',
      headline: '新域名 SSL 证书正在签发激活中（约需 30~90 秒）',
      detail: 'Cloudflare 正在自动申请边缘证书，激活后将自动进入在线预览页。',
    };
  }

  let httpsOk = false;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const resp = await fetch(`https://${cleanHost}/robots.txt`, { signal: controller.signal });
    clearTimeout(timer);
    httpsOk = resp.ok;
  } catch {
    httpsOk = false;
  }

  if (httpsOk || cfStatus === 'active') {
    return {
      host: cleanHost,
      cfStatus: cfStatus === 'unknown' ? 'active' : cfStatus,
      tlsReachable: httpsOk,
      readyState: 'ready',
      headline: '域名与 SSL 证书已完全生效',
      detail: '现在可以直接打开或扫码分享你的线上个人简历了！',
    };
  }

  return {
    host: cleanHost,
    cfStatus,
    tlsReachable: false,
    readyState: 'checking',
    headline: '正在等待域名解析与证书生效',
    detail: '若刚完成绑定，请等待 30~90 秒后刷新检测。',
  };
}
