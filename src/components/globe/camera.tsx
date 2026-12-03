import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { Location } from '@/data/locations';
import { cityPhaseAtLeast, type CityPhase } from '@/utils/story-flow';
import type { MusicKind } from '@/utils/music-kind';
import { DECADE_PRESETS, GLOBE_PRESET, EARTH_RADIUS } from './constants';
import { latLngToVector3, _v1, _v2, _v3 } from './geo';
import { useReducedMotion, bloomColorFor } from './shared';
import { EarthSphere } from './earth-sphere';
import { CityMarkers } from './markers';
import { GlobeArcs, ButterflyFlow } from './connections';
import { CityPetalBurst } from './petals';
import { LyricHalo } from './lyric-halo';
import ConcertMarkers from './concert-markers';

// Camera distance from the globe center when a city is focused. Closer than
// the decade presets (~5.1) so the selected city fills more of the view.
const FOCUS_DISTANCE = 3.9;

export function CameraRig({
  activeDecade = '2010',
  focus,
  cityPhase,
}: {
  activeDecade?: string;
  focus?: { lat: number; lng: number } | null;
  cityPhase?: CityPhase;
}) {
  const { camera } = useThree();
  const reducedMotion = useReducedMotion();
  const target = useMemo(() => new THREE.Vector3(...(DECADE_PRESETS[activeDecade] ?? DECADE_PRESETS['2010']).camera), [activeDecade]);

  useFrame(() => {
    // GlobeGroup owns the camera once the story reaches 'flying' (and a city
    // is focused). Before that - breathing/blooming - we keep the decade lerp
    // so the bloom reads on the static decade framing before the fly begins.
    if (focus && cityPhaseAtLeast(cityPhase, 'flying')) return;
    // Reduced-motion: settle to the decade camera quickly, not a slow glide.
    camera.position.lerp(target, reducedMotion ? 0.12 : 0.035);
    camera.lookAt(0.2, -0.02, 0);
    camera.updateProjectionMatrix();
  });

  return null;
}

export function GlobeGroup({
  selectedLocationId,
  activeDecade = '2010',
  explorerActive,
  onHover,
  onSelect,
  checkedIds,
  wishedIds,
  focus,
  focusCountry,
  focusLocation,
  bloomKey,
  cityPhase,
  activeGenre,
  showConcerts,
}: {
  selectedLocationId?: string;
  activeDecade?: string;
  explorerActive: boolean;
  onHover: (location: Location | null) => void;
  onSelect: (location: Location) => void;
  checkedIds?: Set<string>;
  wishedIds?: Set<string>;
  focus?: { lat: number; lng: number } | null;
  focusCountry?: string;
  focusLocation?: Location | null;
  bloomKey: string;
  cityPhase?: CityPhase;
  activeGenre?: MusicKind | null;
  showConcerts?: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const { camera } = useThree();
  const reducedMotion = useReducedMotion();
  const flying = focus && cityPhaseAtLeast(cityPhase, 'flying');

  useFrame((_, delta) => {
    const preset = DECADE_PRESETS[activeDecade] ?? DECADE_PRESETS['2010'];
    const g = groupRef.current;
    if (!g) return;

    const targetPosition = _v1.set(...(explorerActive ? preset.explorerPosition : preset.landingPosition));
    g.position.lerp(targetPosition, 0.035);
    g.scale.lerp(_v2.setScalar(explorerActive ? preset.explorerScale : preset.landingScale), 0.035);
    g.rotation.x = THREE.MathUtils.lerp(g.rotation.x, preset.rotation[0], 0.02);
    g.rotation.z = THREE.MathUtils.lerp(g.rotation.z, preset.rotation[2], 0.02);
    if (flying) {
      // Pause autorotation and ease yaw back to the decade's base so the
      // focused city settles into a stable, canonical framing.
      g.rotation.y = THREE.MathUtils.lerp(g.rotation.y, preset.rotation[1], 0.04);
    } else if (!reducedMotion) {
      // Reduced-motion: stop the ambient autorotation (a slow spin is a
      // common vestibular trigger). The decade framing still settles via
      // the lerps above.
      g.rotation.y += delta * (explorerActive ? GLOBE_PRESET.autoRotateSpeed : GLOBE_PRESET.autoRotateSpeed * 0.45);
    }

    // Fly the camera to the focused city, but only once the story reaches
    // 'flying'. During 'blooming' the camera stays on the decade lerp so the
    // flower opens on a static frame before the fly begins. The city's world
    // position is computed from the group's LIVE transform (quaternion +
    // scale + position) rather than a preset-derived guess, so the camera
    // always points at the real city. Scratch vectors avoid per-frame allocs.
    if (flying) {
      const localPos = latLngToVector3(focus!.lat, focus!.lng, EARTH_RADIUS, _v1);
      const cityWorld = localPos.applyQuaternion(g.quaternion).multiplyScalar(g.scale.x).add(g.position);
      const normal = _v2.copy(cityWorld).sub(g.position).normalize();
      const camTarget = _v3.copy(normal).multiplyScalar(FOCUS_DISTANCE).add(cityWorld);
      // Reduced-motion: snap toward the city quickly (high lerp) instead of a
      // slow drift, so the camera move is brief and direct, not a long glide.
      camera.position.lerp(camTarget, reducedMotion ? 0.16 : 0.05);
      // Snap to rest once close enough, so the camera has a definite "arrived"
      // beat instead of asymptotically drifting forever - the lerp above never
      // truly reaches the target. Gives the story flow a settled endpoint.
      if (camera.position.distanceTo(camTarget) < 0.015) camera.position.copy(camTarget);
      camera.lookAt(cityWorld);
      camera.updateProjectionMatrix();
    }
  });

  return (
    <group ref={groupRef} position={GLOBE_PRESET.position} scale={GLOBE_PRESET.scale} rotation={GLOBE_PRESET.rotation}>
      <EarthSphere />
      <CityMarkers selectedLocationId={selectedLocationId} interactive={explorerActive} onHover={onHover} onSelect={onSelect} checkedIds={checkedIds} wishedIds={wishedIds} activeGenre={activeGenre} />
      <GlobeArcs />
      <ConcertMarkers visible={showConcerts ?? false} activeDecade={activeDecade} />
      {/* Surface bloom on the focused city - only spawns at 'petals' so the
          fly happens before the petals, matching the story beat order.
          Skipped under reduced-motion (decorative burst, not essential). */}
      {focus && focusCountry && bloomKey && cityPhaseAtLeast(cityPhase, 'petals') && !reducedMotion && (
        <CityPetalBurst key={`burst-${bloomKey}`} lat={focus.lat} lng={focus.lng} color={bloomColorFor(focusCountry)} />
      )}
      {/* Music-connection butterflies: from the focused city, fly along the
          arcs to every city sharing a song with it. Spawns at 'petals'. Under
          reduced-motion the arcs stay (connections visible) but butterflies
          rest at the arc midpoint instead of traveling. */}
      {focusLocation && bloomKey && cityPhaseAtLeast(cityPhase, 'petals') && (
        <ButterflyFlow key={`butterflies-${bloomKey}`} origin={focusLocation} color={bloomColorFor(focusLocation.country)} />
      )}
      {/* Lyric halo: the city's own lyric floats around it once you've
          "arrived" (city phase, after the fly). Music covers the city. */}
      {focus && focusLocation && cityPhaseAtLeast(cityPhase, 'city') && (
        <LyricHalo key={`lyric-${bloomKey}`} lat={focus.lat} lng={focus.lng} lyric={focusLocation.songs[0]?.lyric ?? ''} />
      )}
    </group>
  );
}
