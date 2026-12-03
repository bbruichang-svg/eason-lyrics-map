import Link from 'next/link';

export default function NotFound() {
  return (
    <div
      className="min-h-screen flex items-center justify-center px-4"
      style={{ background: 'var(--bg-base)' }}
    >
      <div className="text-center space-y-4">
        <div className="text-5xl mb-2">🗺️</div>
        <h1 className="font-display font-semibold text-xl" style={{ color: 'var(--text-primary)' }}>
          页面未找到
        </h1>
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
          这个地标可能消失了，或者地址不正确
        </p>
        <Link
          href="/"
          className="inline-block px-6 py-3 rounded-full font-semibold transition hover:brightness-110"
          style={{ background: 'var(--gradient-glow)', color: '#1a1512' }}
        >
          返回地图
        </Link>
      </div>
    </div>
  );
}
