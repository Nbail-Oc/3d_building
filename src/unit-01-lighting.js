import { EquirectangularReflectionMapping, NoColorSpace, TextureLoader, Vector2 } from 'three';
import { EXRLoader } from 'three/addons/loaders/EXRLoader.js';
import { applyPlasterToMaterial, injectWorldPlasterUvs } from './plaster.js';

export async function loadUnitLighting(loader, layer, base, room, button, invalidate) {
  const url = name => new URL(name, base).href;
  const textures = new TextureLoader();
  const probes = new EXRLoader();
  const [{ scene: root }, manifest] = await Promise.all([
    loader.loadAsync(url('unit-01.glb')),
    fetch(url('lighting.json')).then(response => {
      if (!response.ok) throw new Error('Unit 1 lighting manifest failed to load.');
      return response.json();
    }),
  ]);

  root.name = 'Unit 1 baked lighting';
  root.visible = false;
  const materials = new Map();
  const exposure = { value: .86 };
  const grade = { value: new Vector2(1, 0) };
  root.traverse(object => {
    object.layers.set(layer);
    if (!object.isMesh) return;
    const part = object.userData.bakeGroup || object.parent.userData.bakeGroup;
    if (!part) {
      // The explorer already draws the operable doors and their glazing.
      object.visible = false;
      return;
    }
    const key = part + object.material.uuid;
    if (!materials.has(key)) {
      const material = object.material.clone();
      const plaster = /wall art|warm plaster|plaster|satin-sand-wall|ceiling/i.test(material.name)
        ? applyPlasterToMaterial(material, 'unit-01', material.name === 'fine-plaster-154' ? 'ceiling' : '') : null;
      const scale = { value: 1 };
      material.toneMapped = false;
      for (const map of [material.map, material.normalMap, material.roughnessMap]) {
        if (map) map.anisotropy = 4;
      }
      material.onBeforeCompile = shader => {
        if (plaster) injectWorldPlasterUvs(shader, typeof plaster === 'object' ? plaster : null);
        Object.assign(shader.uniforms, { unitBakeScale: scale, unitExposure: exposure, unitGrade: grade });
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `
          #include <common>
          uniform float unitBakeScale;
          uniform vec2 unitGrade;
          #define toneMappingExposure unitExposure
          #include <tonemapping_pars_fragment>
          #undef toneMappingExposure
        `).replace('vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;', `
          vec3 encodedBake = texture2D(lightMap, vLightMapUv).rgb;
          vec3 totalDiffuse = diffuseColor.rgb * encodedBake * encodedBake * unitBakeScale;
        `).replace('vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;',
          'vec3 totalSpecular = reflectedLight.indirectSpecular;'
        ).replace('#include <tonemapping_fragment>', `
          vec3 color = ACESFilmicToneMapping(gl_FragColor.rgb);
          float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
          vec3 graded = mix(vec3(luma), color, unitGrade.x);
          gl_FragColor.rgb = max(vec3(0.0), graded * mix(1.0, smoothstep(0.0, 0.58, luma), unitGrade.y));
        `);
      };
      material.customProgramCacheKey = () => `unit-01-baked-lighting-${typeof plaster === 'object' ? 'mural' : plaster || 'material'}`;
      materials.set(key, { material, part, scale });
    }
    object.material = materials.get(key).material;
  });

  const loaded = new Map();
  const reflectionMaps = new Map();
  let selected = 'normal', requested = 'normal', revision = 0;
  async function apply(name) {
    const change = ++revision;
    const profile = manifest[name];
    const reflection = profile.probes[room];
    if (!reflectionMaps.has(reflection)) {
      const request = probes.loadAsync(url(reflection)).then(probe => {
        probe.mapping = EquirectangularReflectionMapping;
        return probe;
      });
      reflectionMaps.set(reflection, request);
      request.catch(() => reflectionMaps.delete(reflection));
    }
    if (!loaded.has(name)) {
      const request = Promise.all(Object.entries(profile.maps).map(async ([part, { texture, linearRange }]) => {
          const map = await textures.loadAsync(url(texture));
          map.colorSpace = NoColorSpace;
          map.channel = 1;
          map.flipY = false;
          map.anisotropy = 4;
          return [part, { map, linearRange }];
        })).then(Object.fromEntries);
      loaded.set(name, request);
      request.catch(() => loaded.delete(name));
    }
    const [probe, maps] = await Promise.all([reflectionMaps.get(reflection), loaded.get(name)]);
    if (change !== revision) return;
    const currentProbe = reflectionMaps.get(reflection);
    reflectionMaps.delete(reflection);
    reflectionMaps.set(reflection, currentProbe);
    for (const { material, part, scale } of materials.values()) {
      material.lightMap = maps[part].map;
      material.envMap = probe;
      material.envMapIntensity = 1;
      material.needsUpdate = true;
      scale.value = maps[part].linearRange;
    }
    for (const [key, request] of [...reflectionMaps].slice(0, -4)) {
      reflectionMaps.delete(key);
      request.then(texture => texture.dispose(), () => {});
    }
    for (const [profileName, request] of loaded) {
      if (profileName === name) continue;
      loaded.delete(profileName);
      request.then(previousMaps => {
        for (const { map } of Object.values(previousMaps)) map.dispose();
      }, () => {});
    }
    const vibrant = name === 'vibrant';
    selected = name;
    exposure.value = vibrant ? .81 : .86;
    grade.value.set(vibrant ? 1.27 : 1, vibrant ? .38 : 0);
    button.setAttribute('aria-pressed', String(vibrant));
    button.textContent = vibrant ? 'Vibrant' : 'Normal';
    invalidate();
  }
  await apply('normal');
  button.onclick = async () => {
    button.disabled = true;
    requested = selected === 'vibrant' ? 'normal' : 'vibrant';
    try {
      await apply(requested);
    } catch (error) {
      requested = selected;
      console.warn('Unit 1 lighting switch failed.', error);
      button.title = 'Lighting could not load. Select to retry.';
    } finally {
      button.disabled = false;
    }
  };
  return {
    root,
    setRoom(nextRoom) {
      if (room === nextRoom) return;
      room = nextRoom;
      apply(requested).catch(error => console.warn('Unit 1 room probe failed.', error));
    },
  };
}
