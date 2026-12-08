/**
 * Aurelia Residences — 3D Neighbourhood Masterplan Configuration
 * Scale: 1 Three.js world unit = 1 metre.
 * Origin (0, 0, 0) = Aurelia Residences central estate.
 */

export const WORLD_SIZE = 1000;
export const WORLD_HALF = WORLD_SIZE / 2; // 500m radius
export const EXPLORATION_RADIUS = 500;

/**
 * North-South avenues (X coordinates) and their asphalt widths.
 * Ordered strictly west-to-east for deterministic segment generation.
 */
export const NS_ROADS = [
  { id: 'ns-far-west', name: 'West Canopy Drive', x: -430, width: 12, zMin: -405, zMax: 430 },
  { id: 'ns-outer-west', name: 'Evergreen Way', x: -270, width: 12, zMin: -405, zMax: 430 },
  { id: 'ns-inner-west', name: 'Aurelia West Boulevard', x: -100, width: 14, zMin: -405, zMax: 430 },
  { id: 'ns-inner-east', name: 'Aurelia East Boulevard', x: 100, width: 14, zMin: -405, zMax: 430 },
  { id: 'ns-outer-east', name: 'Grand Park Avenue', x: 270, width: 12, zMin: -405, zMax: 430 },
  { id: 'ns-far-east', name: 'East Horizon Road', x: 430, width: 12, zMin: -405, zMax: 430 },
];

/**
 * East-West streets (Z coordinates) and their asphalt widths.
 * Ordered strictly north-to-south for deterministic segment generation.
 */
export const EW_ROADS = [
  { id: 'ew-station', name: 'Station Promenade', z: -405, width: 13, xMin: -430, xMax: 430 },
  { id: 'ew-outer-north', name: 'Northridge Avenue', z: -270, width: 12, xMin: -455, xMax: 455 },
  { id: 'ew-inner-north', name: 'Aurelia North Crescent', z: -90, width: 13, xMin: -455, xMax: 455 },
  { id: 'ew-grand-south', name: 'The Grand Avenue', z: 90, width: 16, xMin: -465, xMax: 465 },
  { id: 'ew-outer-south', name: 'Southlake Drive', z: 270, width: 12, xMin: -455, xMax: 455 },
  { id: 'ew-far-south', name: 'Southern Parkway', z: 430, width: 12, xMin: -455, xMax: 455 },
];

export const RAILWAY_CORRIDOR = {
  centerZ: -450,
  trackOffsets: [-5.5, 5.5], // Dual parallel tracks centered around z = -450
  corridorHalfWidth: 16,
  length: WORLD_SIZE,
};

export const SIDEWALK_WIDTH = 2.6;
export const SIDEWALK_HEIGHT = 0.14;
export const ROAD_SURFACE_Y = 0.04;

export const INITIAL_CAMERA_POSITION = [118, 144, 250];
export const INITIAL_CAMERA_TARGET = [0, 14, -22];

export const CAMERA_LIMITS = {
  fov: 42,
  near: 1.5,
  far: 1850,
  minDistance: 52,
  maxDistance: 620,
  minPolarAngle: 0.14,
  maxPolarAngle: Math.PI / 2 - 0.055, // Keep camera strictly above ground plane
};

/**
 * Deterministic PRNG (Mulberry32) so trees, buildings, and vehicles
 * remain identical across reloads.
 */
export function createSeededRandom(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Returns true if (x, z) falls inside any road corridor + safety margin.
 */
export function isPointNearRoad(x, z, margin = 3.5) {
  for (const road of NS_ROADS) {
    if (
      z >= road.zMin - margin &&
      z <= road.zMax + margin &&
      Math.abs(x - road.x) <= road.width / 2 + SIDEWALK_WIDTH + margin
    ) {
      return true;
    }
  }
  for (const road of EW_ROADS) {
    if (
      x >= road.xMin - margin &&
      x <= road.xMax + margin &&
      Math.abs(z - road.z) <= road.width / 2 + SIDEWALK_WIDTH + margin
    ) {
      return true;
    }
  }
  if (Math.abs(z - RAILWAY_CORRIDOR.centerZ) <= RAILWAY_CORRIDOR.corridorHalfWidth + margin) {
    return true;
  }
  return false;
}
