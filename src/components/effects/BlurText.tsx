// React Bits 灵感文字渐清动效：首屏核心标题逐步消除模糊并轻量上浮，尊重系统减弱动效设置
import { useEffect, useState, type FC } from 'react';

interface BlurTextProps {
  text: string;
  className?: string;
}

export const BlurText: FC<BlurTextProps> = ({ text, className = '' }) => {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    // 使用一帧延迟确保浏览器能捕捉到从初始状态到清晰状态的过渡
    const frame = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <span
      className={`inline-block transition-all duration-700 ease-out ${
        mounted ? 'translate-y-0 opacity-100 blur-0' : 'translate-y-2 opacity-80 blur-[3px]'
      } ${className}`}
    >
      {text}
    </span>
  );
};
