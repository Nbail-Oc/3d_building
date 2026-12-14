import {
  formatDisplayUnitNumber,
  UNIT_LAYOUT_CONFIG,
} from '../constants/floorPlanConfig.js';

/**
 * Aurelia Residences — Stage 2.6 Centralized Fictional Apartment & Availability Data
 *
 * Individual apartment records below are the SINGLE SOURCE OF TRUTH.
 * All floor counts (total, available, sold), overall floor status classifications,
 * exterior hover colours, tooltips, and Stage 2.6 sidebar metrics are derived
 * automatically from these unit records.
 *
 * All apartment configurations, dimensions, and availability values are deterministic
 * fictional demonstration data.
 */

export const UNIT_STATUS = Object.freeze({
  AVAILABLE: 'available',
  SOLD: 'sold',
});

export const UNIT_STATUS_META = Object.freeze({
  [UNIT_STATUS.AVAILABLE]: {
    key: UNIT_STATUS.AVAILABLE,
    label: 'Available',
    colour: '#22C55E',
  },
  [UNIT_STATUS.SOLD]: {
    key: UNIT_STATUS.SOLD,
    label: 'Sold',
    colour: '#EF4444',
  },
});

export const AVAILABILITY_STATUS = Object.freeze({
  AVAILABLE: 'available',
  PARTIAL: 'partial',
  SOLD_OUT: 'sold-out',
  UNAVAILABLE: 'unavailable',
});

export const AVAILABILITY_META = Object.freeze({
  [AVAILABILITY_STATUS.AVAILABLE]: {
    key: AVAILABILITY_STATUS.AVAILABLE,
    label: 'Fully Available',
    colour: '#22C55E',
  },
  [AVAILABILITY_STATUS.PARTIAL]: {
    key: AVAILABILITY_STATUS.PARTIAL,
    label: 'Partially Available',
    colour: '#EAB308',
  },
  [AVAILABILITY_STATUS.SOLD_OUT]: {
    key: AVAILABILITY_STATUS.SOLD_OUT,
    label: 'Sold Out',
    colour: '#EF4444',
  },
  [AVAILABILITY_STATUS.UNAVAILABLE]: {
    key: AVAILABILITY_STATUS.UNAVAILABLE,
    label: 'Data Unavailable',
    colour: '#A3A39D',
  },
});

export const AVAILABILITY_LEGEND_ITEMS = Object.freeze([
  AVAILABILITY_META[AVAILABILITY_STATUS.AVAILABLE],
  AVAILABILITY_META[AVAILABILITY_STATUS.PARTIAL],
  AVAILABILITY_META[AVAILABILITY_STATUS.SOLD_OUT],
]);

export const UNIT_LEGEND_ITEMS = Object.freeze([
  UNIT_STATUS_META[UNIT_STATUS.AVAILABLE],
  UNIT_STATUS_META[UNIT_STATUS.SOLD],
]);

/**
 * Preserved Stage 2.5 deterministic per-floor available counts across both towers.
 * Each floor maps cleanly to 4 individual apartment records whose statuses sum
 * to these exact counts.
 */
const TOWER_A_AVAILABLE_COUNTS = {
  1: 0,
  2: 1,
  3: 2,
  4: 4,
  5: 3,
  6: 0,
  7: 2,
  8: 4,
  9: 1,
  10: 4,
  11: 3,
  12: 2,
  13: 0,
  14: 4,
  15: 1,
  16: 3,
  17: 0,
  18: 2,
  19: 4,
  20: 1,
  21: 0,
};

const TOWER_B_AVAILABLE_COUNTS = {
  1: 2,
  2: 4,
  3: 0,
  4: 3,
  5: 1,
  6: 4,
  7: 2,
  8: 0,
  9: 4,
  10: 3,
  11: 1,
  12: 4,
  13: 2,
  14: 0,
  15: 3,
  16: 4,
  17: 1,
  18: 2,
  19: 0,
  20: 3,
  21: 1,
};

/**
 * Deterministic selection of which unit indices (0..3) on a given floor are available
 * while preserving the exact `availableCount` for every floor.
 */
