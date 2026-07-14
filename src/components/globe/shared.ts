import { useEffect, useState } from 'react';
import * as THREE from 'three';

// Tracks prefers-reduced-motion so motion-heavy submodules can gate their
// animations. Shared (7+ call sites) so it lives here rather than duplicated.
export function useReducedMotion() {
  const [reduced, setReduced] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handler = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);
  return reduced;
}

// Bloom color per country - the marker's "skin" color when it blooms. Maps
// the Fear-and-Dreams floral palette onto regions so every city opens into a
// colored flower instead of the ~half that the original 6-entry map covered
// (the rest fell back to plain white). Regionally grouped for cohesion: East
// Asia gold/pink, Europe cool blues/lavender, Americas coral/green, etc.
// State colors (checked cyan / wished pink / concert coral) still overlay this
// via markerStyle.color; bloomColor is the base floral hue, used only when
// the marker opens into a flower, and is chosen to contrast with state colors.
//
// `includes` is substring matching, so MORE-SPECIFIC keys must come first:
// "中国香港" must be checked before "中国" or it'd match the China gold.
const COUNTRY_BLOOM_COLOR: Record<string, string> = {
  // East Asia - golds & pinks
  '中国香港': '#FF6FB5', // 霓虹洋红 neon magenta (HK nights)
  '中国澳门': '#FFB938', // 银杏金 ginkgo gold
  '中国':    '#FFB938',   // 银杏金 ginkgo gold
  '台湾':    '#F48FB1',   // 樱粉 cherry pink
  '日本':    '#F48FB1',   // 樱花 sakura pink
  // Southeast Asia - tropical
  '泰国':    '#FF835A',   // 珊瑚 coral
  '马来西亚': '#5CEB6A',  // 热带绿 tropical green
  '印尼':    '#5CEB6A',   // 热带绿 tropical green
  // Middle East - amber/gold
  '伊朗':    '#FFB938',
  '伊拉克':  '#FFB938',
  '波斯湾':  '#FFB938',
  // Europe - cool blues & lavender
  '英国':    '#44E8FF',   // 科技蓝青 tech cyan
  '法国':    '#8E6EFF',   // 薰衣草 lavender
  '瑞士':    '#8E6EFF',   // alpine lavender
  '德国':    '#5C8EFF',   // 钢蓝 steel blue
  '波兰':    '#5C8EFF',
  '瑞典':    '#44E8FF',   // nordic cyan
  '捷克':    '#8E6EFF',
  '意大利':  '#FF835A',   // 赤陶 terracotta
  '西班牙':  '#FF835A',
  '俄罗斯':  '#8E6EFF',   // lavender
  // Americas
  '美国':    '#FF835A',   // coral
  '巴西':    '#5CEB6A',   // tropical green
  '秘鲁':    '#FFB938',   // Inca gold
  // Oceania
  '澳大利亚': '#5CEB6A',
  '新西兰':  '#44E8FF',   // cyan
  // Africa - desert gold & savanna
  '埃及':    '#FFB938',
  '肯尼亚':  '#5CEB6A',   // savanna
  '阿尔及利亚': '#FFB938',
  // Polar / equator
  '北极':    '#A8E6FF',   // ice
  '赤道':    '#F7F7F7',   // white
};
const DEFAULT_BLOOM_COLOR = '#F7F7F7';

export function bloomColorFor(country: string): string {
  // country may be a compound string like "中国 香港"; match on includes so
  // both "日本" and "日本 东京" resolve to sakura pink.
  for (const key of Object.keys(COUNTRY_BLOOM_COLOR)) {
    if (country.includes(key)) return COUNTRY_BLOOM_COLOR[key];
  }
  return DEFAULT_BLOOM_COLOR;
}

// A teardrop/petal shape (pointed at the base, rounded at the tip) shared by
// the bloom petals, the burst petals, and the butterfly wings. Memoized once
// at module load so every consumer draws the same geometry.
const PETAL_SHAPE = (() => {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(0.5, 0.2, 0.5, 0.9, 0, 1.2);
  s.bezierCurveTo(-0.5, 0.9, -0.5, 0.2, 0, 0);
  return s;
})();
export const PETAL_GEOMETRY = new THREE.ShapeGeometry(PETAL_SHAPE);
PETAL_GEOMETRY.center();
