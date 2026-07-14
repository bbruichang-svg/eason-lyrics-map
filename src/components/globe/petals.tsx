import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { EARTH_RADIUS } from './constants';
import { latLngToVector3, _v1, _v2 } from './geo';
import { useReducedMotion, PETAL_GEOMETRY } from './shared';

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
export function PetalBurst({ color, count = 9 }: { color: string; count?: number }) {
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

// Petals blooming off the focused city's surface: rise outward along the
// surface normal, drift, and fade over ~2s. Mounted inside GlobeGroup so it
// inherits the globe transform. `bloomKey` remounts it each focus change so
// the burst replays; unmounts when focus clears.
export function CityPetalBurst({ lat, lng, color }: { lat: number; lng: number; color: string }) {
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

// Floral palette shared by the ambient orbit petals (mirrors the HTML
// PetalField so the 3D and DOM layers read as the same bloom).
const FLORAL_PALETTE = ['#F48FB1', '#8E6EFF', '#FF835A', '#44E8FF', '#5CEBFF', '#f7f7f7'];

// Ambient petals drifting in the globe's orbit - a standing atmosphere
// layer, not tied to selection. Low opacity, slow rotation. Sits at the
// scene level (siblings of <Stars>), so it does NOT rotate with the globe.
export function OrbitPetals() {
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
