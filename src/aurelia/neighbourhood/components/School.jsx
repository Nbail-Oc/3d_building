/**
 * Greenwood International School — Landmark at [318, 0, -148] (~351m NE of origin)
 * Occupies parcel x[282..416], z[-254..-104] -> local span x[-36..+98], z[-106..+44].
 */
export default function School({ materials }) {
  return (
    <group
      name="landmark-greenwood-international-school"
      position={[318, 0, -148]}
      userData={{ landmarkId: 'greenwood-international-school' }}
    >
      {/* Campus Ground Base */}
      <mesh position={[28, 0.08, -28]} material={materials.pavement} receiveShadow>
        <boxGeometry args={[124, 0.16, 138]} />
      </mesh>

      {/* U-Shaped Multi-Wing Academic Complex (North-West section of campus) */}
      <group position={[6, 0.16, -64]}>
        {/* Main North Academic Spine */}
        <mesh position={[0, 6.2, -18]} material={materials.concreteLight} castShadow receiveShadow>
          <boxGeometry args={[62, 12.4, 14]} />
        </mesh>
        <mesh position={[0, 12.7, -18]} material={materials.roofTerracotta} castShadow>
          <boxGeometry args={[64, 0.75, 15.6]} />
        </mesh>
        {[3.2, 7.2, 10.6].map((y) => (
          <mesh key={`ns-win-${y}`} position={[0, y, -18]} material={materials.tintedGlass}>
            <boxGeometry args={[62.4, 1.5, 14.3]} />
          </mesh>
        ))}

        {/* West Classroom Wing */}
        <mesh position={[-23, 4.8, 4]} material={materials.concreteWarm} castShadow receiveShadow>
          <boxGeometry args={[15, 9.6, 34]} />
        </mesh>
        <mesh position={[-23, 9.9, 4]} material={materials.roofTerracotta} castShadow>
          <boxGeometry args={[16.2, 0.7, 35.4]} />
        </mesh>
        {[3.0, 6.8].map((y) => (
          <mesh key={`ww-win-${y}`} position={[-23, y, 4]} material={materials.tintedGlass}>
            <boxGeometry args={[15.4, 1.5, 34.4]} />
          </mesh>
        ))}

        {/* East Classroom Wing */}
        <mesh position={[23, 4.8, 4]} material={materials.concreteWarm} castShadow receiveShadow>
          <boxGeometry args={[15, 9.6, 34]} />
        </mesh>
        <mesh position={[23, 9.9, 4]} material={materials.roofTerracotta} castShadow>
          <boxGeometry args={[16.2, 0.7, 35.4]} />
        </mesh>
        {[3.0, 6.8].map((y) => (
          <mesh key={`ew-win-${y}`} position={[23, y, 4]} material={materials.tintedGlass}>
            <boxGeometry args={[15.4, 1.5, 34.4]} />
          </mesh>
        ))}

        {/* Glass Entry & Champagne Colonnade */}
        <mesh position={[0, 3.0, -10]} material={materials.tintedGlass} castShadow>
          <boxGeometry args={[16, 6, 4]} />
        </mesh>
        <mesh position={[0, 5.8, -7]} material={materials.champagneGold}>
          <boxGeometry args={[18, 0.35, 5]} />
        </mesh>

        {/* Central Landscaped Academic Courtyard */}
        <mesh position={[0, 0.1, 4]} material={materials.grassMain} receiveShadow>
          <boxGeometry args={[26, 0.16, 26]} />
        </mesh>
        <mesh position={[0, 0.25, 4]} material={materials.travertine} receiveShadow>
          <cylinderGeometry args={[4.5, 4.5, 0.2, 16]} />
        </mesh>
      </group>

      {/* Sports Field & Running Track (South side of campus) */}
      <group position={[34, 0.18, 14]}>
        <mesh position={[0, 0.04, 0]} material={materials.trackRed} receiveShadow>
          <boxGeometry args={[76, 0.08, 44]} />
        </mesh>
        <mesh position={[0, 0.09, 0]} material={materials.grassSports} receiveShadow>
          <boxGeometry args={[62, 0.08, 32]} />
        </mesh>
        {/* Pitch markings */}
        <mesh position={[0, 0.14, 0]} material={materials.roadMarking}>
          <boxGeometry args={[0.25, 0.02, 31]} />
        </mesh>
        <mesh position={[0, 0.15, 0]} rotation={[-Math.PI / 2, 0, 0]} material={materials.roadMarking}>
          <ringGeometry args={[4.5, 4.85, 24]} />
        </mesh>
        {/* Goalposts */}
        {[-29, 29].map((gx) => (
          <group key={`goal-${gx}`} position={[gx, 1.3, 0]}>
            <mesh position={[0, 0, -2.5]} material={materials.ivoryFabric}>
              <cylinderGeometry args={[0.08, 0.08, 2.6, 6]} />
            </mesh>
            <mesh position={[0, 0, 2.5]} material={materials.ivoryFabric}>
              <cylinderGeometry args={[0.08, 0.08, 2.6, 6]} />
            </mesh>
            <mesh position={[0, 1.3, 0]} rotation={[Math.PI / 2, 0, 0]} material={materials.ivoryFabric}>
              <cylinderGeometry args={[0.08, 0.08, 5.1, 6]} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Playground Area (South-West corner) */}
      <group position={[-18, 0.18, 14]}>
        <mesh position={[0, 0.05, 0]} material={materials.timberDeck} receiveShadow>
          <boxGeometry args={[20, 0.1, 28]} />
        </mesh>
        {/* Architectural Shade Pergola & Play Pavilions */}
        <mesh position={[0, 2.6, -6]} material={materials.champagneBronze} castShadow>
          <boxGeometry args={[9, 0.3, 9]} />
        </mesh>
        {[
          [-4, -10],
          [4, -10],
          [-4, -2],
          [4, -2],
        ].map(([px, pz], idx) => (
          <mesh key={`playpost-${idx}`} position={[px, 1.3, pz]} material={materials.steelDark}>
            <cylinderGeometry args={[0.15, 0.15, 2.6, 6]} />
          </mesh>
        ))}
        {/* Play court rings */}
        <mesh position={[0, 0.12, 6]} rotation={[-Math.PI / 2, 0, 0]} material={materials.champagneGold}>
          <ringGeometry args={[3.2, 3.7, 20]} />
        </mesh>
      </group>

      {/* Campus Perimeter Shade Trees */}
      {[
        [-28, -90],
        [46, -90],
        [78, -58],
        [78, -20],
        [-28, 34],
      ].map(([tx, tz], idx) => (
        <group key={`stree-${idx}`} position={[tx, 0.16, tz]}>
          <mesh position={[0, 2.3, 0]} material={materials.trunkWood} castShadow>
            <cylinderGeometry args={[0.25, 0.36, 4.6, 6]} />
          </mesh>
          <mesh position={[0, 5.4, 0]} material={materials.foliageDeep} castShadow>
            <dodecahedronGeometry args={[2.7, 1]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
