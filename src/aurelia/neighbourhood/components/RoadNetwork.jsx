import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import {
  EW_ROADS,
  NS_ROADS,
  RAILWAY_CORRIDOR,
  ROAD_SURFACE_Y,
  SIDEWALK_HEIGHT,
  SIDEWALK_WIDTH,
} from '../data/worldConfig';

/**
 * Connected road network with non-overlapping intersection geometry,
 * lane dashes, zebra crossings, raised sidewalks, and the northern dual railway.
 */
export default function RoadNetwork({ materials }) {
  const dashMeshRef = useRef(null);
  const zebraMeshRef = useRef(null);
  const sleeperMeshRef = useRef(null);

  const {
    segments,
    intersections,
    sidewalks,
    dashes,
    zebras,
    sleepers,
    dashGeo,
    zebraGeo,
    sleeperGeo,
  } = useMemo(() => {
    const segList = [];
    const interList = [];
    const walkList = [];
    const dashList = [];
    const zebraList = [];

    const ewSorted = [...EW_ROADS].sort((a, b) => a.z - b.z);
    const nsSorted = [...NS_ROADS].sort((a, b) => a.x - b.x);

    // 1. Intersection pads
    for (const ns of nsSorted) {
      for (const ew of ewSorted) {
        if (ns.zMin <= ew.z && ew.z <= ns.zMax && ew.xMin <= ns.x && ns.x <= ew.xMax) {
          interList.push({
            key: `int-${ns.id}-${ew.id}`,
            x: ns.x,
            z: ew.z,
            w: ns.width,
            d: ew.width,
          });
        }
      }
    }

    // 2. North-South road segments cleanly cut between EW intersections
    for (const ns of nsSorted) {
      const crossings = ewSorted.filter((ew) => ew.z >= ns.zMin && ew.z <= ns.zMax);
      let cursor = ns.zMin;

      for (const ew of crossings) {
        const segEnd = ew.z - ew.width / 2;
        if (segEnd - cursor > 1) {
          const len = segEnd - cursor;
          const midZ = (cursor + segEnd) / 2;
          segList.push({
            key: `ns-seg-${ns.id}-${ew.id}`,
            x: ns.x,
            z: midZ,
            w: ns.width,
            d: len,
          });

          // Sidewalks flanking this segment
          const sideX = ns.width / 2 + SIDEWALK_WIDTH / 2;
          walkList.push(
            { key: `ns-w1-${ns.id}-${ew.id}`, x: ns.x - sideX, z: midZ, w: SIDEWALK_WIDTH, d: len },
            { key: `ns-w2-${ns.id}-${ew.id}`, x: ns.x + sideX, z: midZ, w: SIDEWALK_WIDTH, d: len }
          );

          // Center dashes
          for (let dz = cursor + 6.5; dz < segEnd - 6.5; dz += 7.5) {
            dashList.push({ x: ns.x, z: dz, rotY: 0 });
          }

          // Zebra crossings before intersection
          if (len > 14) {
            for (let offset = -ns.width / 2 + 1.4; offset <= ns.width / 2 - 1.4; offset += 1.65) {
              if (cursor > ns.zMin + 1) {
                zebraList.push({ x: ns.x + offset, z: cursor + 2.4, rotY: 0 });
              }
              zebraList.push({ x: ns.x + offset, z: segEnd - 2.4, rotY: 0 });
            }
          }
        }
        cursor = ew.z + ew.width / 2;
      }

      if (ns.zMax - cursor > 1) {
        const len = ns.zMax - cursor;
        const midZ = (cursor + ns.zMax) / 2;
        segList.push({
          key: `ns-tail-${ns.id}`,
          x: ns.x,
          z: midZ,
          w: ns.width,
          d: len,
        });
        const sideX = ns.width / 2 + SIDEWALK_WIDTH / 2;
        walkList.push(
          { key: `ns-wt1-${ns.id}`, x: ns.x - sideX, z: midZ, w: SIDEWALK_WIDTH, d: len },
          { key: `ns-wt2-${ns.id}`, x: ns.x + sideX, z: midZ, w: SIDEWALK_WIDTH, d: len }
        );
        for (let dz = cursor + 6.5; dz < ns.zMax - 4; dz += 7.5) {
          dashList.push({ x: ns.x, z: dz, rotY: 0 });
        }
      }
    }

    // 3. East-West road segments cleanly cut between NS intersections
    for (const ew of ewSorted) {
      const crossings = nsSorted.filter((ns) => ns.x >= ew.xMin && ns.x <= ew.xMax);
      let cursor = ew.xMin;

      for (const ns of crossings) {
        const segEnd = ns.x - ns.width / 2;
        if (segEnd - cursor > 1) {
          const len = segEnd - cursor;
          const midX = (cursor + segEnd) / 2;
          segList.push({
            key: `ew-seg-${ew.id}-${ns.id}`,
            x: midX,
            z: ew.z,
            w: len,
            d: ew.width,
          });

          const sideZ = ew.width / 2 + SIDEWALK_WIDTH / 2;
          walkList.push(
            { key: `ew-w1-${ew.id}-${ns.id}`, x: midX, z: ew.z - sideZ, w: len, d: SIDEWALK_WIDTH },
            { key: `ew-w2-${ew.id}-${ns.id}`, x: midX, z: ew.z + sideZ, w: len, d: SIDEWALK_WIDTH }
          );

          for (let dx = cursor + 6.5; dx < segEnd - 6.5; dx += 7.5) {
            dashList.push({ x: dx, z: ew.z, rotY: Math.PI / 2 });
          }

          if (len > 14) {
            for (let offset = -ew.width / 2 + 1.4; offset <= ew.width / 2 - 1.4; offset += 1.65) {
              if (cursor > ew.xMin + 1) {
                zebraList.push({ x: cursor + 2.4, z: ew.z + offset, rotY: Math.PI / 2 });
              }
              zebraList.push({ x: segEnd - 2.4, z: ew.z + offset, rotY: Math.PI / 2 });
            }
          }
        }
        cursor = ns.x + ns.width / 2;
      }

      if (ew.xMax - cursor > 1) {
        const len = ew.xMax - cursor;
        const midX = (cursor + ew.xMax) / 2;
        segList.push({
          key: `ew-tail-${ew.id}`,
          x: midX,
          z: ew.z,
          w: len,
          d: ew.width,
        });
        const sideZ = ew.width / 2 + SIDEWALK_WIDTH / 2;
        walkList.push(
          { key: `ew-wt1-${ew.id}`, x: midX, z: ew.z - sideZ, w: len, d: SIDEWALK_WIDTH },
          { key: `ew-wt2-${ew.id}`, x: midX, z: ew.z + sideZ, w: len, d: SIDEWALK_WIDTH }
        );
        for (let dx = cursor + 6.5; dx < ew.xMax - 4; dx += 7.5) {
          dashList.push({ x: dx, z: ew.z, rotY: Math.PI / 2 });
        }
      }
    }

    // 4. Railway sleepers along both parallel tracks
    const sleeperList = [];
    for (const offset of RAILWAY_CORRIDOR.trackOffsets) {
      const trackZ = RAILWAY_CORRIDOR.centerZ + offset;
      for (let rx = -496; rx <= 496; rx += 2.2) {
        sleeperList.push({ x: rx, z: trackZ });
      }
    }

    return {
      segments: segList,
      intersections: interList,
      sidewalks: walkList,
      dashes: dashList,
      zebras: zebraList,
      sleepers: sleeperList,
      dashGeo: new THREE.BoxGeometry(0.26, 0.02, 3.2),
      zebraGeo: new THREE.BoxGeometry(0.62, 0.02, 2.8),
      sleeperGeo: new THREE.BoxGeometry(0.32, 0.12, 2.6),
    };
  }, []);

  useEffect(() => {
    return () => {
      dashGeo.dispose();
      zebraGeo.dispose();
      sleeperGeo.dispose();
    };
  }, [dashGeo, zebraGeo, sleeperGeo]);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();

    dashes.forEach((d, idx) => {
      dummy.position.set(d.x, ROAD_SURFACE_Y + 0.045, d.z);
      dummy.rotation.set(0, d.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      dashMeshRef.current?.setMatrixAt(idx, dummy.matrix);
    });
    if (dashMeshRef.current) dashMeshRef.current.instanceMatrix.needsUpdate = true;

    zebras.forEach((zItem, idx) => {
      dummy.position.set(zItem.x, ROAD_SURFACE_Y + 0.045, zItem.z);
      dummy.rotation.set(0, zItem.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      zebraMeshRef.current?.setMatrixAt(idx, dummy.matrix);
    });
    if (zebraMeshRef.current) zebraMeshRef.current.instanceMatrix.needsUpdate = true;

    sleepers.forEach((s, idx) => {
      dummy.position.set(s.x, 0.24, s.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      sleeperMeshRef.current?.setMatrixAt(idx, dummy.matrix);
    });
    if (sleeperMeshRef.current) sleeperMeshRef.current.instanceMatrix.needsUpdate = true;
  }, [dashes, zebras, sleepers]);

  return (
    <group name="road-network-layer">
      {/* Asphalt road segments */}
      {segments.map((seg) => (
        <mesh
          key={seg.key}
          position={[seg.x, ROAD_SURFACE_Y, seg.z]}
          material={materials.asphalt}
          receiveShadow
        >
          <boxGeometry args={[seg.w, 0.08, seg.d]} />
        </mesh>
      ))}

      {/* Intersections */}
      {intersections.map((intItem) => (
        <mesh
          key={intItem.key}
          position={[intItem.x, ROAD_SURFACE_Y, intItem.z]}
          material={materials.asphalt}
          receiveShadow
        >
          <boxGeometry args={[intItem.w, 0.08, intItem.d]} />
        </mesh>
      ))}

      {/* Raised pedestrian sidewalks */}
      {sidewalks.map((walk) => (
        <mesh
          key={walk.key}
          position={[walk.x, SIDEWALK_HEIGHT / 2, walk.z]}
          material={materials.pavement}
          receiveShadow
        >
          <boxGeometry args={[walk.w, SIDEWALK_HEIGHT, walk.d]} />
        </mesh>
      ))}

      {/* Instanced dashed center lane markings */}
      <instancedMesh
        ref={dashMeshRef}
        args={[dashGeo, materials.roadMarking, dashes.length]}
        receiveShadow
      />

      {/* Instanced zebra crossings */}
      <instancedMesh
        ref={zebraMeshRef}
        args={[zebraGeo, materials.roadMarking, zebras.length]}
        receiveShadow
      />

      {/* Continuous Northern Dual Railway Corridor */}
      <group name="railway-tracks-corridor">
        <mesh
          position={[0, 0.1, RAILWAY_CORRIDOR.centerZ]}
          material={materials.railBallast}
          receiveShadow
        >
          <boxGeometry args={[RAILWAY_CORRIDOR.length, 0.22, 18]} />
        </mesh>
        <instancedMesh
          ref={sleeperMeshRef}
          args={[sleeperGeo, materials.trunkWood, sleepers.length]}
        />
        {RAILWAY_CORRIDOR.trackOffsets.map((offset, tIdx) => (
          <group key={`track-${tIdx}`} position={[0, 0.34, RAILWAY_CORRIDOR.centerZ + offset]}>
            <mesh position={[0, 0, -0.78]} material={materials.steelBright}>
              <boxGeometry args={[RAILWAY_CORRIDOR.length, 0.12, 0.12]} />
            </mesh>
            <mesh position={[0, 0, 0.78]} material={materials.steelBright}>
              <boxGeometry args={[RAILWAY_CORRIDOR.length, 0.12, 0.12]} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}
