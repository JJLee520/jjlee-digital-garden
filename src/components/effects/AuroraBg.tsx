// React Bits 风格极光背景组件：采用纯 GPU 合成层光晕，兼顾极高颜值与 Lighthouse 满分性能
import type { FC } from 'react';

export const AuroraBg: FC = () => {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      {/* 顶部主极光带 */}
      <div
        className="absolute -top-40 left-1/2 h-[420px] w-[820px] -translate-x-1/2 rounded-full opacity-30 blur-[110px] dark:opacity-35"
        style={{
          background:
            'radial-gradient(circle at 30% 40%, rgba(56, 189, 248, 0.55), rgba(129, 140, 248, 0.32) 45%, rgba(52, 211, 153, 0.25) 80%, transparent)',
        }}
      />
      {/* 右侧次极光点缀 */}
      <div
        className="absolute top-1/3 -right-32 h-[340px] w-[420px] rounded-full opacity-20 blur-[100px] dark:opacity-25"
        style={{
          background:
            'radial-gradient(circle, rgba(52, 211, 153, 0.45), rgba(56, 189, 248, 0.15), transparent 70%)',
        }}
      />
    </div>
  );
};
