import { useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { LOCATIONS, type Location } from '@/data/locations';
import { musicKindHex, getMusicKind, type MusicKind } from '@/utils/music-kind';
import { MARKER_RADIUS } from './constants';
import { latLngToVector3, surfaceQuaternion, _v1, _v2, _v3 } from './geo';
import { useReducedMotion, bloomColorFor, PETAL_GEOMETRY } from './shared';
import { PetalBurst } from './petals';

export type MarkerItem = {
  id: string;
  lat: number;
  lng: number;
  label: string;
  city: string;
  country: string;
  locations: Location[];
  representative: Location;
  cluster: boolean;
};

// Cities whose many landmarks collapse into a single cluster marker.
const DENSE_CLUSTER_CITIES = new Set(['香港', '东京', '伦敦', '纽约', '洛杉矶', '台北']);

function locationPriority(location: Location) {
  const isHongKong = location.country.includes('香港') || location.city === '香港';
  const concert = !!location.tour;
  if (isHongKong) return 5;
  if (concert) return 4;
  if (location.isHot) return 3;
  if (location.songs.length > 1) return 2;
  return 1;
}

function clusterLocations(locations: Location[]): MarkerItem[] {
  const denseGroups = new Map<string, Location[]>();
  const standalone: Location[] = [];

  for (const location of locations) {
    if (DENSE_CLUSTER_CITIES.has(location.city)) {
      const list = denseGroups.get(location.city) ?? [];
      list.push(location);
      denseGroups.set(location.city, list);
    } else {
      standalone.push(location);
    }
  }

  const clustered = Array.from(denseGroups.entries()).map(([city, items]) => {
    const representative = [...items].sort((a, b) => locationPriority(b) - locationPriority(a))[0];
    const lat = items.reduce((sum, item) => sum + item.lat, 0) / items.length;
    const lng = items.reduce((sum, item) => sum + item.lng, 0) / items.length;
    return {
      id: `cluster-${city}`,
      lat,
      lng,
      label: city,
      city,
      country: representative.country,
      locations: items,
      representative,
      cluster: items.length > 1,
    };
  });

  return [
    ...clustered,
    ...standalone.map((location) => ({
      id: location.id,
      lat: location.lat,
      lng: location.lng,
      label: location.name,
      city: location.city,
      country: location.country,
      locations: [location],
      representative: location,
      cluster: false,
    })),
  ];
}

function markerStyle(item: MarkerItem, selected: boolean, isChecked: boolean, isWished: boolean) {
  const priority = Math.max(...item.locations.map(locationPriority));
  // Semantic state colors aligned to the cold+floral palette: checked -> cyan,
  // wished -> sakura pink, selected -> white. When no state applies, the base
  // color is the city's music-kind color (live/home/memory/mv/lyric) - the same
  // palette the GENRES legend shows - so the legend reflects what's on the
  // globe. State overrides kind (a checked city is cyan regardless of genre).
  // (The old concert/hongKong special cases collapse into the live/home kinds.)
  // Uses the hex literal (musicKindHex) because THREE.Color can't parse CSS
  // vars; the legend uses the matching var string from MUSIC_KINDS.
  const color = selected
    ? '#f7f7f7'
    : isChecked
    ? '#5CEBFF'
    : isWished
    ? '#F48FB1'
    : musicKindHex(item.representative);
  const featured = selected || isChecked || item.cluster || priority >= 3;
  const bloomColor = bloomColorFor(item.representative.country);

  return {
    color,
    bloomColor,
    core: selected ? 0.034 : isChecked || item.cluster ? 0.030 : featured ? 0.022 : 0.014,
    ring: selected ? 0.120 : isChecked || item.cluster ? 0.102 : featured ? 0.082 : 0.050,
    opacity: selected ? 1 : isChecked || item.cluster ? 0.94 : featured ? 0.82 : 0.42,
    featured,
    isChecked,
    isWished,
  };
}

interface CityMarkerProps {
  item: MarkerItem;
  selected: boolean;
  interactive: boolean;
  onHover: (location: Location | null) => void;
  onSelect: (location: Location) => void;
  isChecked: boolean;
  isWished: boolean;
  activeGenre?: MusicKind | null;
}

function CityMarker({ item, selected, interactive, onHover, onSelect, isChecked, isWished, activeGenre }: CityMarkerProps) {
  const groupRef = useRef<THREE.Group>(null);
  const coreRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const outerRingRef = useRef<THREE.Mesh>(null);
  const coreGlowRef = useRef<THREE.Mesh>(null);
  const checkedRingRef = useRef<THREE.Mesh>(null);
  const diffuseRef = useRef<THREE.Mesh>(null);
  const petalsRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);
  const [frontOpacity, setFrontOpacity] = useState(1);
  // One-shot burst state: fires on the false->true selected transition.
  const [burstKey, setBurstKey] = useState(0);
  const prevSelected = useRef(false);
  const { camera } = useThree();
  const reducedMotion = useReducedMotion();
  const style = useMemo(() => markerStyle(item, selected, isChecked, isWished), [item, selected, isChecked, isWished]);
  const position = useMemo(() => latLngToVector3(item.lat, item.lng, MARKER_RADIUS), [item.lat, item.lng]);
  const quat = useMemo(() => surfaceQuaternion(position), [position]);

  // Genre filter: when a genre is active, markers whose kind doesn't match
  // dim to a faint constellation (kept visible so the map still reads as a
  // whole). The selected city is always exempt - you're looking at it.
  // Uses the representative's kind (same source as bloomColor).
  const dimmed = !!activeGenre && !selected && getMusicKind(item.representative) !== activeGenre;
  // dimOpacity is the instant value (used for the JSX initial opacity so the
  // first painted frame is already correct). dimProgress is the damped
  // animated value (driven in useFrame) so toggling a genre fades markers
  // instead of snapping. dimFactor = the animated multiplier applied to every
  // per-frame opacity write below.
  const dimOpacity = dimmed ? 0.22 : 1;

  // Bloom open progress driven in useFrame (not React state) to avoid a
  // setState every frame. 1 = fully open (selected), 0.6 = half (hovered).
  const openProgress = useRef(0);
  // Animated dim amount (0 = full-bright, 1 = dimmed). Initialized to the
  // current dimmed state so there's no flash on mount.
  const dimProgress = useRef(dimmed ? 1 : 0);

  useFrame(({ clock }, delta) => {
    // Fire the one-shot petal burst on the false->true selected transition.
    if (selected && !prevSelected.current) {
      setBurstKey((k) => k + 1);
    }
    prevSelected.current = selected;

    // Ease openProgress toward its target. Dimmed (genre-filtered-out) markers
    // force closed so their flower doesn't bloom while out of filter.
    const openTarget = dimmed ? 0 : selected ? 1 : hovered ? 0.6 : 0;
    openProgress.current = THREE.MathUtils.damp(openProgress.current, openTarget, 6, delta);

    // Animated dim: damp toward the dimmed target so toggling a genre fades
    // markers in/out instead of snapping. dimFactor multiplies every opacity
    // below (1 = full-bright, 0.22 = dimmed constellation).
    dimProgress.current = THREE.MathUtils.damp(dimProgress.current, dimmed ? 1 : 0, 6, delta);
    const dimFactor = THREE.MathUtils.lerp(1, 0.22, dimProgress.current);

    const pulse = reducedMotion ? 1 : 1 + Math.sin(clock.elapsedTime * 2.2 + item.lat) * 0.14;
    if (coreRef.current) {
      coreRef.current.scale.setScalar((hovered || selected || style.featured ? 1.28 : 1) * pulse);
      const m = coreRef.current.material as THREE.MeshBasicMaterial;
      if (m) m.opacity = (hovered || selected ? 1 : style.opacity) * frontOpacity * dimFactor;
    }
    if (ringRef.current) {
      const ringPulse = reducedMotion ? 1 : 1 + Math.sin(clock.elapsedTime * 1.6 + item.lng) * 0.08;
      ringRef.current.scale.setScalar((hovered || selected ? 1.32 : 1) * ringPulse);
      const m = ringRef.current.material as THREE.MeshBasicMaterial;
      if (m) m.opacity = (hovered || selected ? 0.56 : style.featured ? 0.3 : 0.14) * frontOpacity * dimFactor;
    }
    if (outerRingRef.current) {
      const m = outerRingRef.current.material as THREE.MeshBasicMaterial;
      if (m) m.opacity = (selected ? 0.28 : 0.12) * frontOpacity * dimFactor;
    }
    if (coreGlowRef.current) {
      const m = coreGlowRef.current.material as THREE.MeshBasicMaterial;
      if (m) m.opacity = (hovered || selected ? 0.22 : style.featured ? 0.11 : 0.05) * frontOpacity * dimFactor;
    }
    // Checked markers get an extra slowly-pulsing halo; wished markers breathe.
    // Reduced-motion: hold the halo at a static scale/opacity (no breathing).
    // Dimmed (genre-filtered out): fade the halo with the marker (dimFactor).
    if (checkedRingRef.current) {
      const m = checkedRingRef.current.material as THREE.MeshBasicMaterial;
      if (reducedMotion) {
        checkedRingRef.current.scale.setScalar(1);
        if (m) m.opacity = 0.4 * dimFactor;
      } else {
        const haloPulse = 1 + Math.sin(clock.elapsedTime * 1.1 + item.lat) * 0.18;
        checkedRingRef.current.scale.setScalar(haloPulse);
        if (m) m.opacity = (0.28 + (Math.sin(clock.elapsedTime * 1.1 + item.lat) * 0.5 + 0.5) * 0.22) * dimFactor;
      }
    }

    // Expanding "sonar" diffusion ring for featured/selected markers: grows
    // outward and fades on a loop, drawing the eye to active points.
    // Reduced-motion: hide it (a looping expanding ring is a strong
    // vestibular trigger); the marker's own glow still marks the point.
    // Dimmed: fade out with (1 - dimProgress) so it dies smoothly as the
    // marker dims, rather than snapping off.
    if (diffuseRef.current) {
      const m = diffuseRef.current.material as THREE.MeshBasicMaterial;
      if (reducedMotion) {
        if (m) m.opacity = 0;
      } else {
        const period = 2.5;
        const phase = ((clock.elapsedTime + item.lat) % period) / period;
        // Smaller expansion range + lower peak opacity so the sonar ring
        // reads as a subtle pulse at the point, not a wide halo sweeping out.
        diffuseRef.current.scale.setScalar(1 + phase * 0.8);
        if (m) m.opacity = (1 - phase) * 0.22 * frontOpacity * (1 - dimProgress.current);
      }
    }

    // Bloom petals: fan out, rotate, and scale with openProgress. Hidden when
    // ~closed so non-selected markers stay as plain glowing dots.
    if (petalsRef.current) {
      const op = openProgress.current;
      petalsRef.current.visible = op > 0.02;
      petalsRef.current.children.forEach((child, i) => {
        const mesh = child as THREE.Mesh;
        const angle = (i / 6) * Math.PI * 2;
        const radius = 0.035 + op * 0.06;
        mesh.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, 0.02);
        mesh.rotation.z = angle + Math.PI / 2 + op * 0.4;
        const s = (0.5 + op * 0.7) * 0.028;
        mesh.scale.set(s, s, s);
        const m = mesh.material as THREE.MeshBasicMaterial;
        if (m) m.opacity = op * 0.85 * frontOpacity;
      });
    }

    if (groupRef.current) {
      // Reuse scratch vectors to avoid per-frame allocation/GC churn.
      const worldPosition = _v1;
      groupRef.current.getWorldPosition(worldPosition);
      const normal = _v2.copy(worldPosition).normalize();
      const cameraDirection = _v3.copy(camera.position).sub(worldPosition).normalize();
      const facing = normal.dot(cameraDirection);
      const nextOpacity = facing > 0.08 ? 1 : facing > -0.15 ? 0.32 : 0.08;
      if (Math.abs(nextOpacity - frontOpacity) > 0.05) setFrontOpacity(nextOpacity);
    }
  });

  const activeOpacity = frontOpacity * (hovered || selected ? 1 : style.opacity) * dimOpacity;

  return (
    <group
      ref={groupRef}
      position={position}
      quaternion={quat}
      onClick={(event) => {
        event.stopPropagation();
        if (interactive) onSelect(item.representative);
      }}
      onPointerOver={(event) => {
        event.stopPropagation();
        if (interactive && frontOpacity > 0.2) {
          setHovered(true);
          onHover(item.representative);
        }
      }}
      onPointerOut={() => {
        if (!interactive) return;
        setHovered(false);
        onHover(null);
      }}
    >
      <mesh ref={ringRef}>
        <ringGeometry args={[style.ring * 0.7, style.ring, 44]} />
        <meshBasicMaterial
          color={style.color}
          transparent
          opacity={(hovered || selected ? 0.56 : style.featured ? 0.3 : 0.14) * frontOpacity * dimOpacity}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {(style.featured || item.cluster || selected) && (
        <mesh ref={outerRingRef} scale={1.3}>
          <ringGeometry args={[style.ring * 1.06, style.ring * 1.22, 52]} />
          <meshBasicMaterial
            color={style.color}
            transparent
            opacity={(selected ? 0.28 : 0.12) * frontOpacity * dimOpacity}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      )}

      <mesh ref={coreRef} position={[0, 0, 0.014]}>
        <sphereGeometry args={[style.core, 18, 18]} />
        <meshBasicMaterial color={style.color} transparent opacity={activeOpacity} blending={THREE.AdditiveBlending} />
      </mesh>

      <mesh ref={coreGlowRef} position={[0, 0, 0.014]} scale={hovered || selected ? 3.0 : style.featured ? 2.2 : 1.6}>
        <sphereGeometry args={[style.core, 18, 18]} />
        <meshBasicMaterial
          color={style.color}
          transparent
          opacity={(hovered || selected ? 0.22 : style.featured ? 0.11 : 0.05) * frontOpacity * dimOpacity}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Expanding diffusion ring for featured/selected markers (sonar ping) */}
      {(style.featured || selected) && (
        <mesh ref={diffuseRef} position={[0, 0, 0.014]}>
          <ringGeometry args={[style.ring, style.ring * 1.08, 48]} />
          <meshBasicMaterial
            color={selected ? style.bloomColor : style.color}
            transparent
            opacity={0}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      )}

      {/* Halo for checked (gold) / wished (pink) markers */}
      {(isChecked || isWished) && (
        <mesh ref={checkedRingRef} position={[0, 0, 0.014]} scale={1}>
          <ringGeometry args={[style.ring * 1.25, style.ring * 1.5, 48]} />
          <meshBasicMaterial
            color={isChecked ? '#5CEBFF' : '#F48FB1'}
            transparent
            opacity={0.4 * frontOpacity}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      )}

      {/* Bloom petals - 6 petals fanning out when hovered/selected.
          Color is the country's bloom hue; visibility/scale driven by
          openProgress in useFrame. Hidden while closed so idle markers stay
          as plain glowing dots. */}
      <group ref={petalsRef} visible={false}>
        {Array.from({ length: 6 }, (_, i) => (
          <mesh key={i} geometry={PETAL_GEOMETRY}>
            <meshBasicMaterial
              color={style.bloomColor}
              transparent
              opacity={0}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
        ))}
      </group>

      {/* One-shot petal burst on select - keyed so each select remounts it.
          Skipped under reduced-motion (decorative, not essential). */}
      {burstKey > 0 && selected && !reducedMotion && <PetalBurst key={burstKey} color={style.bloomColor} />}
    </group>
  );
}

export function CityMarkers({
  selectedLocationId,
  interactive,
  onHover,
  onSelect,
  checkedIds,
  wishedIds,
  activeGenre,
}: {
  selectedLocationId?: string;
  interactive: boolean;
  onHover: (location: Location | null) => void;
  onSelect: (location: Location) => void;
  checkedIds?: Set<string>;
  wishedIds?: Set<string>;
  activeGenre?: MusicKind | null;
}) {
  const markers = useMemo(() => clusterLocations(LOCATIONS), []);
  return (
    <>
      {markers.map((item) => {
        // A cluster is checked/wished if any of its member locations is.
        const isChecked = !!checkedIds && item.locations.some((l) => checkedIds.has(l.id));
        const isWished = !!wishedIds && item.locations.some((l) => wishedIds.has(l.id));
        return (
          <CityMarker
            key={item.id}
            item={item}
            selected={item.locations.some((location) => location.id === selectedLocationId)}
            interactive={interactive}
            onHover={onHover}
            onSelect={onSelect}
            isChecked={isChecked}
            isWished={isWished}
            activeGenre={activeGenre}
          />
        );
      })}
    </>
  );
}
