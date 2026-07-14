'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { LOCATIONS, type Location } from '@/data/locations';
import { musicKindHex } from '@/utils/music-kind';

// Keyboard/screen-reader reachable city index. The 3D markers live inside a
// canvas and can't take DOM focus, so this DOM list is the only way to
// select a city without a mouse. Right-side drawer: search + a list grouped
// by country, each row a real <button>. Selecting calls onSelect (same path
// as clicking a marker -> story flow). Esc closes; focus returns to search.
export default function CityIndex({
  open,
  onSelect,
  onClose,
}: {
  open: boolean;
  onSelect: (location: Location) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);

  // When the drawer opens, clear any stale query and focus the search. Both
  // run inside a rAF callback (not synchronously in the effect body) so they
  // don't trip the react-hooks/set-state-in-effect rule, and the input is
  // mounted by the time we focus it.
  useEffect(() => {
    if (!open) return;
    const id = requestAnimationFrame(() => {
      setQuery('');
      searchRef.current?.focus();
    });
    return () => cancelAnimationFrame(id);
  }, [open]);

  // Esc closes (the input is focused, so keydown lands here).
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  // Filter by query against name/city/country (case-insensitive, no pinyin).
  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q
      ? LOCATIONS.filter((l) => l.name.toLowerCase().includes(q) || l.city.toLowerCase().includes(q) || l.country.toLowerCase().includes(q))
      : LOCATIONS;
    // Group by country, preserving first-seen order.
    const byCountry = new Map<string, Location[]>();
    for (const loc of filtered) {
      const list = byCountry.get(loc.country) ?? [];
      list.push(loc);
      byCountry.set(loc.country, list);
    }
    return [...byCountry.entries()];
  }, [query]);

  if (!open) return null;

  const handleSelect = (location: Location) => {
    onSelect(location);
    onClose();
  };

  return (
    <div
      className="hud-panel hud-corners animate-fade-in pointer-events-auto absolute right-5 top-5 z-[1010] flex max-h-[calc(100dvh-7rem)] w-[min(320px,calc(100vw-2.5rem))] flex-col overflow-hidden md:right-7"
      role="dialog"
      aria-label="城市目录"
    >
      <div className="flex items-center gap-2 border-b border-[rgba(var(--text-primary-rgb),0.1)] px-3 py-2.5">
        <Search size={14} className="shrink-0 text-slate-500" />
        <input
          ref={searchRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="搜索城市 / 地标"
          aria-label="搜索城市"
          className="min-w-0 flex-1 bg-transparent text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none"
        />
        <button
          onClick={onClose}
          aria-label="关闭城市目录"
          className="shrink-0 rounded-full p-1 text-slate-500 transition hover:bg-white/10 hover:text-[var(--primary)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lyric-color)]"
        >
          <X size={14} />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-1.5 py-2">
        {grouped.length === 0 ? (
          <p className="px-2 py-6 text-center text-xs text-slate-600">无匹配城市</p>
        ) : (
          grouped.map(([country, locs]) => (
            <div key={country} className="mb-2">
              <div className="px-2 py-1 text-[10px] uppercase tracking-[0.24em] text-slate-600">{country}</div>
              {locs.map((loc) => (
                <button
                  key={loc.id}
                  onClick={() => handleSelect(loc)}
                  className="flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left transition hover:bg-white/5 focus:outline-none focus-visible:bg-white/5 focus-visible:ring-1 focus-visible:ring-[var(--lyric-color)]"
                >
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ background: musicKindHex(loc), boxShadow: `0 0 6px ${musicKindHex(loc)}` }}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-slate-100">{loc.city}</span>
                    <span className="block truncate text-[11px] text-slate-500">{loc.name}</span>
                  </span>
                </button>
              ))}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
