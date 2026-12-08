import { useEffect, useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { CAMERA_LIMITS, INITIAL_CAMERA_POSITION } from './data/worldConfig';
import {
  createArchitecturalMaterials,
  disposeArchitecturalMaterials,
} from './materials/architecturalMaterials';
import AureliaTowers from './components/AureliaTowers';
import Cafe from './components/Cafe';
import CameraControls from './components/CameraControls';
import Hospital from './components/Hospital';
import PublicPark from './components/PublicPark';
import RailwayStation from './components/RailwayStation';
import ResidentialBuildings from './components/ResidentialBuildings';
import RoadNetwork from './components/RoadNetwork';
import SceneLighting from './components/SceneLighting';
import School from './components/School';
import ShoppingCentre from './components/ShoppingCentre';
import StreetFurniture from './components/StreetFurniture';
import Terrain from './components/Terrain';
import Vegetation from './components/Vegetation';

/**
 * Isolated WebGL 3D Neighbourhood Canvas assembling the 1000m x 1000m
 * Aurelia Residences masterplan.
 */
export default function NeighbourhoodScene({ resetSignal, onSceneReady }) {
  const materials = useMemo(() => createArchitecturalMaterials(), []);

  useEffect(() => {
    return () => {
      disposeArchitecturalMaterials(materials);
    };
  }, [materials]);

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{
        position: INITIAL_CAMERA_POSITION,
        fov: CAMERA_LIMITS.fov,
        near: CAMERA_LIMITS.near,
        far: CAMERA_LIMITS.far,
      }}
      gl={{
        antialias: true,
        powerPreference: 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.02,
      }}
      onCreated={() => {
        // Wait one animation frame after initial WebGL context setup before revealing
        requestAnimationFrame(() => {
          onSceneReady?.();
        });
      }}
    >
      <SceneLighting />
      <CameraControls resetSignal={resetSignal} />

      <group name="aurelia-masterplan-root">
        <Terrain materials={materials} />
        <RoadNetwork materials={materials} />

        {/* Central Landmark & Surrounding Primary Landmarks */}
        <AureliaTowers materials={materials} />
        <Cafe materials={materials} />
        <Hospital materials={materials} />
        <PublicPark materials={materials} />
        <ShoppingCentre materials={materials} />
        <School materials={materials} />
        <RailwayStation materials={materials} />

        {/* Supporting Neighbourhood Architecture, Nature & Street Details */}
        <ResidentialBuildings materials={materials} />
        <Vegetation materials={materials} />
        <StreetFurniture materials={materials} />
      </group>
    </Canvas>
  );
}
