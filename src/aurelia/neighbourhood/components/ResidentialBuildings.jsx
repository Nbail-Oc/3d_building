import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { isPointInsideLandmarkZone } from '../data/landmarks';
import { createSeededRandom, isPointNearRoad } from '../data/worldConfig';

/**
 * Curated block grid for deterministic residential development around Aurelia Residences.
 * Every slot is checked against roads and landmarks to guarantee zero overlaps.
 */
function buildResidentialSpecList() {
  const rng = createSeededRandom(2026);
  const candidateBlocks = [
    // Inner-adjacent blocks (low-rise boutique courtyard residences)
    { minX: -252, maxX: -178, minZ: 162, maxZ: 252, cols: 2, rows: 2, minH: 9, maxH: 15 }, // SW Inner (west/south of Cafe)
    { minX: -252, maxX: -116, minZ: -76, maxZ: 76, cols: 3, rows: 3, minH: 10, maxH: 18 }, // W Inner
    { minX: 116, maxX: 252, minZ: -76, maxZ: 76, cols: 3, rows: 3, minH: 10, maxH: 19 }, // E Inner
    { minX: 116, maxX: 252, minZ: -252, maxZ: -108, cols: 3, rows: 3, minH: 9, maxH: 16 }, // NE Inner
    // North & South flanking blocks (leave x[-32..32] open for scenic boulevard vista)
    { minX: -84, maxX: -36, minZ: 112, maxZ: 252, cols: 1, rows: 3, minH: 10, maxH: 16 },
    { minX: 36, maxX: 84, minZ: 112, maxZ: 252, cols: 1, rows: 3, minH: 10, maxH: 16 },
    { minX: -84, maxX: -36, minZ: -252, maxZ: -108, cols: 1, rows: 3, minH: 9, maxH: 15 },
    { minX: 36, maxX: 84, minZ: -252, maxZ: -108, cols: 1, rows: 3, minH: 9, maxH: 15 },
    // Outer residential neighborhoods
    { minX: -414, maxX: -286, minZ: -252, maxZ: -108, cols: 2, rows: 3, minH: 8, maxH: 15 },
    { minX: -414, maxX: -286, minZ: -76, maxZ: 76, cols: 2, rows: 3, minH: 9, maxH: 16 },
    { minX: -414, maxX: -286, minZ: 108, maxZ: 252, cols: 2, rows: 3, minH: 8, maxH: 14 },
    { minX: -252, maxX: -116, minZ: 286, maxZ: 414, cols: 3, rows: 2, minH: 8, maxH: 15 },
    { minX: -84, maxX: 84, minZ: 286, maxZ: 414, cols: 3, rows: 2, minH: 9, maxH: 16 },
    { minX: 116, maxX: 252, minZ: 286, maxZ: 414, cols: 3, rows: 2, minH: 9, maxH: 16 },
    { minX: 286, maxX: 414, minZ: 108, maxZ: 252, cols: 2, rows: 3, minH: 10, maxH: 17 },
    { minX: -252, maxX: -116, minZ: -388, maxZ: -286, cols: 3, rows: 2, minH: 9, maxH: 16 },
    { minX: 116, maxX: 252, minZ: -388, maxZ: -286, cols: 3, rows: 2, minH: 9, maxH: 16 },
  ];

  const buildings = [];
  for (const block of candidateBlocks) {
    const cellW = (block.maxX - block.minX) / block.cols;
    const cellD = (block.maxZ - block.minZ) / block.rows;

    for (let c = 0; c < block.cols; c++) {
      for (let r = 0; r < block.rows; r++) {
        // Skip occasional lot for pocket garden variety
        if (rng() < 0.14) continue;

        const cx = block.minX + (c + 0.5) * cellW + (rng() - 0.5) * 3.0;
        const cz = block.minZ + (r + 0.5) * cellD + (rng() - 0.5) * 3.0;
        const w = Math.min(cellW * (0.58 + rng() * 0.14), 28);
        const d = Math.min(cellD * (0.56 + rng() * 0.14), 26);
        const h = block.minH + rng() * (block.maxH - block.minH);

        if (isPointNearRoad(cx, cz, Math.max(w, d) / 2 + 2)) continue;
        if (isPointInsideLandmarkZone(cx, cz, Math.max(w, d) / 2 + 4)) continue;

        buildings.push({
          x: cx,
          z: cz,
          w,
          d,
          h,
          rotY: rng() > 0.5 ? 0 : Math.PI / 2,
          tone: rng() > 0.45 ? 'light' : 'warm',
        });
      }
    }
  }

  return buildings;
}

export const RESIDENTIAL_BUILDINGS = buildResidentialSpecList();

