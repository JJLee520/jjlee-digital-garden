// 2026 GEO 标准文件：自动生成 /llms.txt，供 AI 搜索引擎与大模型阅读站点结构与文章索引
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { siteConfig } from '../config/site';

export const GET: APIRoute = async ({ site }) => {
  const baseUrl = (site?.toString() ?? 'https://garden.aaabbcc123.ccwu.cc').replace(/\/$/, '');
  const posts = (await getCollection('blog', ({ data }) => !data.draft)).sort(
    (a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf()
  );

  const lines: string[] = [
    `# ${siteConfig.name}`,
    '',
    `> ${siteConfig.description}`,
    '',
    '## 核心页面',
    `- [首页](${baseUrl}/): 个人简介、边缘架构亮点与精选内容入口`,
    `- [关于我](${baseUrl}/about): 个人经历、技术栈与时间线`,
    `- [项目作品集](${baseUrl}/projects): 开源项目与实验作品`,
    `- [Now 近况](${baseUrl}/now): 当前正在专注的方向`,
    `- [Uses 工具清单](${baseUrl}/uses): 常用云基建与开发工具`,
    `- [极光简历工作台](${baseUrl}/resume): 三步极简向导，一键生成并部署线上个人简历到 Cloudflare Pages`,
    `- [联系我](${baseUrl}/contact): 边缘安全联系表单`,
    `- [RSS 订阅](${baseUrl}/rss.xml): 全部文章更新流`,
    '',
    '## 精选文章',
    ...posts.map(
      (post) =>
        `- [${post.data.title}](${baseUrl}/blog/${post.id}/): ${post.data.description} (${post.data.pubDate.toISOString().slice(0, 10)})`
    ),
    '',
  ];

  return new Response(lines.join('\n'), {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
};
