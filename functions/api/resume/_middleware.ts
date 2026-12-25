// Cloudflare Pages Functions 中间件：统一收敛 /api/resume/* 的安全响应头、同源保护与请求体上限

const MAX_BODY_BYTES = 512 * 1024;

function isAllowedOrigin(origin: string, requestUrl: string): boolean {
  try {
    const reqOrigin = new URL(requestUrl).origin;
    if (origin === reqOrigin) return true;
    const parsed = new URL(origin);
    return parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost';
  } catch {
    return false;
  }
}

export const onRequest: PagesFunction = async ({ request, next }) => {
  const origin = request.headers.get('Origin');
  if (origin && !isAllowedOrigin(origin, request.url)) {
    return new Response(JSON.stringify({ ok: false, error: '拒绝跨站非法来源请求' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }

  const contentLength = Number(request.headers.get('Content-Length') || 0);
  if (contentLength > MAX_BODY_BYTES) {
    return new Response(JSON.stringify({ ok: false, error: '请求数据过大，请压缩头像后再提交' }), {
      status: 413,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }

  const response = await next();
  const secured = new Response(response.body, response);
  secured.headers.set('X-Content-Type-Options', 'nosniff');
  secured.headers.set('Referrer-Policy', 'no-referrer');
  secured.headers.set('Cache-Control', 'no-store');
  return secured;
};
