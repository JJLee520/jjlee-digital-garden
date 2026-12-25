// 极光背景组件：依据 siteConfig.theme 动态切换主极光配色，使用纯原生渐变保障极高性能
import type { FC } from 'react';
import { accentThemes, type AccentThemeId } from '../../config/themes';

interface AuroraBgProps {
  accent?: AccentThemeId;
}

export const AuroraBg: FC<AuroraBgProps> = ({ accent = 'cyan' }) => {
  const palette = accentThemes[accent] ?? accentThemes.cyan;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      {/* 顶部主极光带 */}
      <div
        className="absolute -top-44 left-1/2 h-[520px] w-[960px] -translate-x-1/2 opacity-40 dark:opacity-50"
        style={{
          background: `radial-gradient(ellipse 65% 55% at 50% 45%, ${palette.primaryRgba}, ${palette.secondaryRgba} 45%, ${palette.tertiaryRgba} 70%, transparent 100%)`,
        }}
      />
      {/* 右侧次极光点缀 */}
      <div
        className="absolute top-1/3 -right-32 h-[440px] w-[520px] opacity-30 dark:opacity-35"
        style={{
          background: `radial-gradient(circle at center, ${palette.tertiaryRgba}, ${palette.secondaryRgba} 50%, transparent 75%)`,
        }}
      />
    </div>
  );
};
