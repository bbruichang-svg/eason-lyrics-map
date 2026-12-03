'use client';

interface LoadingSpinnerProps {
  message?: string;
  fullScreen?: boolean;
}

export default function LoadingSpinner({
  message = '加载中...',
  fullScreen = false,
}: LoadingSpinnerProps) {
  const containerClass = fullScreen
    ? 'h-full flex items-center justify-center'
    : 'flex items-center justify-center py-12';

  return (
    <div className={containerClass} style={fullScreen ? { background: 'var(--bg-base)' } : undefined}>
      <div className="text-center">
        <div
          className="w-8 h-8 border-2 rounded-full animate-spin mx-auto mb-2"
          style={{ borderColor: 'var(--border)', borderTopColor: 'var(--primary)' }}
        />
        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{message}</p>
      </div>
    </div>
  );
}
