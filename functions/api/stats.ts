// Cloudflare Pages Function：边缘阅读量与点赞统计接口
// 绑定变量 env.DB 为 Cloudflare D1 数据库实例

interface Env {
  DB?: D1Database;
}

interface StatsRow {
  views: number;
  likes: number;
}

// 统一返回 JSON 响应头，避免缓存污染实时统计数据
function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

// 校验并清洗 slug 参数，防止超长或非法字符写入数据库
function normalizeSlug(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().slice(0, 120);
  if (!cleaned || !/^[a-zA-Z0-9/_-]+$/.test(cleaned)) {
    return null;
  }
  return cleaned;
}

// GET /api/stats?slug=home
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const url = new URL(request.url);
  const slug = normalizeSlug(url.searchParams.get('slug') ?? 'home');
  if (!slug) {
    return jsonResponse({ error: '无效的页面标识' }, 400);
  }

  // 若未绑定 D1 数据库，优雅降级为演示模式，避免前端报错
  if (!env.DB) {
    return jsonResponse({ slug, views: 1, likes: 0, mode: 'fallback' });
  }

  try {
    const row = await env.DB.prepare(
      'SELECT views, likes FROM page_stats WHERE slug = ?1'
    )
      .bind(slug)
      .first<StatsRow>();

    return jsonResponse({
      slug,
      views: row?.views ?? 0,
      likes: row?.likes ?? 0,
      mode: 'd1',
    });
  } catch (error) {
    console.error('查询统计数据失败:', error);
    return jsonResponse({ slug, views: 0, likes: 0, mode: 'error-fallback' });
  }
};

// POST /api/stats  Body: { slug: string, action: 'view' | 'like' }
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  let body: { slug?: unknown; action?: unknown };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: '请求体必须为合法 JSON' }, 400);
  }

  const slug = normalizeSlug(body.slug ?? 'home');
  const action = body.action === 'like' ? 'like' : body.action === 'view' ? 'view' : null;

  if (!slug || !action) {
    return jsonResponse({ error: '参数 slug 或 action 无效' }, 400);
  }

  if (!env.DB) {
    return jsonResponse({
      slug,
      views: action === 'view' ? 1 : 0,
      likes: action === 'like' ? 1 : 0,
      mode: 'fallback',
    });
  }

  try {
    // 使用原子化 UPSERT 更新计数，避免高并发写入丢失
    const sql =
      action === 'like'
        ? `INSERT INTO page_stats (slug, views, likes, updated_at)
           VALUES (?1, 0, 1, datetime('now'))
           ON CONFLICT(slug) DO UPDATE SET
             likes = likes + 1,
             updated_at = datetime('now')
           RETURNING views, likes`
        : `INSERT INTO page_stats (slug, views, likes, updated_at)
           VALUES (?1, 1, 0, datetime('now'))
           ON CONFLICT(slug) DO UPDATE SET
             views = views + 1,
             updated_at = datetime('now')
           RETURNING views, likes`;

    const row = await env.DB.prepare(sql).bind(slug).first<StatsRow>();

    return jsonResponse({
      slug,
      views: row?.views ?? 1,
      likes: row?.likes ?? (action === 'like' ? 1 : 0),
      mode: 'd1',
    });
  } catch (error) {
    console.error('更新统计数据失败:', error);
    return jsonResponse({ error: '边缘数据库写入失败，请确认已初始化表结构' }, 500);
  }
};
