// 边缘接口：在第 3 步为已上线的简历项目补绑或更换自定义域名
import {
  bindCustomDomainToResumePages,
  CloudflareApiError,
  jsonApiResponse,
} from '../../../src/server/cfResumeApi';

export const onRequestPost: PagesFunction = async ({ request }) => {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      token?: string;
      accountId?: string;
      projectName?: string;
      pagesDevDomain?: string;
      customDomain?: string;
      zoneRoot?: string;
    };

    if (!body.token || !body.accountId || !body.projectName || !body.customDomain) {
      return jsonApiResponse({ ok: false, error: '缺少绑定域名所需参数' }, 400);
    }

    const pagesDevDomain = body.pagesDevDomain || `${body.projectName}.pages.dev`;
    const result = await bindCustomDomainToResumePages(
      body.token,
      body.accountId,
      body.projectName,
      pagesDevDomain,
      body.customDomain,
      body.zoneRoot
    );

    return jsonApiResponse({ ok: true, data: { domainBinding: result } });
  } catch (err) {
    if (err instanceof CloudflareApiError) {
      return jsonApiResponse({ ok: false, error: err.message }, err.status);
    }
    return jsonApiResponse(
      { ok: false, error: err instanceof Error ? err.message : '绑定域名失败' },
      500
    );
  }
};
