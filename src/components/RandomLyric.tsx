'use client';

import { useEffect, useState } from 'react';
import { LYRIC_QUOTES } from '@/data/lyric-quotes';

export default function RandomLyric() {
  const [quote, setQuote] = useState<{ text: string; song: string } | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const idx = Math.floor(Math.random() * LYRIC_QUOTES.length);
      setQuote(LYRIC_QUOTES[idx]);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  if (!quote) return null;

  return (
    <div className="pointer-events-none absolute left-1/2 top-[52px] z-[1000] -translate-x-1/2">
      <div
        className="pointer-events-auto rounded-full px-3 py-1 text-center animate-fade-in"
        style={{
          background: 'rgba(2,6,23,0.55)',
          border: '1px solid rgba(56,189,248,0.12)',
          backdropFilter: 'blur(10px)',
        }}
      >
        <p className="text-[10px] italic leading-relaxed font-display" style={{ color: 'var(--text-muted)' }}>
          &ldquo;{quote.text}&rdquo;
          <span className="ml-1.5 text-[8px] opacity-60">—《{quote.song}》</span>
        </p>
      </div>
    </div>
  );
}