function buildUnitAvailabilityFlags(towerLetter, floorNumber, availableCount) {
  const flags = [false, false, false, false];
  const shift = (floorNumber + (towerLetter === 'B' ? 1 : 0)) % 4;
  // Deterministic priority order rotated gently by floor so sold/available units feel organic
  const priorityOrder = [0, 3, 1, 2].map((offset) => (offset + shift) % 4);
  // Ensure unit 01 on floor 12 Tower A is available for realistic demonstration clarity
  if (towerLetter === 'A' && floorNumber === 12) {
    return [true, false, false, true];
  }
  for (let i = 0; i < availableCount; i++) {
    flags[priorityOrder[i]] = true;
  }
  return flags;
}

function createTowerApartments(towerLetter, availableMap) {
  const towerUpper = towerLetter.toUpperCase();
  const towerSlug = towerLetter.toLowerCase();
  const towerId = `tower-${towerSlug}`;
  const towerName = `Tower ${towerUpper}`;

  const apartments = [];
  const floorNumbers = Object.keys(availableMap)
    .map((n) => Number.parseInt(n, 10))
    .sort((a, b) => a - b);

  for (const floorNumber of floorNumbers) {
    const padded = String(floorNumber).padStart(2, '0');
    const floorId = `${towerId}-floor-${padded}`;
    const availableCount = availableMap[floorNumber];
    const flags = buildUnitAvailabilityFlags(towerUpper, floorNumber, availableCount);
    const isSkyTier = floorNumber >= 16;

    UNIT_LAYOUT_CONFIG.forEach((template, idx) => {
      const displayUnitNumber = formatDisplayUnitNumber(floorNumber, template.unitIndex);
      const isAvailable = Boolean(flags[idx]);
      const viewPrefix = isSkyTier ? 'Elevated Panoramic · ' : '';
      const carpetAreaSqFt = template.carpetAreaSqFt + (isSkyTier ? 40 : 0);
      // Illustrative base rates for a premium Kharghar development, in rupees per carpet sq ft.
      const price = Math.round(carpetAreaSqFt *
        ([15350, 14900, 15400, 15050][idx] + floorNumber * 45 + (towerSlug === 'b' ? 320 : 0)) / 10000) * 10000;

      apartments.push({
        id: `${towerId}-unit-${displayUnitNumber}`,
        floorId,
        towerId,
        tower: towerName,
        floorNumber,
        unitIndex: template.unitIndex,
        regionId: template.regionId,
        displayUnitNumber,
        configuration: template.configuration,
        carpetAreaSqFt,
        price,
        facing: ['East', 'South East', 'South West', 'North West'][idx],
        balconies: [1, 2, 1, 1][idx],
        bedrooms: template.bedrooms,
        bathrooms: template.bathrooms,
        viewType: `${viewPrefix}${template.viewType}`,
        balconyInfo: template.balconyInfo,
        description: template.description,
        status: isAvailable ? UNIT_STATUS.AVAILABLE : UNIT_STATUS.SOLD,
        thumbnailUrl: null, // Refined architectural placeholder rendered until unit thumbnails are supplied
      });
    });
  }

  return apartments;
}

export const APARTMENT_RECORDS = [
  ...createTowerApartments('A', TOWER_A_AVAILABLE_COUNTS),
  ...createTowerApartments('B', TOWER_B_AVAILABLE_COUNTS),
];

export const getApartment = id => APARTMENT_RECORDS.find(unit => unit.id === id);

const APARTMENTS_BY_FLOOR_ID = new Map();
for (const unit of APARTMENT_RECORDS) {
  const list = APARTMENTS_BY_FLOOR_ID.get(unit.floorId);
  if (list) {
    list.push(unit);
  } else {
    APARTMENTS_BY_FLOOR_ID.set(unit.floorId, [unit]);
  }
}

export const TOWER_FLOOR_NUMBERS = Object.freeze({
  'tower-a': Object.keys(TOWER_A_AVAILABLE_COUNTS)
    .map((n) => Number.parseInt(n, 10))
    .sort((a, b) => b - a),
  'tower-b': Object.keys(TOWER_B_AVAILABLE_COUNTS)
    .map((n) => Number.parseInt(n, 10))
    .sort((a, b) => b - a),
});

export function buildFloorId(towerId, floorNumber) {
  const padded = String(floorNumber).padStart(2, '0');
  return `${towerId}-floor-${padded}`;
}

export function getFloorApartments(floorId) {
  return APARTMENTS_BY_FLOOR_ID.get(floorId) || [];
}

/**
 * Derives validated floor availability metrics strictly from individual
 * apartment records. Missing or malformed unit lists fall back to a neutral
 * unavailable-data state rather than misclassifying a floor as Sold Out.
 */
