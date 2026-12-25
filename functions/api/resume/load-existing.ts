// 边缘接口：从已部署的 Pages 简历站点拉取 /resume-data.json，实现免数据库回溯编辑更新
import { CloudflareApiError, jsonApiResponse } from '../../../src/server/cfResumeApi';

export const onRequestPost: PagesFunction = async ({ request }) => {
  try {
    const body = (await request.json().catch(() => ({}))) as { host?: string };
    const cleanHost = (body.host || '')
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .split('/')[0]
      .split(':')[0];

    // 仅允许合法域名或 pages.dev 访问，防 SSRF 访问内网地址
    if (
      !cleanHost ||
      !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(cleanHost) ||
      cleanHost.startsWith('localhost') ||
      /^\d+\.\d+\.\d+\.\d+$/.test(cleanHost)
    ) {
      return jsonApiResponse({ ok: false, error: '无效的站点域名格式' }, 400);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const resp = await fetch(`https://${cleanHost}/resume-data.json`, {
      signal: controller.signal,
    }).finally(() => clearTimeout(timer));

    if (!resp.ok) {
      return jsonApiResponse(
        { ok: false, error: '该项目尚未保存可回溯的简历配置（可能不是本工具生成的站点）' },
        404
      );
    }

    const parsed = await resp.json();
    return jsonApiResponse({ ok: true, data: parsed });
  } catch (err) {
    if (err instanceof CloudflareApiError) {
      return jsonApiResponse({ ok: false, error: err.message }, err.status);
    }
    return jsonApiResponse(
      { ok: false, error: err instanceof Error ? err.message : '读取已有简历失败' },
      502
    );
  }
};
