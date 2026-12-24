// 动态静态端点：为首页及每篇博客文章生成 /og/*.png 社交预览图
import type { APIRoute, GetStaticPaths } from 'astro';
import { getCollection } from 'astro:content';
import { renderOgPng } from '../../utils/og';
import { siteConfig } from '../../config/site';

// 将英文 slug 转成可读的标题格式（例如 edge-site -> Edge Site）
function slugToTitle(slug: string): string {
  return slug
    .split(/[-_/]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export const getStaticPaths: GetStaticPaths = async () => {
  const posts = await getCollection('blog', ({ data }) => !data.draft);

  const postPaths = posts.map((post) => ({
    params: { slug: post.id },
    props: {
      title: post.data.ogTitle || slugToTitle(post.id),
      eyebrow: 'ARTICLE · DIGITAL GARDEN',
      footerRight: post.data.pubDate.toISOString().slice(0, 10),
    },
  }));

  return [
    {
      params: { slug: 'home' },
      props: {
        title: `${siteConfig.name} Digital Garden & Edge Lab`,
        eyebrow: 'ZERO-COST EDGE PERSONAL SITE',
        footerRight: 'CLOUDFLARE PAGES + D1',
      },
    },
    ...postPaths,
  ];
};

export const GET: APIRoute = async ({ props }) => {
  const pngBuffer = await renderOgPng({
    title: String(props.title),
    eyebrow: String(props.eyebrow),
    footerRight: String(props.footerRight),
  });

  return new Response(new Uint8Array(pngBuffer), {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
};
