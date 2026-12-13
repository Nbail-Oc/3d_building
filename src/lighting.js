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
    update(mode, unitOneOverview = false) {
      const overview = mode === 'menu';
      sky.intensity = unitOneOverview ? .61 : overview ? .92 : .74;
      sun.intensity = unitOneOverview ? 1.56 : overview ? 1.32 : .72;
      sun.color.set(unitOneOverview ? '#ffd49f' : '#fff4e0');
      scene.environmentIntensity = overview ? 0.48 : 0.68;
      scene.background.set('#dce4dc');
      renderer.toneMappingExposure = overview ? 1.04 : 1.46;
    },
  };
}
