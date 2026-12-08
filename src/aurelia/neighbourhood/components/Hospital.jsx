/**
 * Aurelia Medical Centre — Landmark at [212, 0, 184] (~281m SE of origin)
 * Bounded cleanly inside x[158..256], z[136..244].
 */
export default function Hospital({ materials }) {
  return (
    <group
      name="landmark-aurelia-medical-centre"
      position={[212, 0, 184]}
      userData={{ landmarkId: 'aurelia-medical-centre' }}
    >
      {/* Campus Ground Plaza */}
      <mesh position={[0, 0.09, 0]} material={materials.pavement} receiveShadow>
        <boxGeometry args={[92, 0.18, 96]} />
      </mesh>

      {/* Ambulance Arrival Driveway connecting south to Southlake Drive (z = 270 -> local +86) */}
      <mesh position={[-24, 0.08, 48]} material={materials.asphalt} receiveShadow>
        <boxGeometry args={[12, 0.12, 68]} />
      </mesh>
      <mesh position={[-6, 0.08, 22]} material={materials.asphalt} receiveShadow>
        <boxGeometry args={[46, 0.12, 10]} />
      </mesh>

      {/* Surface Parking Lot (West side of hospital parcel) */}
      <mesh position={[-28, 0.09, -12]} material={materials.asphalt} receiveShadow>
        <boxGeometry args={[30, 0.12, 46]} />
      </mesh>
      {[-28, -20, -12, -4, 4].map((pz) => (
        <mesh
          key={`hosp-bay-${pz}`}
          position={[-28, 0.16, pz]}
          material={materials.roadMarking}
        >
          <boxGeometry args={[24, 0.02, 0.18]} />
        </mesh>
      ))}

      {/* Main 5-Storey Clinical Wing */}
      <group position={[14, 0.18, -8]}>
        <mesh position={[0, 10.5, 0]} material={materials.concreteLight} castShadow receiveShadow>
          <boxGeometry args={[42, 21, 18]} />
        </mesh>
        {/* Horizontal architectural spandrel & glass bands */}
        {[3.8, 7.6, 11.4, 15.2, 18.8].map((fy) => (
          <group key={`hfloor-${fy}`} position={[0, fy, 0]}>
            <mesh material={materials.tintedGlass}>
              <boxGeometry args={[42.4, 1.85, 18.4]} />
            </mesh>
            <mesh position={[0, 1.1, 0]} material={materials.champagneGold}>
              <boxGeometry args={[42.8, 0.28, 18.8]} />
            </mesh>
          </group>
        ))}
        {/* Roof Penthouse & Helipad */}
        <mesh position={[0, 21.4, 0]} material={materials.roofSurface} castShadow receiveShadow>
          <boxGeometry args={[40, 0.8, 16]} />
        </mesh>
        <mesh position={[9, 21.86, 0]} material={materials.stoneDark} receiveShadow>
          <cylinderGeometry args={[6.2, 6.2, 0.12, 24]} />
        </mesh>
        <mesh position={[9, 21.94, 0]} material={materials.champagneGold}>
          <ringGeometry args={[4.6, 5.1, 24]} />
        </mesh>

        {/* Hospital Cross Emblem on South Facade & Rooftop */}
        <group position={[-12, 15.5, 9.45]}>
          <mesh material={materials.travertine}>
            <boxGeometry args={[4.8, 4.8, 0.3]} />
          </mesh>
          <mesh position={[0, 0, 0.2]} material={materials.medicalRed}>
            <boxGeometry args={[1.1, 3.3, 0.2]} />
          </mesh>
          <mesh position={[0, 0, 0.2]} material={materials.medicalRed}>
            <boxGeometry args={[3.3, 1.1, 0.2]} />
          </mesh>
        </group>
      </group>

      {/* Secondary 3-Storey Diagnostic Wing */}
      <group position={[22, 0.18, 14]}>
        <mesh position={[0, 6.5, 0]} material={materials.concreteWarm} castShadow receiveShadow>
          <boxGeometry args={[24, 13, 24]} />
        </mesh>
        {[3.6, 7.2, 10.8].map((fy) => (
          <mesh key={`dfloor-${fy}`} position={[0, fy, 0]} material={materials.tintedGlass}>
            <boxGeometry args={[24.4, 1.9, 24.4]} />
          </mesh>
        ))}
        <mesh position={[0, 13.2, 0]} material={materials.champagneBronze}>
          <boxGeometry args={[24.8, 0.35, 24.8]} />
        </mesh>
      </group>

      {/* Cantilevered Glass Emergency Entrance & Ambulance Portico */}
      <group position={[-1, 0.18, 16]}>
        <mesh position={[0, 2.7, 0]} material={materials.tintedGlass} castShadow>
          <boxGeometry args={[16, 5.4, 12]} />
        </mesh>
        <mesh position={[-8, 5.1, 4]} material={materials.concreteLight} castShadow>
          <boxGeometry args={[16, 0.55, 10]} />
        </mesh>
        <mesh position={[-8, 5.45, 4]} material={materials.champagneGold}>
          <boxGeometry args={[16.2, 0.2, 10.2]} />
        </mesh>
        {/* Support columns */}
        {[-14, -14, -2].map((cx, idx) => (
          <mesh
            key={`hcol-${idx}`}
            position={[cx, 2.5, idx === 1 ? 8 : 0]}
            material={materials.champagneBronze}
            castShadow
          >
            <cylinderGeometry args={[0.35, 0.35, 5, 10]} />
          </mesh>
        ))}
      </group>

      {/* Healing Garden Courtyard Trees */}
      {[
        [10, -28],
        [-2, -26],
        [36, -24],
        [38, 28],
      ].map(([tx, tz], idx) => (
        <group key={`htree-${idx}`} position={[tx, 0.2, tz]}>
          <mesh position={[0, 2.2, 0]} material={materials.trunkWood} castShadow>
            <cylinderGeometry args={[0.25, 0.38, 4.4, 6]} />
          </mesh>
          <mesh position={[0, 5.1, 0]} material={materials.foliageMid} castShadow>
            <dodecahedronGeometry args={[2.5, 1]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
