import { useEffect, useMemo } from 'react';
import * as THREE from 'three';

/**
 * Evergreen Park — Landmark centered around [-212, 0, -212] (~300m NW of origin)
 * Spans the full NW Inner Block x[-256..-114], z[-256..-104] (center offset [-185, -180]).
 * The central reflection pond & timber pavilion sit directly at [-212, 0, -212].
 */
export default function PublicPark({ materials }) {
  const { pondGeo, pondRimGeo, pathPoints, benchSpots, parkTrees } = useMemo(() => {
    const pondShape = new THREE.Shape();
    pondShape.moveTo(-14, -4);
    pondShape.bezierCurveTo(-16, 6, -4, 12, 8, 8);
    pondShape.bezierCurveTo(18, 4, 18, -8, 6, -11);
    pondShape.bezierCurveTo(-4, -14, -12, -10, -14, -4);

    const pond = new THREE.ShapeGeometry(pondShape, 24);
    pond.rotateX(-Math.PI / 2);

    const outerRim = new THREE.Shape();
    outerRim.moveTo(-15.2, -4.4);
    outerRim.bezierCurveTo(-17.4, 6.8, -4.4, 13.4, 8.8, 9.0);
    outerRim.bezierCurveTo(19.5, 4.6, 19.5, -8.8, 6.6, -12.2);
    outerRim.bezierCurveTo(-4.4, -15.4, -13.2, -11.0, -15.2, -4.4);
    outerRim.holes.push(pondShape);

    const rim = new THREE.ExtrudeGeometry(outerRim, {
      depth: 0.28,
      bevelEnabled: false,
      curveSegments: 24,
    });
    rim.rotateX(-Math.PI / 2);

    // Park walking path slabs connecting pond plaza to all 4 block edges
    const paths = [
      { key: 'p-ew', x: 27, z: 0, w: 132, d: 4.2 },
      { key: 'p-ns', x: 0, z: 32, w: 4.2, d: 142 },
      { key: 'p-diag', x: 46, z: 48, w: 66, d: 3.6, rotY: -0.78 },
    ];

    const benches = [
      { x: -18, z: 8, rotY: 0.9 },
      { x: 18, z: -10, rotY: -2.2 },
      { x: 24, z: 36, rotY: 0 },
      { x: 48, z: 62, rotY: Math.PI / 2 },
      { x: 64, z: 18, rotY: 0 },
    ];

    const trees = [
      [-28, -28, 3.6],
      [-32, 18, 3.3],
      [-20, 48, 3.8],
      [14, -28, 3.5],
      [48, -26, 3.9],
      [74, -22, 3.4],
      [82, 14, 3.7],
      [76, 52, 3.5],
      [44, 84, 3.8],
      [10, 80, 3.2],
      [-24, 82, 3.4],
      [56, 22, 3.1],
      [34, 42, 3.0],
    ];

    return {
      pondGeo: pond,
      pondRimGeo: rim,
      pathPoints: paths,
      benchSpots: benches,
      parkTrees: trees,
    };
  }, []);

  useEffect(() => {
    return () => {
      pondGeo.dispose();
      pondRimGeo.dispose();
    };
  }, [pondGeo, pondRimGeo]);

  return (
    <group
      name="landmark-evergreen-park"
      position={[-212, 0, -212]}
      userData={{ landmarkId: 'evergreen-park' }}
    >
      {/* Full-block botanical turf slightly shifted to cover x[-256..-114], z[-256..-104] */}
      <mesh position={[27, 0.07, 32]} material={materials.grassHighlight} receiveShadow>
        <boxGeometry args={[140, 0.14, 148]} />
      </mesh>

      {/* Stone Walking Paths */}
      {pathPoints.map((p) => (
        <mesh
          key={p.key}
          position={[p.x, 0.16, p.z]}
          rotation={[0, p.rotY || 0, 0]}
          material={materials.travertine}
          receiveShadow
        >
          <boxGeometry args={[p.w, 0.08, p.d]} />
        </mesh>
      ))}

      {/* Central Promenade Plaza & Reflection Water Feature at (-212, 0, -212) */}
      <mesh position={[0, 0.17, 0]} material={materials.travertine} receiveShadow>
        <cylinderGeometry args={[24, 24.5, 0.12, 28]} />
      </mesh>
      <mesh position={[0, 0.18, 0]} geometry={pondRimGeo} material={materials.concreteLight} receiveShadow />
      <mesh position={[0, 0.34, 0]} geometry={pondGeo} material={materials.waterPond} />

      {/* Timber & Champagne Garden Pavilion overlooking Pond */}
      <group position={[0, 0.24, -18]}>
        <mesh position={[0, 0.12, 0]} material={materials.timberDeck} receiveShadow>
          <boxGeometry args={[12, 0.24, 7]} />
        </mesh>
        {[
          [-5, -2.5],
          [5, -2.5],
          [-5, 2.5],
          [5, 2.5],
        ].map(([cx, cz], idx) => (
          <mesh key={`pp-${idx}`} position={[cx, 2.0, cz]} material={materials.champagneBronze} castShadow>
            <cylinderGeometry args={[0.18, 0.22, 3.8, 8]} />
          </mesh>
        ))}
        <mesh position={[0, 4.0, 0]} material={materials.concreteLight} castShadow>
          <boxGeometry args={[13.4, 0.42, 8.2]} />
        </mesh>
        <mesh position={[0, 4.26, 0]} material={materials.champagneGold}>
          <boxGeometry args={[13.6, 0.16, 8.4]} />
        </mesh>
      </group>

      {/* Park Benches */}
      {benchSpots.map((b, idx) => (
        <group key={`bench-${idx}`} position={[b.x, 0.22, b.z]} rotation={[0, b.rotY, 0]}>
          <mesh position={[0, 0.45, 0]} material={materials.timberDeck} castShadow>
            <boxGeometry args={[2.6, 0.14, 0.7]} />
          </mesh>
          <mesh position={[0, 0.85, -0.3]} material={materials.timberDeck} castShadow>
            <boxGeometry args={[2.6, 0.5, 0.12]} />
          </mesh>
          <mesh position={[-1.0, 0.22, 0]} material={materials.steelDark}>
            <boxGeometry args={[0.14, 0.45, 0.65]} />
          </mesh>
          <mesh position={[1.0, 0.22, 0]} material={materials.steelDark}>
            <boxGeometry args={[0.14, 0.45, 0.65]} />
          </mesh>
        </group>
      ))}

      {/* Specimen Shade Trees */}
      {parkTrees.map(([tx, tz, r], idx) => (
        <group key={`ptree-${idx}`} position={[tx, 0.14, tz]}>
          <mesh position={[0, r * 0.85, 0]} material={materials.trunkWood} castShadow>
            <cylinderGeometry args={[0.26, 0.42, r * 1.7, 6]} />
          </mesh>
          <mesh position={[0, r * 2.1, 0]} material={idx % 2 === 0 ? materials.foliageDeep : materials.foliageMid} castShadow>
            <dodecahedronGeometry args={[r, 1]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
