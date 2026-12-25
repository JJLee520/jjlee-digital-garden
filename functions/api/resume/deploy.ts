// 边缘接口：编排一键生成并部署线上个人简历至 Cloudflare Pages（含可选绑定自定义域名）
import {
  bindCustomDomainToResumePages,
  CloudflareApiError,
  deployResumePagesProject,
  generateResumeProjectName,
  inspectResumeToken,
  type BindDomainResult,
} from '../../../src/server/cfResumeApi';
import type { ResumeData } from '../../../src/utils/resumeTemplate';

function jsonRes(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

export interface DeployStepLog {
  step: string;
  status: 'done' | 'warn';
  detail: string;
}

export const onRequestPost: PagesFunction = async ({ request }) => {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      token?: string;
      accountId?: string;
      projectName?: string;
      customDomain?: string;
      zoneRoot?: string;
      resumeData?: ResumeData;
    };

    if (!body.resumeData?.name?.trim()) {
      return jsonRes({ ok: false, error: '请填写简历姓名后再部署' }, 400);
    }

    const token = (body.token || '').trim();
    const steps: DeployStepLog[] = [];

    // 1. 获取 Account ID
    let accountId = (body.accountId || '').trim();
    let accountName = 'Cloudflare Account';
    const verified = await inspectResumeToken(token);
    if (!accountId) {
      accountId = verified.accounts[0].id;
      accountName = verified.accounts[0].name;
    } else {
      const matched = verified.accounts.find((a) => a.id === accountId);
      if (matched) accountName = matched.name;
    }
    steps.push({
      step: '校验授权账户',
      status: 'done',
      detail: `已确认账号 ${accountName}`,
    });

    // 2. 规范化项目名称
    const rawProject = (body.projectName || '').trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
    const projectName = rawProject.length >= 2 ? rawProject : generateResumeProjectName(body.resumeData.name);

    const cleanCustomDomain = (body.customDomain || '')
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .split('/')[0];

    const siteUrlForMeta = cleanCustomDomain
      ? `https://${cleanCustomDomain}`
      : `https://${projectName}.pages.dev`;

    // 3. Direct Upload 部署简历静态资源
    const deployed = await deployResumePagesProject({
      token,
      accountId,
      projectName,
      resumeData: body.resumeData,
      siteUrlForMeta,
    });
    steps.push({
      step: '上传简历页面资产',
      status: 'done',
      detail: `已发布至 ${deployed.pagesDevDomain}`,
    });

    // 4. 可选：绑定自定义域名并配置 CNAME
    let domainBinding: BindDomainResult | null = null;
    if (cleanCustomDomain) {
      try {
        domainBinding = await bindCustomDomainToResumePages(
          token,
          accountId,
          deployed.projectName,
          deployed.pagesDevDomain,
          cleanCustomDomain,
          body.zoneRoot
        );
        steps.push({
          step: '绑定自定义域名',
          status: domainBinding.bound ? 'done' : 'warn',
          detail: domainBinding.message,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : '自定义域名绑定失败';
        domainBinding = {
          bound: false,
          status: 'error',
          hostname: cleanCustomDomain,
          zoneName: body.zoneRoot || '',
          zoneId: '',
          cnameTarget: deployed.pagesDevDomain,
          message: msg,
        };
        steps.push({
          step: '绑定自定义域名',
          status: 'warn',
          detail: msg,
        });
      }
    }

    const activeHost =
      domainBinding?.bound && domainBinding.hostname
        ? domainBinding.hostname
        : deployed.pagesDevDomain;

    return jsonRes({
      ok: true,
      data: {
        accountId,
        accountName,
        projectName: deployed.projectName,
        pagesDevDomain: deployed.pagesDevDomain,
        deploymentId: deployed.deploymentId,
        createdOn: deployed.createdOn,
        activeHost,
        siteUrl: `https://${activeHost}`,
        resumeName: body.resumeData.name,
        resumeTitle: body.resumeData.title,
        resumeTheme: body.resumeData.theme,
        domainBinding,
        steps,
      },
    });
  } catch (err) {
    if (err instanceof CloudflareApiError) {
      return jsonRes({ ok: false, error: err.message }, err.status);
    }
    return jsonRes(
      { ok: false, error: err instanceof Error ? err.message : '部署过程中发生异常' },
      500
    );
  }
};
