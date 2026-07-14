import * as THREE from 'three';
import { EARTH_RADIUS } from './constants';

// Lat/lng -> sphere position. The default radius is the Earth surface, but
// markers and arcs pass an explicit radius (MARKER_RADIUS for surface points,
// EARTH_RADIUS+rise for rising petals, etc).
export function latLngToVector3(lat: number, lng: number, radius = EARTH_RADIUS, out?: THREE.Vector3): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lng + 180) * (Math.PI / 180);
  const v = out ?? new THREE.Vector3();
  return v.set(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta)
  );
}

// Quaternion that orients a marker group so its local +Z points along the
// surface normal at `position` (so petals/marker children sit flat on the
// globe and bloom outward).
export function surfaceQuaternion(position: THREE.Vector3) {
  return new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 0, 1),
    position.clone().normalize()
  );
}

// Scratch vectors reused across useFrame callbacks to avoid per-frame
// allocations (GC churn). Safe because R3F runs useFrame callbacks
// sequentially within a single frame - no concurrent access - and they're
// shared across the globe submodules (markers, petals, camera) just as they
// were when all three lived in one file.
export const _v1 = new THREE.Vector3();
export const _v2 = new THREE.Vector3();
export const _v3 = new THREE.Vector3();