export function isPointInsideResidentialBuilding(x, z, padding = 3.2) {
  return RESIDENTIAL_BUILDINGS.some((b) => {
    const halfW = (b.rotY === 0 ? b.w : b.d) / 2 + padding;
    const halfD = (b.rotY === 0 ? b.d : b.w) / 2 + padding;
    return Math.abs(x - b.x) <= halfW && Math.abs(z - b.z) <= halfD;
  });
}

/**
 * Procedural instanced mid/low-rise luxury neighbourhood residential buildings
 * featuring concrete massing, recessed glass levels, champagne parapet trims & penthouses.
 */
export default function ResidentialBuildings({ materials }) {
  const lightCoreRef = useRef(null);
  const warmCoreRef = useRef(null);
  const glassBandRef = useRef(null);
  const trimRef = useRef(null);
  const penthouseRef = useRef(null);

  const { lightBuildings, warmBuildings, unitBoxGeo } = useMemo(() => {
    const light = RESIDENTIAL_BUILDINGS.filter((b) => b.tone === 'light');
    const warm = RESIDENTIAL_BUILDINGS.filter((b) => b.tone === 'warm');
    return {
      lightBuildings: light,
      warmBuildings: warm,
      unitBoxGeo: new THREE.BoxGeometry(1, 1, 1),
    };
  }, []);

  useEffect(() => {
    return () => {
      unitBoxGeo.dispose();
    };
  }, [unitBoxGeo]);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();

    lightBuildings.forEach((b, idx) => {
      dummy.position.set(b.x, b.h / 2, b.z);
      dummy.rotation.set(0, b.rotY, 0);
      dummy.scale.set(b.w, b.h, b.d);
      dummy.updateMatrix();
      lightCoreRef.current?.setMatrixAt(idx, dummy.matrix);
    });
    if (lightCoreRef.current) lightCoreRef.current.instanceMatrix.needsUpdate = true;

    warmBuildings.forEach((b, idx) => {
      dummy.position.set(b.x, b.h / 2, b.z);
      dummy.rotation.set(0, b.rotY, 0);
      dummy.scale.set(b.w, b.h, b.d);
      dummy.updateMatrix();
      warmCoreRef.current?.setMatrixAt(idx, dummy.matrix);
    });
    if (warmCoreRef.current) warmCoreRef.current.instanceMatrix.needsUpdate = true;

    // Glass bands (2 horizontal architectural window bands per building)
    let bandIdx = 0;
    RESIDENTIAL_BUILDINGS.forEach((b) => {
      const levels = [0.36, 0.72];
      levels.forEach((ratio) => {
        dummy.position.set(b.x, b.h * ratio, b.z);
        dummy.rotation.set(0, b.rotY, 0);
        dummy.scale.set(b.w + 0.35, b.h * 0.22, b.d + 0.35);
        dummy.updateMatrix();
        glassBandRef.current?.setMatrixAt(bandIdx++, dummy.matrix);
      });
    });
    if (glassBandRef.current) glassBandRef.current.instanceMatrix.needsUpdate = true;

    // Champagne roof parapet trim + stepped rooftop penthouse
    RESIDENTIAL_BUILDINGS.forEach((b, idx) => {
      dummy.position.set(b.x, b.h + 0.18, b.z);
      dummy.rotation.set(0, b.rotY, 0);
      dummy.scale.set(b.w + 0.65, 0.36, b.d + 0.65);
      dummy.updateMatrix();
      trimRef.current?.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(b.x, b.h + 1.2, b.z);
      dummy.scale.set(b.w * 0.56, 1.9, b.d * 0.56);
      dummy.updateMatrix();
      penthouseRef.current?.setMatrixAt(idx, dummy.matrix);
    });
    if (trimRef.current) trimRef.current.instanceMatrix.needsUpdate = true;
    if (penthouseRef.current) penthouseRef.current.instanceMatrix.needsUpdate = true;
  }, [lightBuildings, warmBuildings]);

  const total = RESIDENTIAL_BUILDINGS.length;

  return (
    <group name="residential-neighbourhood-blocks">
      <instancedMesh
        ref={lightCoreRef}
        args={[unitBoxGeo, materials.concreteLight, lightBuildings.length]}
        castShadow
        receiveShadow
      />
      <instancedMesh
        ref={warmCoreRef}
        args={[unitBoxGeo, materials.concreteWarm, warmBuildings.length]}
        castShadow
        receiveShadow
      />
      <instancedMesh
        ref={glassBandRef}
        args={[unitBoxGeo, materials.tintedGlass, total * 2]}
      />
      <instancedMesh
        ref={trimRef}
        args={[unitBoxGeo, materials.champagneBronze, total]}
      />
      <instancedMesh
        ref={penthouseRef}
        args={[unitBoxGeo, materials.roofSurface, total]}
        castShadow
        receiveShadow
      />
    </group>
  );
}
