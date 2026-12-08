import {
  Color, MeshStandardMaterial, NoColorSpace, RepeatWrapping, SRGBColorSpace, TextureLoader, Vector2,
} from 'three';

const base = new URL(import.meta.env.BASE_URL, document.baseURI);
const loader = new TextureLoader();

function loadPlasterMap(file, colorSpace) {
  const tex = loader.load(new URL(`textures/white_plaster_02/${file}`, base).href);
  tex.colorSpace = colorSpace;
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  tex.anisotropy = 2;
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

function plasterTint(name) {
  if (/ceiling/i.test(name)) return '#f5f4f0';
  if (/bedroom/i.test(name)) return '#e7dfd0';
  if (/living|dining|warm/i.test(name)) return '#ede9e1';
  return '#f1efe9';
}

export function injectWorldPlasterUvs(shader) {
  shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `
    #include <project_vertex>
    vec3 wpPlaster = (modelMatrix * vec4(transformed, 1.0)).xyz;
    vec3 wnPlaster = abs(mat3(modelMatrix) * objectNormal);
    vec2 uvPlaster = (wnPlaster.y > wnPlaster.x && wnPlaster.y > wnPlaster.z)
      ? wpPlaster.xz : (wnPlaster.x > wnPlaster.z ? wpPlaster.zy : wpPlaster.xy);
    uvPlaster *= 0.75;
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
  shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
    #ifdef USE_MAP
      vec4 sampledDiffuseColor = texture2D( map, vMapUv );
      diffuseColor.rgb *= mix(vec3(1.0), sampledDiffuseColor.rgb, 0.20);
    #endif
  `);
}

export function applyPlasterToMaterial(material) {
  if (!/(wall|ceiling|plaster)/i.test(material.name || '')) return false;
  const { map, normalMap, roughnessMap } = getMaps();
  material.map = map;
  material.normalMap = normalMap;
  material.roughnessMap = roughnessMap;
  material.metalnessMap = null;
  material.metalness = 0;
  material.roughness = 0.90;
  material.normalScale = new Vector2(0.10, 0.10);
  material.color = new Color(plasterTint(material.name));
  material.needsUpdate = true;
  return true;
}

export function makePartitionWallMaterial() {
  const { map, normalMap, roughnessMap } = getMaps();
  const mat = new MeshStandardMaterial({
    name: 'partition-wall-plaster',
    color: '#ede9e1',
    map,
    normalMap,
    normalScale: new Vector2(0.10, 0.10),
    roughnessMap,
    roughness: 0.90,
    metalness: 0,
  });
  mat.onBeforeCompile = shader => {
    injectWorldPlasterUvs(shader);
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
  mat.customProgramCacheKey = () => 'partition-wall-plaster';
  return mat;
}
