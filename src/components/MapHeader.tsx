'use client';

import Link from 'next/link';
import { useAuth } from '@/components/AuthProvider';
import { Footprints, LogOut, User, Music } from 'lucide-react';

export default function MapHeader() {
  const { user, signOut } = useAuth();

  return (
    <>
      {/* 左上角 Logo - Earth Sound 风格 */}
      <div className="absolute top-4 left-4 z-[1000] flex items-center gap-2">
        <div className="flex items-center gap-2 px-3 py-2 rounded-full glass-card">
          <div
            className="w-7 h-7 rounded-full flex items-center justify-center"
            style={{
              background: 'var(--gradient-glow)',
              boxShadow: 'var(--shadow-glow)',
            }}
          >
            <Music size={14} className="text-white" />
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-bold font-display tracking-wide" style={{ color: 'var(--primary)' }}>
              EASON SOUND
            </span>
            <span className="text-[9px] opacity-60 tracking-widest" style={{ color: 'var(--text-muted)' }}>
              GLOBAL MUSIC EXPLORER
            </span>
          </div>
        </div>
      </div>

      {/* 右上角用户按钮 - 3D 立体效果 */}
      <div className="absolute top-4 right-4 z-[1000] flex items-center gap-3">
        {user ? (
          <>
            <Link
              href="/profile"
              className="flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold transition-all glass-card btn-3d"
            >
              <Footprints size={14} style={{ color: 'var(--primary)' }} />
              <span style={{ color: 'var(--text-primary)' }}>我的足迹</span>
            </Link>
            <button
              onClick={signOut}
              className="p-2 rounded-full transition-all glass-card btn-3d"
              title="退出登录"
            >
              <LogOut size={14} style={{ color: 'var(--text-muted)' }} />
            </button>
          </>
        ) : (
          <Link
            href="/login"
            className="flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold transition-all glass-card btn-3d"
          >
            <User size={14} style={{ color: 'var(--primary)' }} />
            <span style={{ color: 'var(--text-primary)' }}>登录</span>
          </Link>
        )}
      </div>
    </>
  );
}