import { Box3, DoubleSide, MeshBasicMaterial } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { applyPlasterToMaterial, injectWorldPlasterUvs } from './plaster.js';

const layer = 1;
const base = new URL(import.meta.env.BASE_URL, document.baseURI);

function stripDoorHardware(mesh, doorBoxes) {
  const geo = mesh.geometry;
  const pos = geo?.attributes?.position;
  if (!pos || !doorBoxes.length) return;
  const index = geo.index;
  const count = index ? index.count : pos.count;
  const kept = [];
  for (let i = 0; i < count; i += 3) {
    const a = index ? index.getX(i) : i;
    const b = index ? index.getX(i + 1) : i + 1;
    const c = index ? index.getX(i + 2) : i + 2;
    const cx = (pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3;
    const cy = (pos.getY(a) + pos.getY(b) + pos.getY(c)) / 3;
    const cz = (pos.getZ(a) + pos.getZ(b) + pos.getZ(c)) / 3;
    const inDoor = doorBoxes.some(box =>
      cx >= box.minX && cx <= box.maxX && cy >= box.minY && cy <= box.maxY && cz >= box.minZ && cz <= box.maxZ);
    if (!inDoor) kept.push(a, b, c);
  }
  if (kept.length !== count) {
    geo.setIndex(kept);
    geo.computeBoundingSphere();
  }
}

function applyLightmap(material, zone = '') {
  if (!material.emissiveMap) return;
  const plasterRes = applyPlasterToMaterial(material, zone);
  const wallConfig = plasterRes && typeof plasterRes === 'object' ? plasterRes : null;
  const isCeiling = /ceiling/i.test(material.name || '');
  for (const texture of [material.map, material.normalMap, material.roughnessMap]) {
    if (texture) texture.anisotropy = wallConfig ? 4 : 2;
  }
  const fixture = /opal/i.test(material.name);
  material.onBeforeCompile = shader => {
    if (plasterRes) injectWorldPlasterUvs(shader, wallConfig);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <emissivemap_fragment>', `
        vec3 rawBake = texture2D(emissiveMap, vEmissiveMapUv).rgb * 4.0;
        float bakeLum = dot(rawBake, vec3(0.299, 0.587, 0.114));
        vec3 bakedIrradiance = mix(rawBake, vec3(bakeLum), smoothstep(0.65, 0.08, bakeLum) * 0.20);
        ${isCeiling ? 'bakedIrradiance = max(bakedIrradiance * 1.42, vec3(0.40));' : 'bakedIrradiance = max(bakedIrradiance, vec3(0.155));'}
        totalEmissiveRadiance = ${fixture ? 'vec3(0.55, 0.42, 0.24)' : 'vec3(0.0)'};
      `)
      .replace('vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;',
        `#ifdef USE_AOMAP
          bakedIrradiance *= mix(1.0, ambientOcclusion, 0.36);
        #endif
        vec3 bakedDiffuse = diffuseColor.rgb * (bakedIrradiance * 2.10 + vec3(0.105, 0.098, 0.090));
        vec3 totalDiffuse = mix(bakedDiffuse, reflectedLight.directDiffuse + reflectedLight.indirectDiffuse, 0.28);`)
      .replace('vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;',
        'vec3 totalSpecular = reflectedLight.directSpecular * 0.42 + reflectedLight.indirectSpecular * 0.90;');
  };
  material.customProgramCacheKey = () =>
    fixture ? 'walk-lightmap-fixture-v2'
      : wallConfig ? `walk-lightmap-wall-${wallConfig.unitId}-v2`
      : isCeiling ? 'walk-lightmap-ceiling-v2'
      : plasterRes ? 'walk-lightmap-plaster-v2' : 'walk-lightmap-v2';
}

export function makeWalkthroughBake(scene, camera, detail, invalidate, lightingButton) {
  const sources = new WeakMap();
  const draco = new DRACOLoader().setDecoderPath(new URL('decoders/draco/', base).href).setWorkerLimit(2);
  const loader = new GLTFLoader().setDRACOLoader(draco);
  const pending = new Map(), loaded = new Map(), used = new Map();
  const doorBoxes = [], sliderBoxes = [];
  const zoneFor = room => room?.unit ? `unit-${room.unit}` : 'common';
  const upgraded = room => lightingButton && room?.unit === '01';
  let active, unitLighting, pendingLighting;
  let walkLighting = true;
  let balconyContext, pendingContext;

  function prepareLighting(room) {
    if (!upgraded(room) || unitLighting) return;
    pendingLighting ??= import('./unit-01-lighting.js')
      .then(({ loadUnitLighting }) => loadUnitLighting(loader, layer, new URL('unit-01-lighting/', base), room.id, lightingButton, invalidate))
      .then(pilot => {
        unitLighting = pilot;
        cleanDoors(pilot.root, true);
        scene.add(pilot.root);
        sync();
      }).catch(error => console.warn('Using the existing Unit 1 bake.', error))
      .finally(() => { pendingLighting = null; });
    return pendingLighting;
  }
  function cleanDoors(root, pilot = false) {
    if (!doorBoxes.length && (!pilot || !sliderBoxes.length)) return;
    root.traverse(object => {
      if (!object.isMesh || object.userData.doorsCleaned) return;
      const name = object.material?.name || '';
      if (/door-panel/i.test(name)) {
        object.visible = false;
        object.userData.doorsCleaned = true;
      } else if (/door-wood|frame-painted-timber|Scandinavian metal/i.test(name)) {
        stripDoorHardware(object, doorBoxes);
        object.userData.doorsCleaned = true;
      } else if (pilot && /frame-satin-aluminum/i.test(name)) {
        stripDoorHardware(object, sliderBoxes);
        object.userData.doorsCleaned = true;
      }
    });
  }
  const clearPane = new MeshBasicMaterial({
    color: '#b4c4cf', transparent: true, opacity: .10,
    depthWrite: false, side: DoubleSide, toneMapped: false,
  });
  function placeOpening(part) {
    part.layers.enable(layer);
    if (part.material?.transparent && part.material.opacity <= .22) part.material = clearPane;
  }

  async function read(zone, detailed) {
    const directory = detailed ? 'styled-detail' : 'styled-baked';
    const { scene: root } = await loader.loadAsync(new URL(`${directory}/${zone}.glb`, base).href);
    root.name = `Baked ${zone}`;
    root.visible = false;
    root.traverse(object => {
      object.layers.set(layer);
      if (!object.isMesh) return;
      const material = object.material;
      if (detailed) {
        for (const map of [material.map, material.normalMap, material.aoMap, material.roughnessMap,
          material.metalnessMap, material.emissiveMap]) {
          if (!map?.image) continue;
          if (sources.has(map.image)) map.source = sources.get(map.image);
          else sources.set(map.image, map.source);
        }
        applyLightmap(material, zone);
      } else material.toneMapped = false;
    });
    cleanDoors(root);
    return root;
  }

  function load(zone) {
    if (loaded.has(zone)) return Promise.resolve(loaded.get(zone));
    if (!pending.has(zone)) {
      pending.set(zone, read(zone, detail).catch(error => {
        if (!detail) throw error;
        console.warn(`Using compact lighting for ${zone}.`, error);
        return read(zone, false);
      }).then(root => {
        scene.add(root);
        loaded.set(zone, root);
        used.set(zone, performance.now());
        sync();
        return root;
      }).finally(() => pending.delete(zone)));
    }
    return pending.get(zone);
  }

  function dispose(root) {
    scene.remove(root);
    const resources = new Set();
    root.traverse(object => {
      if (!object.isMesh) return;
      resources.add(object.geometry);
      resources.add(object.material);
      for (const value of Object.values(object.material)) if (value?.isTexture && !value.userData?.shared) resources.add(value);
    });
    for (const resource of resources) resource.dispose();
  }

  function sync() {
    const zone = zoneFor(active);
    const ready = Boolean(active && loaded.has('common') && loaded.has(zone));
    const useUnitLighting = Boolean(ready && walkLighting && unitLighting && upgraded(active));
    camera.layers.set(ready ? layer : 0);
    for (const [key, root] of loaded) {
      root.visible = ready && !(key === zone && useUnitLighting) &&
        (key === zone || key === 'common' || zone === 'common' || active.kind === 'balcony');
    }
    if (unitLighting) {
      unitLighting.root.visible = useUnitLighting;
      if (useUnitLighting) unitLighting.setRoom(active.id);
    }
    if (lightingButton) lightingButton.hidden = !useUnitLighting;
    const wantsContext = useUnitLighting && active.kind === 'balcony';
    if (wantsContext && !balconyContext && !pendingContext) {
      pendingContext = read('unit-02', false).then(root => {
        if (!walkLighting || active?.unit !== '01' || active.kind !== 'balcony' || loaded.has('unit-02')) {
          dispose(root);
          return;
        }
        balconyContext = root;
        scene.add(root);
        root.visible = true;
        invalidate();
      }).catch(error => console.warn('Distant balcony geometry unavailable.', error))
        .finally(() => { pendingContext = null; });
    }
    if (balconyContext) {
      if (wantsContext) balconyContext.visible = !loaded.has('unit-02');
      else {
        dispose(balconyContext);
        balconyContext = null;
      }
    }
    const otherUnits = [...loaded.keys()].filter(key => key !== 'common' && key !== zone)
      .sort((a,b) => used.get(b)-used.get(a));
    const spareCount = zone === 'common' ? 2 : 1;
    for (const key of otherUnits.slice(spareCount)) {
      dispose(loaded.get(key));
      loaded.delete(key);
      used.delete(key);
    }
    invalidate();
  }

  function prepare(room, useLighting = walkLighting) {
    const zone = zoneFor(room);
    used.set(zone, performance.now());
    return Promise.all([load('common'), load(zone), useLighting ? prepareLighting(room) : null]);
  }

  return {
    install(model, sky, openings = []) {
      for (const op of openings) {
        if (lightingButton && op.kind === 'sliding' && op.id.startsWith('unit-01--')) {
          for (const frame of op.node.children.filter(child => child.userData.kind === 'opening-frame')) {
            const { min, max } = new Box3().setFromObject(frame).expandByScalar(.015);
            sliderBoxes.push({ minX: min.x, maxX: max.x, minY: min.y, maxY: max.y, minZ: min.z, maxZ: max.z });
          }
        }
        if (op.kind !== 'door') continue;
        const pad = op.width * 0.52;
        doorBoxes.push({
          minX: op.position.x - pad, maxX: op.position.x + pad,
          minY: op.position.y + 0.01, maxY: op.position.y + op.height - 0.05,
          minZ: op.position.z - pad, maxZ: op.position.z + pad,
        });
      }
      for (const root of loaded.values()) cleanDoors(root);
      if (unitLighting) cleanDoors(unitLighting.root, true);
      sky.layers.enable(layer);
      scene.traverse(object => { if (object.isLight) object.layers.enable(layer); });
      model.traverse(object => {
        if (object.userData.kind === 'opening-glass' && !object.userData.replacedOpening) placeOpening(object);
        if (object.name.endsWith('--operable')) object.traverse(placeOpening);
      });
    },
    prepare,
    ready(room, useLighting = walkLighting) {
      return loaded.has('common') && loaded.has(zoneFor(room)) &&
        (!useLighting || !upgraded(room) || Boolean(unitLighting));
    },
    setWalkLighting(enabled) {
      if (walkLighting === enabled) return;
      walkLighting = enabled;
      sync();
      if (enabled) prepareLighting(active);
    },
    show(room) {
      active = room;
      sync();
      if (room) prepare(room).catch(error => console.warn('Baked room unavailable.', error));
    },
    prefetch(room) {
      const zone = zoneFor(room);
      if (!room?.unit || loaded.has(zone) || pending.has(zone)) return;
      load(zone).catch(error => console.warn('Nearby bake unavailable.', error));
    },
    get loadedZones() { return Array.from(loaded.values(), root => root.name); },
  };
}
