import * as THREE from 'three';

/**
 * Shared physically based material library for the Aurelia Residences
 * architectural scale model. Reusing materials keeps draw calls low and
 * guarantees cohesive warm-neutral + champagne-gold tones.
 */
export function createArchitecturalMaterials() {
  const materials = {
    // Ground & Landscaping
    terrainBase: new THREE.MeshStandardMaterial({
      color: '#344134',
      roughness: 0.94,
      metalness: 0.0,
    }),
    grassMain: new THREE.MeshStandardMaterial({
      color: '#465b48', // Brand Forest Green
      roughness: 0.92,
      metalness: 0.0,
    }),
    grassHighlight: new THREE.MeshStandardMaterial({
      color: '#546b53',
      roughness: 0.9,
      metalness: 0.0,
    }),
    grassSports: new THREE.MeshStandardMaterial({
      color: '#4c6d4a',
      roughness: 0.88,
      metalness: 0.0,
    }),
    trackRed: new THREE.MeshStandardMaterial({
      color: '#8f4d3b',
      roughness: 0.86,
      metalness: 0.02,
    }),
    soilPlanter: new THREE.MeshStandardMaterial({
      color: '#3c342b',
      roughness: 0.96,
      metalness: 0.0,
    }),

    // Roads & Hardscape
    asphalt: new THREE.MeshStandardMaterial({
      color: '#252927',
      roughness: 0.86,
      metalness: 0.04,
    }),
    pavement: new THREE.MeshStandardMaterial({
      color: '#bdb6a8',
      roughness: 0.88,
      metalness: 0.02,
    }),
    travertine: new THREE.MeshStandardMaterial({
      color: '#ddd3c0',
      roughness: 0.78,
      metalness: 0.02,
    }),
    roadMarking: new THREE.MeshStandardMaterial({
      color: '#e6dfd0',
      roughness: 0.7,
      metalness: 0.0,
    }),
    railBallast: new THREE.MeshStandardMaterial({
      color: '#5a5853',
      roughness: 0.95,
      metalness: 0.02,
    }),

    // Architectural Surfaces
    concreteLight: new THREE.MeshStandardMaterial({
      color: '#ded8cc',
      roughness: 0.78,
      metalness: 0.03,
    }),
    concreteWarm: new THREE.MeshStandardMaterial({
      color: '#ccc2b2',
      roughness: 0.8,
      metalness: 0.03,
    }),
    concreteTaupe: new THREE.MeshStandardMaterial({
      color: '#a89f91',
      roughness: 0.82,
      metalness: 0.04,
    }),
    stoneDark: new THREE.MeshStandardMaterial({
      color: '#2c3330',
      roughness: 0.75,
      metalness: 0.08,
    }),
    timberDeck: new THREE.MeshStandardMaterial({
      color: '#8d6e52',
      roughness: 0.76,
      metalness: 0.02,
    }),
    roofSurface: new THREE.MeshStandardMaterial({
      color: '#7f7b73',
      roughness: 0.86,
      metalness: 0.05,
    }),
    roofTerracotta: new THREE.MeshStandardMaterial({
      color: '#8f6552',
      roughness: 0.82,
      metalness: 0.03,
    }),

    // Metals & Accents
    champagneGold: new THREE.MeshStandardMaterial({
      color: '#e6c17c',
      roughness: 0.34,
      metalness: 0.68,
    }),
    champagneBronze: new THREE.MeshStandardMaterial({
      color: '#b89458',
      roughness: 0.4,
      metalness: 0.62,
    }),
    steelDark: new THREE.MeshStandardMaterial({
      color: '#3a403d',
      roughness: 0.42,
      metalness: 0.72,
    }),
    steelBright: new THREE.MeshStandardMaterial({
      color: '#9aa19e',
      roughness: 0.35,
      metalness: 0.78,
    }),

    // Glass & Water
    tintedGlass: new THREE.MeshPhysicalMaterial({
      color: '#466166',
      roughness: 0.16,
      metalness: 0.12,
      transmission: 0.22,
      transparent: true,
      opacity: 0.86,
    }),
    warmInteriorGlow: new THREE.MeshStandardMaterial({
      color: '#f2dcb3',
      emissive: '#e6b86a',
      emissiveIntensity: 0.42,
      roughness: 0.5,
      metalness: 0.05,
    }),
    waterPool: new THREE.MeshPhysicalMaterial({
      color: '#2a8f96',
      roughness: 0.12,
      metalness: 0.08,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
    }),
    waterPond: new THREE.MeshPhysicalMaterial({
      color: '#336b69',
      roughness: 0.16,
      metalness: 0.06,
      clearcoat: 0.75,
      clearcoatRoughness: 0.18,
    }),

    // Vegetation
    trunkWood: new THREE.MeshStandardMaterial({
      color: '#5a4a3c',
      roughness: 0.92,
      metalness: 0.0,
    }),
    foliageDeep: new THREE.MeshStandardMaterial({
      color: '#2f4733',
      roughness: 0.88,
      metalness: 0.0,
    }),
    foliageMid: new THREE.MeshStandardMaterial({
      color: '#3f5a40',
      roughness: 0.86,
      metalness: 0.0,
    }),
    foliagePalm: new THREE.MeshStandardMaterial({
      color: '#4e6b44',
      roughness: 0.84,
      metalness: 0.0,
    }),

    // Landmark & Street Furniture Accents
    medicalRed: new THREE.MeshStandardMaterial({
      color: '#b53d3d',
      emissive: '#781f1f',
      emissiveIntensity: 0.25,
      roughness: 0.45,
      metalness: 0.15,
    }),
    ivoryFabric: new THREE.MeshStandardMaterial({
      color: '#f4e9d5',
      roughness: 0.84,
      metalness: 0.0,
    }),
    streetLampGlow: new THREE.MeshStandardMaterial({
      color: '#fff1d6',
      emissive: '#f2c87d',
      emissiveIntensity: 0.85,
      roughness: 0.3,
    }),
    trainBody: new THREE.MeshStandardMaterial({
      color: '#e5dfd3',
      roughness: 0.38,
      metalness: 0.35,
    }),
  };

  return materials;
}

export function disposeArchitecturalMaterials(materials) {
  if (!materials) return;
  Object.values(materials).forEach((mat) => {
    if (mat && typeof mat.dispose === 'function') {
      mat.dispose();
    }
  });
}
