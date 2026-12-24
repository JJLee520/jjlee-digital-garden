// 动态生成 robots.txt，确保 Sitemap 字段为符合规范的完整绝对 URL
import type { APIRoute } from 'astro';

export const GET: APIRoute = async ({ site }) => {
  const baseUrl = (site?.toString() ?? 'https://garden.aaabbcc123.ccwu.cc').replace(/\/$/, '');
  const content = [
    'User-agent: *',
    'Allow: /',
    '',
    `# llms.txt: ${baseUrl}/llms.txt`,
    `Sitemap: ${baseUrl}/sitemap-index.xml`,
    '',
  ].join('\n');

  return new Response(content, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
};
