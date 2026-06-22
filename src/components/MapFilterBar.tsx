'use client';

import { Search } from 'lucide-react';

interface FilterState {
  search: string;
  placeType: string;
  region: string;
}

interface MapFilterBarProps {
  filter: FilterState;
  onChange: (filter: FilterState) => void;
  regions: string[];
}

const PLACE_TABS = [
  { key: '', label: '全部', color: '#d4b886' },
  { key: 'lyric', label: '歌词', color: '#5b8fa8' },
  { key: 'mv', label: 'MV', color: '#b5788e' },
  { key: 'concert', label: '巡演', color: '#b54b4b' },
  { key: 'eason_local', label: '艺人', color: '#c4a86a' },
] as const;

export default function MapFilterBar({ filter, onChange, regions }: MapFilterBarProps) {
  return (
    <div className="absolute top-0 left-0 right-0 z-[1000] p-3 pointer-events-none">
      <div className="max-w-lg mx-auto flex flex-col gap-2 pointer-events-auto">
        {/* 搜索框 */}
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
          <input
            type="text"
            placeholder="搜索城市、歌曲..."
            value={filter.search}
            onChange={(e) => onChange({ ...filter, search: e.target.value })}
            style={{
              width: '100%',
              padding: '8px 12px 8px 36px',
              background: 'var(--glass-bg)',
              border: '1px solid var(--glass-border)',
              borderRadius: '999px',
              color: 'var(--text-primary)',
              fontSize: '13px',
              backdropFilter: 'blur(12px)',
            }}
            className="placeholder:text-[var(--text-muted)] outline-none transition-all duration-200 focus:border-[var(--glass-border-hover)]"
          />
        </div>

        {/* 筛选标签 */}
        <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {PLACE_TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => onChange({ ...filter, placeType: tab.key })}
              style={{
                padding: '4px 14px',
                borderRadius: '999px',
                fontSize: '11px',
                fontWeight: filter.placeType === tab.key ? 600 : 400,
                background: filter.placeType === tab.key ? tab.color : 'var(--glass-bg)',
                border: '1px solid',
                borderColor: filter.placeType === tab.key ? tab.color : 'var(--glass-border)',
                color: filter.placeType === tab.key ? '#1a1512' : 'var(--text-secondary)',
                backdropFilter: 'blur(12px)',
                whiteSpace: 'nowrap',
                transition: 'all 0.2s ease',
              }}
              className="shrink-0 hover:brightness-110"
            >
              {tab.label}
            </button>
          ))}

          {/* 地区筛选 */}
          <select
            value={filter.region}
            onChange={(e) => onChange({ ...filter, region: e.target.value })}
            style={{
              padding: '4px 14px',
              borderRadius: '999px',
              fontSize: '11px',
              background: 'var(--glass-bg)',
              border: '1px solid var(--glass-border)',
              color: 'var(--text-secondary)',
              backdropFilter: 'blur(12px)',
              cursor: 'pointer',
            }}
            className="shrink-0 outline-none"
          >
            <option value="">全部地区</option>
            {regions.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}