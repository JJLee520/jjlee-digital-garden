// 边缘接口：校验 Cloudflare API Token 并返回账号、可用域名列表及已有 Pages 项目
import { CloudflareApiError, inspectResumeToken, jsonApiResponse } from '../../../src/server/cfResumeApi';

export const onRequestPost: PagesFunction = async ({ request }) => {
  try {
    const body = (await request.json().catch(() => ({}))) as { token?: string };
    const result = await inspectResumeToken(body.token || '');
    return jsonApiResponse({ ok: true, data: result });
  } catch (err) {
    if (err instanceof CloudflareApiError) {
      return jsonApiResponse({ ok: false, error: err.message }, err.status);
    }
    return jsonApiResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Token 验证异常' },
      500
    );
  }
};
