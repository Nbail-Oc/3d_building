import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { createSeededRandom } from '../data/worldConfig';

const FLOOR_COUNT = 22;
const FLOOR_HEIGHT = 3.15;

/**
 * Builds the signature sculpted crescent-wing plan shape of an Aurelia tower
 * so the 3D towers share the recognizable curved silhouette from aurelia-final-frame.png.
 */
function createCurvedTowerShape(width, depth, curveDepth, inset = 0) {
  const hw = width / 2 - inset;
  const hd = depth / 2 - inset;
  const r = Math.max(2.2, 4.8 - inset);
  const c = curveDepth;

  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hd);
  // Rear gently concave curve
  shape.quadraticCurveTo(0, -hd + c * 0.45, hw - r, -hd);
  // Right rounded wing end
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
  shape.lineTo(hw, hd - r);
  shape.quadraticCurveTo(hw, hd, hw - r, hd);
  // Front S-crescent balcony sweep facing central valley
  shape.bezierCurveTo(hw * 0.45, hd - c, -hw * 0.45, hd + c * 0.65, -hw + r, hd);
  // Left rounded wing end
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
  shape.lineTo(-hw, -hd + r);
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

  return shape;
}

/**
 * Builds an organic freeform resort swimming pool shape matching the central lagoon pool.
 */
function createLagoonPoolShape(scale = 1) {
  const s = new THREE.Shape();
  s.moveTo(-14 * scale, -4 * scale);
  s.bezierCurveTo(-18 * scale, 4 * scale, -8 * scale, 9 * scale, 1 * scale, 6.2 * scale);
  s.bezierCurveTo(8 * scale, 4 * scale, 16 * scale, 8.5 * scale, 18 * scale, 1 * scale);
  s.bezierCurveTo(19.5 * scale, -5.5 * scale, 10 * scale, -9 * scale, 1 * scale, -6.5 * scale);
  s.bezierCurveTo(-6 * scale, -4.8 * scale, -11 * scale, -9.5 * scale, -14 * scale, -4 * scale);
  return s;
}

