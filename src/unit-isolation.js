import { Box3, BufferAttribute, BufferGeometry, Matrix4, Mesh, Plane, Vector3 } from 'three';
import { gsap } from 'gsap';

const UNIT_BUCKETS = ['unit-01', 'unit-02', 'unit-03', 'unit-04'];
const ALL_BUCKETS = [...UNIT_BUCKETS, 'common'];
const WALL_MID_X = 14.0548387;
const NORTH_MAX_Z = -15.55;
const SOUTH_MIN_Z = -9.45;
const NORTH_CORE_Z = -16.56;
const SOUTH_CORE_Z = -8.42;
const CORE_MIN_X = 9.5;
const CORE_MAX_X = 18.6;
const FIRE_LIFT_BOX = { minX: 15.2, maxX: 18.3, minZ: -16.2, maxZ: -13.7 };

function classifyPoint(x, z) {
  if (z <= NORTH_MAX_Z) {
    if (x >= FIRE_LIFT_BOX.minX && x <= FIRE_LIFT_BOX.maxX && z >= FIRE_LIFT_BOX.minZ) return 'common';
    if (z > NORTH_CORE_Z && x > CORE_MIN_X && x < CORE_MAX_X) return 'common';
    return x < WALL_MID_X ? 'unit-01' : 'unit-02';
  }
  if (z >= SOUTH_MIN_Z) {
    if (z < SOUTH_CORE_Z && x > CORE_MIN_X && x < CORE_MAX_X) return 'common';
    return x < WALL_MID_X ? 'unit-04' : 'unit-03';
  }
  return 'common';
}

function classifyBox(box) {
  if (box.min.x >= FIRE_LIFT_BOX.minX && box.max.x <= FIRE_LIFT_BOX.maxX &&
      box.min.z >= FIRE_LIFT_BOX.minZ && box.max.z <= FIRE_LIFT_BOX.maxZ) {
    return 'common';
  }
  if (box.max.z <= NORTH_MAX_Z) {
    if (box.max.x <= WALL_MID_X + 0.12) return 'unit-01';
    if (box.min.x >= WALL_MID_X - 0.12) return 'unit-02';
  }
  if (box.min.z >= SOUTH_MIN_Z) {
    if (box.max.x <= WALL_MID_X + 0.12) return 'unit-04';
    if (box.min.x >= WALL_MID_X - 0.12) return 'unit-03';
  }
  if (box.min.z >= -16.7 && box.max.z <= -8.2 && box.min.x >= 8.7 && box.max.x <= 18.8) {
    return 'common';
  }
  return null;
}

