// React Bits 灵感桌面端准星跟随光标：仅在支持鼠标的桌面设备且未开启“减弱动态效果”时生效
import { useEffect, useRef, useState, type FC } from 'react';

export const TargetCursor: FC = () => {
  const ringRef = useRef<HTMLDivElement>(null);
  const [enabled, setEnabled] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // 手机与触屏设备直接跳过，保证零性能浪费
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!finePointer || reducedMotion) return;

    setEnabled(true);

    const handleMove = (event: MouseEvent) => {
      setVisible(true);
      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${event.clientX}px, ${event.clientY}px, 0)`;
      }
      const target = event.target as HTMLElement | null;
      const interactive = Boolean(target?.closest('a, button, input, textarea, [data-cursor="target"]'));
      setHovered(interactive);
    };

    const handleLeave = () => setVisible(false);

    window.addEventListener('mousemove', handleMove, { passive: true });
    document.addEventListener('mouseleave', handleLeave);

    return () => {
      window.removeEventListener('mousemove', handleMove);
      document.removeEventListener('mouseleave', handleLeave);
    };
  }, []);

  if (!enabled) return null;

  return (
    <div
      ref={ringRef}
      aria-hidden="true"
      className={`pointer-events-none fixed top-0 left-0 z-50 -ml-4 -mt-4 h-8 w-8 rounded-full border transition-all duration-150 ease-out ${
        visible ? 'opacity-100' : 'opacity-0'
      } ${
        hovered
          ? 'scale-125 border-sky-400 bg-sky-400/10'
          : 'scale-90 border-sky-400/40 bg-transparent'
      }`}
    />
  );
};
