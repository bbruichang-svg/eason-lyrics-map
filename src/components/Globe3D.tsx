'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Stars, Html } from '@react-three/drei';
import { EffectComposer, Bloom } from '@react-three/postprocessing';
import * as THREE from 'three';
import { LOCATIONS, type Location } from '@/data/locations';
import { cityPhaseAtLeast, type CityPhase } from '@/utils/story-flow';
import { musicKindHex, siblingCities, getMusicKind, type MusicKind } from '@/utils/music-kind';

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
  // Night-dominant scene: a low uniform ambient so the dark Earth keeps
  // faint form instead of pure black. No directional "sun" - it would shade
  // the night texture into a bright/dark hemisphere and dim half the city
  // lights. The sphere's 3D form comes from the Fresnel atmosphere glow.
  ambient: 0.12,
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

function latLngToVector3(lat: number, lng: number, radius = EARTH_RADIUS, out?: THREE.Vector3): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lng + 180) * (Math.PI / 180);
  const v = out ?? new THREE.Vector3();
  return v.set(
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

function createFallbackTexture(anisotropy: number, srgb = true) {
  if (typeof document === 'undefined') {
    const data = new Uint8Array([1, 5, 20, 255]);
    const texture = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
    texture.needsUpdate = true;
    return configureTexture(texture, anisotropy, srgb);
  }

  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, 0, canvas.height);
  bg.addColorStop(0, '#010514');
  bg.addColorStop(0.5, '#02081a');
  bg.addColorStop(1, '#01030a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#08254a';
  [[170, 140, 110, 70], [520, 130, 190, 90], [540, 260, 90, 110], [830, 350, 70, 45]].forEach(([x, y, rx, ry]) => {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  });
  for (let i = 0; i < 220; i++) {
    const x = (Math.sin(i * 19.77) * 0.5 + 0.5) * canvas.width;
    const y = (Math.sin(i * 7.31) * 0.5 + 0.5) * canvas.height;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(120,200,255,0.45)' : 'rgba(245,158,11,0.38)';
    ctx.beginPath();
    ctx.arc(x, y, 0.9 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }

  return configureTexture(new THREE.CanvasTexture(canvas), anisotropy, srgb);
}

// Night-only: the night-lights texture is the whole Earth in a Black Marble
// scene, so that's the only asset we fetch. (day/normal/specular/clouds are
// no longer used - dropping them also removes the flaky Turbopack loads.)
const EARTH_TEXTURE_ENTRIES = [
  { key: 'night' as const, url: '/textures/earth/earth-night.jpg', srgb: true },
];

function useEarthTextures() {
  const { gl } = useThree();
  const maxAniso = useMemo(() => gl.capabilities.getMaxAnisotropy(), [gl]);
  const fallback = useMemo(() => ({
    night: createFallbackTexture(maxAniso),
  }), [maxAniso]);
  const [textures, setTextures] = useState(fallback);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let loadedCount = 0;
    const total = EARTH_TEXTURE_ENTRIES.length;

    const load = (url: string, srgb: boolean) => new Promise<THREE.Texture>((resolve, reject) => {
      new THREE.TextureLoader().load(url, (texture) => resolve(configureTexture(texture, maxAniso, srgb)), undefined, reject);
    });
    // Retry each texture a couple of times. Under the Turbopack dev server the
    // browser occasionally fires onerror for a valid image (a flaky
    // interaction with concurrent texture uploads), and without retries a
    // single failure would strand that slot on the generated fallback for the
    // whole session.
    const loadWithRetry = async (url: string, srgb: boolean, retries = 2) => {
      for (let attempt = 0; ; attempt++) {
        try {
          return await load(url, srgb);
        } catch {
          if (attempt >= retries) throw new Error(`texture failed to load: ${url}`);
          await new Promise((r) => setTimeout(r, 200 * (attempt + 1)));
        }
      }
    };

    // allSettled keeps the retry result; with a single texture this just
    // surfaces the final failure cleanly instead of stranding the slot.
    Promise.allSettled(
      EARTH_TEXTURE_ENTRIES.map((entry) =>
        loadWithRetry(entry.url, entry.srgb).then((texture) => {
          loadedCount += 1;
          if (!cancelled) setProgress(Math.round((loadedCount / total) * 100));
          return texture;
        }),
      ),
    ).then((results) => {
      if (cancelled) return;
      const next = { ...fallback };
      results.forEach((result, i) => {
        const entry = EARTH_TEXTURE_ENTRIES[i];
        if (result.status === 'fulfilled') {
          next[entry.key] = result.value;
        } else {
          console.warn('Texture failed after retries, using fallback:', entry.key, entry.url);
        }
      });
      setTextures(next);
    });

    return () => { cancelled = true; };
  }, [maxAniso, fallback]);

  return { ...textures, progress };
}

