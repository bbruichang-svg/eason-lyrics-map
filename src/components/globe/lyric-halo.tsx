import { useMemo } from 'react';
import { Html } from '@react-three/drei';
import { EARTH_RADIUS } from './constants';
import { latLngToVector3, surfaceQuaternion } from './geo';
import { useReducedMotion } from './shared';

// Music covers the city: the selected city's first-song lyric is shown as a
// few fragments orbiting just above the surface, slowly pulsing. This is the
// "flowers cover the face" beat translated to "music covers the city".
//
// Rendered via drei <Html> (not <Text>) so CJK lyrics work off system fonts -
// no CJK webfont fetch (consistent with the font-slimming done earlier). Html
// projects a 3D point to the screen and billboards, so fragments track the
// city as the globe rotates and stay readable. distanceFactor scales them
// with camera distance; gated to the 'city' phase so they only appear once
// the camera has finished flying in (avoids huge text mid-fly).
export function LyricHalo({ lat, lng, lyric }: { lat: number; lng: number; lyric: string }) {
  const reducedMotion = useReducedMotion();
  const position = useMemo(() => latLngToVector3(lat, lng, EARTH_RADIUS), [lat, lng]);
  const quat = useMemo(() => surfaceQuaternion(position), [position]);
  // Split the lyric line into 2-3 fragments on punctuation; fall back to the
  // whole line if it doesn't split cleanly.
  const fragments = useMemo(() => {
    if (!lyric) return [] as string[];
    const parts = lyric.split(/[,，。；;！!？?]/).map((s) => s.trim()).filter(Boolean);
    return parts.length >= 2 ? parts.slice(0, 3) : [lyric];
  }, [lyric]);

  if (fragments.length === 0) return null;

  return (
    <group position={position} quaternion={quat}>
      {fragments.map((frag, i) => {
        const angle = (i / fragments.length) * Math.PI * 2;
        const r = 0.16;
        return (
          <Html
            key={i}
            center
            distanceFactor={6}
            position={[Math.cos(angle) * r, Math.sin(angle) * r, 0.05]}
            style={{ pointerEvents: 'none' }}
          >
            <span className={reducedMotion ? 'lyric-fragment-static' : 'lyric-fragment'} style={!reducedMotion ? { animationDelay: `${i * 1.3}s` } : undefined}>
              {frag}
            </span>
          </Html>
        );
      })}
    </group>
  );
}
