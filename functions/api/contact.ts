// Cloudflare Pages Function：安全联系表单接口
// 内置蜜罐防机器人校验，并将访客留言持久化到 D1 数据库

interface Env {
  DB?: D1Database;
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

// 简易邮箱格式验证
function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 160;
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  let payload: {
    name?: unknown;
    email?: unknown;
    message?: unknown;
    website?: unknown; // 蜜罐隐藏字段，正常用户不会填写
  };

  try {
    payload = await request.json();
  } catch {
    return jsonResponse({ error: '请求格式错误，请使用 JSON 提交' }, 400);
  }

  // 若蜜罐字段非空，静默返回成功以迷惑自动化爬虫
  if (typeof payload.website === 'string' && payload.website.trim().length > 0) {
    return jsonResponse({ ok: true, message: '留言已收到' });
  }

  const name = typeof payload.name === 'string' ? payload.name.trim() : '';
  const email = typeof payload.email === 'string' ? payload.email.trim() : '';
  const message = typeof payload.message === 'string' ? payload.message.trim() : '';

  if (name.length < 1 || name.length > 80) {
    return jsonResponse({ error: '请填写 1~80 字以内的称呼' }, 400);
  }
  if (!isValidEmail(email)) {
    return jsonResponse({ error: '请填写有效的联系邮箱' }, 400);
  }
  if (message.length < 5 || message.length > 2000) {
    return jsonResponse({ error: '留言内容需在 5~2000 字之间' }, 400);
  }

  // 未绑定 D1 时友好告知为本地/演示状态
  if (!env.DB) {
    return jsonResponse({
      ok: true,
      mode: 'fallback',
      message: '当前处于演示模式（尚未绑定 Cloudflare D1 数据库），提交校验已通过。',
    });
  }

  try {
    await env.DB.prepare(
      'INSERT INTO contact_messages (name, email, message) VALUES (?1, ?2, ?3)'
    )
      .bind(name, email, message)
      .run();

    return jsonResponse({
      ok: true,
      mode: 'd1',
      message: '留言已安全送达边缘数据库，我会尽快通过邮件回复你。',
    });
  } catch (error) {
    console.error('保存留言失败:', error);
    return jsonResponse({ error: '保存留言失败，请稍后重试' }, 500);
  }
};
