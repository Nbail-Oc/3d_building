import {
  ClampToEdgeWrapping, Color, MeshStandardMaterial, NoColorSpace, RepeatWrapping, SRGBColorSpace, TextureLoader, Vector2, Vector4,
} from 'three';

const base = new URL(import.meta.env.BASE_URL, document.baseURI);
const loader = new TextureLoader();
let onTextureLoad = () => {};
export function setPlasterInvalidate(fn) { onTextureLoad = fn || (() => {}); }

function loadPlasterMap(file, colorSpace) {
  const tex = loader.load(new URL(`textures/white_plaster_02/${file}`, base).href);
  tex.colorSpace = colorSpace;
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  tex.anisotropy = 2;
  tex.userData.shared = true;
  return tex;
}

let maps;
function getMaps() {
  if (!maps) {
    maps = {
      map: loadPlasterMap('white_plaster_02_diff_1k.jpg', SRGBColorSpace),
      normalMap: loadPlasterMap('white_plaster_02_nor_gl_1k.jpg', NoColorSpace),
      roughnessMap: loadPlasterMap('white_plaster_02_rough_1k.jpg', NoColorSpace),
    };
  }
  return maps;
}

function loadDesignTex(file) {
  const tex = loader.load(new URL(`textures/wall-designs/${file}`, base).href, () => {
    tex.needsUpdate = true;
    onTextureLoad();
  });
  tex.colorSpace = SRGBColorSpace;
  tex.wrapS = ClampToEdgeWrapping;
  tex.wrapT = ClampToEdgeWrapping;
  tex.anisotropy = 4;
  tex.userData.shared = true;
  return tex;
}

const UNIT_SIGNS = {
  'unit-01': [1, -1],
  'unit-02': [-1, -1],
  'unit-03': [-1, 1],
  'unit-04': [1, 1],
};
const CEILING_TINTS = {
  'unit-01': '#f8e6be',
  'unit-02': '#c6cfb1',
  'unit-03': '#f5dcc0',
  'unit-04': '#f2d6c4',
};

function buildMuralZones(unitId) {
  const flippedBed = unitId === 'unit-02' || unitId === 'unit-03';
  const flippedInner = unitId === 'unit-02' || unitId === 'unit-04';
  // Curated 7 focal walls per unit in local type-a coordinates: [xMin, xMax, yMin, yMax, nLx, nLy, variant, axisIsY]
  // Variants: 0 = hero, 1 = quiet/blobs alt, 2 = hero mirrored, 3 = alt mirrored. Toilets & pillars get 0.
  const specs = [
    [-0.25, 0.08, 5.95, 9.75, -1, 0, 0, 1],     // 1. Living sofa feature wall
    [-4.43, -1.10, 4.05, 4.35, 0, 1, 1, 0],     // 2. Dining / living south feature wall (alt)
    [-7.30, -3.45, 8.08, 8.38, 0, -1, 3, 0],    // 3. Apartment Circulation main corridor wall (alt mirrored)
    [-8.46, -8.14, 4.20, 7.20, 1, 0, 1, 1],     // 4. Kitchen hob wall (alt)
    flippedBed
      ? [-13.20, -9.55, 4.50, 4.82, 0, 1, 2, 0] // 5. Primary bedroom headboard (unit-02/03)
      : [-13.20, -9.55, 8.08, 8.38, 0, -1, 2, 0], // 5. Primary bedroom headboard (unit-01/04)
    [-11.52, -11.20, 8.28, 11.73, 1, 0, 3, 1],  // 6. Outer bedroom headboard wall (alt mirrored)
    flippedInner
      ? [-3.55, -3.26, 8.28, 11.73, -1, 0, 0, 1] // 7. Inner bedroom headboard (unit-02/04, clear of living)
      : [-6.96, -6.72, 8.28, 11.73, 1, 0, 0, 1], // 7. Inner bedroom headboard (unit-01/03, clear of toilet)
  ];
  return {
    rects: specs.map(s => new Vector4(s[0], s[1], s[2], s[3])),
    metas: specs.map(s => new Vector4(s[4], s[5], s[6], s[7])),
  };
}

