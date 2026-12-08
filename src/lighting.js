import { DirectionalLight, HemisphereLight, Vector3 } from 'three';

export function makeLighting(scene, renderer, bounds) {
  const sky = new HemisphereLight('#eef4fa', '#b2a89a', 0.72);
  const sun = new DirectionalLight('#fff4e0', 1.15);
  const center = bounds.getCenter(new Vector3());
  const span = bounds.getSize(new Vector3()).length();
  sun.position.copy(center).addScaledVector(new Vector3(0.83, 0.64, -0.27).normalize(), -span * 0.88);
  sun.target.position.copy(center);
  scene.add(sky, sun, sun.target);

  return {
    update(mode) {
      const overview = mode === 'menu';
      sky.intensity = overview ? 0.72 : 0.48;
      sun.intensity = overview ? 1.15 : 0.45;
      scene.environmentIntensity = overview ? 0.38 : 0.52;
      scene.background.set('#dce4dc');
      renderer.toneMappingExposure = overview ? 0.88 : 1.24;
    },
  };
}
