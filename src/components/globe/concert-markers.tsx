'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CONCERT_CITIES } from '@/data/concerts';
import { MARKER_RADIUS } from './constants';
import { latLngToVector3, surfaceQuaternion } from './geo';
import { useReducedMotion } from './shared';

// Concert-tour markers: a second layer on the globe showing every city where
// Eason has held a concert. Visually distinct from lyric markers: no flowers,
// no petals, no sonar ping - flat circles sized by show count (log scale),
// single color (concert-color coral #FF835A). No interaction (they don't
// map to Location objects), so they overlay without disturbing the lyric
// marker UX.

const CONCERT_COLOR = '#FF835A';
// Map show count to radius:  1 -> 0.012,  97 (HK) -> 0.035
const LOG_BASE = 1.4;
const MIN_RADIUS = 0.012;
const RADIUS_SCALE = 0.023;

function showRadius(shows: number): number {
  return MIN_RADIUS + Math.log(1 + shows) / Math.log(LOG_BASE) * RADIUS_SCALE;
}

function showOpacity(shows: number): number {
  return 0.55 + Math.min(shows / 50, 0.4);
}

interface ConcertMarkersProps {
  visible: boolean;
  activeDecade: string;
}

export default function ConcertMarkers({ visible, activeDecade }: ConcertMarkersProps) {
  const reducedMotion = useReducedMotion();
  const groupRef = useRef<THREE.Group>(null);
  const opacity = useRef(visible ? 1 : 0);
  // Per-marker opacity driven by activeDecade. When the decade changes, cities
  // not active in that decade fade out (target 0) while active ones fade in
  // (target 1) — soft transition instead of a hard pop. Length matches the
  // markers array (always CONCERT_CITIES.length); values persist across
  // decade changes so damping is continuous.
  const decadeOpacity = useRef<number[]>([]);
  // Whether the group should be in the scene at all. Driven by an effect so
  // the mount/unmount decision happens after the fade-out frame loop drops
  // opacity below threshold — not synchronously during render off a ref.
  const [mounted, setMounted] = useState(visible);

  useEffect(() => {
    if (!visible) return;
    // Defer the mount via rAF so setState doesn't fire synchronously inside
    // the effect body (react-hooks/set-state-in-effect). The visible→true
    // transition is rare (user toggle), so a one-frame delay is invisible.
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, [visible]);

  const activeDecadeYear = Number(activeDecade);

  const markers = useMemo(() => CONCERT_CITIES.map((city) => {
    const pos = latLngToVector3(city.lat, city.lng, MARKER_RADIUS);
    const quat = surfaceQuaternion(pos);
    const radius = showRadius(city.shows);
    const baseOpacity = showOpacity(city.shows);
    const decadeActive = city.decadesActive.includes(activeDecadeYear);
    return { city, pos, quat, radius, baseOpacity, decadeActive };
  }), [activeDecadeYear]);

  // Initialize per-marker decade opacity to match each marker's target on
  // first mount (avoids a flash of all-visible before the first damp). Also
  // resync if the markers array length ever changes (defensively — currently
  // it never does since CONCERT_CITIES is static).
  useEffect(() => {
    if (decadeOpacity.current.length !== markers.length) {
      decadeOpacity.current = markers.map((m) => (m.decadeActive ? 1 : 0));
    }
  }, [markers]);

  useFrame((_, delta) => {
    const layerTarget = visible ? 1 : 0;
    opacity.current = THREE.MathUtils.damp(opacity.current, layerTarget, 6, delta);
    const o = opacity.current;
    if (groupRef.current) {
      groupRef.current.children.forEach((child, i) => {
        const marker = markers[i];
        const decadeTarget = marker?.decadeActive ? 1 : 0;
        const cur = decadeOpacity.current[i] ?? 0;
        const damped = THREE.MathUtils.damp(cur, decadeTarget, 6, delta);
        decadeOpacity.current[i] = damped;
        const g = child as THREE.Group;
        g.children.forEach((mesh) => {
          const m = mesh as THREE.Mesh;
          if (m.material) {
            const mat = m.material as THREE.MeshBasicMaterial;
            mat.opacity = o * damped * (mat.userData?.baseOpacity ?? 1);
          }
        });
      });
    }
    // Once faded out, unmount to drop the draw cost until next toggled on.
    if (!visible && o < 0.01 && mounted) setMounted(false);
  });

  if (!mounted) return null;

  return (
    <group ref={groupRef}>
      {markers.map((m) => (
        <group key={m.city.id} position={m.pos} quaternion={m.quat}>
          <mesh position={[0, 0, 0.008]}>
            <sphereGeometry args={[m.radius * 0.4, 14, 14]} />
            <meshBasicMaterial
              color={CONCERT_COLOR}
              transparent
              opacity={0}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              userData={{ baseOpacity: m.baseOpacity }}
            />
          </mesh>
          <mesh position={[0, 0, 0.008]}>
            <ringGeometry args={[m.radius * 0.5, m.radius, 32]} />
            <meshBasicMaterial
              color={CONCERT_COLOR}
              transparent
              opacity={0}
              side={THREE.DoubleSide}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              userData={{ baseOpacity: m.baseOpacity * 0.6 }}
            />
          </mesh>
          {/* 外围光晕 */}
          <mesh position={[0, 0, 0.008]}>
            <ringGeometry args={[m.radius * 1.0, m.radius * 1.25, 32]} />
            <meshBasicMaterial
              color={CONCERT_COLOR}
              transparent
              opacity={0}
              side={THREE.DoubleSide}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              userData={{ baseOpacity: reducedMotion ? 0.05 : m.baseOpacity * 0.2 }}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}