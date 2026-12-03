'use client';

import { usePathname, useRouter } from 'next/navigation';
import { Disc3, Map, Footprints, Ticket } from 'lucide-react';

export default function BottomNav() {
  const router = useRouter();
  const pathname = usePathname();
  const isMap = pathname === '/';
  const isSongs = pathname === '/songs';
  const isConcerts = pathname === '/concerts';
  const isProfile = pathname === '/profile';

  if (pathname === '/login' || pathname.startsWith('/checkin')) return null;

  // Shared button style; the active underline is rendered conditionally below.
  const navBtn = (active: boolean) => ({
    flex: 1,
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
    gap: 2,
    padding: '10px 0 8px',
    fontSize: '10px',
    fontWeight: active ? 600 : 400,
    color: active ? 'var(--primary)' : 'var(--text-muted)',
    transition: 'all 0.2s ease',
    position: 'relative' as const,
    border: 'none',
    background: 'transparent',
    cursor: 'pointer',
  });
  const underline = (
    <div
      style={{
        position: 'absolute',
        top: 0,
        width: 40,
        height: 2,
        borderRadius: '0 0 2px 2px',
        background: 'var(--gradient-glow)',
      }}
    />
  );

  return (
    <div
      className="bottom-nav-safe shrink-0 border-t flex relative z-[600]"
      style={{
        background: 'rgba(15,23,42,0.95)',
        backdropFilter: 'blur(24px)',
        borderColor: 'rgba(56,189,248,0.15)',
        boxShadow: '0 -4px 30px rgba(0,0,0,0.4), inset 0 1px 0 rgba(56,189,248,0.05)',
      }}
    >
      <button onClick={() => router.push('/')} style={navBtn(isMap)} aria-label="音乐地图">
        <Map size={18} style={{ transform: isMap ? 'scale(1.1)' : 'scale(1)' }} />
        <span>音乐地图</span>
        {isMap && underline}
      </button>

      {/* Center: songs browser (was a decorative spinning disc; now a nav
          item to /songs - reuses the Disc3 icon, fitting for a song index). */}
      <button onClick={() => router.push('/songs')} style={navBtn(isSongs)} aria-label="歌曲">
        <span className={isSongs ? 'animate-spin-record' : ''} style={{ width: 20, height: 20, display: 'inline-flex', opacity: isSongs ? 1 : 0.85 }}>
          <Disc3 size={20} style={{ color: 'var(--primary)' }} />
        </span>
        <span>歌曲</span>
        {isSongs && underline}
      </button>

      <button onClick={() => router.push('/concerts')} style={navBtn(isConcerts)} aria-label="演唱会">
        <Ticket
          size={18}
          style={{
            color: isConcerts ? 'var(--concert-color)' : undefined,
            transform: isConcerts ? 'scale(1.1)' : 'scale(1)',
          }}
        />
        <span>演唱会</span>
        {isConcerts && underline}
      </button>

      <button onClick={() => router.push('/profile')} style={navBtn(isProfile)} aria-label="我的足迹">
        <Footprints size={18} style={{ transform: isProfile ? 'scale(1.1)' : 'scale(1)' }} />
        <span>我的足迹</span>
        {isProfile && underline}
      </button>
    </div>
  );
}
