// Globe scene constants shared across the globe submodules. Kept in one place
// so camera presets and radii aren't hand-mirrored between files.

export const EARTH_RADIUS = 2;
export const MARKER_RADIUS = 2.047;

export const CAMERA_PRESET = {
  position: [0, 0.14, 5.18] as [number, number, number],
  fov: 37,
};

export const GLOBE_PRESET = {
  position: [0.48, -0.07, 0] as [number, number, number],
  scale: 1.32,
  rotation: [0.12, -2.26, -0.08] as [number, number, number],
  autoRotateSpeed: 0.018,
};

export const DECADE_PRESETS: Record<string, {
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

export const LIGHTING_PRESET = {
  // Night-dominant scene: a low uniform ambient so the dark Earth keeps
  // faint form instead of pure black. No directional "sun" - it would shade
  // the night texture into a bright/dark hemisphere and dim half the city
  // lights. The sphere's 3D form comes from the Fresnel atmosphere glow.
  ambient: 0.12,
};
