import { useEffect, useMemo, useState } from 'react';
import { useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { EARTH_RADIUS } from './constants';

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

export function EarthSphere() {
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
