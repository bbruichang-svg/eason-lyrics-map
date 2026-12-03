// Loading skeleton placeholders - shimmer-free under reduced-motion (the
// .skeleton-shimmer class is no-op'd there). Reused across profile tabs so
// loading reads consistently instead of a mix of fullScreen spinners and
// "加载中…" text. No third-party lib.

interface SkeletonProps {
  className?: string;
  /** rounded-full for avatars/pills, rounded-lg/xl for cards */
  rounded?: 'full' | 'lg' | 'xl' | 'md';
  style?: React.CSSProperties;
}

export function Skeleton({ className = '', rounded = 'md', style }: SkeletonProps) {
  const radii = { full: '9999px', lg: '0.5rem', xl: '0.75rem', md: '0.375rem' } as const;
  return (
    <div
      className={`skeleton-shimmer ${className}`}
      style={{
        background: 'var(--glass-bg)',
        border: '1px solid var(--border)',
        borderRadius: radii[rounded],
        ...style,
      }}
    />
  );
}

// A vertical stack of card-shaped skeletons for list-loading (comments,
// timeline, wishlist).
export function SkeletonList({ count = 3, className = '' }: { count?: number; className?: string }) {
  return (
    <div className={`space-y-2.5 ${className}`}>
      {Array.from({ length: count }, (_, i) => (
        <div
          key={i}
          className="rounded-xl p-3.5 flex items-center gap-3"
          style={{ border: '1px solid var(--border)', background: 'var(--bg-surface)' }}
        >
          <Skeleton rounded="lg" className="shrink-0" style={{ width: 40, height: 40 }} />
          <div className="flex-1 space-y-2">
            <Skeleton style={{ height: 12, width: '55%' }} />
            <Skeleton style={{ height: 10, width: '80%' }} />
          </div>
        </div>
      ))}
    </div>
  );
}

// Matches the profile layout (header + tab bar + content) so the whole shell
// is in place while auth/data resolve - no layout shift when content appears.
export function ProfileSkeleton() {
  return (
    <div className="space-y-4">
      {/* header row */}
      <div className="rounded-xl p-4 flex items-center gap-3" style={{ background: 'var(--glass-bg)', border: '1px solid var(--glass-border)' }}>
        <Skeleton rounded="full" className="shrink-0" style={{ width: 44, height: 44 }} />
        <div className="flex-1 space-y-2">
          <Skeleton style={{ height: 14, width: '40%' }} />
          <Skeleton style={{ height: 10, width: '65%' }} />
        </div>
      </div>
      {/* tab bar */}
      <div className="flex gap-1.5 rounded-xl p-1" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)' }}>
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} rounded="lg" style={{ height: 36, flex: 1 }} />
        ))}
      </div>
      <SkeletonList count={3} />
    </div>
  );
}
