import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { LOCATIONS, type Location } from '@/data/locations';
import { siblingCities } from '@/utils/music-kind';
import { EARTH_RADIUS, MARKER_RADIUS } from './constants';
import { latLngToVector3 } from './geo';
import { useReducedMotion, PETAL_GEOMETRY } from './shared';

export function arcCurve(start: Location, end: Location) {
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
export function ButterflyFlow({ origin, color }: { origin: Location; color: string }) {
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

export { GlobeArcs };
