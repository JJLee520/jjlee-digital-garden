// 构建期动态 OG 社交分享图生成工具：使用 Satori + Resvg 输出 1200x630 高清 PNG
import fs from 'node:fs';
import path from 'node:path';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { siteConfig } from '../config/site';

// 从 node_modules 读取随仓库锁定的字体，确保 Windows 本地与 Cloudflare Linux 构建机结果完全一致
function loadFont(weight: '400' | '700'): Buffer {
  const fontPath = path.join(
    process.cwd(),
    'node_modules',
    '@fontsource',
    'plus-jakarta-sans',
    'files',
    `plus-jakarta-sans-latin-${weight}-normal.woff`
  );
  return fs.readFileSync(fontPath);
}

// 将非 ASCII 字符替换为安全分隔符，防止 Satori 遇到拉丁字体缺字产生空白
export function toSafeOgText(input: string, fallback: string): string {
  const normalized = input
    .replace(/·/g, ' / ')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return normalized.length >= 3 ? normalized : fallback;
}

export async function renderOgPng(params: {
  title: string;
  eyebrow: string;
  subtitle?: string;
  footerRight?: string;
}): Promise<Uint8Array> {
  const regularFont = loadFont('400');
  const boldFont = loadFont('700');

  const safeTitle = toSafeOgText(params.title, 'JJLee Digital Garden');
  const safeEyebrow = toSafeOgText(params.eyebrow, 'DIGITAL GARDEN');
  const safeSubtitle = toSafeOgText(
    params.subtitle ?? siteConfig.ogSubtitle,
    'AI Builder / Edge Architecture / Digital Garden'
  );
  const safeFooterRight = toSafeOgText(
    params.footerRight ?? siteConfig.handle,
    siteConfig.handle
  );

  const svg = await satori(
    {
      type: 'div',
      props: {
        style: {
          width: '1200px',
          height: '630px',
          display: 'flex',
          flexDirection: 'column',
          padding: '48px 64px',
          backgroundColor: '#060913',
          backgroundImage:
            'radial-gradient(circle at 82% 18%, rgba(56, 189, 248, 0.28), transparent 45%), radial-gradient(circle at 18% 85%, rgba(52, 211, 153, 0.20), transparent 45%)',
          color: '#f8fafc',
          fontFamily: 'Plus Jakarta Sans',
        },
        children: [
          // 顶部标签栏（固定 64px，内容区宽 1072px 防止 Satori 溢出）
          {
            type: 'div',
            props: {
              style: {
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                width: '1072px',
                height: '64px',
                flexShrink: 0,
              },
              children: [
                {
                  type: 'div',
                  props: {
                    style: {
                      display: 'flex',
                      alignItems: 'center',
                      padding: '8px 18px',
                      borderRadius: '999px',
                      backgroundColor: 'rgba(56, 189, 248, 0.12)',
                      border: '1px solid rgba(56, 189, 248, 0.35)',
                      color: '#38bdf8',
                      fontSize: '18px',
                      fontWeight: 700,
                      letterSpacing: '0.06em',
                    },
                    children: safeEyebrow.toUpperCase(),
                  },
                },
                {
                  type: 'div',
                  props: {
                    style: {
                      display: 'flex',
                      color: '#94a3b8',
                      fontSize: '20px',
                      fontWeight: 400,
                    },
                    children: siteConfig.name,
                  },
                },
              ],
            },
          },
          // 中间核心标题区（固定 380px 居中，绝不挤压底部签名）
          {
            type: 'div',
            props: {
              style: {
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                height: '380px',
                flexShrink: 0,
                gap: '16px',
                maxWidth: '1040px',
              },
              children: [
                {
                  type: 'div',
                  props: {
                    style: {
                      display: 'flex',
                      fontSize: safeTitle.length > 42 ? '46px' : '54px',
                      fontWeight: 700,
                      lineHeight: 1.2,
                      letterSpacing: '-0.02em',
                      color: '#f8fafc',
                    },
                    children: safeTitle,
                  },
                },
                {
                  type: 'div',
                  props: {
                    style: {
                      display: 'flex',
                      fontSize: '22px',
                      color: '#94a3b8',
                      fontWeight: 400,
                    },
                    children: safeSubtitle,
                  },
                },
              ],
            },
          },
          // 底部作者与网址签名（固定 90px，内容区宽 1072px）
          {
            type: 'div',
            props: {
              style: {
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                width: '1072px',
                height: '90px',
                flexShrink: 0,
                borderTop: '1px solid rgba(148, 163, 184, 0.22)',
                paddingTop: '20px',
              },
              children: [
                {
                  type: 'div',
                  props: {
                    style: {
                      display: 'flex',
                      alignItems: 'center',
                      gap: '14px',
                    },
                    children: [
                      {
                        type: 'div',
                        props: {
                          style: {
                            width: '40px',
                            height: '40px',
                            borderRadius: '10px',
                            background: 'linear-gradient(135deg, #38bdf8, #34d399)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#060913',
                            fontWeight: 700,
                            fontSize: '17px',
                          },
                          children: siteConfig.name.slice(0, 2).toUpperCase(),
                        },
                      },
                      {
                        type: 'div',
                        props: {
                          style: {
                            display: 'flex',
                            fontSize: '21px',
                            fontWeight: 700,
                            color: '#e2e8f0',
                          },
                          children: `${siteConfig.name} / ${siteConfig.handle}`,
                        },
                      },
                    ],
                  },
                },
                {
                  type: 'div',
                  props: {
                    style: {
                      display: 'flex',
                      fontSize: '19px',
                      color: '#34d399',
                      fontWeight: 700,
                    },
                    children: safeFooterRight,
                  },
                },
              ],
            },
          },
        ],
      },
    } as Parameters<typeof satori>[0],
    {
      width: 1200,
      height: 630,
      fonts: [
        { name: 'Plus Jakarta Sans', data: regularFont, weight: 400, style: 'normal' },
        { name: 'Plus Jakarta Sans', data: boldFont, weight: 700, style: 'normal' },
      ],
    }
  );

  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: 1200 },
  });
  return resvg.render().asPng();
}
