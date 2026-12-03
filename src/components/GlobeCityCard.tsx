'use client';

import { useEffect, useState } from 'react';
import CoverImage from '@/components/CoverImage';
import Link from 'next/link';
import { Heart, ChevronDown } from 'lucide-react';
import type { Location } from '@/data/locations';
import { useWishlist } from '@/hooks/useWishlist';
import { useToast } from '@/components/ToastProvider';
import { siblingCities } from '@/utils/music-kind';

interface GlobeCityCardProps {
  location: Location | null;
  selected: boolean;
  onClose: () => void;
}

export default function GlobeCityCard({ location, selected, onClose }: GlobeCityCardProps) {
  // Hook must run before the early return. Reads from the shared wishlist
  // store, so toggling here updates the profile wishlist tab live.
  const { isWished, toggle } = useWishlist();
  const { toast } = useToast();
  // Song detail block is collapsible (default collapsed) so the card stays
  // compact - the first lyric is the emotional anchor and stays visible; the
  // cover/year/sibling-link are details behind a toggle. Reset on city switch
  // so a new selection doesn't inherit the previous card's expanded state.
  const [songExpanded, setSongExpanded] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setSongExpanded(false));
    return () => cancelAnimationFrame(id);
  }, [location?.id]);
  if (!location) return null;

  const firstSong = location.songs[0];
  const wished = isWished(location.id);
  // How many OTHER cities share a song with this one (the butterfly graph).
  // Shown as a deep-link to the song's card on /songs.
  const siblingCount = siblingCities(location).length;

  // toggle() is async (cloud for logged-in users) and can throw on resolve
  // failure or an unsynced place. Give feedback both ways: confirm on success,
  // surface the failure instead of silently doing nothing.
  const handleToggle = async () => {
    const adding = !wished;
    try {
      await toggle(location.id);
      toast(adding ? `已将「${location.name}」加入想去` : `已将「${location.name}」移出想去`, { type: 'success' });
    } catch (e) {
      toast(e instanceof Error && e.message ? e.message : '操作失败，请重试', { type: 'error' });
    }
  };

  return (
    <div className="earth-city-card hud-panel hud-corners animate-fade-in pointer-events-auto">
      <div className="relative h-28 overflow-hidden border-b border-[rgba(var(--text-primary-rgb),0.12)]">
        <CoverImage src={location.cover} alt={location.name} fill sizes="360px" className="object-cover opacity-70" />
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/45 to-transparent" />
        <button
          onClick={onClose}
          className="absolute right-3 top-2 rounded-full px-2 text-slate-400 transition hover:bg-white/10 hover:text-[var(--lyric-color)]"
          aria-label="关闭地点卡片"
          title={selected ? '关闭选中地点' : '清除预览'}
        >
          ×
        </button>
        <div className="absolute bottom-3 left-4 right-4">
          <div className="text-[10px] uppercase tracking-[0.28em] text-[var(--text-secondary)]/70">{location.country}</div>
          <div className="mt-1 text-3xl font-light tracking-wide text-slate-100 font-display">{location.city}</div>
        </div>
      </div>

      <div className="p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.28em] text-[var(--lyric-color)]/80">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--lyric-color)] shadow-[0_0_10px_rgba(var(--lyric-rgb),0.75)]" />
            {selected ? 'Selected signal' : 'Lyric landmark'}
          </div>
          <span className="rounded-full border border-amber-300/20 px-2 py-0.5 text-[10px] uppercase tracking-[0.2em] text-amber-200/80">
            {location.songs.length} tracks
          </span>
        </div>

        <div className="mt-3 text-lg font-light tracking-wide text-slate-100 font-display">{location.name}</div>
        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-400">
          {location.description}
        </p>

        {firstSong && (
          <div className="mt-4 border-t border-[rgba(var(--text-primary-rgb),0.1)] pt-3">
            <button
              type="button"
              onClick={() => setSongExpanded((v) => !v)}
              aria-expanded={songExpanded}
              aria-controls="city-song-detail"
              className="flex w-full items-center gap-2 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lyric-color)] rounded"
            >
              <span className="text-[10px] uppercase tracking-[0.28em] text-slate-500">First transmission</span>
              <span className="min-w-0 flex-1 truncate text-sm text-slate-100">《{firstSong.name}》</span>
              <ChevronDown
                size={14}
                className="shrink-0 text-slate-500 transition-transform"
                style={{ transform: songExpanded ? 'rotate(180deg)' : undefined }}
              />
            </button>
            {firstSong.lyric && (
              <div className="mt-2 line-clamp-2 text-[11px] italic leading-relaxed text-slate-400">
                “{firstSong.lyric}”
              </div>
            )}
            {songExpanded && (
              <div id="city-song-detail" className="mt-3 flex gap-3 animate-fade-in">
                <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded border border-[rgba(var(--lyric-rgb),0.25)] bg-slate-900">
                  <CoverImage src={location.cover} alt={firstSong.name} fill sizes="64px" className="object-cover" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="mt-1 text-[10px] text-slate-500">{firstSong.year} · {firstSong.artist}</div>
                  {siblingCount > 0 && (
                    <Link
                      href={`/songs#${encodeURIComponent(firstSong.name)}`}
                      className="mt-2 inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.2em] text-[var(--accent)]/80 transition hover:text-[var(--accent)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lyric-color)]"
                    >
                      这首歌还出现在 {siblingCount} 城 →
                    </Link>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={handleToggle}
            aria-label={wished ? `将${location.name}移出想去清单` : `将${location.name}加入想去清单`}
            aria-pressed={wished}
            title={wished ? '移出想去' : '加入想去'}
            className="flex items-center justify-center rounded border border-[var(--text-primary)]/20 px-3 py-2 transition hover:border-[#b54b4b]/60"
          >
            <Heart
              size={14}
              style={wished ? { color: '#b54b4b', fill: '#b54b4b' } : { color: 'rgb(203, 213, 225)' }}
            />
          </button>
          <Link
            href={`/checkin/${location.id}`}
            className="flex-1 rounded border border-[var(--text-primary)]/20 bg-[var(--lyric-color)]/10 py-2 text-center text-[10px] font-semibold uppercase tracking-[0.28em] text-[var(--text-primary)] shadow-[0_0_18px_rgba(var(--lyric-rgb),0.08)] transition hover:border-[var(--lyric-color)]/45 hover:bg-[var(--lyric-color)]/15"
          >
            Explore City
          </Link>
          <Link
            href={`/place/${location.id}`}
            className="rounded border border-[var(--text-primary)]/20 px-3 py-2 text-center text-[10px] font-semibold uppercase tracking-[0.28em] text-slate-300 transition hover:border-[var(--lyric-color)]/45 hover:text-[var(--text-primary)]"
          >
            详情
          </Link>
        </div>
      </div>
    </div>
  );
}
