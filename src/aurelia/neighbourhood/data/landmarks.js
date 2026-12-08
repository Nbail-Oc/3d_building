/**
 * Centralized Landmark Configuration for Aurelia Residences Neighbourhood.
 * Coordinates are in metres relative to Aurelia Residences at (0, 0, 0).
 * Distances are computed dynamically from actual 3D world coordinates.
 */

const RAW_LANDMARKS = [
  {
    id: 'aurelia-residences',
    name: 'Aurelia Residences',
    category: 'residence',
    description: 'Twin curved luxury residential towers, podium clubhouse & lagoon pool',
    position: [0, 0, 0],
    footprint: { minX: -88, maxX: 88, minZ: -78, maxZ: 78 },
  },
  {
    id: 'neighbourhood-cafe',
    name: 'Neighbourhood Café',
    category: 'cafe',
    description: 'Artisanal terrace café with shaded outdoor garden seating',
    position: [-140, 0, 115],
    footprint: { minX: -168, maxX: -114, minZ: 102, maxZ: 146 },
  },
  {
    id: 'aurelia-medical-centre',
    name: 'Aurelia Medical Centre',
    category: 'hospital',
    description: 'Multi-storey healthcare facility with emergency portico & parking',
    position: [212, 0, 184],
    footprint: { minX: 158, maxX: 256, minZ: 136, maxZ: 244 },
  },
  {
    id: 'evergreen-park',
    name: 'Evergreen Park',
    category: 'park',
    description: 'Botanical parklands with reflection water feature, paths & pavilion',
    position: [-212, 0, -212],
    footprint: { minX: -256, maxX: -114, minZ: -256, maxZ: -104 },
  },
  {
    id: 'grand-avenue-mall',
    name: 'The Grand Avenue Mall',
    category: 'shopping',
    description: 'Contemporary glass-atrium retail complex with landscaped parking',
    position: [318, 0, 28],
    footprint: { minX: 282, maxX: 416, minZ: -44, maxZ: 76 },
  },
  {
    id: 'greenwood-international-school',
    name: 'Greenwood International School',
    category: 'school',
    description: 'Multi-wing academic campus with courtyard, sports pitch & playground',
    position: [318, 0, -148],
    footprint: { minX: 282, maxX: 416, minZ: -254, maxZ: -104 },
  },
  {
    id: 'aurelia-railway-station',
    name: 'Aurelia Railway Station',
    category: 'transit',
    description: 'Modern concourse, dual sheltered platforms & parallel express rail',
    position: [0, 0, -450],
    footprint: { minX: -115, maxX: 115, minZ: -480, maxZ: -414 },
  },
];

export function computeDistanceFromOrigin(position) {
  const [x, , z] = position;
  return Math.round(Math.hypot(x, z));
}

export const LANDMARKS = RAW_LANDMARKS.map((landmark) => ({
  ...landmark,
  distanceMetres: computeDistanceFromOrigin(landmark.position),
}));

export const LANDMARK_EXCLUSION_ZONES = LANDMARKS.map((item) => item.footprint);

export function isPointInsideLandmarkZone(x, z, padding = 4) {
  return LANDMARK_EXCLUSION_ZONES.some(
    (zone) =>
      x >= zone.minX - padding &&
      x <= zone.maxX + padding &&
      z >= zone.minZ - padding &&
      z <= zone.maxZ + padding
  );
}
