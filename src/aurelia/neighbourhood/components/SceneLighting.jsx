/**
 * Golden-hour architectural lighting, soft shadows, and neutral mist atmosphere.
 */
export default function SceneLighting() {
  return (
    <group name="scene-lighting">
      <color attach="background" args={['#d8d1c4']} />
      <fog attach="fog" args={['#d8d1c4', 470, 1180]} />

      <ambientLight intensity={0.28} color="#f5ede0" />

      <hemisphereLight args={['#fbf2e2', '#3d4a3d', 0.72]} />

      {/* Warm low-angle golden-hour directional sunlight */}
      <directionalLight
        position={[-220, 158, 190]}
        intensity={2.35}
        color="#ffefd2"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-470}
        shadow-camera-right={470}
        shadow-camera-top={470}
        shadow-camera-bottom={-470}
        shadow-camera-near={50}
        shadow-camera-far={960}
        shadow-bias={-0.0004}
        shadow-normalBias={0.05}
      />

      {/* Subtle cool architectural sky fill from opposite quadrant */}
      <directionalLight position={[210, 115, -185]} intensity={0.44} color="#d4dfea" />
    </group>
  );
}
