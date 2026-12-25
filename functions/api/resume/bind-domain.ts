// 边缘接口：在第 3 步为已上线的简历项目补绑或更换自定义域名
import {
  bindCustomDomainToResumePages,
  CloudflareApiError,
} from '../../../src/server/cfResumeApi';

function jsonRes(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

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
      return jsonRes({ ok: false, error: '缺少绑定域名所需参数' }, 400);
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

    return jsonRes({ ok: true, data: { domainBinding: result } });
  } catch (err) {
    if (err instanceof CloudflareApiError) {
      return jsonRes({ ok: false, error: err.message }, err.status);
    }
    return jsonRes(
      { ok: false, error: err instanceof Error ? err.message : '绑定域名失败' },
      500
    );
  }
};
