// 全局常量

export const SITE_NAME = 'Eason歌词足迹打卡地图';
export const SITE_DESCRIPTION = '陈奕迅歌迷专属全球歌词地标互动地图';

// 地图配置
export const DEFAULT_MAP_CENTER: [number, number] = [25, 0];
export const DEFAULT_MAP_ZOOM = 2;
export const GPS_RADIUS_LIMIT = 500;

// 图片限制
export const MAX_PHOTOS_PER_CHECKIN = 4;
export const MAX_PHOTO_SIZE_BYTES = 2 * 1024 * 1024;
export const MAX_PHOTOS_PER_USER = 50;

// 评论分页
export const COMMENTS_PAGE_SIZE = 20;

// 点位类型元数据 — Earth Sound 科技感配色
export const PLACE_TYPE_CONFIG = {
  lyric: {
    label: '歌词地标',
    color: '#f59e0b',   // 橙色发光
  },
  mv: {
    label: 'MV取景地',
    color: '#ec4899',   // 粉色
  },
  concert: {
    label: '演唱会地标',
    color: '#ef4444',   // 红色
  },
  eason_local: {
    label: '艺人专属地标',
    color: '#8b5cf6',   // 紫色
  },
} as const;

// 未打卡灰色
export const MARKER_GRAY = '#475569';

/** 四类地标的 SVG 图标路径 — 科技感发光版本 */
export const MARKER_SVGS = {
  lyric: `<svg viewBox="0 0 36 36" fill="none">
    <defs><filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2" result="coloredBlur"/><feMerge><feMergeNode in="coloredBlur"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
    <circle cx="18" cy="18" r="16" fill="currentColor" opacity="0.15" filter="url(#glow)"/>
    <circle cx="18" cy="18" r="12" fill="currentColor" opacity="0.25"/>
    <circle cx="18" cy="18" r="8" fill="currentColor"/>
    <circle cx="18" cy="18" r="10" stroke="currentColor" stroke-width="1" opacity="0.5">
      <animate attributeName="r" values="10;12;10" dur="2s" repeatCount="indefinite"/>
      <animate attributeName="opacity" values="0.5;0.2;0.5" dur="2s" repeatCount="indefinite"/>
    </circle>
    <path d="M14 22V14l8-1v8" stroke="white" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" opacity="0.9"/>
    <circle cx="14" cy="22" r="2.5" fill="white" opacity="0.9"/>
    <circle cx="22" cy="21" r="2.5" fill="white" opacity="0.9"/>
  </svg>`,

  mv: `<svg viewBox="0 0 36 36" fill="none">
    <defs><filter id="glow2" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2" result="coloredBlur"/><feMerge><feMergeNode in="coloredBlur"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
    <circle cx="18" cy="18" r="16" fill="currentColor" opacity="0.15" filter="url(#glow2)"/>
    <circle cx="18" cy="18" r="12" fill="currentColor" opacity="0.25"/>
    <circle cx="18" cy="18" r="8" fill="currentColor"/>
    <circle cx="18" cy="18" r="10" stroke="currentColor" stroke-width="1" opacity="0.5">
      <animate attributeName="r" values="10;12;10" dur="2s" repeatCount="indefinite"/>
      <animate attributeName="opacity" values="0.5;0.2;0.5" dur="2s" repeatCount="indefinite"/>
    </circle>
    <rect x="11" y="14" width="14" height="10" rx="1.5" stroke="white" stroke-width="1.3" opacity="0.9"/>
    <circle cx="18" cy="19" r="3" fill="white" opacity="0.85"/>
    <path d="M11 16l4 1.5-4 1.5" stroke="white" stroke-width="1" opacity="0.9"/>
  </svg>`,

  concert: `<svg viewBox="0 0 36 36" fill="none">
    <defs><filter id="glow3" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2" result="coloredBlur"/><feMerge><feMergeNode in="coloredBlur"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
    <circle cx="18" cy="18" r="16" fill="currentColor" opacity="0.15" filter="url(#glow3)"/>
    <circle cx="18" cy="18" r="12" fill="currentColor" opacity="0.25"/>
    <circle cx="18" cy="18" r="8" fill="currentColor"/>
    <circle cx="18" cy="18" r="10" stroke="currentColor" stroke-width="1" opacity="0.5">
      <animate attributeName="r" values="10;12;10" dur="2s" repeatCount="indefinite"/>
      <animate attributeName="opacity" values="0.5;0.2;0.5" dur="2s" repeatCount="indefinite"/>
    </circle>
    <path d="M14 24V14l6-1v7" stroke="white" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" opacity="0.9"/>
    <path d="M22 16l3-1v6l-3-1" stroke="white" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" opacity="0.9"/>
    <circle cx="14" cy="22" r="2" fill="white" opacity="0.9"/>
    <circle cx="22" cy="20" r="2" fill="white" opacity="0.9"/>
  </svg>`,

  eason_local: `<svg viewBox="0 0 36 36" fill="none">
    <defs><filter id="glow4" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2" result="coloredBlur"/><feMerge><feMergeNode in="coloredBlur"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
    <circle cx="18" cy="18" r="16" fill="currentColor" opacity="0.15" filter="url(#glow4)"/>
    <circle cx="18" cy="18" r="12" fill="currentColor" opacity="0.25"/>
    <circle cx="18" cy="18" r="8" fill="currentColor"/>
    <circle cx="18" cy="18" r="10" stroke="currentColor" stroke-width="1" opacity="0.5">
      <animate attributeName="r" values="10;12;10" dur="2s" repeatCount="indefinite"/>
      <animate attributeName="opacity" values="0.5;0.2;0.5" dur="2s" repeatCount="indefinite"/>
    </circle>
    <circle cx="18" cy="18" r="10" stroke="white" stroke-width="1" opacity="0.5"/>
    <path d="M12 18h12M18 12v12" stroke="white" stroke-width="1.5" stroke-linecap="round" opacity="0.9"/>
  </svg>`,
} as const;