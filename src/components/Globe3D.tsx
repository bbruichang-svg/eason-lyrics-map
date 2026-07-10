'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Stars, Html } from '@react-three/drei';
import { EffectComposer, Bloom } from '@react-three/postprocessing';
import * as THREE from 'three';
import { LOCATIONS, type Location } from '@/data/locations';

const EARTH_RADIUS = 2;
const MARKER_RADIUS = 2.047;

// Scratch vectors reused across useFrame callbacks to avoid per-frame
// allocations (GC churn). Safe because R3F runs useFrame callbacks
// sequentially within a single frame - no concurrent access.
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();

const CAMERA_PRESET = {
  position: [0, 0.14, 5.18] as [number, number, number],
  fov: 37,
};

const GLOBE_PRESET = {
  position: [0.48, -0.07, 0] as [number, number, number],
  scale: 1.32,
  rotation: [0.12, -2.26, -0.08] as [number, number, number],
  autoRotateSpeed: 0.018,
};

const DECADE_PRESETS: Record<string, {
  camera: [number, number, number];
  explorerPosition: [number, number, number];
  landingPosition: [number, number, number];
  rotation: [number, number, number];
  explorerScale: number;
  landingScale: number;
}> = {
  '1980': {
    camera: [-0.18, 0.24, 5.42],
    explorerPosition: [0.42, -0.06, 0],
    landingPosition: [0.3, -0.02, -0.18],
    rotation: [0.1, -1.1, -0.08],
    explorerScale: 1.26,
    landingScale: 1.06,
  },
  '1990': {
    camera: [-0.08, 0.18, 5.32],
    explorerPosition: [0.46, -0.07, 0],
    landingPosition: [0.35, -0.04, -0.14],
    rotation: [0.13, -1.7, -0.08],
    explorerScale: 1.3,
    landingScale: 1.08,
  },
  '2000': {
    camera: [0, 0.15, 5.24],
    explorerPosition: [0.5, -0.07, 0],
    landingPosition: [0.42, -0.05, -0.12],
    rotation: [0.12, -2.05, -0.08],
    explorerScale: 1.32,
    landingScale: 1.1,
  },
  '2010': {
    camera: CAMERA_PRESET.position,
    explorerPosition: GLOBE_PRESET.position,
    landingPosition: [0.52, -0.06, -0.1],
    rotation: GLOBE_PRESET.rotation,
    explorerScale: GLOBE_PRESET.scale,
    landingScale: 1.12,
  },
  '2020': {
    camera: [0.15, 0.12, 5.08],
    explorerPosition: [0.56, -0.08, 0],
    landingPosition: [0.58, -0.06, -0.08],
    rotation: [0.1, -2.85, -0.06],
    explorerScale: 1.36,
    landingScale: 1.14,
  },
};

const LIGHTING_PRESET = {
  ambient: 0.05,
  key: { position: [-3.2, 2.8, 5.2] as [number, number, number], intensity: 1.6, color: '#c6e6ff' },
  rim: { position: [4.8, -1.2, -3.8] as [number, number, number], intensity: 0.9, color: '#4a9eff' },
  warm: { position: [-0.4, 3.2, 1.6] as [number, number, number], intensity: 0.18, color: '#d8902f' },
  atmosphere: { position: [2.5, 1.5, 4.5] as [number, number, number], intensity: 0.85, color: '#4fc3ff' },
};

const DENSE_CLUSTER_CITIES = new Set(['香港', '东京', '伦敦', '纽约', '洛杉矶', '台北']);

type MarkerItem = {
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

function latLngToVector3(lat: number, lng: number, radius = EARTH_RADIUS): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lng + 180) * (Math.PI / 180);
  return new THREE.Vector3(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta)
  );
}

function surfaceQuaternion(position: THREE.Vector3) {
  return new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 0, 1),
    position.clone().normalize()
  );
}

function configureTexture(texture: THREE.Texture, anisotropy: number, srgb = true) {
  texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}

