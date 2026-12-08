import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { EW_ROADS, NS_ROADS } from '../data/worldConfig';

/**
 * Instanced architectural streetlights and parked vehicles across
 * landmark parking lots and station drop-off bays.
 */
export default function StreetFurniture({ materials }) {
  const poleRef = useRef(null);
  const lampHeadRef = useRef(null);
  const carBodyLightRef = useRef(null);
  const carBodyDarkRef = useRef(null);
  const carCabinRef = useRef(null);

  const {
    poles,
    lightCars,
    darkCars,
    allCars,
    poleGeo,
    lampGeo,
    carBodyGeo,
    carCabinGeo,
  } = useMemo(() => {
    const streetLights = [];

    // Place streetlights cleanly on avenue sidewalks avoiding intersections
    for (const ew of [EW_ROADS[2], EW_ROADS[3]]) {
      for (let x = -400; x <= 400; x += 36) {
        if (NS_ROADS.some((ns) => Math.abs(x - ns.x) < 15)) continue;
        streetLights.push({ x, z: ew.z - ew.width / 2 - 1.3, rotY: 0 });
        streetLights.push({ x: x + 18, z: ew.z + ew.width / 2 + 1.3, rotY: Math.PI });
      }
    }
    for (const ns of [NS_ROADS[2], NS_ROADS[3]]) {
      for (let z = -380; z <= 380; z += 40) {
        if (EW_ROADS.some((ew) => Math.abs(z - ew.z) < 15)) continue;
        streetLights.push({ x: ns.x - ns.width / 2 - 1.3, z, rotY: Math.PI / 2 });
        streetLights.push({ x: ns.x + ns.width / 2 + 1.3, z: z + 20, rotY: -Math.PI / 2 });
      }
    }

    // Parked vehicles in dedicated parking lots (Hospital, Mall, Station)
    const vehicles = [
      // Hospital lot [212 + (-33..-22), 184 + (-24..8)]
      { x: 179, z: 160, rotY: Math.PI / 2, tone: 'light' },
      { x: 179, z: 168, rotY: Math.PI / 2, tone: 'dark' },
      { x: 179, z: 176, rotY: Math.PI / 2, tone: 'light' },
      { x: 190, z: 160, rotY: Math.PI / 2, tone: 'dark' },
      { x: 190, z: 184, rotY: Math.PI / 2, tone: 'light' },
      // Mall lot [318 + (-17..-6), 28 + (6..38)]
      { x: 300, z: 34, rotY: Math.PI / 2, tone: 'dark' },
      { x: 300, z: 42, rotY: Math.PI / 2, tone: 'light' },
      { x: 300, z: 50, rotY: Math.PI / 2, tone: 'light' },
      { x: 300, z: 58, rotY: Math.PI / 2, tone: 'dark' },
      { x: 312, z: 34, rotY: Math.PI / 2, tone: 'light' },
      { x: 312, z: 50, rotY: Math.PI / 2, tone: 'dark' },
      { x: 312, z: 58, rotY: Math.PI / 2, tone: 'light' },
      // Railway station drop-off bays
      { x: -34, z: -414, rotY: 0, tone: 'light' },
      { x: -24, z: -414, rotY: 0, tone: 'dark' },
      { x: 26, z: -414, rotY: 0, tone: 'light' },
      { x: 36, z: -414, rotY: 0, tone: 'dark' },
    ];

    return {
      poles: streetLights,
      lightCars: vehicles.filter((v) => v.tone === 'light'),
      darkCars: vehicles.filter((v) => v.tone === 'dark'),
      allCars: vehicles,
      poleGeo: new THREE.CylinderGeometry(0.11, 0.16, 6.2, 6),
      lampGeo: new THREE.BoxGeometry(0.48, 0.16, 1.15),
      carBodyGeo: new THREE.BoxGeometry(4.3, 0.85, 1.9),
      carCabinGeo: new THREE.BoxGeometry(2.3, 0.65, 1.65),
    };
  }, []);

  useEffect(() => {
    return () => {
      poleGeo.dispose();
      lampGeo.dispose();
      carBodyGeo.dispose();
      carCabinGeo.dispose();
    };
  }, [poleGeo, lampGeo, carBodyGeo, carCabinGeo]);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();

    poles.forEach((p, idx) => {
      dummy.position.set(p.x, 3.1, p.z);
      dummy.rotation.set(0, p.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poleRef.current?.setMatrixAt(idx, dummy.matrix);

      const armOffsetX = Math.sin(p.rotY) * 0.48;
      const armOffsetZ = Math.cos(p.rotY) * 0.48;
      dummy.position.set(p.x + armOffsetX, 6.18, p.z + armOffsetZ);
      dummy.updateMatrix();
      lampHeadRef.current?.setMatrixAt(idx, dummy.matrix);
    });
    if (poleRef.current) poleRef.current.instanceMatrix.needsUpdate = true;
    if (lampHeadRef.current) lampHeadRef.current.instanceMatrix.needsUpdate = true;

    lightCars.forEach((c, idx) => {
      dummy.position.set(c.x, 0.65, c.z);
      dummy.rotation.set(0, c.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      carBodyLightRef.current?.setMatrixAt(idx, dummy.matrix);
    });
    if (carBodyLightRef.current) carBodyLightRef.current.instanceMatrix.needsUpdate = true;

    darkCars.forEach((c, idx) => {
      dummy.position.set(c.x, 0.65, c.z);
      dummy.rotation.set(0, c.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      carBodyDarkRef.current?.setMatrixAt(idx, dummy.matrix);
    });
    if (carBodyDarkRef.current) carBodyDarkRef.current.instanceMatrix.needsUpdate = true;

    allCars.forEach((c, idx) => {
      dummy.position.set(c.x, 1.32, c.z);
      dummy.rotation.set(0, c.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      carCabinRef.current?.setMatrixAt(idx, dummy.matrix);
    });
    if (carCabinRef.current) carCabinRef.current.instanceMatrix.needsUpdate = true;
  }, [poles, lightCars, darkCars, allCars]);

  return (
    <group name="street-furniture-layer">
      <instancedMesh ref={poleRef} args={[poleGeo, materials.steelDark, poles.length]} />
      <instancedMesh ref={lampHeadRef} args={[lampGeo, materials.streetLampGlow, poles.length]} />

      <instancedMesh
        ref={carBodyLightRef}
        args={[carBodyGeo, materials.concreteLight, lightCars.length]}
        castShadow
      />
      <instancedMesh
        ref={carBodyDarkRef}
        args={[carBodyGeo, materials.stoneDark, darkCars.length]}
        castShadow
      />
      <instancedMesh
        ref={carCabinRef}
        args={[carCabinGeo, materials.tintedGlass, allCars.length]}
      />
    </group>
  );
}