const unitDesigns = new Map();
export function getUnitWallConfig(unitId) {
  if (!/^unit-0[1-4]$/.test(unitId || '')) return null;
  if (!unitDesigns.has(unitId)) {
    const [sx, sy] = UNIT_SIGNS[unitId];
    const { rects, metas } = buildMuralZones(unitId);
    unitDesigns.set(unitId, {
      unitId,
      heroMap: loadDesignTex(`${unitId}.jpg`),
      altMap: loadDesignTex(`${unitId}-alt.jpg`),
      unitXform: new Vector4(14.0548387, -12.4919355, sx, sy),
      rects,
      metas,
    });
  }
  return unitDesigns.get(unitId);
}

function plasterTint(name, unitId = '', meshName = '') {
  if (/ceiling/i.test(name) || /ceiling/i.test(meshName)) return CEILING_TINTS[unitId] || '#f5f4f0';
  if (/bedroom/i.test(name)) return '#e7dfd0';
  if (/living|dining|warm/i.test(name)) return '#ede9e1';
  return '#f1efe9';
}

export function injectWorldPlasterUvs(shader, wallConfig = null) {
  if (wallConfig) {
    shader.uniforms.uAltMap = { value: wallConfig.altMap };
    shader.uniforms.uUnitXform = { value: wallConfig.unitXform };
    shader.uniforms.uMuralRect = { value: wallConfig.rects };
    shader.uniforms.uMuralMeta = { value: wallConfig.metas };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWallWorldPos;\nvarying vec3 vWallWorldNorm;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `
        #include <common>
        varying vec3 vWallWorldPos;
        varying vec3 vWallWorldNorm;
        uniform sampler2D uAltMap;
        uniform vec4 uUnitXform;
        uniform vec4 uMuralRect[7];
        uniform vec4 uMuralMeta[7];
      `);
  }
  shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `
    #include <project_vertex>
    vec3 wpPlaster = (modelMatrix * vec4(transformed, 1.0)).xyz;
    vec3 wnPlasterRaw = mat3(modelMatrix) * objectNormal;
    vec3 wnPlaster = abs(wnPlasterRaw);
    vec2 uvPlaster = (wnPlaster.y > wnPlaster.x && wnPlaster.y > wnPlaster.z)
      ? wpPlaster.xz : (wnPlaster.x > wnPlaster.z ? wpPlaster.zy : wpPlaster.xy);
    uvPlaster *= 0.75;
    ${wallConfig ? `
      vWallWorldPos = wpPlaster;
      vWallWorldNorm = normalize(wnPlasterRaw);
    ` : ''}
    #ifdef USE_MAP
      vMapUv = uvPlaster;
    #endif
    #ifdef USE_NORMALMAP
      vNormalMapUv = uvPlaster;
    #endif
    #ifdef USE_ROUGHNESSMAP
      vRoughnessMapUv = uvPlaster;
    #endif
  `);
  if (wallConfig) {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      #ifdef USE_MAP
        vec2 wallTexUv = vec2(0.02, 0.96);
        float wallUseAlt = 0.0;
        if (abs(vWallWorldNorm.y) < 0.65) {
          vec2 lPos = vec2(
            uUnitXform.z * (vWallWorldPos.x - uUnitXform.x),
            uUnitXform.w * (vWallWorldPos.z - uUnitXform.y)
          );
          vec2 lNorm = vec2(uUnitXform.z * vWallWorldNorm.x, uUnitXform.w * vWallWorldNorm.z);
          float lNormLen = max(length(lNorm), 1e-4);
          lNorm /= lNormLen;
          float vH = clamp(vWallWorldPos.y / 2.82, 0.004, 0.996);
          for (int i = 0; i < 7; i++) {
            vec4 r = uMuralRect[i];
            vec4 m = uMuralMeta[i];
            if (lPos.x >= r.x && lPos.x <= r.y && lPos.y >= r.z && lPos.y <= r.w && dot(lNorm, m.xy) > 0.65) {
              float span = (m.w > 0.5)
                ? (lPos.y - r.z) / max(r.w - r.z, 0.01)
                : (lPos.x - r.x) / max(r.y - r.x, 0.01);
              float uH = clamp(span, 0.004, 0.996);
              if (m.z >= 1.5) uH = 1.0 - uH;
              wallTexUv = vec2(uH, vH);
              wallUseAlt = (mod(m.z + 0.1, 2.0) >= 1.0) ? 1.0 : 0.0;
              break;
            }
          }
        }
        vec4 sampledHero = texture2D( map, wallTexUv );
        vec4 sampledAlt = texture2D( uAltMap, wallTexUv );
        diffuseColor *= mix(sampledHero, sampledAlt, wallUseAlt);
        float wallLum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
        diffuseColor.rgb = clamp(mix(vec3(wallLum), diffuseColor.rgb, 1.24), 0.0, 1.0);
      #endif
    `);
  } else {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      #ifdef USE_MAP
        vec4 sampledDiffuseColor = texture2D( map, vMapUv );
        diffuseColor.rgb *= mix(vec3(1.0), sampledDiffuseColor.rgb, 0.20);
      #endif
    `);
  }
}

