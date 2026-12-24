// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

// 读取部署环境变量或使用绑定的自定义域名，确保 Sitemap 与 OG 绝对路径正确
const siteUrl = process.env.SITE_URL || 'https://garden.aaabbcc123.ccwu.cc';

// https://astro.build/config
export default defineConfig({
  site: siteUrl,
  // 纯静态导出 HTML 到 dist/，动态能力由根目录 functions/ 下的 Cloudflare Pages Functions 提供
  output: 'static',
  build: {
    // 直接内联样式表，消除首屏 CSS 渲染阻塞请求，提升 FCP 与 LCP
    inlineStylesheets: 'always',
  },
  integrations: [react(), mdx(), sitemap()],
  vite: {
    plugins: [tailwindcss()],
  },
});
