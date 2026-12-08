import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { EW_ROADS, NS_ROADS, WORLD_SIZE, createSeededRandom } from '../data/worldConfig';

/**
 * Generates the architectural scale-model ground plane, outer stone plinth,
 * parcel lawn pads, and gentle woodland perimeter berms.
 */
export default function Terrain({ materials }) {
  const { baseGeo, plinthGeo, blockPads, perimeterBerms } = useMemo(() => {
    const base = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE);
    base.rotateX(-Math.PI / 2);

    const plinth = new THREE.BoxGeometry(WORLD_SIZE + 24, 6, WORLD_SIZE + 24);

    // Build interior green block pads strictly bounded by adjacent road corridors
    const xBounds = [-492, ...NS_ROADS.map((r) => r.x), 492];
    const zBounds = [-405, ...EW_ROADS.slice(1).map((r) => r.z), 492];

    const getRoadHalfClearanceX = (coord) => {
      const found = NS_ROADS.find((r) => r.x === coord);
      return found ? found.width / 2 + 2.8 : 4;
    };
    const getRoadHalfClearanceZ = (coord) => {
      const found = EW_ROADS.find((r) => r.z === coord);
      return found ? found.width / 2 + 2.8 : 4;
    };

    const pads = [];
    for (let xi = 0; xi < xBounds.length - 1; xi++) {
      for (let zi = 0; zi < zBounds.length - 1; zi++) {
        const minX = xBounds[xi] + getRoadHalfClearanceX(xBounds[xi]);
        const maxX = xBounds[xi + 1] - getRoadHalfClearanceX(xBounds[xi + 1]);
        const minZ = zBounds[zi] + getRoadHalfClearanceZ(zBounds[zi]);
        const maxZ = zBounds[zi + 1] - getRoadHalfClearanceZ(zBounds[zi + 1]);

        const w = maxX - minX;
        const d = maxZ - minZ;
        if (w <= 8 || d <= 8) continue;

        // Combine center Aurelia estate blocks across x = 0 cleanly (xBounds already skips 0)
        pads.push({
          key: `pad-${xi}-${zi}`,
          x: (minX + maxX) / 2,
          z: (minZ + maxZ) / 2,
          w,
          d,
          tone: (xi + zi) % 2 === 0 ? 'main' : 'highlight',
        });
      }
    }

    // Gentle organic landscape berms along outer edges (455m..492m)
    const rng = createSeededRandom(4091);
    const berms = [];
    for (let i = 0; i < 24; i++) {
      const side = i % 4;
      const offset = (rng() - 0.5) * 860;
      const radius = 26 + rng() * 22;
      const height = 2.6 + rng() * 2.8;
      let x = 0;
      let z = 0;
      if (side === 0) {
        x = offset;
        z = -486;
      } else if (side === 1) {
        x = offset;
        z = 472;
      } else if (side === 2) {
        x = -472;
        z = offset;
      } else {
        x = 472;
        z = offset;
      }
      berms.push({
        key: `berm-${i}`,
        x,
        z,
        radius,
        height,
      });
    }

    return {
      baseGeo: base,
      plinthGeo: plinth,
      blockPads: pads,
      perimeterBerms: berms,
    };
  }, []);

  useEffect(() => {
    return () => {
      baseGeo.dispose();
      plinthGeo.dispose();
    };
  }, [baseGeo, plinthGeo]);

  return (
    <group name="terrain-layer">
      {/* Scale-model stone table plinth */}
      <mesh geometry={plinthGeo} material={materials.stoneDark} position={[0, -3.1, 0]} receiveShadow />

      {/* Main 1000m x 1000m ground plane */}
      <mesh geometry={baseGeo} material={materials.terrainBase} position={[0, 0, 0]} receiveShadow />

      {/* Crisp block lawns framed by roads & sidewalks */}
      {blockPads.map((pad) => (
        <mesh
          key={pad.key}
          position={[pad.x, 0.025, pad.z]}
          material={pad.tone === 'main' ? materials.grassMain : materials.grassHighlight}
          receiveShadow
        >
          <boxGeometry args={[pad.w, 0.05, pad.d]} />
        </mesh>
      ))}

      {/* Northern woodland corridor beyond railway */}
      <mesh position={[0, 0.02, -482]} material={materials.grassMain} receiveShadow>
        <boxGeometry args={[WORLD_SIZE - 16, 0.04, 28]} />
      </mesh>

      {/* Subtle perimeter earth mounds */}
      {perimeterBerms.map((berm) => (
        <mesh
          key={berm.key}
          position={[berm.x, 0.1, berm.z]}
          scale={[1.4, berm.height / berm.radius, 1.0]}
          material={materials.grassMain}
          receiveShadow
        >
          <sphereGeometry args={[berm.radius, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
        </mesh>
      ))}
    </group>
  );
}
