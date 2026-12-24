// 边缘联系表单组件：提交留言到 /api/contact（Cloudflare Pages Functions + D1）
import { useState, type FC, type SyntheticEvent } from 'react';
import { CheckCircle2, Send } from 'lucide-react';

export const ContactForm: FC = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  // 蜜罐字段，隐藏在界面之外，防自动化机器人灌水
  const [website, setWebsite] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [feedback, setFeedback] = useState('');

  const handleSubmit = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatus('loading');
    setFeedback('');

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, message, website }),
      });

      const data = (await res.json()) as { ok?: boolean; message?: string; error?: string };
      if (!res.ok) {
        setStatus('error');
        setFeedback(data.error || '发送失败，请检查输入内容后重试。');
        return;
      }

      setStatus('success');
      setFeedback(data.message || '留言已成功送达！');
      setName('');
      setEmail('');
      setMessage('');
    } catch {
      setStatus('error');
      setFeedback('当前处于纯前端静态预览模式，使用 `pnpm run dev:edge` 或部署到 Cloudflare Pages 后即可联调边缘接口。');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="contact-name" className="mb-1.5 block text-sm font-medium text-[var(--text-primary)]">
            怎么称呼你
          </label>
          <input
            id="contact-name"
            type="text"
            required
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="例如：Alex"
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-strong)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] outline-none transition focus:border-sky-400"
          />
        </div>

        <div>
          <label htmlFor="contact-email" className="mb-1.5 block text-sm font-medium text-[var(--text-primary)]">
            你的邮箱
          </label>
          <input
            id="contact-email"
            type="email"
            required
            maxLength={160}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-strong)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] outline-none transition focus:border-sky-400"
          />
        </div>
      </div>

      {/* 隐藏蜜罐字段 */}
      <div className="hidden" aria-hidden="true">
        <label htmlFor="contact-website">Website</label>
        <input
          id="contact-website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
        />
      </div>

      <div>
        <label htmlFor="contact-message" className="mb-1.5 block text-sm font-medium text-[var(--text-primary)]">
          想聊的内容
        </label>
        <textarea
          id="contact-message"
          required
          minLength={5}
          maxLength={2000}
          rows={5}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="项目交流、技术探讨或任何想告诉我的事..."
          className="w-full resize-y rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-strong)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] outline-none transition focus:border-sky-400"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="submit"
          disabled={status === 'loading'}
          className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 disabled:opacity-60"
        >
          <Send className="h-4 w-4" />
          <span>{status === 'loading' ? '正在发送到边缘节点...' : '发送留言'}</span>
        </button>

        <span className="text-xs text-[var(--text-muted)]">
          通过 Cloudflare Pages Functions 安全直存 D1，不暴露私人邮箱
        </span>
      </div>

      {feedback && (
        <div
          role="status"
          className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-sm ${
            status === 'success'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
              : 'border-amber-500/30 bg-amber-500/10 text-amber-400'
          }`}
        >
          {status === 'success' && <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />}
          <span>{feedback}</span>
        </div>
      )}
    </form>
  );
};
