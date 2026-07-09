'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle } from 'lucide-react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[app-error]', error);
  }, [error]);

  return (
    <div
      className="min-h-screen flex items-center justify-center"
      style={{ background: 'var(--bg-base)' }}
    >
      <div className="rounded-2xl p-8 text-center" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)' }}>
        <AlertTriangle size={32} style={{ color: 'var(--danger)', margin: '0 auto 12px' }} />
        <p className="text-sm font-display mb-1" style={{ color: 'var(--text-secondary)' }}>
          页面出错了
        </p>
        <p className="text-xs mb-4" style={{ color: 'var(--text-muted)' }}>
          {error.message || '发生未知错误'}
        </p>
        <div className="flex gap-2 justify-center">
          <button
            onClick={reset}
            className="px-4 py-2 rounded-full text-xs font-semibold"
            style={{ background: 'var(--gradient-glow)', color: '#1a1512' }}
          >
            重试
          </button>
          <Link
            href="/"
            className="px-4 py-2 rounded-full text-xs font-semibold"
            style={{ border: '1px solid var(--glass-border)', color: 'var(--text-secondary)' }}
          >
            返回首页
          </Link>
        </div>
      </div>
    </div>
  );
}
