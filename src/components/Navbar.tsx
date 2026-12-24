// React Bits 风格悬浮胶囊导航栏：支持桌面端高光激活态、明暗主题切换与手机端展开菜单
import { useEffect, useState, type FC } from 'react';
import { Menu, Moon, Sun, X } from 'lucide-react';
import type { NavItem } from '../config/site';

interface NavbarProps {
  brandName: string;
  items: readonly NavItem[];
  currentPath: string;
}

export const Navbar: FC<NavbarProps> = ({ brandName, items, currentPath }) => {
  const [isDark, setIsDark] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setIsDark(document.documentElement.classList.contains('dark'));
  }, []);

  // 切换明暗主题并持久化到本地存储
  const toggleTheme = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    document.documentElement.classList.toggle('dark', nextDark);
    try {
      localStorage.setItem('theme', nextDark ? 'dark' : 'light');
    } catch {
      // 忽略无痕模式等存储异常
    }
  };

  // 判断导航链接是否处于激活状态
  const isActive = (href: string) => {
    if (href === '/') return currentPath === '/';
    return currentPath === href || currentPath.startsWith(`${href}/`);
  };

  return (
    <header className="sticky top-4 z-40 mx-auto w-full max-w-5xl px-4">
      <nav
        aria-label="主导航"
        className="flex items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 shadow-sm backdrop-blur-xl"
      >
        {/* 左侧站点品牌入口 */}
        <a
          href="/"
          className="flex items-center gap-2.5 text-sm font-bold tracking-tight text-[var(--text-primary)]"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-sky-400 via-indigo-400 to-emerald-400 text-xs font-extrabold text-slate-950 shadow-sm">
            {brandName.slice(0, 2).toUpperCase()}
          </span>
          <span>{brandName}</span>
        </a>

        {/* 桌面端胶囊导航菜单 */}
        <ul className="hidden items-center gap-1 md:flex">
          {items.map((item) => {
            const active = isActive(item.href);
            return (
              <li key={item.href}>
                <a
                  href={item.href}
                  className={`rounded-xl px-3.5 py-1.5 text-sm font-medium transition-all ${
                    active
                      ? 'bg-sky-500/15 text-sky-400 ring-1 ring-sky-400/30'
                      : 'text-[var(--text-secondary)] hover:bg-slate-500/10 hover:text-[var(--text-primary)]'
                  }`}
                >
                  {item.label}
                </a>
              </li>
            );
          })}
        </ul>

        {/* 右侧主题切换与移动端菜单按钮 */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? '切换到浅色模式' : '切换到深色模式'}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] text-[var(--text-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? '关闭菜单' : '打开菜单'}
            aria-expanded={mobileOpen}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] text-[var(--text-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] md:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </nav>

      {/* 移动端下拉菜单面板 */}
      {mobileOpen && (
        <div className="mt-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-strong)] p-3 shadow-xl backdrop-blur-xl md:hidden">
          <ul className="grid grid-cols-2 gap-1.5">
            {items.map((item) => {
              const active = isActive(item.href);
              return (
                <li key={item.href}>
                  <a
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`block rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                      active
                        ? 'bg-sky-500/15 text-sky-400'
                        : 'text-[var(--text-secondary)] hover:bg-slate-500/10 hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {item.label}
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </header>
  );
};
