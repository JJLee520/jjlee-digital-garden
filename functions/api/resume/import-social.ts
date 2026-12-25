// 边缘接口：一键从 X (Twitter) 与/或 GitHub 拉取公开个人简介、头像及代表开源项目填入简历

import type { ResumeProject } from '../../../src/utils/resumeTemplate';

function jsonRes(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

function cleanUserHandle(raw: unknown, platform: 'x' | 'github'): string {
  if (typeof raw !== 'string') return '';
  let s = raw.trim();
  if (platform === 'x') {
    s = s.replace(/^https?:\/\/(www\.)?(x\.com|twitter\.com)\//i, '');
  } else {
    s = s.replace(/^https?:\/\/(www\.)?github\.com\//i, '');
  }
  s = s.split(/[/?#]/)[0] ?? '';
  s = s.replace(/^@+/, '');
  return /^[a-zA-Z0-9_-]{1,39}$/.test(s) ? s : '';
}

export const onRequestPost: PagesFunction = async ({ request }) => {
  const body = (await request.json().catch(() => ({}))) as {
    xHandle?: string;
    githubHandle?: string;
  };

  const xUser = cleanUserHandle(body.xHandle, 'x');
  const ghUser = cleanUserHandle(body.githubHandle, 'github');

  if (!xUser && !ghUser) {
    return jsonRes({ ok: false, error: '请至少填写一个有效的 X 用户名或 GitHub 用户名' }, 400);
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

  // 并行请求 X 与 GitHub 公开接口
  const [xRes, ghUserRes, ghReposRes] = await Promise.all([
    xUser
      ? fetch(`https://api.fxtwitter.com/${encodeURIComponent(xUser)}`, {
          headers: { 'User-Agent': 'ResumeHarbor/1.0' },
        })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null)
      : Promise.resolve(null),
    ghUser
      ? fetch(`https://api.github.com/users/${encodeURIComponent(ghUser)}`, {
          headers: {
            'User-Agent': 'ResumeHarbor/1.0',
            Accept: 'application/vnd.github+json',
          },
        })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null)
      : Promise.resolve(null),
    ghUser
      ? fetch(
          `https://api.github.com/users/${encodeURIComponent(ghUser)}/repos?sort=stars&per_page=4&type=owner`,
          {
            headers: {
              'User-Agent': 'ResumeHarbor/1.0',
              Accept: 'application/vnd.github+json',
            },
          }
        )
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null)
      : Promise.resolve(null),
  ]);

  const xData = xRes as {
    user?: {
      screen_name?: string;
      name?: string;
      description?: string;
      location?: string;
      avatar_url?: string;
      website?: { url?: string };
    };
  } | null;

  if (xData?.user) {
    name = xData.user.name || xData.user.screen_name || name;
    location = xData.user.location || location;
    summary = xData.user.description || summary;
    avatarUrl = (xData.user.avatar_url || '').replace('_normal.', '_400x400.');
    website = xData.user.website?.url || website;
    xHandle = xData.user.screen_name || xHandle;
  }

  const ghData = ghUserRes as {
    name?: string;
    login?: string;
    bio?: string;
    location?: string;
    avatar_url?: string;
    blog?: string;
    email?: string;
    twitter_username?: string;
    html_url?: string;
  } | null;

  if (ghData?.login) {
    if (!name) name = ghData.name || ghData.login;
    if (!location && ghData.location) location = ghData.location;
    if (!summary && ghData.bio) summary = ghData.bio;
    if (!avatarUrl && ghData.avatar_url) avatarUrl = ghData.avatar_url;
    if (!website && ghData.blog) website = ghData.blog;
    if (ghData.email) email = ghData.email;
    if (!xHandle && ghData.twitter_username) xHandle = ghData.twitter_username;
    github = ghData.html_url || github;
  }

  if (Array.isArray(ghReposRes)) {
    for (const repo of ghReposRes as Array<{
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
    // 若 GitHub API 遇匿名限流，自动用 github.com 公开页面 Meta 兜底解析名字、简介与头像
    try {
      const htmlResp = await fetch(`https://github.com/${encodeURIComponent(ghUser)}`, {
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; ResumeHarbor/1.0)' },
      });
      if (htmlResp.ok) {
        const html = await htmlResp.text();
        const ogTitle = html.match(/<meta property="og:title" content="([^"]+)"/i)?.[1] || '';
        const ogDesc = html.match(/<meta property="og:description" content="([^"]+)"/i)?.[1] || '';
        const ogImg = html.match(/<meta property="og:image" content="([^"]+)"/i)?.[1] || '';
        if (ogTitle) name = ogTitle.replace(/\s*\([^)]+\).*$/, '').trim() || ghUser;
        if (ogDesc && !summary) summary = ogDesc.trim();
        if (ogImg && !avatarUrl) avatarUrl = ogImg.trim();
      }
    } catch {
      // 忽略兜底解析异常
    }
  }

  if (!name) {
    return jsonRes(
      { ok: false, error: '未能从 X 或 GitHub 读取到公开信息，请检查用户名是否正确' },
      404
    );
  }

  return jsonRes({
    ok: true,
    data: {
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
    },
  });
};
