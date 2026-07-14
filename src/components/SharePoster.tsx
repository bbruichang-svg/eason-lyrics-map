'use client';

import { useRef, useState } from 'react';
import CoverImage from '@/components/CoverImage';
import { X, Download, Share2 } from 'lucide-react';
import type { Location } from '@/data/locations';

interface SharePosterProps {
  location: Location;
  checkType: 'real' | 'virtual';
  note?: string;
  onClose: () => void;
}

export default function SharePoster({ location, checkType, note, onClose }: SharePosterProps) {
  const posterRef = useRef<HTMLDivElement>(null);
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState(false);

  const currentDate = new Date().toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const handleSave = async () => {
    setGenerating(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 600;
      canvas.height = 800;
      const ctx = canvas.getContext('2d')!;

      // Background
      const bgGrad = ctx.createLinearGradient(0, 0, 0, 800);
      bgGrad.addColorStop(0, '#1a1512');
      bgGrad.addColorStop(0.5, '#2d2621');
      bgGrad.addColorStop(1, '#1a1512');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, 600, 800);

      // Border
      ctx.strokeStyle = 'rgba(212,184,134,0.2)';
      ctx.lineWidth = 2;
      ctx.strokeRect(10, 10, 580, 780);

      // Top accent line
      ctx.fillStyle = '#d4b886';
      ctx.fillRect(40, 40, 520, 2);

      // Title
      ctx.fillStyle = '#d4b886';
      ctx.font = 'bold 14px "Times New Roman", serif';
      ctx.textAlign = 'center';
      ctx.fillText('EASON CHEN · 歌词足迹', 300, 80);

      // Location name
      ctx.fillStyle = '#ece3d3';
      ctx.font = 'bold 36px "Times New Roman", serif';
      ctx.fillText(location.name, 300, 150);

      // Separator
      ctx.fillStyle = 'rgba(212,184,134,0.3)';
      ctx.fillRect(250, 170, 100, 1);

      // Check type badge
      const badgeText = checkType === 'real' ? '📍 实地打卡' : '☁️ 云打卡';
      ctx.fillStyle = checkType === 'real' ? '#6b9e7a' : '#5b8fa8';
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillText(badgeText, 300, 200);

      // Song info
      if (location.songs[0]) {
        ctx.fillStyle = '#b5aa9a';
        ctx.font = '16px "Times New Roman", serif';
        ctx.fillText(`《${location.songs[0].name}》`, 300, 240);

        if (location.songs[0].lyric) {
          ctx.fillStyle = '#7a7166';
          ctx.font = 'italic 13px "Times New Roman", serif';
          ctx.fillText(`"${location.songs[0].lyric}"`, 300, 270);
        }
      }

      // Note
      if (note) {
        ctx.fillStyle = '#b5aa9a';
        ctx.font = '14px system-ui, sans-serif';
        // Word wrap
        const words = note;
        const maxWidth = 460;
        let line = '';
        let lineY = 320;
        for (const char of words) {
          const testLine = line + char;
          if (ctx.measureText(testLine).width > maxWidth) {
            ctx.fillText(line, 300, lineY);
            line = char;
            lineY += 22;
          } else {
            line = testLine;
          }
        }
        ctx.fillText(line, 300, lineY);
      }

      // Bottom section — date and QR-style decor
      ctx.fillStyle = '#7a7166';
      ctx.font = '11px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`点亮于 ${currentDate}`, 40, 700);
      ctx.textAlign = 'right';
      ctx.fillText('Eason歌词足迹地图', 560, 700);

      // Bottom accent line
      ctx.fillStyle = '#d4b886';
      ctx.fillRect(40, 720, 520, 2);

      // Footer copyright
      ctx.fillStyle = '#5a5147';
      ctx.font = '9px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('非商业歌迷情怀使用 · 歌词版权归属唱片公司', 300, 760);

      // Convert to blob
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!blob) { setGenerating(false); return; }

      // Download
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `eason-${location.name}-${Date.now()}.png`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error('Poster generation failed:', e);
    }
    setGenerating(false);
  };

  const handleShare = async () => {
    const text = `🎵 我在「${location.name}」点亮了Eason歌词足迹！\n${location.songs[0] ? `《${location.songs[0].name}》` : ''}\n${note ? `\n「${note}」` : ''}\n\n—— Eason歌词足迹打卡地图`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Eason歌词足迹', text });
      } catch { /* user cancelled */ }
    } else {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[3000] flex items-center justify-center p-4 animate-fade-in"
      style={{ background: 'rgba(26,21,18,0.8)' }}
    >
      <div
        className="rounded-2xl overflow-hidden max-w-sm w-full"
        style={{
          background: 'var(--bg-elevated)',
          border: '1px solid var(--glass-border)',
          boxShadow: '0 8px 40px rgba(0,0,0,0.5)',
        }}
      >
        {/* Poster preview */}
        <div
          ref={posterRef}
          className="p-6 flex flex-col items-center text-center gap-3"
          style={{ background: 'var(--bg-base)' }}
        >
          <div className="w-10 h-0.5 rounded-full" style={{ background: 'var(--primary)' }} />
          <span className="text-[10px] tracking-widest font-display" style={{ color: 'var(--primary)' }}>
            EASON CHEN · 歌词足迹
          </span>
          <h2 className="text-2xl font-bold font-display" style={{ color: 'var(--text-primary)' }}>
            {location.name}
          </h2>
          <span
            className="text-xs font-medium px-3 py-1 rounded-full"
            style={{
              background: checkType === 'real' ? 'rgba(107,158,122,0.15)' : 'rgba(91,143,168,0.15)',
              color: checkType === 'real' ? '#6b9e7a' : '#5b8fa8',
            }}
          >
            {checkType === 'real' ? '📍 实地打卡' : '☁️ 云打卡'}
          </span>
          {location.songs[0] && (
            <div className="space-y-1">
              <p className="text-base font-display" style={{ color: 'var(--text-secondary)' }}>
                《{location.songs[0].name}》
              </p>
              {location.songs[0].lyric && (
                <p className="text-xs italic font-display leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  &ldquo;{location.songs[0].lyric}&rdquo;
                </p>
              )}
            </div>
          )}
          {note && (
            <p className="text-sm leading-relaxed max-w-xs" style={{ color: 'var(--text-secondary)' }}>
              「{note}」
            </p>
          )}
          {/* Cover image */}
          <div
            className="relative w-40 h-40 rounded-xl overflow-hidden mt-2"
            style={{ border: '1px solid var(--glass-border)' }}
          >
            <CoverImage src={location.cover} alt={location.name} fill sizes="160px" className="object-cover" />
          </div>
          <div className="text-[10px] w-full pt-3 mt-auto" style={{ borderTop: '1px solid var(--border)', color: 'var(--text-muted)' }}>
            <div className="flex justify-between">
              <span>点亮于 {currentDate}</span>
              <span>Eason歌词足迹地图</span>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-2 p-4" style={{ borderTop: '1px solid var(--border)' }}>
          <button
            onClick={onClose}
            className="p-3 rounded-xl transition-all hover:brightness-125"
            style={{ border: '1px solid var(--glass-border)', color: 'var(--text-muted)' }}
          >
            <X size={18} />
          </button>
          <button
            onClick={handleShare}
            className="flex-1 py-3 rounded-xl text-sm font-medium transition-all"
            style={{ border: '1px solid var(--glass-border)', color: 'var(--text-secondary)' }}
          >
            {copied ? '✅ 已复制' : <span className="flex items-center justify-center gap-2"><Share2 size={16} />分享</span>}
          </button>
          <button
            onClick={handleSave}
            disabled={generating}
            className="flex-1 py-3 rounded-xl text-sm font-semibold disabled:opacity-60 transition-all"
            style={{ background: 'var(--gradient-glow)', color: '#1a1512' }}
          >
            {generating ? '生成中...' : <span className="flex items-center justify-center gap-2"><Download size={16} />保存海报</span>}
          </button>
        </div>
      </div>
    </div>
  );
}