function createFallbackTexture(kind: 'day' | 'night' | 'clouds', anisotropy: number, srgb = true) {
  if (typeof document === 'undefined') {
    const color = kind === 'clouds' ? [255, 255, 255, 32] : kind === 'day' ? [5, 30, 78, 255] : [1, 5, 20, 255];
    const data = new Uint8Array(color);
    const texture = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
    texture.needsUpdate = true;
    return configureTexture(texture, anisotropy, srgb);
  }

  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  if (kind === 'clouds') {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < 120; i++) {
      const x = (Math.sin(i * 17.13) * 0.5 + 0.5) * canvas.width;
      const y = (Math.sin(i * 9.41) * 0.5 + 0.5) * canvas.height;
      const r = 22 + (Math.sin(i * 4.7) * 0.5 + 0.5) * 55;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(210,235,255,0.45)');
      g.addColorStop(1, 'rgba(210,235,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    const bg = ctx.createLinearGradient(0, 0, 0, canvas.height);
    bg.addColorStop(0, kind === 'day' ? '#051e4e' : '#010514');
    bg.addColorStop(0.5, kind === 'day' ? '#082a5f' : '#02081a');
    bg.addColorStop(1, kind === 'day' ? '#041535' : '#01030a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = kind === 'day' ? '#174a7f' : '#08254a';
    [[170, 140, 110, 70], [520, 130, 190, 90], [540, 260, 90, 110], [830, 350, 70, 45]].forEach(([x, y, rx, ry]) => {
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    });
    if (kind === 'night') {
      for (let i = 0; i < 220; i++) {
        const x = (Math.sin(i * 19.77) * 0.5 + 0.5) * canvas.width;
        const y = (Math.sin(i * 7.31) * 0.5 + 0.5) * canvas.height;
        ctx.fillStyle = i % 3 === 0 ? 'rgba(120,200,255,0.45)' : 'rgba(245,158,11,0.38)';
        ctx.beginPath();
        ctx.arc(x, y, 0.9 + (i % 3), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  return configureTexture(new THREE.CanvasTexture(canvas), anisotropy, srgb);
}

function useEarthTextures() {
  const { gl } = useThree();
  const maxAniso = useMemo(() => gl.capabilities.getMaxAnisotropy(), [gl]);
  const fallback = useMemo(() => ({
    day: createFallbackTexture('day', maxAniso),
    night: createFallbackTexture('night', maxAniso),
    clouds: createFallbackTexture('clouds', maxAniso),
    normal: createFallbackTexture('day', maxAniso, false),
    specular: createFallbackTexture('day', maxAniso, false),
  }), [maxAniso]);
  const [textures, setTextures] = useState(fallback);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let cancelled = false;

    // LoadingManager tracks combined download progress across all textures
    // so we can show a percentage during the ~2.9MB initial fetch.
    const manager = new THREE.LoadingManager();
    manager.onProgress = (_url, loaded, total) => {
      if (!cancelled) setProgress(Math.round((loaded / total) * 100));
    };
    manager.onError = (url) => {
      console.warn('Texture failed to load:', url);
    };

    const loader = new THREE.TextureLoader(manager);
    const load = (url: string, srgb = true) => new Promise<THREE.Texture>((resolve, reject) => {
      loader.load(url, (texture) => resolve(configureTexture(texture, maxAniso, srgb)), undefined, reject);
    });

    Promise.all([
      load('/textures/earth/earth-night.jpg'),
      load('/textures/earth/earth-day.jpg'),
      load('/textures/earth/earth-clouds.png'),
      load('/textures/earth/earth-normal.jpg', false),
      load('/textures/earth/earth-specular.jpg', false),
    ])
      .then(([night, day, clouds, normal, specular]) => {
        if (!cancelled) setTextures({ night, day, clouds, normal, specular });
      })
      .catch((error) => {
        console.warn('Falling back to generated Earth textures:', error);
      });

    return () => { cancelled = true; };
  }, [maxAniso, fallback]);

  return { ...textures, progress };
}

function EarthSphere() {
  const cloudRef = useRef<THREE.Mesh>(null);
  const { night: nightTexture, day: dayTexture, clouds: cloudTexture, normal: normalTexture, specular: specularTexture, progress } = useEarthTextures();

  useFrame((_, delta) => {
    if (cloudRef.current) cloudRef.current.rotation.y += delta * 0.008;
  });

  return (
    <group>
      {progress < 100 && (
        <Html center position={[0, 0, EARTH_RADIUS * 1.4]} style={{ pointerEvents: 'none' }}>
          <div style={{ textAlign: 'center', color: 'var(--text-secondary)', fontFamily: 'var(--font-body)', userSelect: 'none' }}>
            <div style={{
              width: 120, height: 2, background: 'rgba(238,232,218,0.15)', borderRadius: 2, overflow: 'hidden', margin: '0 auto 8px',
            }}>
              <div style={{ width: `${progress}%`, height: '100%', background: 'var(--lyric-color)', transition: 'width 0.2s ease' }} />
            </div>
            <div style={{ fontSize: 11, letterSpacing: '0.2em', textTransform: 'uppercase' }}>{progress}%</div>
          </div>
        </Html>
      )}
      {/* Core Earth - enhanced blue tone */}
      <mesh>
        <sphereGeometry args={[EARTH_RADIUS, 128, 128]} />
        <meshStandardMaterial
          map={dayTexture}
          normalMap={normalTexture}
          roughnessMap={specularTexture}
          emissiveMap={nightTexture}
          emissive="#4a8fbf"
          emissiveIntensity={0.48}
          roughness={0.95}
          metalness={0.05}
          color="#a8d4ff"
        />
      </mesh>

      {/* Night lights overlay - brighter */}
      <mesh scale={1.003}>
        <sphereGeometry args={[EARTH_RADIUS, 64, 64]} />
        <meshBasicMaterial
          map={nightTexture}
          transparent
          opacity={0.34}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Clouds - more prominent */}
      <mesh ref={cloudRef} scale={1.015}>
        <sphereGeometry args={[EARTH_RADIUS, 64, 64]} />
        <meshPhongMaterial map={cloudTexture} transparent opacity={0.12} depthWrite={false} emissive="#cfe8ff" emissiveIntensity={0.12} />
      </mesh>

      {/* Inner atmosphere glow */}
      <mesh scale={1.08}>
        <sphereGeometry args={[EARTH_RADIUS, 64, 64]} />
        <meshBasicMaterial
          color="#4fc3ff"
          transparent
          opacity={0.11}
          side={THREE.BackSide}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* Medium atmosphere */}
      <mesh scale={1.18}>
        <sphereGeometry args={[EARTH_RADIUS, 64, 64]} />
        <meshBasicMaterial
          color="#2b8cff"
          transparent
          opacity={0.065}
          side={THREE.BackSide}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* Outer atmosphere - concert style strong glow */}
      <mesh scale={1.35}>
        <sphereGeometry args={[EARTH_RADIUS, 80, 80]} />
        <meshBasicMaterial
          color="#1a5fff"
          transparent
          opacity={0.055}
          side={THREE.BackSide}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* Extra faint outer halo */}
      <mesh scale={1.55}>
        <sphereGeometry args={[EARTH_RADIUS, 80, 80]} />
        <meshBasicMaterial
          color="#0d3dff"
          transparent
          opacity={0.03}
          side={THREE.BackSide}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
    </group>
  );
}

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
  const hongKong = item.country.includes('香港') || item.city === '香港';
  const concert = item.locations.some((location) => location.tour);
  // Checked (already visited) takes priority -> warm gold; wished -> soft pink ring.
  const color = selected
    ? '#eee7d9'
    : isChecked
    ? '#d3b84f'
    : isWished
    ? '#d46a87'
    : concert
    ? '#b94339'
    : hongKong
    ? '#d8902f'
    : item.cluster
    ? '#d3b84f'
    : priority >= 2
    ? '#d46a87'
    : '#66747c';
  const featured = selected || isChecked || item.cluster || priority >= 3;

  return {
    color,
    core: selected ? 0.052 : isChecked || item.cluster ? 0.046 : featured ? 0.034 : 0.021,
    ring: selected ? 0.18 : isChecked || item.cluster ? 0.155 : featured ? 0.125 : 0.075,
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
}

