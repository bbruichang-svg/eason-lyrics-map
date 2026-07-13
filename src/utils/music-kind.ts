// Music "kind" taxonomy for city markers - the visual identity color a city
// wears when no user state (checked/wished/selected) overrides it. Derived
// purely from existing Location fields (tour / country / lyric keywords) so
// the GENRES legend in page.tsx and the marker colors in Globe3D stay in sync
// from one source instead of being hand-mirrored.
//
// The 5 kinds map onto the existing cold+floral palette CSS vars:
//   live   -> --concert-color   (珊瑚橙)  tour cities
//   home   -> --eason-local-color (银杏金) Hong Kong, Eason's home
//   memory -> --mv-color       (紫)     historical/event lyrics
//   mv     -> --lyric-color    (樱粉)   MV-shot landmarks
//   lyric  -> --accent         (青)     default lyric landmark
//
// MV/MEMORY use small curated sets (a design judgement, not hard data) - keep
// them editable here if a city feels miscategorized.

import { LOCATIONS, type Location } from '@/data/locations';

// Each kind carries TWO color representations, kept side by side so the
// kind->color mapping stays single-sourced:
//   color - CSS var string, for DOM (the GENRES legend). Resolves at runtime
//          so it tracks the palette in globals.css.
//   hex   - literal hex, for Three.js materials (meshBasicMaterial color does
//          NOT understand CSS vars). Keep in sync with globals.css if a
//          palette var changes - they're co-located here for that reason.
export const MUSIC_KINDS = [
  { key: 'live',   label: 'LIVE',   color: 'var(--concert-color)',    hex: '#FF835A' },
  { key: 'home',   label: 'HOME',   color: 'var(--eason-local-color)', hex: '#FFB938' },
  { key: 'memory', label: 'MEMORY', color: 'var(--mv-color)',          hex: '#8E6EFF' },
  { key: 'mv',     label: 'MV',     color: 'var(--lyric-color)',        hex: '#F48FB1' },
  { key: 'lyric',  label: 'LYRIC',  color: 'var(--accent)',             hex: '#44E8FF' },
] as const;

export type MusicKind = (typeof MUSIC_KINDS)[number]['key'];

// Historical / geopolitical event cities - "memory of times and places past".
const MEMORY_CITIES = new Set(['中英谈判', '关西', '东德', '东欧', '波斯湾']);
// Landmarks that read as "would be shot into a music video".
const MV_CITIES = new Set([
  '时代广场', '第五街', '摩天轮', '好莱坞', '荷里活', '拉斯维加斯', '迪士尼乐园', '大峡谷',
]);
// Lyric keywords that mark a song as historical/event-flavoured.
const MEMORY_LYRIC_RE = /谈判|地震|开放|剧变|政变/;

export function getMusicKind(location: Location): MusicKind {
  if (location.tour) return 'live';
  if (location.country.includes('香港') || location.city === '香港') return 'home';
  const lyric = location.songs[0]?.lyric ?? '';
  if (MEMORY_CITIES.has(location.name) || MEMORY_LYRIC_RE.test(lyric)) return 'memory';
  if (MV_CITIES.has(location.name)) return 'mv';
  return 'lyric';
}

// Hex color for Three.js material colors (marker cores/rings). CSS vars can't
// be passed to THREE.Color - use the literal hex from MUSIC_KINDS.
export const musicKindHex = (location: Location): string => {
  const kind = getMusicKind(location);
  return MUSIC_KINDS.find((k) => k.key === kind)?.hex ?? '#44E8FF';
};

// Cities grouped by shared song name - the connection graph for ButterflyFlow.
// Two cities are "musically connected" if any of their songs share a name.
// Built once at module load. Only families with >=2 members are kept (solo
// songs have no connections).
export const SONG_FAMILY: Map<string, Location[]> = (() => {
  const bySong = new Map<string, Location[]>();
  for (const loc of LOCATIONS) {
    for (const song of loc.songs) {
      const list = bySong.get(song.name) ?? [];
      list.push(loc);
      bySong.set(song.name, list);
    }
  }
  const families = new Map<string, Location[]>();
  for (const [songName, locs] of bySong) {
    if (locs.length >= 2) families.set(songName, locs);
  }
  return families;
})();

// Returns the OTHER locations that share a song with the given city - the
// destinations butterflies fly to when this city is selected. Deduped (a city
// may share multiple songs with the selection; each sibling appears once).
export function siblingCities(location: Location): Location[] {
  const seen = new Set<string>();
  const siblings: Location[] = [];
  for (const locs of SONG_FAMILY.values()) {
    if (!locs.some((l) => l.id === location.id)) continue;
    for (const l of locs) {
      if (l.id !== location.id && !seen.has(l.id)) {
        seen.add(l.id);
        siblings.push(l);
      }
    }
  }
  return siblings;
}