// Atmosphere Fresnel shaders: glow bright at the limb (silhouette), fade to
// transparent at the center. For a BackSide sphere the far-hemisphere normal
// points away from the camera, so abs(dot) keeps the center dark and the rim
// lit. This is the sphere's primary 3D cue in a night-dominant scene.
//
// Color/power/intensity are baked as constants per shell (they never change),
// NOT passed as shared uniforms: two meshes sharing one module-level uniforms
// object caused per-frame uniform-upload contention and flickering pixels on
// the rim. Separate shader sources = separate programs, no shared state.
const ATMOSPHERE_VERT = `
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPosition.xyz);
    gl_Position = projectionMatrix * mvPosition;
  }
`;
const ATMOSPHERE_FRAG_INNER = `
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    float fresnel = pow(1.0 - abs(dot(vNormal, vViewDir)), 3.5);
    gl_FragColor = vec4(vec3(0.361, 0.922, 1.0), fresnel * 0.55);
  }
`;
const ATMOSPHERE_FRAG_OUTER = `
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    float fresnel = pow(1.0 - abs(dot(vNormal, vViewDir)), 2.4);
    gl_FragColor = vec4(vec3(0.224, 0.902, 1.0), fresnel * 0.18);
  }
`;

function EarthSphere() {
  const { night: nightTexture, progress } = useEarthTextures();

  return (
    <group>
      {progress < 100 && (
        <Html center position={[0, 0, EARTH_RADIUS * 1.4]} style={{ pointerEvents: 'none' }}>
          <div style={{ textAlign: 'center', color: 'var(--text-secondary)', fontFamily: 'var(--font-body)', userSelect: 'none' }}>
            <div style={{
              width: 120, height: 2, background: 'rgba(247,247,247,0.15)', borderRadius: 2, overflow: 'hidden', margin: '0 auto 8px',
            }}>
              <div style={{ width: `${progress}%`, height: '100%', background: 'var(--lyric-color)', transition: 'width 0.2s ease' }} />
            </div>
            <div style={{ fontSize: 11, letterSpacing: '0.2em', textTransform: 'uppercase' }}>{progress}%</div>
          </div>
        </Html>
      )}
      {/* Core Earth - NASA Black Marble: the night-lights texture is both
          the surface color and the emissive map, so city lights glow on a
          dark Earth. No day texture, no terminator - the whole globe is
          night. Warm-white emissive (NASA-authentic city lights) reads as
          warm earth floating in the cold cyan atmosphere. */}
      <mesh>
        <sphereGeometry args={[EARTH_RADIUS, 64, 64]} />
        <meshStandardMaterial
          map={nightTexture}
          emissiveMap={nightTexture}
          emissive="#ffe6b8"
          emissiveIntensity={1.3}
          roughness={1}
          metalness={0}
          color="#ffffff"
        />
      </mesh>

      {/* Atmosphere - Fresnel glow. Inner shell is a tight bright cyan ring
          at the limb; outer is a wider, fainter blue halo. Together they
          give the sphere its 3D form (no directional light to shade it). */}
      <mesh scale={1.05}>
        <sphereGeometry args={[EARTH_RADIUS, 64, 64]} />
        <shaderMaterial
          transparent
          side={THREE.BackSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          vertexShader={ATMOSPHERE_VERT}
          fragmentShader={ATMOSPHERE_FRAG_INNER}
        />
      </mesh>
      <mesh scale={1.14}>
        <sphereGeometry args={[EARTH_RADIUS, 64, 64]} />
        <shaderMaterial
          transparent
          side={THREE.BackSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          vertexShader={ATMOSPHERE_VERT}
          fragmentShader={ATMOSPHERE_FRAG_OUTER}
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

function bloomColorFor(country: string): string {
  // country may be a compound string like "中国 香港"; match on includes so
  // both "日本" and "日本 东京" resolve to sakura pink.
  for (const key of Object.keys(COUNTRY_BLOOM_COLOR)) {
    if (country.includes(key)) return COUNTRY_BLOOM_COLOR[key];
  }
  return DEFAULT_BLOOM_COLOR;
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
  activeGenre?: MusicKind | null;
}

// A teardrop/petal shape (pointed at the base, rounded at the tip) shared by
// the bloom petals and the burst petals. Memoized once at module load.
const PETAL_SHAPE = (() => {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(0.5, 0.2, 0.5, 0.9, 0, 1.2);
  s.bezierCurveTo(-0.5, 0.9, -0.5, 0.2, 0, 0);
  return s;
})();
const PETAL_GEOMETRY = new THREE.ShapeGeometry(PETAL_SHAPE);
PETAL_GEOMETRY.center();

// One-shot petal burst fired when a city becomes selected: petals fly
// outward from the marker, decelerate, and fade. Unmounts itself after the
// animation completes so it isn't a standing per-frame cost.
//
// Petal trails: each petal leaves a short fading tail behind it as it flies
// outward - a combined Points object (one draw call) holds count*PETAL_TRAIL
// sprites. Each petal owns a contiguous slice; per-frame we shift its position
// history down and write the slice with a fade that tracks both trail age
// and the petal's own life (so the trail dies with the petal).
const PETAL_TRAIL = 6;
function PetalBurst({ color, count = 9 }: { color: string; count?: number }) {
  const groupRef = useRef<THREE.Group>(null);
  // Compute burst directions once on mount (not per render). useState's
  // lazy initializer is pure-safe - Math.random here runs a single time,
  // and the value is stable across re-renders. Burst-to-burst variation is
  // desirable, so we don't seed it deterministically.
  const [petals] = useState(() =>
    Array.from({ length: count }, (_, i) => {
      const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.6;
      const speed = 0.06 + Math.random() * 0.05;
      return {
        angle,
        speed,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 4,
        scale: 0.018 + Math.random() * 0.012,
      };
    }),
  );
  const elapsed = useRef(0);
  const done = useRef(false);
  const baseColor = useMemo(() => new THREE.Color(color), [color]);
  // Per-petal position history (ring of recent xyz). Initialized to origin so
  // the trail starts collapsed at the marker, not flying in from nowhere.
  const hist = useMemo(
    () => Array.from({ length: count }, () => new Float32Array(PETAL_TRAIL * 3)),
    [count],
  );
  const trailGeo = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * PETAL_TRAIL * 3), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * PETAL_TRAIL * 3), 3));
    return geo;
  }, [count]);
  const trailRef = useRef<THREE.Points>(null);

  useFrame((_, delta) => {
    if (!groupRef.current || done.current) return;
    elapsed.current += delta;
    const t = elapsed.current;
    const DURATION = 1.2;
    const lifeProgress = Math.min(t / DURATION, 1);
    // Read the trail geometry back from the points ref rather than closing
    // over the useMemo value - mutating a useMemo result in useFrame trips
    // the react-hooks/immutability lint rule. The ref path is the R3F idiom.
    const pts = trailRef.current;
    const posAttr = pts?.geometry.getAttribute('position') as THREE.BufferAttribute | undefined;
    const colAttr = pts?.geometry.getAttribute('color') as THREE.BufferAttribute | undefined;

    groupRef.current.children.forEach((child, i) => {
      const mesh = child as THREE.Mesh;
      const p = petals[i];
      if (!p) return;
      // Ease-out: distance grows fast then slows (drag).
      const dist = p.speed * (1 - Math.exp(-t * 3)) * 6;
      const px = Math.cos(p.angle) * dist;
      const py = Math.sin(p.angle) * dist;
      mesh.position.set(px, py, 0.01);
      mesh.rotation.z = p.rot + p.rotSpeed * t;
      const m = mesh.material as THREE.MeshBasicMaterial;
      if (m) m.opacity = (1 - lifeProgress) * 0.9;
      mesh.scale.setScalar(p.scale * (1 - lifeProgress * 0.3));

      // Shift this petal's history down one slot (drop the oldest) and insert
      // the new position at the head, then write the slice with a fade that
      // tracks trail-age and the petal's remaining life.
      const h = hist[i];
      h.copyWithin(3, 0, (PETAL_TRAIL - 1) * 3);
      h[0] = px; h[1] = py; h[2] = 0.01;
      if (posAttr && colAttr) {
        const base = i * PETAL_TRAIL;
        for (let j = 0; j < PETAL_TRAIL; j++) {
          posAttr.setXYZ(base + j, h[j * 3], h[j * 3 + 1], h[j * 3 + 2]);
          const fade = (1 - j / (PETAL_TRAIL - 1)) * (1 - lifeProgress) * 0.7;
          colAttr.setXYZ(base + j, baseColor.r * fade, baseColor.g * fade, baseColor.b * fade);
        }
      }
    });
    if (posAttr) posAttr.needsUpdate = true;
    if (colAttr) colAttr.needsUpdate = true;

    if (t >= DURATION) {
      done.current = true;
      // Hide the petals + trail; parent unmounts via state on next render.
      groupRef.current.visible = false;
      if (trailRef.current) trailRef.current.visible = false;
    }
  });

  return (
    <>
      {/* Combined petal trails (one draw call). Sibling of the petal group so
          the group's children stay petal-meshes only (forEach index aligns to
          the petals array). Same local space as the petals. */}
      <points ref={trailRef} geometry={trailGeo}>
        <pointsMaterial
          size={0.011}
          sizeAttenuation
          vertexColors
          transparent
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </points>
      <group ref={groupRef}>
        {petals.map((p, i) => (
          <mesh key={i} geometry={PETAL_GEOMETRY}>
            <meshBasicMaterial
              color={color}
              transparent
              opacity={0.9}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
      ))}
      </group>
    </>
  );
}

