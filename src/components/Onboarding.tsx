'use client';

import { useEffect, useState } from 'react';
import { MousePointerClick, Filter, Search, Sparkles } from 'lucide-react';

// One-time onboarding for the explorer: a single card with 3 quick tips,
// shown only on first explorer entry. Versioned via the localStorage key so
// future content changes can re-show it (bump the _v1 suffix).
//
// Why a single card (not sequential spotlight): spotlight tours need precise
// pixel targeting of GENRES/目录/城市点, which is fragile and hard to verify
// without a browser. A single card is robust and conveys the same gist.
const STORAGE_KEY = 'eason_onboarding_v1';

export default function Onboarding() {
  // SSR renders nothing; the flag check is client-only to avoid hydration
  // mismatch (localStorage isn't available during SSR). First paint is empty,
  // the card appears after hydration if the user hasn't dismissed it.
  // Deferred into a rAF so setShow isn't synchronous in the effect body
  // (cascading-render lint) - also lets first paint settle before the card
  // animates in.
  const [show, setShow] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      try {
        if (!localStorage.getItem(STORAGE_KEY)) setShow(true);
      } catch {
        /* storage disabled - just skip onboarding */
      }
    });
    return () => cancelAnimationFrame(id);
  }, []);

  const dismiss = () => {
    try {
      localStorage.setItem(STORAGE_KEY, '1');
    } catch {
      /* ignore */
    }
    setShow(false);
  };

  if (!show) return null;

  const tips = [
    { icon: MousePointerClick, text: '点亮点城市，看它盛开的故事' },
    { icon: Filter, text: '点底部 GENRES 按流派过滤地球' },
    { icon: Search, text: '右上 ☰ 目录里搜索 / 键盘选城市' },
  ];

  return (
    <div
      className="hud-panel hud-corners animate-fade-in pointer-events-auto absolute left-1/2 bottom-[150px] z-[1010] w-[min(380px,calc(100vw-2.5rem))] -translate-x-1/2 rounded-xl p-4 md:bottom-[170px]"
      role="dialog"
      aria-label="新手引导"
    >
      <div className="flex items-center gap-2">
        <Sparkles size={14} style={{ color: 'var(--accent)' }} />
        <span className="text-xs font-semibold font-display" style={{ color: 'var(--primary)' }}>
          开始探索
        </span>
      </div>
      <ul className="mt-3 space-y-2">
        {tips.map((t, i) => (
          <li key={i} className="flex items-center gap-2.5">
            <t.icon size={13} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
            <span className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {t.text}
            </span>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={dismiss}
        className="mt-3.5 w-full rounded-full py-2 text-xs font-semibold transition hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lyric-color)]"
        style={{ background: 'var(--gradient-glow)', color: '#050608' }}
      >
        进入地球
      </button>
    </div>
  );
}