function buildSubGeometry(source, vertexIndices) {
  const geo = new BufferGeometry();
  const remap = new Map();
  const newIndices = [];
  const nextIndices = [];
  for (const oldIdx of vertexIndices) {
    let mapped = remap.get(oldIdx);
    if (mapped === undefined) {
      mapped = nextIndices.length;
      remap.set(oldIdx, mapped);
      nextIndices.push(oldIdx);
    }
    newIndices.push(mapped);
  }
  for (const [attrName, attr] of Object.entries(source.attributes)) {
    const itemSize = attr.itemSize;
    const TypedArray = attr.array.constructor;
    const array = new TypedArray(nextIndices.length * itemSize);
    for (let i = 0; i < nextIndices.length; i++) {
      const srcOffset = nextIndices[i] * itemSize;
      const dstOffset = i * itemSize;
      for (let k = 0; k < itemSize; k++) array[dstOffset + k] = attr.array[srcOffset + k];
    }
    const copy = new BufferAttribute(array, itemSize, attr.normalized);
    geo.setAttribute(attrName, copy);
  }
  if (source.index) geo.setIndex(newIndices);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

function splitMeshByQuadrant(mesh, modelInverse, clipFloorInfill) {
  const source = mesh.geometry;
  const pos = source.attributes.position;
  if (!pos) return;
  const index = source.index;
  const triCount = index ? index.count / 3 : pos.count / 3;
  const toModel = new Matrix4().multiplyMatrices(modelInverse, mesh.matrixWorld);
  const v = new Vector3();

  const buckets = new Map(ALL_BUCKETS.map(b => [b, []]));
  const partyExtras = new Map([['unit-02', []], ['unit-03', []]]);

  for (let t = 0; t < triCount; t++) {
    const i0 = index ? index.getX(t * 3) : t * 3;
    const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;
    let cx = 0, cz = 0;
    for (const vi of [i0, i1, i2]) {
      v.fromBufferAttribute(pos, vi).applyMatrix4(toModel);
      cx += v.x;
      cz += v.z;
    }
    cx /= 3;
    cz /= 3;
    const bucket = classifyPoint(cx, cz);
    buckets.get(bucket).push(i0, i1, i2);

    // Party-wall top cap triangles right along x = WALL_MID_X belong to West by < check,
    // so mirror a tiny overlay copy for East units when isolated (hidden in Entire floor view).
    if (Math.abs(cx - WALL_MID_X) < 0.12) {
      if (cz <= NORTH_MAX_Z) partyExtras.get('unit-02').push(i0, i1, i2);
      else if (cz >= SOUTH_MIN_Z) partyExtras.get('unit-03').push(i0, i1, i2);
    }
  }

  const parent = mesh.parent;
  const baseName = mesh.name || 'shell-part';
  for (const [bucket, indices] of buckets) {
    if (!indices.length) continue;
    const subGeo = buildSubGeometry(source, indices);
    const clone = new Mesh(subGeo, Array.isArray(mesh.material) ? mesh.material.map(m => m.clone()) : mesh.material.clone());
    clone.name = `${baseName}--${bucket}`;
    clone.position.copy(mesh.position);
    clone.quaternion.copy(mesh.quaternion);
    clone.scale.copy(mesh.scale);
    clone.castShadow = mesh.castShadow;
    clone.receiveShadow = mesh.receiveShadow;
    clone.userData = { ...mesh.userData, unitBucket: bucket, clipFloorInfill };
    parent.add(clone);
  }
  for (const [bucket, indices] of partyExtras) {
    if (!indices.length) continue;
    const subGeo = buildSubGeometry(source, indices);
    const clone = new Mesh(subGeo, Array.isArray(mesh.material) ? mesh.material.map(m => m.clone()) : mesh.material.clone());
    clone.name = `${baseName}--${bucket}-party`;
    clone.position.copy(mesh.position);
    clone.quaternion.copy(mesh.quaternion);
    clone.scale.copy(mesh.scale);
    clone.castShadow = mesh.castShadow;
    clone.receiveShadow = mesh.receiveShadow;
    clone.visible = false;
    clone.userData = { ...mesh.userData, unitBucket: bucket, partyExtraOnly: true };
    parent.add(clone);
  }
  mesh.visible = false;
  mesh.userData.splitReplaced = true;
}

export function prepareUnitMeshes(model) {
  model.updateMatrixWorld(true);
  const modelInverse = new Matrix4().copy(model.matrixWorld).invert();
  const toSplit = [];
  const wallCaps = model.getObjectByName('overview-wall-caps');
  if(wallCaps)toSplit.push({mesh:wallCaps,clipFloorInfill:false});

  const walls = model.getObjectByName('shell--walls');
  if (walls) {
    walls.traverse(child => {
      if (!child.isMesh) return;
      const box = new Box3().setFromObject(child);
      const bucket = classifyBox(box);
      if (bucket) child.userData.unitBucket = bucket;
      else toSplit.push({ mesh: child, clipFloorInfill: false });
    });
  }

  const floorInfill = model.getObjectByName('shell--floor-infill');
  if (floorInfill) {
    floorInfill.traverse(child => {
      if (child.isMesh) toSplit.push({ mesh: child, clipFloorInfill: true });
    });
  }

  for (const item of toSplit) {
    splitMeshByQuadrant(item.mesh, modelInverse, item.clipFloorInfill);
  }
}

function getBucketForObject(object) {
  let node = object;
  while (node) {
    if (node.userData?.unitBucket) return node.userData.unitBucket;
    const match = node.name?.match(/^(unit-\d+)--/);
    if (match) return match[1];
    node = node.parent;
  }
  return 'common';
}

function isArchitectureIgnored(object) {
  if (object.userData?.splitReplaced || object.userData?.instancedHidden || object.userData?.replacedOpening) return true;
  if (object.userData?.collision || object.name?.startsWith('collision--')) return true;
  const kind = object.userData?.kind;
  if (['ceiling', 'ceiling-fixture', 'cutaway'].includes(kind) || object.name?.endsWith('--ceiling')) return true;
  return false;
}

export function makeUnitIsolation(renderer, model, index, roomLabels, panoPins, duration, invalidate = () => {}) {
  renderer.localClippingEnabled = true;

  const bucketMeshes = new Map(ALL_BUCKETS.map(b => [b, []]));
  const bucketMaterials = new Map(ALL_BUCKETS.map(b => [b, new Set()]));
  const bucketClones = new Map(ALL_BUCKETS.map(b => [b, new Map()]));
  const materialOwner = new WeakMap();
  const partyExtras = new Map([['unit-02', []], ['unit-03', []]]);
  const floorInfillMeshes = [];
  const materialBaseline = new WeakMap();

  function isolateMaterial(mat, bucket) {
    if (!mat) return mat;
    const owner = materialOwner.get(mat);
    if (!owner) {
      materialOwner.set(mat, bucket);
      return mat;
    }
    if (owner === bucket) return mat;
    const clones = bucketClones.get(bucket);
    if (!clones.has(mat)) {
      const copy = mat.clone();
      if (mat.onBeforeCompile) copy.onBeforeCompile = mat.onBeforeCompile;
      if (mat.customProgramCacheKey) copy.customProgramCacheKey = mat.customProgramCacheKey;
      materialOwner.set(copy, bucket);
      clones.set(mat, copy);
    }
    return clones.get(mat);
  }

  model.traverse(object => {
    if (!object.isMesh || isArchitectureIgnored(object)) return;
    const bucket = getBucketForObject(object);
    if (object.userData?.partyExtraOnly) {
      partyExtras.get(bucket)?.push(object);
      return;
    }
    bucketMeshes.get(bucket).push(object);
    if (object.userData?.clipFloorInfill) floorInfillMeshes.push(object);
    if (Array.isArray(object.material)) {
      object.material = object.material.map(m => isolateMaterial(m, bucket));
    } else if (object.material) {
      object.material = isolateMaterial(object.material, bucket);
    }
    const mats = Array.isArray(object.material) ? object.material : [object.material];
    for (const mat of mats) {
      if (!mat) continue;
      if (!materialBaseline.has(mat)) {
        materialBaseline.set(mat, {
          transparent: mat.transparent,
          opacity: mat.opacity,
          depthWrite: mat.depthWrite,
        });
      }
      bucketMaterials.get(bucket).add(mat);
    }
  });

  // Compute tight framing Box3 for each unit from its rooms + walls/overhangs.
  const unitBounds = new Map();
  for (const unitId of UNIT_BUCKETS) {
    const box = new Box3();
    for (const room of index.rooms) {
      if (room.id.startsWith(`${unitId}--`)) box.union(room.bound);
    }
    // Include wall height and perimeter chajjas/overhangs.
    box.max.y = Math.max(box.max.y, 2.8);
    box.min.x -= 0.45;
    box.max.x += 0.45;
    box.min.z -= 0.45;
    box.max.z += 0.45;
    unitBounds.set(unitId, box);
  }

  const clipPlanes = {
    'unit-01': [new Plane(new Vector3(-1, 0, 0), WALL_MID_X + 0.11), new Plane(new Vector3(0, 0, -1), NORTH_CORE_Z)],
    'unit-02': [new Plane(new Vector3(1, 0, 0), -(WALL_MID_X - 0.11)), new Plane(new Vector3(0, 0, -1), NORTH_CORE_Z)],
    'unit-03': [new Plane(new Vector3(1, 0, 0), -(WALL_MID_X - 0.11)), new Plane(new Vector3(0, 0, 1), -SOUTH_CORE_Z)],
    'unit-04': [new Plane(new Vector3(-1, 0, 0), WALL_MID_X + 0.11), new Plane(new Vector3(0, 0, 1), -SOUTH_CORE_Z)],
  };

  const alphaState = Object.fromEntries(ALL_BUCKETS.map(b => [b, 1]));
  let activeUnit = null;
  let walkScope = null;
  let timeline = null;

  function applyAlpha(bucket, alpha) {
    for (const mat of bucketMaterials.get(bucket)) {
      const base = materialBaseline.get(mat);
      if (!base) continue;
      if (alpha >= 0.999) {
        mat.transparent = base.transparent;
        mat.opacity = base.opacity;
        mat.depthWrite = base.depthWrite;
      } else {
        mat.transparent = true;
        mat.opacity = base.opacity * alpha;
        mat.depthWrite = base.depthWrite;
      }
    }
  }

  function setBucketVisible(bucket, visible) {
    for (const mesh of bucketMeshes.get(bucket)) mesh.visible = visible&&(!walkScope||!mesh.userData.overviewOnly);
  }

  function applyFloorClipping(unitId) {
    const planes = unitId ? clipPlanes[unitId] : null;
    for (const mesh of floorInfillMeshes) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) mat.clippingPlanes = planes;
    }
    for (const [extraUnit, meshes] of partyExtras) {
      for (const mesh of meshes) mesh.visible = unitId === extraUnit;
    }
  }

  function setUnit(unitId, { animate = true } = {}) {
    const next = unitId && unitBounds.has(unitId) ? unitId : null;
    if (next === activeUnit && !timeline && walkScope===null) return unitBounds.get(next) || null;
    walkScope=null;
    activeUnit = next;
    timeline?.kill();

    const targetAlpha = Object.fromEntries(
      ALL_BUCKETS.map(b => [b, !next || b === next ? 1 : 0])
    );

    applyFloorClipping(next);
    roomLabels.setUnitFilter(next);
    panoPins?.setUnitFilter(next);

    const fadeSec = animate ? duration(0.38) : 0;
    if (!fadeSec) {
      for (const bucket of ALL_BUCKETS) {
        const show = targetAlpha[bucket] > 0;
        alphaState[bucket] = targetAlpha[bucket];
        setBucketVisible(bucket, show);
        applyAlpha(bucket, show ? 1 : 0);
      }
      invalidate();
      return unitBounds.get(next) || null;
    }

    // Make incoming buckets visible before fading them in.
    for (const bucket of ALL_BUCKETS) {
      if (targetAlpha[bucket] > 0) setBucketVisible(bucket, true);
    }

    timeline = gsap.timeline({
      onUpdate: () => {
        for (const bucket of ALL_BUCKETS) applyAlpha(bucket, alphaState[bucket]);
        invalidate();
      },
      onComplete: () => {
        timeline = null;
        for (const bucket of ALL_BUCKETS) {
          if (targetAlpha[bucket] === 0) {
            setBucketVisible(bucket, false);
            applyAlpha(bucket, 1);
          } else {
            applyAlpha(bucket, 1);
          }
        }
        invalidate();
      },
    });

    for (const bucket of ALL_BUCKETS) {
      if (Math.abs(alphaState[bucket] - targetAlpha[bucket]) > 0.001) {
        timeline.to(alphaState, {
          [bucket]: targetAlpha[bucket],
          duration: fadeSec,
          ease: targetAlpha[bucket] === 0 ? 'power2.in' : 'power2.out',
        }, 0);
      }
    }

    return unitBounds.get(next) || null;
  }

  return {
    get activeUnit() { return activeUnit; },
    getUnitBounds: unitId => unitBounds.get(unitId) || null,
    setUnit,
    walk(unitId) {
      const scope=unitBounds.has(unitId)?unitId:'all';
      if(walkScope===scope)return;
      walkScope=scope;
      timeline?.kill();
      timeline=null;
      applyFloorClipping(null);
      for(const bucket of ALL_BUCKETS){
        setBucketVisible(bucket,scope==='all'||bucket===scope||bucket==='common');
        alphaState[bucket]=1;
        applyAlpha(bucket,1);
      }
      invalidate();
    },
  };
}
