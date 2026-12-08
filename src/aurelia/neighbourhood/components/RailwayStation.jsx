/**
 * Aurelia Railway Station — Landmark at [0, 0, -450] (450m N of origin)
 * Sits cleanly along the dual parallel tracks with Station Promenade at z = -405 (local +45).
 */
export default function RailwayStation({ materials }) {
  return (
    <group
      name="landmark-aurelia-railway-station"
      position={[0, 0, -450]}
      userData={{ landmarkId: 'aurelia-railway-station' }}
    >
      {/* Station Forecourt Plaza connecting south to Station Promenade */}
      <mesh position={[0, 0.1, 28]} material={materials.travertine} receiveShadow>
        <boxGeometry args={[92, 0.2, 26]} />
      </mesh>

      {/* Main Contemporary Concourse Building (South of tracks) */}
      <group position={[0, 0.2, 24]}>
        <mesh position={[0, 5.4, 0]} material={materials.concreteLight} castShadow receiveShadow>
          <boxGeometry args={[62, 10.8, 16]} />
        </mesh>
        {/* Grand Glazed Front & Back Facades */}
        <mesh position={[0, 4.8, 0]} material={materials.tintedGlass}>
          <boxGeometry args={[54, 8.2, 16.5]} />
        </mesh>
        <mesh position={[0, 3.8, 0]} material={materials.warmInteriorGlow}>
          <boxGeometry args={[42, 5.5, 13.5]} />
        </mesh>
        {/* Vaulted Overhanging Champagne-Gold Wing Roof */}
        <mesh position={[0, 11.4, 0]} material={materials.concreteWarm} castShadow>
          <boxGeometry args={[70, 0.9, 22]} />
        </mesh>
        <mesh position={[0, 11.95, 0]} material={materials.champagneGold}>
          <boxGeometry args={[70.4, 0.28, 22.4]} />
        </mesh>
      </group>

      {/* South & North Railway Platforms */}
      {[-11.5, 11.5].map((pz, pIdx) => (
        <group key={`platform-${pIdx}`} position={[0, 0.65, pz]}>
          <mesh material={materials.pavement} receiveShadow castShadow>
            <boxGeometry args={[144, 1.1, 6.4]} />
          </mesh>
          {/* Platform Safety Strip */}
          <mesh position={[0, 0.57, pz > 0 ? -2.9 : 2.9]} material={materials.champagneGold}>
            <boxGeometry args={[144, 0.04, 0.28]} />
          </mesh>

          {/* Architectural Platform Shelter Canopies */}
          <mesh position={[0, 4.4, 0]} material={materials.concreteLight} castShadow>
            <boxGeometry args={[108, 0.4, 5.6]} />
          </mesh>
          <mesh position={[0, 4.66, 0]} material={materials.champagneBronze}>
            <boxGeometry args={[108.4, 0.16, 5.8]} />
          </mesh>
          {[-44, -22, 0, 22, 44].map((cx) => (
            <mesh key={`pcol-${cx}`} position={[cx, 2.45, 0]} material={materials.steelDark} castShadow>
              <cylinderGeometry args={[0.22, 0.26, 3.9, 8]} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Elevated Pedestrian Overpass Bridge spanning both parallel tracks */}
      <group position={[28, 0, 0]}>
        <mesh position={[0, 7.6, 0]} material={materials.tintedGlass} castShadow>
          <boxGeometry args={[7.2, 3.6, 26]} />
        </mesh>
        <mesh position={[0, 9.6, 0]} material={materials.champagneGold}>
          <boxGeometry args={[7.8, 0.35, 26.8]} />
        </mesh>
        <mesh position={[0, 4.0, -11.5]} material={materials.concreteWarm} castShadow>
          <boxGeometry args={[7.2, 8.0, 4.2]} />
        </mesh>
        <mesh position={[0, 4.0, 11.5]} material={materials.concreteWarm} castShadow>
          <boxGeometry args={[7.2, 8.0, 4.2]} />
        </mesh>
      </group>

      {/* Stationary Sleek 4-Car Passenger Train on Track 2 (z = +5.5 local) */}
      <group position={[-8, 0.42, 5.5]}>
        {[-39, -13, 13, 39].map((cx, cIdx) => (
          <group key={`carriage-${cIdx}`} position={[cx, 1.9, 0]}>
            <mesh material={materials.trainBody} castShadow>
              <boxGeometry args={[24.2, 3.2, 3.1]} />
            </mesh>
            {/* Continuous tinted passenger windows */}
            <mesh position={[0, 0.32, 0]} material={materials.tintedGlass}>
              <boxGeometry args={[21.5, 1.15, 3.18]} />
            </mesh>
            {/* Champagne livery stripe */}
            <mesh position={[0, -0.55, 0]} material={materials.champagneGold}>
              <boxGeometry args={[24.3, 0.24, 3.16]} />
            </mesh>
            {/* Roof HVAC fairing */}
            <mesh position={[0, 1.72, 0]} material={materials.steelDark}>
              <boxGeometry args={[18, 0.32, 2.2]} />
            </mesh>
            {/* Wheel bogies */}
            {[-7.8, 7.8].map((wx) => (
              <mesh key={`bogie-${wx}`} position={[wx, -1.55, 0]} material={materials.steelDark}>
                <boxGeometry args={[3.2, 0.55, 2.4]} />
              </mesh>
            ))}
          </group>
        ))}
        {/* Sleek Aerodynamic Front & Rear Nose Cones */}
        <mesh position={[-52.6, 1.65, 0]} rotation={[0, 0, Math.PI / 2]} material={materials.trainBody} castShadow>
          <coneGeometry args={[1.58, 3.6, 8]} />
        </mesh>
        <mesh position={[52.6, 1.65, 0]} rotation={[0, 0, -Math.PI / 2]} material={materials.trainBody} castShadow>
          <coneGeometry args={[1.58, 3.6, 8]} />
        </mesh>
      </group>
    </group>
  );
}
