// Cloudflare Pages Function：通过公开接口拉取 X (Twitter) 个人资料与指定推文/长文详情
// 无需官方高价 API Key，纯边缘节点直连获取

import type { XProfileData, XTweetCard } from '../../src/utils/xSiteTemplate';

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

// 从用户输入中提取规范的 X 用户名（支持 @handle、handle 或完整 x.com URL）
function parseHandle(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  let s = raw.trim();
  s = s.replace(/^https?:\/\/(www\.)?(x\.com|twitter\.com)\//i, '');
  s = s.split(/[/?#]/)[0] ?? '';
  s = s.replace(/^@+/, '');
  if (!/^[a-zA-Z0-9_]{1,30}$/.test(s)) return null;
  return s;
}

// 从推文链接中提取用户与推文 ID
function parseTweetRef(rawUrl: string): { user: string; id: string } | null {
  const match = rawUrl
    .trim()
    .match(/(?:x\.com|twitter\.com)\/([a-zA-Z0-9_]+)\/(?:status|article)\/(\d+)/i);
  if (!match) return null;
  return { user: match[1], id: match[2] };
}

interface FxUserResponse {
  code?: number;
  user?: {
    screen_name?: string;
    name?: string;
    description?: string;
    location?: string;
    avatar_url?: string;
    banner_url?: string;
    followers?: number;
    following?: number;
    tweets?: number;
    url?: string;
    website?: { url?: string; display_url?: string };
    verification?: { verified?: boolean };
  };
}

interface FxTweetResponse {
  code?: number;
  tweet?: {
    id?: string;
    url?: string;
    text?: string;
    created_at?: string;
    likes?: number;
    retweets?: number;
    bookmarks?: number;
    views?: number;
    author?: { name?: string; screen_name?: string };
    article?: { title?: string; preview_text?: string };
    media?: { photos?: Array<{ url?: string }> };
  };
}

export const onRequestPost: PagesFunction = async ({ request }) => {
  let body: { handle?: unknown; tweetUrls?: unknown };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: '请求体必须为 JSON' }, 400);
  }

  const handle = parseHandle(body.handle);
  if (!handle) {
    return jsonResponse({ error: '请输入有效的 X (Twitter) 用户名，例如 GaryLee1314' }, 400);
  }

  // 1. 拉取用户个人主页资料
  let profile: XProfileData;
  try {
    const userRes = await fetch(`https://api.fxtwitter.com/${encodeURIComponent(handle)}`, {
      headers: { 'User-Agent': 'EdgeSiteBuilder/1.0' },
    });
    if (!userRes.ok) {
      return jsonResponse({ error: `未找到用户 @${handle}（HTTP ${userRes.status}）` }, 404);
    }
    const fx = (await userRes.json()) as FxUserResponse;
    if (!fx.user?.screen_name) {
      return jsonResponse({ error: `无法读取 @${handle} 的公开资料` }, 404);
    }
    const u = fx.user;
    profile = {
      screenName: u.screen_name ?? handle,
      name: u.name || u.screen_name || handle,
      description: u.description || '',
      location: u.location || '',
      // 将默认小头像替换为 400x400 高清图
      avatarUrl: (u.avatar_url || '').replace('_normal.', '_400x400.'),
      bannerUrl: u.banner_url || '',
      followers: Number(u.followers || 0),
      following: Number(u.following || 0),
      tweets: Number(u.tweets || 0),
      websiteUrl: u.website?.url || '',
      websiteDisplay: u.website?.display_url || '',
      verified: Boolean(u.verification?.verified),
      profileUrl: u.url || `https://x.com/${u.screen_name ?? handle}`,
    };
  } catch (err) {
    console.error('拉取 X 资料异常:', err);
    return jsonResponse({ error: '拉取 X 公开资料失败，请稍后重试' }, 502);
  }

  // 2. 并行拉取用户指定展示的代表推文 / X Article 链接（最多 6 条）
  const rawUrls = Array.isArray(body.tweetUrls)
    ? body.tweetUrls.filter((u): u is string => typeof u === 'string').slice(0, 6)
    : [];

  const refs = rawUrls.map(parseTweetRef).filter((r): r is { user: string; id: string } => r !== null);
  const tweets: XTweetCard[] = [];

  if (refs.length > 0) {
    const settled = await Promise.allSettled(
      refs.map(async (ref) => {
        const res = await fetch(
          `https://api.fxtwitter.com/${encodeURIComponent(ref.user)}/status/${ref.id}`,
          { headers: { 'User-Agent': 'EdgeSiteBuilder/1.0' } }
        );
        if (!res.ok) return null;
        const data = (await res.json()) as FxTweetResponse;
        const t = data.tweet;
        if (!t?.id) return null;
        const isArticle = Boolean(t.article?.title);
        const bodyText = isArticle
          ? t.article?.preview_text || t.text || ''
          : t.text || '';
        return {
          id: t.id,
          url: t.url || `https://x.com/${ref.user}/status/${t.id}`,
          authorName: t.author?.name || profile.name,
          authorHandle: t.author?.screen_name || ref.user,
          text: bodyText.slice(0, 280),
          articleTitle: t.article?.title,
          isArticle,
          mediaUrl: t.media?.photos?.[0]?.url,
          createdAt: t.created_at || '',
          likes: Number(t.likes || 0),
          retweets: Number(t.retweets || 0),
          bookmarks: Number(t.bookmarks || 0),
          views: Number(t.views || 0),
        } satisfies XTweetCard;
      })
    );

    for (const item of settled) {
      if (item.status === 'fulfilled' && item.value) {
        tweets.push(item.value);
      }
    }
  }

  return jsonResponse({ ok: true, profile, tweets });
};