function TowerStructure({
  position,
  rotationY,
  floors,
  width,
  depth,
  curveDepth,
  mirrorSpine = false,
  materials,
}) {
  const slabMeshRef = useRef(null);
  const trimMeshRef = useRef(null);
  const glassMeshRef = useRef(null);

  const { slabGeo, trimGeo, glassGeo, crownGeo, planterGeo, spineGeos, roofTrees } = useMemo(() => {
    const slabShape = createCurvedTowerShape(width, depth, curveDepth, 0);
    const slab = new THREE.ExtrudeGeometry(slabShape, {
      depth: 0.42,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.14,
      bevelThickness: 0.1,
      curveSegments: 24,
    });
    slab.rotateX(-Math.PI / 2);

    const trimShape = createCurvedTowerShape(width + 0.36, depth + 0.36, curveDepth, 0);
    const trim = new THREE.ExtrudeGeometry(trimShape, {
      depth: 0.14,
      bevelEnabled: false,
      curveSegments: 24,
    });
    trim.rotateX(-Math.PI / 2);

    const glassShape = createCurvedTowerShape(width, depth, curveDepth, 1.9);
    const glass = new THREE.ExtrudeGeometry(glassShape, {
      depth: FLOOR_HEIGHT - 0.46,
      bevelEnabled: false,
      curveSegments: 20,
    });
    glass.rotateX(-Math.PI / 2);

    // Overhanging sculpted rooftop crown
    const crownShape = createCurvedTowerShape(width + 2.4, depth + 2.2, curveDepth, 0);
    const crown = new THREE.ExtrudeGeometry(crownShape, {
      depth: 0.9,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.25,
      bevelThickness: 0.2,
      curveSegments: 24,
    });
    crown.rotateX(-Math.PI / 2);

    const planterShape = createCurvedTowerShape(width - 3.6, depth - 3.6, curveDepth * 0.8, 0);
    const planter = new THREE.ExtrudeGeometry(planterShape, {
      depth: 0.7,
      bevelEnabled: false,
      curveSegments: 18,
    });
    planter.rotateX(-Math.PI / 2);

    // Signature vertical champagne-gold structural arch ribs rising into the crown
    const topY = floors * FLOOR_HEIGHT + 2.6;
    const spineSign = mirrorSpine ? -1 : 1;
    const ribCurves = [
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-4.2 * spineSign, 2.2, depth * 0.48),
        new THREE.Vector3(-3.8 * spineSign, topY * 0.55, depth * 0.48),
        new THREE.Vector3(-1.2 * spineSign, topY - 1.5, depth * 0.46),
        new THREE.Vector3(3.8 * spineSign, topY + 0.6, depth * 0.42),
      ]),
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(5.6 * spineSign, 2.2, depth * 0.42),
        new THREE.Vector3(4.9 * spineSign, topY * 0.55, depth * 0.42),
        new THREE.Vector3(2.2 * spineSign, topY - 1.2, depth * 0.44),
        new THREE.Vector3(-3.4 * spineSign, topY + 0.4, depth * 0.46),
      ]),
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-width * 0.48, 2.2, 0),
        new THREE.Vector3(-width * 0.48, topY - 2.0, 0),
        new THREE.Vector3(-width * 0.4, topY + 0.3, 0),
      ]),
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(width * 0.48, 2.2, 0),
        new THREE.Vector3(width * 0.48, topY - 2.0, 0),
        new THREE.Vector3(width * 0.4, topY + 0.3, 0),
      ]),
    ];
    const spines = ribCurves.map((c) => new THREE.TubeGeometry(c, 22, 0.38, 8, false));

    const rng = createSeededRandom(mirrorSpine ? 811 : 317);
    const rTrees = [];
    for (let i = 0; i < 11; i++) {
      rTrees.push({
        key: `rt-${i}`,
        x: (rng() - 0.5) * (width - 7),
        z: (rng() - 0.5) * (depth - 7),
        r: 1.4 + rng() * 1.4,
      });
    }

    return {
      slabGeo: slab,
      trimGeo: trim,
      glassGeo: glass,
      crownGeo: crown,
      planterGeo: planter,
      spineGeos: spines,
      roofTrees: rTrees,
    };
  }, [width, depth, curveDepth, floors, mirrorSpine]);

  useEffect(() => {
    return () => {
      slabGeo.dispose();
      trimGeo.dispose();
      glassGeo.dispose();
      crownGeo.dispose();
      planterGeo.dispose();
      spineGeos.forEach((g) => g.dispose());
    };
  }, [slabGeo, trimGeo, glassGeo, crownGeo, planterGeo, spineGeos]);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    for (let i = 0; i < floors; i++) {
      const floorY = 2.6 + i * FLOOR_HEIGHT;
      dummy.position.set(0, floorY, 0);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      slabMeshRef.current?.setMatrixAt(i, dummy.matrix);

      dummy.position.set(0, floorY + 0.12, 0);
      dummy.updateMatrix();
      trimMeshRef.current?.setMatrixAt(i, dummy.matrix);

      dummy.position.set(0, floorY + 0.44, 0);
      dummy.updateMatrix();
      glassMeshRef.current?.setMatrixAt(i, dummy.matrix);
    }

    if (slabMeshRef.current) slabMeshRef.current.instanceMatrix.needsUpdate = true;
    if (trimMeshRef.current) trimMeshRef.current.instanceMatrix.needsUpdate = true;
    if (glassMeshRef.current) glassMeshRef.current.instanceMatrix.needsUpdate = true;
  }, [floors]);

  const roofY = 2.6 + floors * FLOOR_HEIGHT;

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Lobby Podium Base */}
      <mesh position={[0, 1.4, 0]} geometry={glassGeo} material={materials.warmInteriorGlow} castShadow />
      <mesh position={[0, 0.2, 0]} geometry={slabGeo} material={materials.travertine} receiveShadow />

      {/* Instanced Repeated Residential Floors (Slabs, Champagne Trims, Tinted Curtain Glass) */}
      <instancedMesh
        ref={slabMeshRef}
        args={[slabGeo, materials.concreteLight, floors]}
        castShadow
        receiveShadow
      />
      <instancedMesh
        ref={trimMeshRef}
        args={[trimGeo, materials.champagneGold, floors]}
      />
      <instancedMesh
        ref={glassMeshRef}
        args={[glassGeo, materials.tintedGlass, floors]}
        castShadow
        receiveShadow
      />

      {/* Signature Champagne-Gold Structural Spine Ribs */}
      {spineGeos.map((geo, idx) => (
        <mesh key={`spine-${idx}`} geometry={geo} material={materials.champagneGold} castShadow />
      ))}

      {/* Sculpted Overhanging Crown & Sky Garden */}
      <mesh position={[0, roofY + 1.5, 0]} geometry={crownGeo} material={materials.concreteWarm} castShadow />
      <mesh position={[0, roofY + 1.68, 0]} geometry={trimGeo} material={materials.champagneGold} />
      <mesh position={[0, roofY + 0.2, 0]} geometry={planterGeo} material={materials.soilPlanter} receiveShadow />
      <mesh position={[0, roofY + 0.72, 0]} geometry={planterGeo} material={materials.grassMain} receiveShadow />

      {roofTrees.map((tree) => (
        <mesh
          key={tree.key}
          position={[tree.x, roofY + 1.65 + tree.r * 0.5, tree.z]}
          material={materials.foliageMid}
          castShadow
        >
          <dodecahedronGeometry args={[tree.r, 1]} />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Central Aurelia Residences Twin Towers, Terraced Podium, Clubhouse,
 * Resort Lagoon Pool, Arrival Driveway & Palm Gardens.
 */
export default function AureliaTowers({ materials }) {
  const { poolWaterGeo, poolCopingGeo, drivewayCurveGeo, courtyardPalms } = useMemo(() => {
    const waterShape = createLagoonPoolShape(1.0);
    const water = new THREE.ShapeGeometry(waterShape, 24);
    water.rotateX(-Math.PI / 2);

    const copingOuter = createLagoonPoolShape(1.1);
    const copingInner = createLagoonPoolShape(0.99);
    copingOuter.holes.push(copingInner);
    const coping = new THREE.ExtrudeGeometry(copingOuter, {
      depth: 0.35,
      bevelEnabled: false,
      curveSegments: 24,
    });
    coping.rotateX(-Math.PI / 2);

    // Sweeping arrival driveway connecting South Grand Avenue (z=+90) to porte-cochère (z=+56)
    const driveCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-4.5, 0.08, 84),
      new THREE.Vector3(-5.5, 0.08, 68),
      new THREE.Vector3(-12, 0.08, 57),
      new THREE.Vector3(0, 0.08, 53),
      new THREE.Vector3(12, 0.08, 57),
      new THREE.Vector3(5.5, 0.08, 68),
      new THREE.Vector3(4.5, 0.08, 84),
    ]);
    const driveway = new THREE.TubeGeometry(driveCurve, 32, 2.8, 6, false);
    driveway.scale(1, 0.05, 1);

    // Estate courtyard palms framing the lagoon pool & podium
    const palms = [
      { x: -24, z: 33, h: 11, lean: 0.14 },
      { x: -20, z: 45, h: 9.5, lean: -0.1 },
      { x: -9, z: 48, h: 10.5, lean: 0.08 },
      { x: 11, z: 48, h: 11.2, lean: -0.12 },
      { x: 24, z: 43, h: 9.8, lean: 0.11 },
      { x: 27, z: 31, h: 10.8, lean: -0.09 },
      { x: -16, z: 22, h: 9.2, lean: 0.07 },
      { x: 18, z: 22, h: 9.6, lean: -0.08 },
    ];

    return {
      poolWaterGeo: water,
      poolCopingGeo: coping,
      drivewayCurveGeo: driveway,
      courtyardPalms: palms,
    };
  }, []);

  useEffect(() => {
    return () => {
      poolWaterGeo.dispose();
      poolCopingGeo.dispose();
      drivewayCurveGeo.dispose();
    };
  }, [poolWaterGeo, poolCopingGeo, drivewayCurveGeo]);

  return (
    <group name="landmark-aurelia-residences" userData={{ landmarkId: 'aurelia-residences' }}>
      {/* Estate Grounds & Elevated Terraced Travertine Podium */}
      <mesh position={[0, 0.18, 0]} material={materials.grassMain} receiveShadow>
        <boxGeometry args={[172, 0.25, 154]} />
      </mesh>
      <mesh position={[0, 0.5, -4]} material={materials.travertine} receiveShadow castShadow>
        <boxGeometry args={[124, 0.7, 72]} />
      </mesh>
      <mesh position={[0, 1.05, -12]} material={materials.concreteWarm} receiveShadow castShadow>
        <boxGeometry args={[112, 0.55, 50]} />
      </mesh>

      {/* Tower A (West Curved Tower) */}
      <TowerStructure
        position={[-35, 0.9, -12]}
        rotationY={0.14}
        floors={FLOOR_COUNT}
        width={34}
        depth={17.5}
        curveDepth={2.8}
        mirrorSpine={false}
        materials={materials}
      />

      {/* Tower B (East Curved Tower) */}
      <TowerStructure
        position={[37, 0.9, -15]}
        rotationY={-0.16}
        floors={FLOOR_COUNT + 1}
        width={33}
        depth={17.5}
        curveDepth={2.8}
        mirrorSpine={true}
        materials={materials}
      />

      {/* Central Architectural Clubhouse Pavilion */}
      <group position={[0, 1.3, 14]}>
        <mesh position={[0, 1.8, 0]} material={materials.tintedGlass} castShadow>
          <cylinderGeometry args={[11, 12.2, 3.6, 20]} />
        </mesh>
        <mesh position={[0, 1.4, 0]} material={materials.warmInteriorGlow}>
          <cylinderGeometry args={[9.2, 9.6, 2.6, 16]} />
        </mesh>
        <mesh position={[0, 3.85, 0]} material={materials.concreteLight} castShadow>
          <cylinderGeometry args={[14.5, 13.8, 0.65, 24]} />
        </mesh>
        <mesh position={[0, 4.18, 0]} material={materials.champagneGold}>
          <cylinderGeometry args={[14.6, 14.6, 0.18, 24]} />
        </mesh>
      </group>

      {/* Resort Lagoon Swimming Pool & Sun Loungers */}
      <group position={[1, 0.35, 36]}>
        <mesh position={[0, 0.05, 0]} material={materials.timberDeck} receiveShadow>
          <boxGeometry args={[48, 0.22, 24]} />
        </mesh>
        <mesh position={[0, 0.18, 0]} geometry={poolCopingGeo} material={materials.travertine} receiveShadow />
        <mesh position={[0, 0.4, 0]} geometry={poolWaterGeo} material={materials.waterPool} />

        {/* Poolside Cabana Loungers & Champagne Umbrellas */}
        {[-12, -5, 5, 12].map((lx) => (
          <group key={`lounger-${lx}`} position={[lx, 0.24, -10.2]}>
            <mesh material={materials.ivoryFabric} castShadow>
              <boxGeometry args={[1.6, 0.28, 3.0]} />
            </mesh>
            <mesh position={[1.3, 1.25, 0]} material={materials.champagneBronze}>
              <cylinderGeometry args={[0.07, 0.07, 2.4, 6]} />
            </mesh>
            <mesh position={[1.3, 2.45, 0]} material={materials.ivoryFabric} castShadow>
              <coneGeometry args={[1.7, 0.55, 8]} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Entrance Porte-Cochère Driveway & Arrival Fountain */}
      <mesh geometry={drivewayCurveGeo} material={materials.asphalt} receiveShadow />
      <mesh position={[0, 0.24, 61]} material={materials.travertine} receiveShadow>
        <cylinderGeometry args={[5.8, 6.2, 0.32, 20]} />
      </mesh>
      <mesh position={[0, 0.42, 61]} material={materials.waterPool}>
        <cylinderGeometry args={[4.4, 4.4, 0.08, 20]} />
      </mesh>
      <mesh position={[0, 0.72, 61]} material={materials.champagneGold} castShadow>
        <cylinderGeometry args={[1.1, 1.5, 0.7, 16]} />
      </mesh>

      {/* Courtyard Palm Trees */}
      {courtyardPalms.map((palm, idx) => (
        <group
          key={`courtyard-palm-${idx}`}
          position={[palm.x, 0.3, palm.z]}
          rotation={[palm.lean, idx * 1.1, palm.lean * 0.7]}
        >
          <mesh position={[0, palm.h / 2, 0]} material={materials.trunkWood} castShadow>
            <cylinderGeometry args={[0.24, 0.42, palm.h, 7]} />
          </mesh>
          <mesh position={[0, palm.h + 0.3, 0]} material={materials.foliagePalm} castShadow>
            <dodecahedronGeometry args={[2.6, 1]} />
          </mesh>
          {[0, 1.25, 2.5, 3.75, 5.0].map((angle, fIdx) => (
            <mesh
              key={`frond-${fIdx}`}
              position={[Math.cos(angle) * 1.6, palm.h + 0.1, Math.sin(angle) * 1.6]}
              rotation={[0.45, -angle, 0]}
              material={materials.foliagePalm}
              castShadow
            >
              <boxGeometry args={[0.6, 0.12, 3.1]} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}