function CityMarker({ item, selected, interactive, onHover, onSelect, isChecked, isWished }: CityMarkerProps) {
  const groupRef = useRef<THREE.Group>(null);
  const coreRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const checkedRingRef = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);
  const [frontOpacity, setFrontOpacity] = useState(1);
  const { camera } = useThree();
  const style = useMemo(() => markerStyle(item, selected, isChecked, isWished), [item, selected, isChecked, isWished]);
  const position = useMemo(() => latLngToVector3(item.lat, item.lng, MARKER_RADIUS), [item.lat, item.lng]);
  const quat = useMemo(() => surfaceQuaternion(position), [position]);

  useFrame(({ clock }) => {
    const pulse = 1 + Math.sin(clock.elapsedTime * 2.2 + item.lat) * 0.14;
    if (coreRef.current) coreRef.current.scale.setScalar((hovered || selected || style.featured ? 1.28 : 1) * pulse);
    if (ringRef.current) {
      const ringPulse = 1 + Math.sin(clock.elapsedTime * 1.6 + item.lng) * 0.08;
      ringRef.current.scale.setScalar((hovered || selected ? 1.32 : 1) * ringPulse);
    }
    // Checked markers get an extra slowly-pulsing halo; wished markers breathe.
    if (checkedRingRef.current) {
      const haloPulse = 1 + Math.sin(clock.elapsedTime * 1.1 + item.lat) * 0.18;
      checkedRingRef.current.scale.setScalar(haloPulse);
      const m = checkedRingRef.current.material as THREE.MeshBasicMaterial;
      if (m) m.opacity = 0.28 + (Math.sin(clock.elapsedTime * 1.1 + item.lat) * 0.5 + 0.5) * 0.22;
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

  const activeOpacity = frontOpacity * (hovered || selected ? 1 : style.opacity);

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
          opacity={(hovered || selected ? 0.56 : style.featured ? 0.3 : 0.14) * frontOpacity}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {(style.featured || item.cluster || selected) && (
        <mesh scale={1.45}>
          <ringGeometry args={[style.ring * 1.06, style.ring * 1.22, 52]} />
          <meshBasicMaterial
            color={style.color}
            transparent
            opacity={(selected ? 0.28 : 0.12) * frontOpacity}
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

      <mesh position={[0, 0, 0.014]} scale={hovered || selected ? 5.4 : style.featured ? 3.8 : 2.7}>
        <sphereGeometry args={[style.core, 18, 18]} />
        <meshBasicMaterial
          color={style.color}
          transparent
          opacity={(hovered || selected ? 0.24 : style.featured ? 0.12 : 0.055) * frontOpacity}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Halo for checked (gold) / wished (pink) markers */}
      {(isChecked || isWished) && (
        <mesh ref={checkedRingRef} position={[0, 0, 0.014]} scale={1}>
          <ringGeometry args={[style.ring * 1.5, style.ring * 1.8, 48]} />
          <meshBasicMaterial
            color={isChecked ? '#d3b84f' : '#d46a87'}
            transparent
            opacity={0.4 * frontOpacity}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      )}
    </group>
  );
}

function CityMarkers({
  selectedLocationId,
  interactive,
  onHover,
  onSelect,
  checkedIds,
  wishedIds,
}: {
  selectedLocationId?: string;
  interactive: boolean;
  onHover: (location: Location | null) => void;
  onSelect: (location: Location) => void;
  checkedIds?: Set<string>;
  wishedIds?: Set<string>;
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
          />
        );
      })}
    </>
  );
}

