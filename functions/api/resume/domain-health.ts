// 边缘接口：轮询检测新绑定简历域名的 SSL 签发激活状态
import {
  CloudflareApiError,
  diagnoseResumeDomainHealth,
  jsonApiResponse,
} from '../../../src/server/cfResumeApi';

export const onRequestPost: PagesFunction = async ({ request }) => {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      host?: string;
      token?: string;
      accountId?: string;
      projectName?: string;
      retryValidation?: boolean;
    };

    if (!body.host?.trim()) {
      return jsonApiResponse({ ok: false, error: '缺少待检测域名 host' }, 400);
    }

    const report = await diagnoseResumeDomainHealth({
      host: body.host,
      rawToken: body.token,
      accountId: body.accountId,
      projectName: body.projectName,
      retryValidation: Boolean(body.retryValidation),
    });

    return jsonApiResponse({ ok: true, data: report });
  } catch (err) {
    if (err instanceof CloudflareApiError) {
      return jsonApiResponse({ ok: false, error: err.message }, err.status);
    }
    return jsonApiResponse(
      { ok: false, error: err instanceof Error ? err.message : '检测域名状态失败' },
      500
    );
  }
};
