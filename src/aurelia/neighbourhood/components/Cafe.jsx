/**
 * Neighbourhood Café — Landmark at [-140, 0, 115] (~181m SW of origin)
 * Located in the NE corner of SW Inner Block x[-168..-114], z[102..146].
 */
export default function Cafe({ materials }) {
  const tables = [
    [-8, 10],
    [0, 11],
    [8, 10],
    [13, 3],
    [13, -5],
  ];

  return (
    <group
      name="landmark-neighbourhood-cafe"
      position={[-140, 0, 115]}
      userData={{ landmarkId: 'neighbourhood-cafe' }}
    >
      {/* Warm Stone Terrace Patio */}
      <mesh position={[0, 0.12, 0]} material={materials.travertine} receiveShadow>
        <boxGeometry args={[42, 0.24, 36]} />
      </mesh>

      {/* Timber Deck Garden Margin */}
      <mesh position={[-2, 0.22, 6]} material={materials.timberDeck} receiveShadow>
        <boxGeometry args={[30, 0.1, 18]} />
      </mesh>

      {/* Contemporary Timber & Glass Café Pavilion */}
      <group position={[-4, 0.24, -7]}>
        <mesh position={[0, 2.7, 0]} material={materials.tintedGlass} castShadow>
          <boxGeometry args={[18, 5.4, 11]} />
        </mesh>
        <mesh position={[0, 2.3, 0]} material={materials.warmInteriorGlow}>
          <boxGeometry args={[15.5, 4.2, 8.8]} />
        </mesh>
        {/* Architectural Slatted Canopy Roof */}
        <mesh position={[2, 5.75, 2.5]} material={materials.concreteLight} castShadow>
          <boxGeometry args={[24, 0.55, 17]} />
        </mesh>
        <mesh position={[2, 6.1, 2.5]} material={materials.champagneGold}>
          <boxGeometry args={[24.3, 0.18, 17.3]} />
        </mesh>
        {/* Support columns */}
        {[-9, 13].map((cx) => (
          <mesh key={`cafe-col-${cx}`} position={[cx, 2.8, 10]} material={materials.champagneBronze} castShadow>
            <cylinderGeometry args={[0.18, 0.2, 5.6, 8]} />
          </mesh>
        ))}
      </group>

      {/* Outdoor Terrace Seating & Umbrellas */}
      {tables.map(([tx, tz], idx) => (
        <group key={`cafe-table-${idx}`} position={[tx, 0.28, tz]}>
          {/* Bistro table */}
          <mesh position={[0, 0.72, 0]} material={materials.champagneBronze} castShadow>
            <cylinderGeometry args={[0.85, 0.85, 0.08, 12]} />
          </mesh>
          <mesh position={[0, 0.36, 0]} material={materials.steelDark}>
            <cylinderGeometry args={[0.08, 0.18, 0.72, 8]} />
          </mesh>
          {/* Two café chairs */}
          {[-1.05, 1.05].map((cx, cIdx) => (
            <mesh key={`chair-${cIdx}`} position={[cx, 0.36, 0]} material={materials.timberDeck} castShadow>
              <boxGeometry args={[0.55, 0.55, 0.55]} />
            </mesh>
          ))}
          {/* Champagne-Ivory Umbrella */}
          <mesh position={[0, 1.5, 0]} material={materials.champagneBronze}>
            <cylinderGeometry args={[0.06, 0.06, 2.4, 6]} />
          </mesh>
          <mesh position={[0, 2.65, 0]} material={materials.ivoryFabric} castShadow>
            <coneGeometry args={[1.95, 0.65, 8]} />
          </mesh>
        </group>
      ))}

      {/* Ornamental Shrub Planters & Courtyard Trees */}
      {[
        [-17, 13],
        [17, -13],
        [-17, -14],
      ].map(([tx, tz], idx) => (
        <group key={`ctree-${idx}`} position={[tx, 0.24, tz]}>
          <mesh position={[0, 1.8, 0]} material={materials.trunkWood} castShadow>
            <cylinderGeometry args={[0.18, 0.26, 3.6, 6]} />
          </mesh>
          <mesh position={[0, 4.1, 0]} material={materials.foliageMid} castShadow>
            <dodecahedronGeometry args={[2.1, 1]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
