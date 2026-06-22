'use client';

import { usePathname, useRouter } from 'next/navigation';
import { Disc3, Map, Footprints } from 'lucide-react';

export default function BottomNav() {
  const router = useRouter();
  const pathname = usePathname();
  const isMap = pathname === '/';
  const isProfile = pathname === '/profile';

  if (pathname === '/login' || pathname.startsWith('/checkin')) return null;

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
      <button
        onClick={() => router.push('/')}
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 2,
          padding: '10px 0 8px',
          fontSize: '10px',
          fontWeight: isMap ? 600 : 400,
          color: isMap ? 'var(--primary)' : 'var(--text-muted)',
          transition: 'all 0.2s ease',
          position: 'relative',
          border: 'none',
          background: 'transparent',
          cursor: 'pointer',
        }}
      >
        <Map size={18} style={{ transform: isMap ? 'scale(1.1)' : 'scale(1)' }} />
        <span>音乐地图</span>
        {isMap && (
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
        )}
      </button>

      {/* 中间唱片装饰 */}
      <div
        style={{
          width: 36,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          opacity: 0.4,
        }}
      >
        <div className={isMap ? 'animate-spin-record' : ''} style={{ width: 20, height: 20 }}>
          <Disc3 size={20} style={{ color: 'var(--primary)' }} />
        </div>
      </div>

      <button
        onClick={() => router.push('/profile')}
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 2,
          padding: '10px 0 8px',
          fontSize: '10px',
          fontWeight: isProfile ? 600 : 400,
          color: isProfile ? 'var(--primary)' : 'var(--text-muted)',
          transition: 'all 0.2s ease',
          position: 'relative',
          border: 'none',
          background: 'transparent',
          cursor: 'pointer',
        }}
      >
        <Footprints size={18} style={{ transform: isProfile ? 'scale(1.1)' : 'scale(1)' }} />
        <span>我的足迹</span>
        {isProfile && (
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
        )}
      </button>
    </div>
  );
}