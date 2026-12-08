/**
 * Centralized architectural floor plan configuration and normalized
 * apartment label coordinates relative to `standard-floor.png` (1672 x 941).
 */

export const FLOOR_PLAN_ASSET = {
  IMAGE_URL: './assets/images/floor-plans/standard-floor.png',
  UNIT_MASKS_URL: './assets/masks/unit-floor-masks.svg',
  WIDTH: 1672,
  HEIGHT: 941,
  VIEWBOX: '0 0 1672 941',
};

export const UNIT_PLAN_ASSETS = Object.freeze({
  '2bhk': './assets/images/unit-plans/2bhk.png',
  '3bhk': './assets/images/unit-plans/3bhk.png',
  '4bhk': './assets/images/unit-plans/4bhk.png',
  '2bhk-study': './assets/images/unit-plans/2bhk-study.png',
});

export function getUnitPlanKey(configuration = '') {
  const normalized = configuration.toLowerCase().trim();
  if (normalized.includes('study') && normalized.includes('2')) return '2bhk-study';
  if (normalized.startsWith('4')) return '4bhk';
  if (normalized.startsWith('3')) return '3bhk';
  return '2bhk';
}

export function getUnitPlanPreviewInfo(configuration) {
  const key = getUnitPlanKey(configuration);
  const availableKeys =
    typeof __AVAILABLE_UNIT_PLANS__ !== 'undefined' &&
    Array.isArray(__AVAILABLE_UNIT_PLANS__)
      ? __AVAILABLE_UNIT_PLANS__
      : [];

  return {
    key,
    url: UNIT_PLAN_ASSETS[key] || null,
    isAvailable: availableKeys.includes(key),
  };
}

/**
 * Normalized label anchors matching the four residence wings on `standard-floor.png`.
 * Unit 01: Top-Right wing | Unit 02: Bottom-Right wing
 * Unit 03: Bottom-Left wing | Unit 04: Top-Left wing
 */
export const UNIT_LAYOUT_CONFIG = Object.freeze([
  {
    unitIndex: 1,
    regionId: 'unit-01',
    labelX: 0.745,
    labelY: 0.312,
    configuration: '3 BHK',
    bedrooms: 3,
    bathrooms: 3,
    carpetAreaSqFt: 1850,
    viewType: 'East Canopy & Dawn Horizon',
    balconyInfo: 'Curved Wraparound Sky Terrace (245 sq.ft.)',
    description:
      'Corner three-bedroom residence featuring a curved living salon, open dining gallery, and seamless wraparound balcony overlooking the forest ridge.',
  },
  {
    unitIndex: 2,
    regionId: 'unit-02',
    labelX: 0.755,
    labelY: 0.695,
    configuration: '3 BHK',
    bedrooms: 3,
    bathrooms: 3,
    carpetAreaSqFt: 1790,
    viewType: 'Lagoon Pool & Valley Gardens',
    balconyInfo: 'Dual Curved Terrace Decks (220 sq.ft.)',
    description:
      'Expansive south-east wing residence oriented toward the lagoon pool and landscaped podium, paired with three private en-suite bedrooms.',
  },
  {
    unitIndex: 3,
    regionId: 'unit-03',
    labelX: 0.245,
    labelY: 0.690,
    configuration: '2 BHK + Study',
    bedrooms: 2,
    bathrooms: 2,
    carpetAreaSqFt: 1340,
    viewType: 'Central Courtyard & Clubhouse',
    balconyInfo: 'Deep Private Lounge Veranda (165 sq.ft.)',
    description:
      'Thoughtfully proportioned two-bedroom suite with dedicated private study, sunlit corner dining bay, and sheltered terrace above the courtyard.',
  },
  {
    unitIndex: 4,
    regionId: 'unit-04',
    labelX: 0.265,
    labelY: 0.310,
    configuration: '2 BHK',
    bedrooms: 2,
    bathrooms: 2,
    carpetAreaSqFt: 1245,
    viewType: 'West Forest Reserve',
    balconyInfo: 'Curved Sanctuary Balcony (150 sq.ft.)',
    description:
      'Tranquil north-west wing residence framing uninterrupted woodland vistas through floor-to-ceiling glazing and warm stone-finished living spaces.',
  },
]);

export function formatOrdinalFloor(floorNumber) {
  if (!Number.isInteger(floorNumber)) return '';
  const mod100 = floorNumber % 100;
  if (mod100 >= 11 && mod100 <= 13) {
    return `${floorNumber}th Floor`;
  }
  switch (floorNumber % 10) {
    case 1:
      return `${floorNumber}st Floor`;
    case 2:
      return `${floorNumber}nd Floor`;
    case 3:
      return `${floorNumber}rd Floor`;
    default:
      return `${floorNumber}th Floor`;
  }
}

export function formatDisplayUnitNumber(floorNumber, unitIndex) {
  return `${floorNumber}0${unitIndex}`;
}

export function formatAreaSqFt(area) {
  return `${area.toLocaleString('en-US')} sq.ft.`;
}
