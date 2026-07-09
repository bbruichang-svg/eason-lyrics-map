import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

interface StateMessageProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  /** Optional CTA element (a Link/button). */
  action?: ReactNode;
  /** "error" uses the danger palette; "empty" uses muted. */
  tone?: 'error' | 'empty';
  className?: string;
}

export default function StateMessage({
  icon: Icon,
  title,
  description,
  action,
  tone = 'empty',
  className = '',
}: StateMessageProps) {
  const isErr = tone === 'error';
  return (
    <div className={`rounded-2xl p-8 text-center ${className}`}>
      <Icon
        size={32}
        style={{
          color: isErr ? 'var(--danger)' : 'var(--text-muted)',
          margin: '0 auto 12px',
          opacity: isErr ? 0.9 : 0.5,
        }}
      />
      <p
        className="text-sm font-display mb-1"
        style={{ color: isErr ? 'var(--danger)' : 'var(--text-secondary)' }}
      >
        {title}
      </p>
      {description && (
        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