export function applyPlasterToMaterial(material, zone = '', meshName = '') {
  const name = material.name || '';
  if (!/(wall|ceiling|plaster)/i.test(name) && !/ceiling/i.test(meshName)) return false;
  const { map, normalMap, roughnessMap } = getMaps();
  const unitMatch = zone.match(/^(unit-0[1-4])$/)?.[1] || name.match(/(unit-0[1-4])/i)?.[1] || '';
  const isNeutralShell = /(ceiling|fine-plaster-154|wall_top|wall_exterior|wall_passage|wall_lift|wall_fire-lift|wall_stair)/i.test(name) || /ceiling/i.test(meshName);
  const config = !isNeutralShell && unitMatch ? getUnitWallConfig(unitMatch) : null;
  material.map = config ? config.heroMap : map;
  material.normalMap = normalMap;
  material.roughnessMap = roughnessMap;
  material.metalnessMap = null;
  material.metalness = 0;
  material.roughness = 0.90;
  material.normalScale = new Vector2(0.10, 0.10);
  material.color = new Color(config ? '#ffffff' : plasterTint(name, unitMatch, meshName));
  if (config) material.userData.unitWallDesign = config;
  material.needsUpdate = true;
  return config || 'plaster';
}

function bucketForMesh(object) {
  let node = object;
  while (node) {
    if (node.userData?.unitBucket) return node.userData.unitBucket;
    const match = node.name?.match(/^(unit-0[1-4])--/);
    if (match) return match[1];
    node = node.parent;
  }
  return '';
}

export function applyOverviewWallThemes(model) {
  const applied = new Set();
  model.traverse(object => {
    if (!object.isMesh || object.userData?.overviewOnly) return;
    const bucket = bucketForMesh(object);
    if (!/^unit-0[1-4]$/.test(bucket)) return;
    const mats = Array.isArray(object.material) ? object.material : [object.material];
    for (const mat of mats) {
      if (!mat) continue;
      const key = `${mat.uuid}:${bucket}`;
      if (applied.has(key)) continue;
      applied.add(key);
      const res = applyPlasterToMaterial(mat, bucket, object.name || '');
      if (res && typeof res === 'object') {
        mat.onBeforeCompile = shader => injectWorldPlasterUvs(shader, res);
        mat.customProgramCacheKey = () => `overview-wall-design-${res.unitId}-v2`;
      }
    }
  });
}

export function makePartitionWallMaterial(unitId = '') {
  const { map, normalMap, roughnessMap } = getMaps();
  const config = getUnitWallConfig(unitId);
  const mat = new MeshStandardMaterial({
    name: `partition-wall-${unitId || 'plaster'}`,
    color: config ? '#ffffff' : '#ede9e1',
    map: config ? config.heroMap : map,
    normalMap,
    normalScale: new Vector2(0.10, 0.10),
    roughnessMap,
    roughness: 0.90,
    metalness: 0,
  });
  if (config) mat.userData.unitWallDesign = config;
  mat.onBeforeCompile = shader => {
    injectWorldPlasterUvs(shader, config);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vWallHeight;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWallHeight = (modelMatrix * vec4(position, 1.0)).y;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vWallHeight;')
      .replace('vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;', `
        float heightShade = mix(0.84, 1.04, smoothstep(0.0, 2.2, vWallHeight));
        vec3 totalDiffuse = (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + diffuseColor.rgb * vec3(0.14, 0.135, 0.125)) * heightShade;
      `);
  };
  mat.customProgramCacheKey = () => config ? `partition-wall-design-${config.unitId}-v2` : 'partition-wall-plaster';
  return mat;
}
