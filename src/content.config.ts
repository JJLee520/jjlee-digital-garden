// Astro 内容集合配置：使用 Zod 对博客文章的 Frontmatter 进行严格类型校验
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const blog = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/blog' }),
  schema: z.object({
    title: z.string().min(2, '文章标题不能为空'),
    // 用于生成纯英文/ASCII 的 OG 社交预览卡片标题，保证在无中文字体的云端构建机上也能稳定出图
    ogTitle: z.string().optional(),
    description: z.string().min(10, '文章摘要至少 10 个字'),
    pubDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    tags: z.array(z.string()).default(['工程实践']),
    draft: z.boolean().default(false),
    featured: z.boolean().default(false),
  }),
});

export const collections = { blog };
