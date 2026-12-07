import { InstancedMesh, Matrix4 } from 'three';

function getUnitBucket(object) {
  let node = object;
  while (node) {
    if (node.userData?.unitBucket) return node.userData.unitBucket;
    const match = node.name?.match(/^(unit-\d+)--/);
    if (match) return match[1];
    node = node.parent;
  }
  return 'common';
}

export function instanceFurniture(model) {
  const groups = new Map();
  model.updateMatrixWorld(true);
  model.traverse(root => {
    if (root.userData.kind !== 'furniture') return;
    const unitBucket = getUnitBucket(root);
    root.traverseVisible(mesh => {
      if (!mesh.isMesh || mesh.isInstancedMesh) return;
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      if (materials.some(material => material.transparent || material.transmission > 0)) return;
      const key = [unitBucket, mesh.geometry.uuid, ...materials.map(material => material.uuid),
        mesh.castShadow, mesh.receiveShadow].join(':');
      if (!groups.has(key)) groups.set(key, { unitBucket, meshes: [] });
      groups.get(key).meshes.push(mesh);
    });
  });
  const modelInverse = new Matrix4().copy(model.matrixWorld).invert();
  const transform = new Matrix4();
  let meshesInstanced = 0, batches = 0;
  for (const { unitBucket, meshes } of groups.values()) {
    if (meshes.length < 2) continue;
    const first = meshes[0];
    const batch = new InstancedMesh(first.geometry, first.material, meshes.length);
    batch.name = `furniture-batch-${++batches}`;
    batch.userData.unitBucket = unitBucket;
    batch.castShadow = first.castShadow;
    batch.receiveShadow = first.receiveShadow;
    meshes.forEach((mesh, i) => {
      batch.setMatrixAt(i, transform.multiplyMatrices(modelInverse, mesh.matrixWorld));
      mesh.visible = false;
      mesh.userData.instancedHidden = true;
    });
    batch.instanceMatrix.needsUpdate = true;
    batch.computeBoundingBox();
    batch.computeBoundingSphere();
    model.add(batch);
    meshesInstanced += meshes.length;
  }
  return { meshesInstanced, batches, drawCallsSaved: meshesInstanced - batches };
}
