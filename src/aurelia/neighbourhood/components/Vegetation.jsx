import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { isPointInsideLandmarkZone } from '../data/landmarks';
import { createSeededRandom, EW_ROADS, isPointNearRoad, NS_ROADS, WORLD_HALF } from '../data/worldConfig';
import { isPointInsideResidentialBuilding } from './ResidentialBuildings';

/**
 * Generates deterministic street trees, neighbourhood garden trees, and
 * surrounding 500m perimeter woodland using InstancedMesh for crisp FPS.
 */
export default function Vegetation({ materials }) {
  const trunkRef = useRef(null);
  const deepCrownRef = useRef(null);
  const midCrownRef = useRef(null);

  const { trunkGeo, crownGeo, deepTrees, midTrees, allTrees } = useMemo(() => {
    const rng = createSeededRandom(9187);
    const list = [];

    const tryAddTree = (x, z, scale = 1, forceMid = false) => {
      if (Math.abs(x) > WORLD_HALF - 10 || Math.abs(z) > WORLD_HALF - 10) return;
      if (isPointNearRoad(x, z, 0.8)) return;
      if (isPointInsideLandmarkZone(x, z, 2)) return;
      if (isPointInsideResidentialBuilding(x, z, 2.4)) return;

      list.push({
        x,
        z,
        scale,
        rotY: rng() * Math.PI * 2,
        tone: forceMid || rng() > 0.45 ? 'mid' : 'deep',
      });
    };

    // 1. Boulevard trees neatly set back from major avenues
    for (const ns of NS_ROADS) {
      if (Math.abs(ns.x) > 300) continue;
      for (let z = -390; z <= 410; z += 26) {
        if (EW_ROADS.some((ew) => Math.abs(z - ew.z) < 16)) continue;
        const offset = ns.width / 2 + 4.4;
        tryAddTree(ns.x - offset, z, 0.92 + rng() * 0.2, true);
        tryAddTree(ns.x + offset, z, 0.92 + rng() * 0.2, false);
      }
    }

    for (const ew of EW_ROADS) {
      if (ew.z < -300 || ew.z > 300) continue;
      for (let x = -410; x <= 410; x += 28) {
        if (NS_ROADS.some((ns) => Math.abs(x - ns.x) < 16)) continue;
        const offset = ew.width / 2 + 4.4;
        tryAddTree(x, ew.z - offset, 0.9 + rng() * 0.25);
        tryAddTree(x, ew.z + offset, 0.9 + rng() * 0.25);
      }
    }

    // 2. Interior neighbourhood courtyard & pocket park trees
    for (let i = 0; i < 220; i++) {
      const x = (rng() - 0.5) * 820;
      const z = (rng() - 0.5) * 780;
      tryAddTree(x, z, 0.85 + rng() * 0.55);
    }

    // 3. Outer lush woodland forest perimeter (442m..490m)
    for (let i = 0; i < 320; i++) {
      const side = i % 4;
      let x = 0;
      let z = 0;
      if (side === 0) {
        // North woodland (beyond railway corridor)
        x = (rng() - 0.5) * 950;
        z = -472 - rng() * 20;
      } else if (side === 1) {
        // South woodland
        x = (rng() - 0.5) * 950;
        z = 444 + rng() * 44;
      } else if (side === 2) {
        // West woodland
        x = -444 - rng() * 44;
        z = (rng() - 0.5) * 920;
      } else {
        // East woodland
        x = 444 + rng() * 44;
        z = (rng() - 0.5) * 920;
      }
      tryAddTree(x, z, 1.15 + rng() * 0.8);
    }

    const deep = list.filter((t) => t.tone === 'deep');
    const mid = list.filter((t) => t.tone === 'mid');

    return {
      trunkGeo: new THREE.CylinderGeometry(0.24, 0.38, 3.8, 6),
      crownGeo: new THREE.DodecahedronGeometry(2.4, 1),
      deepTrees: deep,
      midTrees: mid,
      allTrees: list,
    };
  }, []);

  useEffect(() => {
    return () => {
      trunkGeo.dispose();
      crownGeo.dispose();
    };
  }, [trunkGeo, crownGeo]);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();

    allTrees.forEach((t, idx) => {
      dummy.position.set(t.x, 1.9 * t.scale, t.z);
      dummy.rotation.set(0, t.rotY, 0);
      dummy.scale.set(t.scale, t.scale, t.scale);
      dummy.updateMatrix();
      trunkRef.current?.setMatrixAt(idx, dummy.matrix);
    });
    if (trunkRef.current) trunkRef.current.instanceMatrix.needsUpdate = true;

    deepTrees.forEach((t, idx) => {
      dummy.position.set(t.x, 4.7 * t.scale, t.z);
      dummy.rotation.set(0, t.rotY, 0);
      dummy.scale.set(t.scale, t.scale * 1.12, t.scale);
      dummy.updateMatrix();
      deepCrownRef.current?.setMatrixAt(idx, dummy.matrix);
    });
    if (deepCrownRef.current) deepCrownRef.current.instanceMatrix.needsUpdate = true;

    midTrees.forEach((t, idx) => {
      dummy.position.set(t.x, 4.6 * t.scale, t.z);
      dummy.rotation.set(0, t.rotY, 0);
      dummy.scale.set(t.scale, t.scale * 1.08, t.scale);
      dummy.updateMatrix();
      midCrownRef.current?.setMatrixAt(idx, dummy.matrix);
    });
    if (midCrownRef.current) midCrownRef.current.instanceMatrix.needsUpdate = true;
  }, [allTrees, deepTrees, midTrees]);

  return (
    <group name="neighbourhood-vegetation">
      <instancedMesh
        ref={trunkRef}
        args={[trunkGeo, materials.trunkWood, allTrees.length]}
        castShadow
      />
      <instancedMesh
        ref={deepCrownRef}
        args={[crownGeo, materials.foliageDeep, deepTrees.length]}
        castShadow
        receiveShadow
      />
      <instancedMesh
        ref={midCrownRef}
        args={[crownGeo, materials.foliageMid, midTrees.length]}
        castShadow
        receiveShadow
      />
    </group>
  );
}
