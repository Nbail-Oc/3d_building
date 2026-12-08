import { SCENE_ASSETS, SCENE_DIMENSIONS } from '../constants/scene';

let cachedMasksPromise = null;

/**
 * Parses tower and floor label from the SVG's existing `data-name` metadata
 * (e.g. "Tower A · Floor 12" -> { tower: "TOWER A", floorLabel: "Floor 12" }).
 */
function parseFloorMetadata(id, dataName) {
  const match = /^tower-([a-z0-9]+)-floor-(\d+)$/i.exec(id);
  const parsedTowerId = match ? `tower-${match[1].toLowerCase()}` : 'tower-a';
  const parsedFloorNumber = match ? Number.parseInt(match[2], 10) : null;

  if (dataName && dataName.includes('·')) {
    const [rawTower, rawFloor] = dataName.split('·').map((part) => part.trim());
    return {
      towerId: parsedTowerId,
      tower: rawTower.toUpperCase(),
      floorNumber: parsedFloorNumber,
      floorLabel: rawFloor,
    };
  }

  if (match) {
    return {
      towerId: parsedTowerId,
      tower: `TOWER ${match[1].toUpperCase()}`,
      floorNumber: parsedFloorNumber,
      floorLabel: `Floor ${match[2]}`,
    };
  }

  return {
    towerId: parsedTowerId,
    tower: 'AURELIA',
    floorNumber: parsedFloorNumber,
    floorLabel: dataName || id,
  };
}

/**
 * Fetches and parses the approved floor SVG masks once, preserving exact
 * path coordinates, IDs, and metadata without modifying the source SVG.
 */
export function loadFloorMasks() {
  if (cachedMasksPromise) {
    return cachedMasksPromise;
  }

  cachedMasksPromise = fetch(SCENE_ASSETS.FLOOR_MASKS)
    .then((response) => {
      if (!response.ok) {
        throw new Error(`Failed to load floor masks (${response.status})`);
      }
      return response.text();
    })
    .then((svgText) => {
      const parser = new DOMParser();
      const doc = parser.parseFromString(svgText, 'image/svg+xml');
      const svgEl = doc.querySelector('svg');

      if (!svgEl) {
        throw new Error('Invalid floor masks SVG document');
      }

      const viewBox = svgEl.getAttribute('viewBox') || SCENE_DIMENSIONS.VIEWBOX;
      const pathNodes = Array.from(svgEl.querySelectorAll('path'));

      const floors = pathNodes
        .filter((node) => {
          const id = node.getAttribute('id') || '';
          return /^tower-[a-z0-9-]+-floor-\d+/i.test(id);
        })
        .map((node) => {
          const id = node.getAttribute('id') || '';
          const d = node.getAttribute('d') || '';
          const dataName = node.getAttribute('data-name') || '';
          const dataColor = node.getAttribute('data-color') || '#E6C17C';
          const ariaLabel =
            node.getAttribute('aria-label') || dataName || id;
          const floorKey =
            node.getAttribute('data-floor-group') ||
            id.replace(/-(section|wing|part)-\d+$/i, '');

          const { towerId, tower, floorNumber, floorLabel } = parseFloorMetadata(
            id,
            dataName
          );

          return {
            id,
            floorKey,
            towerId,
            floorNumber,
            d,
            dataName,
            dataColor,
            ariaLabel,
            tower,
            floorLabel,
          };
        });

      return {
        viewBox,
        floors,
      };
    })
    .catch((err) => {
      cachedMasksPromise = null;
      throw err;
    });

  return cachedMasksPromise;
}
