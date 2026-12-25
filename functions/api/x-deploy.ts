// Cloudflare Pages Function：一键通过 Cloudflare Direct Upload REST API 将生成的个人网站部署到用户自己的 Cloudflare Pages
// 安全原则：用户传入的 apiToken 仅在当次请求的内存中转发官方 API，绝不写入数据库或日志

import { blake3 } from '@noble/hashes/blake3.js';
import {
  renderStandaloneFaviconSvg,
  renderStandaloneLlmsTxt,
  renderStandaloneRobotsTxt,
  renderStandaloneXSiteHtml,
  type XSiteConfig,
} from '../../src/utils/xSiteTemplate';

const CF_API = 'https://api.cloudflare.com/client/v4';

interface CfEnvelope<T> {
  success: boolean;
  errors?: Array<{ code?: number; message?: string }>;
  result?: T;
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

// 将字节数组编码为标准 Base64（兼容 Cloudflare Workers，无 Node Buffer 依赖）
function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// 按 Cloudflare Pages 官方 Wrangler 规则计算资产哈希：blake3(base64 + ext).hex().slice(0, 32)
function computePagesAssetHash(bytes: Uint8Array, extensionWithoutDot: string): string {
  const base64 = bytesToBase64(bytes);
  const encoder = new TextEncoder();
  const payload = encoder.encode(base64 + extensionWithoutDot);
  return bytesToHex(blake3(payload)).slice(0, 32);
}

function sanitizeProjectName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (cleaned.length < 2 || cleaned.length > 58) return null;
  return cleaned;
}

async function cfFetch<T>(path: string, token: string, init: RequestInit = {}): Promise<CfEnvelope<T>> {
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  const res = await fetch(`${CF_API}${path}`, { ...init, headers });
  const json = (await res.json()) as CfEnvelope<T>;
  return json;
}