function arcCurve(start: Location, end: Location) {
  const a = latLngToVector3(start.lat, start.lng, MARKER_RADIUS + 0.015);
  const b = latLngToVector3(end.lat, end.lng, MARKER_RADIUS + 0.015);
  const mid = a.clone().add(b).normalize().multiplyScalar(EARTH_RADIUS * 1.36);
  return new THREE.QuadraticBezierCurve3(a, mid, b);
}

function GlobeArc({ start, end, color = '#66747c', offset = 0 }: { start: Location; end: Location; color?: string; offset?: number }) {
  const meshRef = useRef<THREE.Mesh>(null);
  const signalRef = useRef<THREE.Mesh>(null);
  const curve = useMemo(() => arcCurve(start, end), [start, end]);
  const geometry = useMemo(() => new THREE.TubeGeometry(curve, 64, 0.0045, 6, false), [curve]);

  useFrame(({ clock }) => {
    if (meshRef.current) {
      const material = meshRef.current.material as THREE.MeshBasicMaterial;
      material.opacity = 0.11 + Math.sin(clock.elapsedTime * 1.25 + offset) * 0.035;
    }
    if (signalRef.current) {
      const t = (clock.elapsedTime * 0.08 + offset) % 1;
      signalRef.current.position.copy(curve.getPointAt(t));
    }
  });

  return (
    <>
      <mesh ref={meshRef} geometry={geometry}>
        <meshBasicMaterial color={color} transparent opacity={0.12} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
      <mesh ref={signalRef}>
        <sphereGeometry args={[0.018, 12, 12]} />
        <meshBasicMaterial color={color} transparent opacity={0.72} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
    </>
  );
}

function GlobeArcs() {
  const routes = useMemo(() => {
    const byName = new Map(LOCATIONS.map((location) => [location.name, location]));
    const pairs = [
      ['香港', '台北'], ['香港', '东京'], ['香港', '伦敦'], ['伦敦', '纽约'],
      ['纽约', '洛杉矶'], ['香港', '澳门'], ['香港', '巴厘岛'],
    ];
    return pairs
      .map(([a, b], index) => ({ start: byName.get(a), end: byName.get(b), index }))
      .filter((route): route is { start: Location; end: Location; index: number } => !!route.start && !!route.end);
  }, []);

  return (
    <>
      {routes.map((route) => (
        <GlobeArc
          key={`${route.start.id}-${route.end.id}`}
          start={route.start}
          end={route.end}
          color={route.index % 2 === 0 ? '#66747c' : '#d8902f'}
          offset={route.index * 0.17}
        />
      ))}
    </>
  );
}

