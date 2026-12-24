// 文章与页面边缘交互统计组件：自动上报浏览量，并支持点赞写入 Cloudflare D1
import { useEffect, useState, type FC } from 'react';
import { Eye, Heart } from 'lucide-react';

interface ArticleInteractionProps {
  slug: string;
  compact?: boolean;
}

export const ArticleInteraction: FC<ArticleInteractionProps> = ({
  slug,
  compact = false,
}) => {
  const [views, setViews] = useState<number | null>(null);
  const [likes, setLikes] = useState<number>(0);
  const [liked, setLiked] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const likedKey = `liked:${slug}`;
    try {
      setLiked(localStorage.getItem(likedKey) === '1');
    } catch {
      // 忽略存储限制
    }

    let cancelled = false;

    const recordView = async () => {
      try {
        const res = await fetch('/api/stats', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ slug, action: 'view' }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as { views?: number; likes?: number };
        if (!cancelled) {
          setViews(typeof data.views === 'number' ? data.views : 1);
          setLikes(typeof data.likes === 'number' ? data.likes : 0);
        }
      } catch {
        // 在纯本地 astro dev 模式下（无 Pages Functions 运行时），静默保持降级展示
        if (!cancelled) {
          setViews(1);
        }
      }
    };

    recordView();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const handleLike = async () => {
    if (liked || submitting) return;
    setSubmitting(true);
    setLiked(true);
    setLikes((prev) => prev + 1);

    try {
      localStorage.setItem(`liked:${slug}`, '1');
    } catch {
      // 忽略存储限制
    }

    try {
      const res = await fetch('/api/stats', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug, action: 'like' }),
      });
      if (res.ok) {
        const data = (await res.json()) as { likes?: number };
        if (typeof data.likes === 'number') {
          setLikes(data.likes);
        }
      }
    } catch {
      // 本地开发模式下保留乐观更新结果
    } finally {
      setSubmitting(false);
    }
  };

  if (compact) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
        <Eye className="h-3.5 w-3.5 text-sky-400" />
        <span>全站边缘访问：{views === null ? '...' : views}</span>
      </span>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-4 backdrop-blur-md">
      <div className="flex items-center gap-4 text-sm text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-1.5">
          <Eye className="h-4 w-4 text-sky-400" />
          <span>阅读 {views === null ? '—' : views}</span>
        </span>
        <span className="text-[var(--border-strong)]">|</span>
        <span className="text-xs text-[var(--text-muted)]">
          数据由 Cloudflare Pages Functions + D1 边缘实时记录
        </span>
      </div>

      <button
        type="button"
        onClick={handleLike}
        disabled={liked || submitting}
        className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition ${
          liked
            ? 'cursor-default border border-rose-500/30 bg-rose-500/15 text-rose-400'
            : 'border border-[var(--border-subtle)] bg-[var(--bg-surface-strong)] text-[var(--text-primary)] hover:border-rose-400/50 hover:text-rose-400'
        }`}
      >
        <Heart className={`h-4 w-4 ${liked ? 'fill-rose-400 text-rose-400' : ''}`} />
        <span>{liked ? '已赞' : '觉得不错'} · {likes}</span>
      </button>
    </div>
  );
};
