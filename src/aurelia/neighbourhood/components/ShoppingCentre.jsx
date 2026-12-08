/**
 * The Grand Avenue Mall — Landmark at [318, 0, 28] (~319m E of origin)
 * Fronts south onto The Grand Avenue (z = 90) inside x[282..416], z[-44..76].
 */
export default function ShoppingCentre({ materials }) {
  return (
    <group
      name="landmark-grand-avenue-mall"
      position={[318, 0, 28]}
      userData={{ landmarkId: 'grand-avenue-mall' }}
    >
      {/* Stone Forecourt & Promenade Terrace */}
      <mesh position={[30, 0.09, -8]} material={materials.pavement} receiveShadow>
        <boxGeometry args={[124, 0.18, 114]} />
      </mesh>

      {/* Landscaped Surface Parking Area (West & South-West side) */}
      <mesh position={[-12, 0.1, 20]} material={materials.asphalt} receiveShadow>
        <boxGeometry args={[36, 0.12, 52]} />
      </mesh>
      {[2, 10, 18, 26, 34].map((pz) => (
        <mesh key={`mall-bay-${pz}`} position={[-12, 0.17, pz]} material={materials.roadMarking}>
          <boxGeometry args={[28, 0.02, 0.18]} />
        </mesh>
      ))}
      {/* Driveway connecting directly south to The Grand Avenue */}
      <mesh position={[-12, 0.09, 50]} material={materials.asphalt} receiveShadow>
        <boxGeometry args={[12, 0.12, 16]} />
      </mesh>

      {/* Main 3-Storey Retail Pavilion */}
      <group position={[42, 0.18, -16]}>
        <mesh position={[0, 7.5, 0]} material={materials.concreteWarm} castShadow receiveShadow>
          <boxGeometry args={[68, 15, 52]} />
        </mesh>
        {/* Ground & Mezzanine Retail Storefront Glazing */}
        <mesh position={[0, 4.2, 0]} material={materials.tintedGlass}>
          <boxGeometry args={[68.5, 6.4, 52.5]} />
        </mesh>
        <mesh position={[0, 3.6, 0]} material={materials.warmInteriorGlow}>
          <boxGeometry args={[63, 4.8, 46]} />
        </mesh>

        {/* Champagne-Gold Architectural Colonnade Fins along Front South Facade */}
        {[-28, -20, -12, 12, 20, 28].map((fx) => (
          <mesh
            key={`mall-fin-${fx}`}
            position={[fx, 7.5, 26.6]}
            material={materials.champagneGold}
            castShadow
          >
            <boxGeometry args={[0.7, 15, 1.4]} />
          </mesh>
        ))}

        {/* Grand Glazed Central Atrium Entrance facing The Grand Avenue */}
        <group position={[0, 0, 26]}>
          <mesh position={[0, 8.2, 3]} material={materials.tintedGlass} castShadow>
            <boxGeometry args={[18, 16.4, 8]} />
          </mesh>
          <mesh position={[0, 16.5, 4.5]} material={materials.concreteLight} castShadow>
            <boxGeometry args={[22, 0.8, 12]} />
          </mesh>
          <mesh position={[0, 17.0, 4.5]} material={materials.champagneGold}>
            <boxGeometry args={[22.4, 0.28, 12.4]} />
          </mesh>
        </group>

        {/* Rooftop Skylight Lantern & Parapet */}
        <mesh position={[0, 15.25, 0]} material={materials.roofSurface} receiveShadow>
          <boxGeometry args={[66, 0.5, 50]} />
        </mesh>
        <mesh position={[0, 16.1, 0]} material={materials.tintedGlass} castShadow>
          <boxGeometry args={[28, 1.6, 18]} />
        </mesh>
        <mesh position={[0, 16.95, 0]} material={materials.champagneGold}>
          <boxGeometry args={[28.4, 0.25, 18.4]} />
        </mesh>
      </group>

      {/* Entry Plaza Trees */}
      {[
        [14, 34],
        [72, 34],
        [78, 12],
        [10, -52],
      ].map(([tx, tz], idx) => (
        <group key={`mtree-${idx}`} position={[tx, 0.18, tz]}>
          <mesh position={[0, 2.2, 0]} material={materials.trunkWood} castShadow>
            <cylinderGeometry args={[0.24, 0.34, 4.4, 6]} />
          </mesh>
          <mesh position={[0, 5.0, 0]} material={materials.foliageMid} castShadow>
            <dodecahedronGeometry args={[2.5, 1]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