export function resolveFloorAvailabilityFromUnits(units, metaOverride = {}) {
  if (!Array.isArray(units) || units.length === 0) {
    const meta = AVAILABILITY_META[AVAILABILITY_STATUS.UNAVAILABLE];
    return {
      isValid: false,
      floorId: metaOverride.floorId || null,
      towerId: metaOverride.towerId || null,
      tower: metaOverride.tower || null,
      floorNumber: metaOverride.floorNumber ?? null,
      statusKey: meta.key,
      statusLabel: meta.label,
      colour: meta.colour,
      totalApartments: null,
      availableApartments: null,
      soldApartments: null,
    };
  }

  const hasInvalidUnit = units.some(
    (unit) =>
      !unit ||
      (unit.status !== UNIT_STATUS.AVAILABLE && unit.status !== UNIT_STATUS.SOLD)
  );

  if (hasInvalidUnit) {
    const meta = AVAILABILITY_META[AVAILABILITY_STATUS.UNAVAILABLE];
    return {
      isValid: false,
      floorId: units[0]?.floorId || metaOverride.floorId || null,
      towerId: units[0]?.towerId || metaOverride.towerId || null,
      tower: units[0]?.tower || metaOverride.tower || null,
      floorNumber: units[0]?.floorNumber ?? metaOverride.floorNumber ?? null,
      statusKey: meta.key,
      statusLabel: meta.label,
      colour: meta.colour,
      totalApartments: units.length,
      availableApartments: null,
      soldApartments: null,
    };
  }

  const total = units.length;
  const available = units.filter((u) => u.status === UNIT_STATUS.AVAILABLE).length;
  const sold = total - available;

  let statusKey = AVAILABILITY_STATUS.PARTIAL;
  if (available === total) {
    statusKey = AVAILABILITY_STATUS.AVAILABLE;
  } else if (available === 0) {
    statusKey = AVAILABILITY_STATUS.SOLD_OUT;
  }

  const meta = AVAILABILITY_META[statusKey];
  const sample = units[0];

  return {
    isValid: true,
    floorId: sample.floorId,
    towerId: sample.towerId,
    tower: sample.tower,
    floorNumber: sample.floorNumber,
    statusKey: meta.key,
    statusLabel: meta.label,
    colour: meta.colour,
    totalApartments: total,
    availableApartments: available,
    soldApartments: sold,
  };
}

/**
 * Legacy-compatible resolver preserved for callers/tests passing raw count records,
 * plus automatic delegation when unit lists exist.
 */
export function resolveFloorAvailability(recordOrUnits) {
  if (Array.isArray(recordOrUnits)) {
    return resolveFloorAvailabilityFromUnits(recordOrUnits);
  }
  if (!recordOrUnits || typeof recordOrUnits !== 'object') {
    return resolveFloorAvailabilityFromUnits(null);
  }
  const total = recordOrUnits.totalApartments;
  const available = recordOrUnits.availableApartments;
  if (
    !Number.isInteger(total) ||
    total <= 0 ||
    !Number.isInteger(available) ||
    available < 0 ||
    available > total
  ) {
    return resolveFloorAvailabilityFromUnits(null, recordOrUnits);
  }

  const soldApartments = total - available;
  let statusKey = AVAILABILITY_STATUS.PARTIAL;
  if (available === total) statusKey = AVAILABILITY_STATUS.AVAILABLE;
  else if (available === 0) statusKey = AVAILABILITY_STATUS.SOLD_OUT;
  const meta = AVAILABILITY_META[statusKey];

  return {
    isValid: true,
    floorId: recordOrUnits.floorId,
    towerId: recordOrUnits.towerId,
    tower: recordOrUnits.tower,
    floorNumber: recordOrUnits.floorNumber,
    statusKey: meta.key,
    statusLabel: meta.label,
    colour: meta.colour,
    totalApartments: total,
    availableApartments: available,
    soldApartments,
  };
}

/**
 * Single public selector used by SVG exterior masks, tooltips, Show Availability mode,
 * and the Stage 2.6 Interactive Floor Explorer.
 */
export function getFloorAvailability(floorId) {
  const units = APARTMENTS_BY_FLOOR_ID.get(floorId);
  return resolveFloorAvailabilityFromUnits(units, { floorId });
}

export const FLOOR_AVAILABILITY_RECORDS = Array.from(
  APARTMENTS_BY_FLOOR_ID.entries()
).map(([floorId, units]) =>
  resolveFloorAvailabilityFromUnits(units, { floorId })
);