export const onRequestPost: PagesFunction = async ({ request }) => {
  let body: {
    apiToken?: unknown;
    accountId?: unknown;
    projectName?: unknown;
    customDomain?: unknown;
    siteConfig?: unknown;
  };

  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: '请求格式错误，需提交 JSON' }, 400);
  }

  const apiToken = typeof body.apiToken === 'string' ? body.apiToken.trim() : '';
  if (apiToken.length < 20) {
    return jsonResponse({ error: '请填写有效的 Cloudflare API Token' }, 400);
  }

  const projectName = sanitizeProjectName(body.projectName);
  if (!projectName) {
    return jsonResponse({ error: '项目名称需为 2~58 位小写字母、数字或连字符' }, 400);
  }

  const siteConfig = body.siteConfig as XSiteConfig | undefined;
  if (!siteConfig?.profile?.screenName) {
    return jsonResponse({ error: '缺少推特个人资料配置，请先抓取预览后再部署' }, 400);
  }

  const customDomain =
    typeof body.customDomain === 'string'
      ? body.customDomain.trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '')
      : '';

  // 1. 确定 Account ID（若未传则自动用 Token 查询用户账号列表取第一项）
  let accountId = typeof body.accountId === 'string' ? body.accountId.trim() : '';
  if (!accountId) {
    const accountsRes = await cfFetch<Array<{ id: string; name: string }>>('/accounts', apiToken);
    if (!accountsRes.success || !accountsRes.result?.length) {
      const msg = accountsRes.errors?.[0]?.message || 'Token 权限不足或无效，请确认包含 Account:Read 与 Pages:Edit 权限';
      return jsonResponse({ error: `读取 Cloudflare 账户失败：${msg}` }, 401);
    }
    accountId = accountsRes.result[0].id;
  }

  // 2. 检查或创建 Cloudflare Pages 项目
  const projectPath = `/accounts/${accountId}/pages/projects/${projectName}`;
  const getProj = await cfFetch<{ name: string; subdomain?: string }>(projectPath, apiToken);
  if (!getProj.success) {
    const createProj = await cfFetch<{ name: string; subdomain?: string }>(
      `/accounts/${accountId}/pages/projects`,
      apiToken,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: projectName,
          production_branch: 'main',
        }),
      }
    );
    if (!createProj.success) {
      const errMsg = createProj.errors?.[0]?.message || '创建 Pages 项目失败';
      return jsonResponse(
        { error: `创建 Pages 项目 "${projectName}" 失败：${errMsg}（如名称已被占用请换一个）` },
        400
      );
    }
  }

  // 3. 在内存中生成目标站点全套静态文件
  const targetSiteUrl = customDomain ? `https://${customDomain}` : `https://${projectName}.pages.dev`;
  const encoder = new TextEncoder();

  const rawFiles: Array<{ route: string; ext: string; contentType: string; bytes: Uint8Array }> = [
    {
      route: '/index.html',
      ext: 'html',
      contentType: 'text/html; charset=utf-8',
      bytes: encoder.encode(renderStandaloneXSiteHtml(siteConfig, targetSiteUrl)),
    },
    {
      route: '/llms.txt',
      ext: 'txt',
      contentType: 'text/plain; charset=utf-8',
      bytes: encoder.encode(renderStandaloneLlmsTxt(siteConfig, targetSiteUrl)),
    },
    {
      route: '/robots.txt',
      ext: 'txt',
      contentType: 'text/plain; charset=utf-8',
      bytes: encoder.encode(renderStandaloneRobotsTxt(targetSiteUrl)),
    },
    {
      route: '/favicon.svg',
      ext: 'svg',
      contentType: 'image/svg+xml',
      bytes: encoder.encode(renderStandaloneFaviconSvg(siteConfig.profile.name, siteConfig.accent)),
    },
  ];

  const manifest: Record<string, string> = {};
  const assetEntries = rawFiles.map((f) => {
    const hash = computePagesAssetHash(f.bytes, f.ext);
    manifest[f.route] = hash;
    return { ...f, hash };
  });

  // 4. 获取短期 upload-token JWT
  const tokenRes = await cfFetch<{ jwt: string }>(`${projectPath}/upload-token`, apiToken);
  if (!tokenRes.success || !tokenRes.result?.jwt) {
    const msg = tokenRes.errors?.[0]?.message || '获取上传凭证失败';
    return jsonResponse({ error: `获取 Direct Upload JWT 失败：${msg}` }, 400);
  }
  const uploadJwt = tokenRes.result.jwt;

  // 5. 校验缺失资产并上传静态内容
  const hashes = assetEntries.map((a) => a.hash);
  const checkRes = await cfFetch<string[]>('/pages/assets/check-missing', uploadJwt, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ hashes }),
  });

  const missingSet = new Set(checkRes.success && Array.isArray(checkRes.result) ? checkRes.result : hashes);
  const toUpload = assetEntries.filter((a) => missingSet.has(a.hash));

  if (toUpload.length > 0) {
    const payload = toUpload.map((a) => ({
      key: a.hash,
      value: bytesToBase64(a.bytes),
      metadata: { contentType: a.contentType },
      base64: true,
    }));

    const uploadRes = await cfFetch<boolean>('/pages/assets/upload', uploadJwt, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!uploadRes.success) {
      const msg = uploadRes.errors?.[0]?.message || '资产上传失败';
      return jsonResponse({ error: `上传网页资产失败：${msg}` }, 502);
    }
  }

  // 6. 刷新资产哈希索引
  await cfFetch('/pages/assets/upsert-hashes', uploadJwt, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ hashes }),
  });

  // 7. 发起最终部署（注意：manifest 必须作为纯文本表单字段，不能作为 File/Blob）
  const formData = new FormData();
  formData.append('manifest', JSON.stringify(manifest));

  const deployRes = await cfFetch<{ id: string; url: string }>(
    `${projectPath}/deployments`,
    apiToken,
    {
      method: 'POST',
      body: formData,
    }
  );

  if (!deployRes.success || !deployRes.result) {
    const msg = deployRes.errors?.[0]?.message || '触发部署失败';
    return jsonResponse({ error: `创建 Cloudflare 部署失败：${msg}` }, 502);
  }

  // 8. 可选：尝试绑定自定义域名
  let domainNote = '';
  if (customDomain) {
    const domainRes = await cfFetch<{ name: string; status: string }>(
      `${projectPath}/domains`,
      apiToken,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: customDomain }),
      }
    );
    domainNote = domainRes.success
      ? `自定义域名 ${customDomain} 已添加（状态：${domainRes.result?.status ?? 'pending'}，若需激活请在 DNS 添加 CNAME 指向 ${projectName}.pages.dev）`
      : `自定义域名绑定未自动完成（${domainRes.errors?.[0]?.message ?? '请确认该域名托管在当前 Cloudflare 账户'}），不影响默认 *.pages.dev 访问`;
  }

  return jsonResponse({
    ok: true,
    projectName,
    siteUrl: `https://${projectName}.pages.dev`,
    deploymentUrl: deployRes.result.url,
    customDomainUrl: customDomain ? `https://${customDomain}` : null,
    domainNote,
  });
};