// Floral palette shared by the ambient orbit petals (mirrors the HTML
// PetalField so the 3D and DOM layers read as the same bloom).
const FLORAL_PALETTE = ['#F48FB1', '#8E6EFF', '#FF835A', '#44E8FF', '#5CEBFF', '#f7f7f7'];

function useReducedMotion() {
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

// Petals blooming off the focused city's surface: rise outward along the
// surface normal, drift, and fade over ~2s. Mounted inside GlobeGroup so it
// inherits the globe transform. `bloomKey` remounts it each focus change so
// the burst replays; unmounts when focus clears.
function CityPetalBurst({ lat, lng, color }: { lat: number; lng: number; color: string }) {
  const groupRef = useRef<THREE.Group>(null);
  const origin = useMemo(() => latLngToVector3(lat, lng, EARTH_RADIUS), [lat, lng]);
  // Per-petal velocities computed once on mount (pure-safe via lazy useState).
  const [petals] = useState(() =>
    Array.from({ length: 8 }, (_, i) => {
      const angle = (i / 8) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
      const upSpeed = 0.05 + Math.random() * 0.04;
      const drift = 0.03 + Math.random() * 0.03;
      return {
        angle,
        upSpeed,
        drift,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 3,
        scale: 0.02 + Math.random() * 0.015,
      };
    }),
  );
  const elapsed = useRef(0);
  const done = useRef(false);

  useFrame((_, delta) => {
    if (!groupRef.current || done.current) return;
    elapsed.current += delta;
    const t = elapsed.current;
    const DURATION = 2;
    // outward (globe center -> city) is the same for every petal and lives in
    // globe-local space (this group inherits the globe transform); it IS the
    // surface normal at the city. Compute once and reuse the module-level
    // scratch vectors instead of cloning/allocating per petal per frame -
    // safe because R3F runs useFrame callbacks sequentially within a frame.
    const outward = _v1.copy(origin).normalize();
    const tangent = _v2.set(0, 0, 0);
    const children = groupRef.current.children;
    for (let i = 0; i < children.length; i++) {
      const mesh = children[i] as THREE.Mesh;
      const p = petals[i];
      if (!p) continue;
      const rise = p.upSpeed * (1 - Math.exp(-t * 2)) * 4;
      tangent.set(Math.cos(p.angle), Math.sin(p.angle), 0).multiplyScalar(p.drift * t);
      mesh.position.copy(outward).multiplyScalar(EARTH_RADIUS + rise).add(tangent);
      mesh.rotation.z = p.rot + p.rotSpeed * t;
      const life = Math.min(t / DURATION, 1);
      const m = mesh.material as THREE.MeshBasicMaterial;
      if (m) m.opacity = (1 - life) * 0.85;
      mesh.scale.setScalar(p.scale * (1 - life * 0.2));
    }
    if (t >= DURATION) {
      done.current = true;
      groupRef.current.visible = false;
    }
  });

  return (
    <group ref={groupRef}>
      {petals.map((_, i) => (
        <mesh key={i} geometry={PETAL_GEOMETRY}>
          <meshBasicMaterial
            color={color}
            transparent
            opacity={0.85}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
    </group>
  );
}

// Ambient petals drifting in the globe's orbit - a standing atmosphere
// layer, not tied to selection. Low opacity, slow rotation. Sits at the
// scene level (siblings of <Stars>), so it does NOT rotate with the globe.
function OrbitPetals() {
  const groupRef = useRef<THREE.Group>(null);
  const reducedMotion = useReducedMotion();
  const petals = useMemo(() => {
    const count = reducedMotion ? 6 : 15;
    return Array.from({ length: count }, (_, i) => {
      // Distribute on a shell between 1.5x and 2.0x earth radius.
      const theta = (i / count) * Math.PI * 2 + (i % 3) * 0.7;
      const phi = ((i * 137) % 180) * (Math.PI / 180);
      const r = EARTH_RADIUS * (1.5 + ((i * 53) % 50) / 100);
      return {
        position: new THREE.Vector3(
          r * Math.sin(phi) * Math.cos(theta),
          r * Math.cos(phi),
          r * Math.sin(phi) * Math.sin(theta),
        ),
        color: FLORAL_PALETTE[i % FLORAL_PALETTE.length],
        scale: 0.03 + ((i * 17) % 20) / 1000,
        rotSpeed: 0.1 + ((i * 11) % 30) / 100,
        opacity: 0.08 + ((i * 29) % 7) / 100,
      };
    });
  }, [reducedMotion]);

  useFrame((_, delta) => {
    if (!groupRef.current || reducedMotion) return;
    groupRef.current.rotation.y += delta * 0.02;
    groupRef.current.children.forEach((child, i) => {
      const p = petals[i];
      if (!p) return;
      child.rotation.z += delta * p.rotSpeed;
    });
  });

  return (
    <group ref={groupRef}>
      {petals.map((p, i) => (
        <mesh key={i} position={p.position} scale={p.scale} rotation={[0, 0, (i * 37) % 360]}>
          <primitive object={PETAL_GEOMETRY} attach="geometry" />
          <meshBasicMaterial
            color={p.color}
            transparent
            opacity={p.opacity}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
    </group>
  );
}

function CityMarker({ item, selected, interactive, onHover, onSelect, isChecked, isWished, activeGenre }: CityMarkerProps) {
  const groupRef = useRef<THREE.Group>(null);
  const coreRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);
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
  const dimOpacity = dimmed ? 0.22 : 1;

  // Bloom open progress driven in useFrame (not React state) to avoid a
  // setState every frame. 1 = fully open (selected), 0.6 = half (hovered).
  const openProgress = useRef(0);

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

    const pulse = reducedMotion ? 1 : 1 + Math.sin(clock.elapsedTime * 2.2 + item.lat) * 0.14;
    if (coreRef.current) coreRef.current.scale.setScalar((hovered || selected || style.featured ? 1.28 : 1) * pulse);
    if (ringRef.current) {
      const ringPulse = reducedMotion ? 1 : 1 + Math.sin(clock.elapsedTime * 1.6 + item.lng) * 0.08;
      ringRef.current.scale.setScalar((hovered || selected ? 1.32 : 1) * ringPulse);
    }
    // Checked markers get an extra slowly-pulsing halo; wished markers breathe.
    // Reduced-motion: hold the halo at a static scale/opacity (no breathing).
    // Dimmed (genre-filtered out): fade the halo with the marker.
    if (checkedRingRef.current) {
      const m = checkedRingRef.current.material as THREE.MeshBasicMaterial;
      if (reducedMotion) {
        checkedRingRef.current.scale.setScalar(1);
        if (m) m.opacity = 0.4 * dimOpacity;
      } else {
        const haloPulse = 1 + Math.sin(clock.elapsedTime * 1.1 + item.lat) * 0.18;
        checkedRingRef.current.scale.setScalar(haloPulse);
        if (m) m.opacity = (0.28 + (Math.sin(clock.elapsedTime * 1.1 + item.lat) * 0.5 + 0.5) * 0.22) * dimOpacity;
      }
    }

    // Expanding "sonar" diffusion ring for featured/selected markers: grows
    // outward and fades on a loop, drawing the eye to active points.
    // Reduced-motion: hide it (a looping expanding ring is a strong
    // vestibular trigger); the marker's own glow still marks the point.
    // Dimmed (genre-filtered out): no sonar ping - filtered markers stay quiet.
    if (diffuseRef.current) {
      const m = diffuseRef.current.material as THREE.MeshBasicMaterial;
      if (reducedMotion || dimmed) {
        if (m) m.opacity = 0;
      } else {
        const period = 2.5;
        const phase = ((clock.elapsedTime + item.lat) % period) / period;
        // Smaller expansion range + lower peak opacity so the sonar ring
        // reads as a subtle pulse at the point, not a wide halo sweeping out.
        diffuseRef.current.scale.setScalar(1 + phase * 1.2);
        if (m) m.opacity = (1 - phase) * 0.25 * frontOpacity;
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
        const radius = 0.05 + op * 0.09;
        mesh.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, 0.02);
        mesh.rotation.z = angle + Math.PI / 2 + op * 0.4;
        const s = (0.5 + op * 0.7) * 0.04;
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
        <mesh scale={1.45}>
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

      <mesh position={[0, 0, 0.014]} scale={hovered || selected ? 4.0 : style.featured ? 2.9 : 2.0}>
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
          <ringGeometry args={[style.ring * 1.5, style.ring * 1.8, 48]} />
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

function CityMarkers({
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

function arcCurve(start: Location, end: Location) {
  const a = latLngToVector3(start.lat, start.lng, MARKER_RADIUS + 0.015);
  const b = latLngToVector3(end.lat, end.lng, MARKER_RADIUS + 0.015);
  const mid = a.clone().add(b).normalize().multiplyScalar(EARTH_RADIUS * 1.36);
  return new THREE.QuadraticBezierCurve3(a, mid, b);
}

function GlobeArc({ start, end, color = '#44E8FF', offset = 0 }: { start: Location; end: Location; color?: string; offset?: number }) {
  const meshRef = useRef<THREE.Mesh>(null);
  const signalRef = useRef<THREE.Mesh>(null);
  const curve = useMemo(() => arcCurve(start, end), [start, end]);
  const geometry = useMemo(() => new THREE.TubeGeometry(curve, 64, 0.0045, 6, false), [curve]);
  const reducedMotion = useReducedMotion();

  useFrame(({ clock }) => {
    if (meshRef.current) {
      const material = meshRef.current.material as THREE.MeshBasicMaterial;
      material.opacity = reducedMotion ? 0.12 : 0.11 + Math.sin(clock.elapsedTime * 1.25 + offset) * 0.035;
    }
    if (signalRef.current) {
      // Reduced-motion: hide the traveling signal dot (a dot gliding along the
      // arc is ambient motion). The static arc line remains.
      if (reducedMotion) {
        signalRef.current.visible = false;
      } else {
        signalRef.current.visible = true;
        const t = (clock.elapsedTime * 0.08 + offset) % 1;
        signalRef.current.position.copy(curve.getPointAt(t));
      }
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
          color={route.index % 2 === 0 ? '#44E8FF' : '#F48FB1'}
          offset={route.index * 0.17}
        />
      ))}
    </>
  );
}

// One butterfly on a song-connection arc: two mirrored petal meshes flap as
// wings and travel along the curve. The petal geometry is reused (PETAL_GEOMETRY)
// so a butterfly reads as "two flowers flying" - unifying the floral + flight
// language of the Fear-and-Dreams poster instead of importing a literal moth.
// Wings stay camera-facing (additive glowing blob) - no per-frame orientation,
// which also avoids a Vector3 clone in the hot path.
//
// Comet trail: N point sprites sampled along the arc BEHIND the butterfly,
// fading to black (invisible under additive blending). Points (not a Line)
// because WebGL linewidth is effectively 1px - a line trail would be too
// faint to read; point sprites have a real on-screen size. One draw call.
const TRAIL_POINTS = 14;
const _trailV = new THREE.Vector3();
function ButterflyArc({ start, end, color, reducedMotion }: { start: Location; end: Location; color: string; reducedMotion: boolean }) {
  const curve = useMemo(() => arcCurve(start, end), [start, end]);
  const tubeGeo = useMemo(() => new THREE.TubeGeometry(curve, 48, 0.003, 6, false), [curve]);
  const groupRef = useRef<THREE.Group>(null);
  const leftWingRef = useRef<THREE.Mesh>(null);
  const rightWingRef = useRef<THREE.Mesh>(null);
  const trailRef = useRef<THREE.Points>(null);
  // Cache the static midpoint position so reduced-motion doesn't sample the
  // curve every frame.
  const midPoint = useMemo(() => curve.getPointAt(0.5), [curve]);
  const baseColor = useMemo(() => new THREE.Color(color), [color]);
  // Trail geometry: positions + per-vertex colors, updated each frame.
  const trailGeo = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL_POINTS * 3), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(TRAIL_POINTS * 3), 3));
    return geo;
  }, []);

  useFrame(({ clock }) => {
    const g = groupRef.current;
    if (!g) return;
    if (reducedMotion) {
      g.position.copy(midPoint);
      if (trailRef.current) trailRef.current.visible = false;
      return;
    }
    const t = (clock.elapsedTime * 0.12) % 1;
    g.position.copy(curve.getPointAt(t));
    // Flap wings symmetrically.
    const flap = Math.sin(clock.elapsedTime * 12) * 0.5;
    if (leftWingRef.current) leftWingRef.current.rotation.y = flap;
    if (rightWingRef.current) rightWingRef.current.rotation.y = -flap;

    // Comet trail: sample the arc back from the butterfly, fading out.
    // Read the geometry from the points ref (not the useMemo value) so the
    // react-hooks/immutability rule doesn't flag mutating a memo result.
    const pts = trailRef.current;
    if (!pts) return;
    const posAttr = pts.geometry.getAttribute('position') as THREE.BufferAttribute;
    const colAttr = pts.geometry.getAttribute('color') as THREE.BufferAttribute;
    const step = 0.035;
    for (let i = 0; i < TRAIL_POINTS; i++) {
      const tt = Math.max(0, t - i * step);
      const p = curve.getPointAt(tt, _trailV);
      posAttr.setXYZ(i, p.x, p.y, p.z);
      // Fade from bright (at butterfly, i=0) to 0 (tail end). Additive
      // blending makes the black tail invisible.
      const fade = (1 - i / (TRAIL_POINTS - 1)) * 0.85;
      colAttr.setXYZ(i, baseColor.r * fade, baseColor.g * fade, baseColor.b * fade);
    }
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
  });

  return (
    <>
      {/* Faint static connection line (the song's route). */}
      <mesh geometry={tubeGeo}>
        <meshBasicMaterial color={color} transparent opacity={0.15} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
      {/* Comet trail behind the butterfly. */}
      <points ref={trailRef} geometry={trailGeo} visible={!reducedMotion}>
        <pointsMaterial
          size={0.014}
          sizeAttenuation
          vertexColors
          transparent
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </points>
      <group ref={groupRef}>
        <mesh ref={leftWingRef} geometry={PETAL_GEOMETRY} position={[-0.015, 0, 0]} scale={0.025}>
          <meshBasicMaterial color={color} transparent opacity={0.85} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
        <mesh ref={rightWingRef} geometry={PETAL_GEOMETRY} position={[0.015, 0, 0]} scale={0.025}>
          <meshBasicMaterial color={color} transparent opacity={0.85} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
      </group>
    </>
  );
}

// Music propagation: when a city is selected, butterflies fly from it along
// arcs to every OTHER city that shares a song with it (siblingCities). This is
// the literal "music travels between cities" - the connection graph is real
// (shared song names in the data), not a decorative flourish.
function ButterflyFlow({ origin, color }: { origin: Location; color: string }) {
  const siblings = useMemo(() => siblingCities(origin), [origin]);
  const reducedMotion = useReducedMotion();
  if (siblings.length === 0) return null;

  return (
    <group>
      {siblings.map((sib) => (
        <ButterflyArc key={sib.id} start={origin} end={sib} color={color} reducedMotion={reducedMotion} />
      ))}
    </group>
  );
}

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
function LyricHalo({ lat, lng, lyric }: { lat: number; lng: number; lyric: string }) {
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

// Camera distance from the globe center when a city is focused. Closer than
// the decade presets (~5.1) so the selected city fills more of the view.
const FOCUS_DISTANCE = 3.9;
// Story-flow phase ordering lives in @/utils/story-flow (shared with the
// page). The globe gates its effects off it: the camera only flies once we
// reach 'flying', and surface petals only spawn at 'petals'. 'breathing'/
// 'blooming' leave the camera on the decade lerp so the bloom reads before
// the fly begins.
const phaseAtLeast = cityPhaseAtLeast;

function CameraRig({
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
    if (focus && phaseAtLeast(cityPhase, 'flying')) return;
    // Reduced-motion: settle to the decade camera quickly, not a slow glide.
    camera.position.lerp(target, reducedMotion ? 0.12 : 0.035);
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
  focus,
  focusCountry,
  focusLocation,
  bloomKey,
  cityPhase,
  activeGenre,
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
}) {
  const groupRef = useRef<THREE.Group>(null);
  const { camera } = useThree();
  const reducedMotion = useReducedMotion();
  const flying = focus && phaseAtLeast(cityPhase, 'flying');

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
      camera.lookAt(cityWorld);
      camera.updateProjectionMatrix();
    }
  });

  return (
    <group ref={groupRef} position={GLOBE_PRESET.position} scale={GLOBE_PRESET.scale} rotation={GLOBE_PRESET.rotation}>
      <EarthSphere />
      <CityMarkers selectedLocationId={selectedLocationId} interactive={explorerActive} onHover={onHover} onSelect={onSelect} checkedIds={checkedIds} wishedIds={wishedIds} activeGenre={activeGenre} />
      <GlobeArcs />
      {/* Surface bloom on the focused city - only spawns at 'petals' so the
          fly happens before the petals, matching the story beat order.
          Skipped under reduced-motion (decorative burst, not essential). */}
      {focus && focusCountry && bloomKey && phaseAtLeast(cityPhase, 'petals') && !reducedMotion && (
        <CityPetalBurst key={`burst-${bloomKey}`} lat={focus.lat} lng={focus.lng} color={bloomColorFor(focusCountry)} />
      )}
      {/* Music-connection butterflies: from the focused city, fly along the
          arcs to every city sharing a song with it. Spawns at 'petals'. Under
          reduced-motion the arcs stay (connections visible) but butterflies
          rest at the arc midpoint instead of traveling. */}
      {focusLocation && bloomKey && phaseAtLeast(cityPhase, 'petals') && (
        <ButterflyFlow key={`butterflies-${bloomKey}`} origin={focusLocation} color={bloomColorFor(focusLocation.country)} />
      )}
      {/* Lyric halo: the city's own lyric floats around it once you've
          "arrived" (city phase, after the fly). Music covers the city. */}
      {focus && focusLocation && phaseAtLeast(cityPhase, 'city') && (
        <LyricHalo key={`lyric-${bloomKey}`} lat={focus.lat} lng={focus.lng} lyric={focusLocation.songs[0]?.lyric ?? ''} />
      )}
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
  focusLat,
  focusLng,
  focusCountry,
  focusLocation,
  cityPhase,
  activeGenre,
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
        />

        <OrbitControls
          enabled={explorerActive && !phaseAtLeast(cityPhase, 'flying')}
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
