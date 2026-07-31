'use client';

import { useCallback, useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Stars } from '@react-three/drei';
import { EffectComposer, Bloom } from '@react-three/postprocessing';
import * as THREE from 'three';
import type { Location } from '@/data/locations';
import { cityPhaseAtLeast, type CityPhase } from '@/utils/story-flow';
import type { MusicKind } from '@/utils/music-kind';
import { CAMERA_PRESET, LIGHTING_PRESET } from './constants';
import { CameraRig, GlobeGroup } from './camera';
import { OrbitPetals } from './petals';

export default function Globe3D({
  selectedLocationId,
  activeDecade = '2010',
  explorerActive,
  onCityHover,
  onCitySelect,
  checkedIds,
  wishedIds,
  focusLat,
  focusLng,
  focusCountry,
  focusLocation,
  cityPhase,
  activeGenre,
  showConcerts,
}: {
  selectedLocationId?: string;
  activeDecade?: string;
  explorerActive: boolean;
  onCityHover: (location: Location | null) => void;
  onCitySelect: (location: Location) => void;
  checkedIds?: Set<string>;
  wishedIds?: Set<string>;
  focusLat?: number;
  focusLng?: number;
  focusCountry?: string;
  focusLocation?: Location | null;
  cityPhase?: CityPhase;
  activeGenre?: MusicKind | null;
  showConcerts?: boolean;
}) {
  const handleHover = useCallback((location: Location | null) => onCityHover(location), [onCityHover]);
  const handleSelect = useCallback((location: Location) => onCitySelect(location), [onCitySelect]);

  // Resolve the selected city's lat/lng into a focus target shared by
  // CameraRig (which yields) and GlobeGroup (which flies to it). Memoized so
  // the child components get a stable reference instead of a fresh object
  // every render.
  const focus = useMemo(
    () => (focusLat != null && focusLng != null ? { lat: focusLat, lng: focusLng } : null),
    [focusLat, focusLng],
  );

  // A string key derived from the focused city. Passing it as `key` to
  // CityPetalBurst remounts (and thus replays) the bloom each time the focus
  // moves to a different city; an empty string (no focus) leaves it unmounted.
  // No state/effect needed - the prop change drives the remount directly.
  const bloomKey = focus ? `${focus.lat.toFixed(3)},${focus.lng.toFixed(3)}` : '';

  // Detect WebGL support once on mount; render a static fallback if unavailable
  // so the page doesn't white-screen when <Canvas> would throw.
  const [webglSupported] = useState(() => {
    if (typeof window === 'undefined') return true; // assume supported during SSR
    try {
      const canvas = document.createElement('canvas');
      return !!(window.WebGLRenderingContext && (canvas.getContext('webgl') || canvas.getContext('experimental-webgl')));
    } catch {
      return false;
    }
  });

  if (!webglSupported) {
    return (
      <div className="absolute inset-0 z-[0] flex items-center justify-center">
        <div className="text-center px-6" style={{ maxWidth: 360 }}>
          <div
            className="mx-auto mb-4 rounded-full flex items-center justify-center"
            style={{ width: 64, height: 64, background: 'rgba(var(--lyric-rgb),0.12)', border: '1px solid rgba(var(--lyric-rgb),0.2)' }}
          >
            <span style={{ color: 'var(--lyric-color)', fontSize: 28 }}>🌍</span>
          </div>
          <p className="text-sm font-display mb-1" style={{ color: 'var(--text-secondary)' }}>3D 地球无法加载</p>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            你的浏览器不支持 WebGL。请使用现代浏览器访问，或从城市卡片浏览地点。
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="absolute inset-0 z-[0]">
      <Canvas
        camera={{ position: CAMERA_PRESET.position, fov: CAMERA_PRESET.fov }}
        dpr={[1, 1.5]}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.12 }}
        style={{ background: 'transparent' }}
        aria-label="3D 地球：陈奕迅歌词地标分布图，可拖拽旋转，点击亮起的城市标记查看详情"
      >
        <color attach="background" args={['#050608']} />
        <Stars radius={160} depth={90} count={7500} factor={4.5} saturation={0} fade speed={0.08} />
        <OrbitPetals />

        <ambientLight intensity={LIGHTING_PRESET.ambient} />

        <CameraRig activeDecade={activeDecade} focus={focus} cityPhase={cityPhase} />
        <GlobeGroup
          selectedLocationId={selectedLocationId}
          activeDecade={activeDecade}
          explorerActive={explorerActive}
          onHover={handleHover}
          onSelect={handleSelect}
          checkedIds={checkedIds}
          wishedIds={wishedIds}
          focus={focus}
          focusCountry={focusCountry}
          focusLocation={focusLocation}
          bloomKey={bloomKey}
          cityPhase={cityPhase}
          activeGenre={activeGenre}
          showConcerts={showConcerts}
        />

        <OrbitControls
          enabled={explorerActive && !cityPhaseAtLeast(cityPhase, 'flying')}
          enablePan={false}
          enableZoom
          minDistance={3.3}
          maxDistance={7.4}
          autoRotate={false}
          enableDamping
          dampingFactor={0.06}
          rotateSpeed={0.5}
        />

        <EffectComposer>
          <Bloom
            intensity={0.9}
            luminanceThreshold={0.6}
            luminanceSmoothing={0.6}
            mipmapBlur={false}
          />
        </EffectComposer>
      </Canvas>
    </div>
  );
}
