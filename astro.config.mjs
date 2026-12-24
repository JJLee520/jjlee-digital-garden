// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

// 读取部署环境变量或使用默认的 Cloudflare Pages 地址，确保 Sitemap 与 OG 绝对路径正确
const siteUrl = process.env.SITE_URL || 'https://jjlee-site.pages.dev';

// https://astro.build/config
export default defineConfig({
  site: siteUrl,
  // 纯静态导出 HTML 到 dist/，动态能力由根目录 functions/ 下的 Cloudflare Pages Functions 提供
  output: 'static',
  integrations: [react(), mdx(), sitemap()],
  vite: {
    plugins: [tailwindcss()],
  },
});
