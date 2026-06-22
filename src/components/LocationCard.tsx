'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { Music, Users, ChevronRight, CheckCircle, Calendar, Heart, Globe } from 'lucide-react';
import { useWishlist } from '@/hooks/useWishlist';
import type { Location } from '@/data/locations';

interface LocationCardProps {
  location: Location;
  checked: boolean;
  checkinCount: number;
  onClose: () => void;
  onCheckin: () => void;
}

export default function LocationCard({ location, checked, checkinCount, onClose, onCheckin }: LocationCardProps) {
  const router = useRouter();
  const [showAllSongs, setShowAllSongs] = useState(false);
  const { isWished, toggle } = useWishlist();
  const wished = isWished(location.id);
  const displaySongs = showAllSongs ? location.songs : location.songs.slice(0, 2);
  const hasMoreSongs = location.songs.length > 2;

  return (
    <div
      className="animate-card-slide-up rounded-t-[24px] p-6 card-3d"
      style={{
        background: 'var(--glass-bg-dark)',
        backdropFilter: 'blur(24px)',
        borderTop: '1px solid var(--glass-border)',
        boxShadow: '0 -8px 32px rgba(0,0,0,0.4), inset 0 1px 0 rgba(56,189,248,0.1)',
        transformOrigin: 'center bottom',
      }}
    >
      {/* 顶部装饰条 - 科技感扫描线 */}
      <div className="flex justify-center mb-5">
        <div className="relative">
          <div
            className="w-16 h-1 rounded-full"
            style={{ background: 'linear-gradient(90deg, transparent, var(--primary), transparent)' }}
          />
          <div
            className="absolute inset-0 w-16 h-1 rounded-full animate-pulse"
            style={{ background: 'linear-gradient(90deg, transparent, var(--primary), transparent)', opacity: 0.5 }}
          />
        </div>
      </div>

      <div className="flex gap-5">
        {/* 封面 - 科技感边框 + 发光效果 */}
        <div
          className="w-[96px] h-[96px] rounded-2xl overflow-hidden shrink-0 relative"
          style={{
            boxShadow: '0 0 0 1px rgba(56,189,248,0.15), 0 8px 24px rgba(0,0,0,0.4)',
          }}
        >
          <Image src={location.cover} alt={location.name} fill sizes="96px" className="object-cover" />
          {checked && (
            <div
              className="absolute inset-0 flex items-center justify-center"
              style={{ background: 'rgba(16,185,129,0.45)' }}
            >
              <CheckCircle className="w-8 h-8" style={{ color: '#10b981', filter: 'drop-shadow(0 0 8px rgba(16,185,129,0.6))' }} />
            </div>
          )}
          {/* 发光边框动画 */}
          <div
            className="absolute inset-0 rounded-2xl pointer-events-none"
            style={{
              boxShadow: checked ? 'inset 0 0 0 2px #10b981' : 'inset 0 0 0 1px rgba(56,189,248,0.2)',
            }}
          />
        </div>

        {/* 信息区域 */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3
                className="text-lg font-bold leading-tight truncate font-display tracking-wide"
                style={{ color: 'var(--text-primary)', textShadow: '0 0 20px rgba(56,189,248,0.2)' }}
              >
                {location.name}
              </h3>
              <div className="flex items-center gap-1.5 mt-1">
                <Globe size={12} style={{ color: 'var(--primary)', opacity: 0.7 }} />
                <span style={{ color: 'var(--text-secondary)' }} className="text-xs truncate">
                  {location.city} · {location.country}
                </span>
              </div>
            </div>
            {checked ? (
              <span
                className="shrink-0 text-[10px] font-bold px-3 py-1 rounded-full"
                style={{
                  background: 'rgba(16,185,129,0.15)',
                  color: '#10b981',
                  border: '1px solid rgba(16,185,129,0.3)',
                  boxShadow: '0 0 10px rgba(16,185,129,0.2)',
                }}
              >
                ✦ 已点亮
              </span>
            ) : (
              <button
                onClick={(e) => { e.stopPropagation(); toggle(location.id); }}
                className="shrink-0 transition-all hover:scale-110"
                title={wished ? '取消想去' : '标记想去'}
              >
                <Heart
                  size={18}
                  style={{
                    color: wished ? '#ef4444' : 'var(--text-muted)',
                    fill: wished ? '#ef4444' : 'transparent',
                    transition: 'all 0.2s ease',
                    filter: wished ? 'drop-shadow(0 0 6px rgba(239,68,68,0.5))' : 'none',
                  }}
                />
              </button>
            )}
          </div>

          {/* 歌曲列表 */}
          <div className="mt-3 space-y-2">
            {displaySongs.map((song) => (
              <div key={song.id} className="flex items-start gap-2.5">
                <div
                  className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
                  style={{ background: 'rgba(56,189,248,0.12)', border: '1px solid rgba(56,189,248,0.1)' }}
                >
                  <Music size={11} style={{ color: 'var(--primary)' }} />
                </div>
                <div className="min-w-0 flex-1">
                  <span style={{ color: 'var(--text-primary)' }} className="text-sm font-semibold truncate block">
                    《{song.name}》
                  </span>
                  {song.lyric && (
                    <span
                      style={{ color: 'var(--text-muted)' }}
                      className="text-[10px] italic truncate block leading-relaxed mt-0.5"
                    >
                      &ldquo;{song.lyric}&rdquo;
                    </span>
                  )}
                </div>
                <span style={{ color: 'var(--primary)', opacity: 0.6 }} className="text-[10px] shrink-0 mt-1 font-mono">
                  {song.year}
                </span>
              </div>
            ))}
            {hasMoreSongs && (
              <button
                onClick={() => setShowAllSongs(!showAllSongs)}
                className="flex items-center gap-1.5 text-[10px] mt-1.5 transition-all hover:brightness-125"
                style={{ color: 'var(--primary)', opacity: 0.7 }}
              >
                <span style={{ transform: showAllSongs ? 'rotate(180deg)' : 'rotate(0deg)', display: 'inline-block', transition: 'transform 0.2s' }}>▼</span>
                {showAllSongs ? '收起' : `展开全部 ${location.songs.length} 首`}
              </button>
            )}
          </div>

          {/* 统计信息 */}
          <div className="flex items-center gap-4 mt-3">
            <div className="flex items-center gap-1.5">
              <Users size={12} style={{ color: 'var(--primary)', opacity: 0.5 }} />
              <span style={{ color: 'var(--text-secondary)' }} className="text-xs font-medium">
                {checkinCount.toLocaleString()} 位探索者
              </span>
            </div>
            {location.tour && (
              <div className="flex items-center gap-1.5">
                <Calendar size={12} style={{ color: 'var(--primary)', opacity: 0.5 }} />
                <span style={{ color: 'var(--text-muted)' }} className="text-[10px]">
                  {location.tour.shows} 场巡演
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 操作按钮 - 3D 立体科技感风格 */}
      <div className="flex gap-3 mt-5">
        <button
          onClick={onClose}
          className="btn-3d"
          style={{
            flex: 1,
            padding: '12px 0',
            borderRadius: '999px',
            border: '1px solid var(--glass-border)',
            color: 'var(--text-secondary)',
            fontSize: '13px',
            fontWeight: 600,
            background: 'rgba(30,41,59,0.7)',
            backdropFilter: 'blur(8px)',
          }}
        >
          关闭
        </button>
        <button
          onClick={onCheckin}
          className="btn-3d"
          style={{
            flex: 1,
            padding: '12px 0',
            borderRadius: '999px',
            fontSize: '13px',
            fontWeight: 800,
            color: '#0a0e17',
            background: 'var(--gradient-glow)',
            border: 'none',
            cursor: 'pointer',
            boxShadow: '0 0 20px rgba(56,189,248,0.5), 0 4px 12px rgba(0,0,0,0.3)',
            letterSpacing: '0.5px',
          }}
        >
          {checked ? '✦ 已点亮 ✓' : '✦ 点亮足迹'}
        </button>
        <button
          onClick={() => router.push(`/place/${location.id}`)}
          className="btn-3d"
          style={{
            width: 46,
            borderRadius: '999px',
            border: '1px solid var(--glass-border)',
            color: 'var(--primary)',
            background: 'rgba(30,41,59,0.7)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <ChevronRight size={18} />
        </button>
      </div>
    </div>
  );
}