function CameraRig({ activeDecade = '2010' }: { activeDecade?: string }) {
  const { camera } = useThree();
  const target = useMemo(() => new THREE.Vector3(...(DECADE_PRESETS[activeDecade] ?? DECADE_PRESETS['2010']).camera), [activeDecade]);

  useFrame(() => {
    camera.position.lerp(target, 0.035);
    camera.lookAt(0.2, -0.02, 0);
    camera.updateProjectionMatrix();
  });

  return null;
}

function GlobeGroup({
  selectedLocationId,
  activeDecade = '2010',
  explorerActive,
  onHover,
  onSelect,
  checkedIds,
  wishedIds,
}: {
  selectedLocationId?: string;
  activeDecade?: string;
  explorerActive: boolean;
  onHover: (location: Location | null) => void;
  onSelect: (location: Location) => void;
  checkedIds?: Set<string>;
  wishedIds?: Set<string>;
}) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    const preset = DECADE_PRESETS[activeDecade] ?? DECADE_PRESETS['2010'];
    if (!groupRef.current) return;

    const targetPosition = _v1.set(...(explorerActive ? preset.explorerPosition : preset.landingPosition));
    groupRef.current.position.lerp(targetPosition, 0.035);
    groupRef.current.scale.lerp(_v2.setScalar(explorerActive ? preset.explorerScale : preset.landingScale), 0.035);
    groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, preset.rotation[0], 0.02);
    groupRef.current.rotation.z = THREE.MathUtils.lerp(groupRef.current.rotation.z, preset.rotation[2], 0.02);
    groupRef.current.rotation.y += delta * (explorerActive ? GLOBE_PRESET.autoRotateSpeed : GLOBE_PRESET.autoRotateSpeed * 0.45);
  });

  return (
    <group ref={groupRef} position={GLOBE_PRESET.position} scale={GLOBE_PRESET.scale} rotation={GLOBE_PRESET.rotation}>
      <EarthSphere />
      <CityMarkers selectedLocationId={selectedLocationId} interactive={explorerActive} onHover={onHover} onSelect={onSelect} checkedIds={checkedIds} wishedIds={wishedIds} />
      <GlobeArcs />
    </group>
  );
}

export default function Globe3D({
  selectedLocationId,
  activeDecade = '2010',
  explorerActive,
  onCityHover,
  onCitySelect,
  checkedIds,
  wishedIds,
}: {
  selectedLocationId?: string;
  activeDecade?: string;
  explorerActive: boolean;
  onCityHover: (location: Location | null) => void;
  onCitySelect: (location: Location) => void;
  checkedIds?: Set<string>;
  wishedIds?: Set<string>;
}) {
  const handleHover = useCallback((location: Location | null) => onCityHover(location), [onCityHover]);
  const handleSelect = useCallback((location: Location) => onCitySelect(location), [onCitySelect]);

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
        dpr={[1, 2]}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.12 }}
        style={{ background: 'transparent' }}
        aria-label="3D 地球：陈奕迅歌词地标分布图，可拖拽旋转，点击亮起的城市标记查看详情"
      >
        <color attach="background" args={['#01030a']} />
        <Stars radius={160} depth={90} count={7500} factor={4.5} saturation={0} fade speed={0.08} />

        <ambientLight intensity={LIGHTING_PRESET.ambient} />
        <directionalLight position={LIGHTING_PRESET.key.position} intensity={LIGHTING_PRESET.key.intensity} color={LIGHTING_PRESET.key.color} />
        <pointLight position={LIGHTING_PRESET.rim.position} intensity={LIGHTING_PRESET.rim.intensity} color={LIGHTING_PRESET.rim.color} />
        <pointLight position={LIGHTING_PRESET.warm.position} intensity={LIGHTING_PRESET.warm.intensity} color={LIGHTING_PRESET.warm.color} />
        <pointLight position={LIGHTING_PRESET.atmosphere.position} intensity={LIGHTING_PRESET.atmosphere.intensity} color={LIGHTING_PRESET.atmosphere.color} />

        <CameraRig activeDecade={activeDecade} />
        <GlobeGroup
          selectedLocationId={selectedLocationId}
          activeDecade={activeDecade}
          explorerActive={explorerActive}
          onHover={handleHover}
          onSelect={handleSelect}
          checkedIds={checkedIds}
          wishedIds={wishedIds}
        />

        <OrbitControls
          enabled={explorerActive}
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
            intensity={0.78}
            luminanceThreshold={0.55}
            luminanceSmoothing={0.6}
            mipmapBlur
          />
        </EffectComposer>
      </Canvas>
    </div>
  );
}
