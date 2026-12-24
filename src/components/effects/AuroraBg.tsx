// 极光背景组件：直接利用原生多层径向渐变绘制柔和极光，无需高成本 CSS blur() 滤镜，兼顾颜值与移动端性能
import type { FC } from 'react';

export const AuroraBg: FC = () => {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      {/* 顶部主极光带 */}
      <div
        className="absolute -top-44 left-1/2 h-[520px] w-[960px] -translate-x-1/2 opacity-40 dark:opacity-50"
        style={{
          background:
            'radial-gradient(ellipse 65% 55% at 50% 45%, rgba(56, 189, 248, 0.34), rgba(129, 140, 248, 0.16) 45%, rgba(52, 211, 153, 0.12) 70%, transparent 100%)',
        }}
      />
      {/* 右侧次极光点缀 */}
      <div
        className="absolute top-1/3 -right-32 h-[440px] w-[520px] opacity-30 dark:opacity-35"
        style={{
          background:
            'radial-gradient(circle at center, rgba(52, 211, 153, 0.25), rgba(56, 189, 248, 0.08) 50%, transparent 75%)',
        }}
      />
    </div>
  );
};
