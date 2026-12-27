import * as THREE from "three";
import { createModel } from "./library.js";

// Gameplay keeps one independent transform per animal. The Blender library
// bakes each rigid finish into model space, so they share the same poses.
export function createHerd(asset, capacity) {
  const group = new THREE.Group();
  group.name = 'herd-' + asset;
  group.userData.modelAsset = asset;
  const frustum = new THREE.Frustum();
  const projection = new THREE.Matrix4();
  const sphere = new THREE.Sphere();
  let activeCount = 0;
  let cameraCount = 0;

  // Visible animals form a prefix. Draw the whole herd only for the moon,
  // since an animal outside the camera can still cast a visible shadow.
  const parts = createModel(asset).children.map(part => {
    const mesh = new THREE.InstancedMesh(part.geometry, part.material, capacity);
    mesh.castShadow = part.castShadow;
    mesh.receiveShadow = part.receiveShadow;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 0);
    mesh.onBeforeShadow = () => { mesh.count = activeCount; };
    mesh.onAfterShadow = () => { mesh.count = cameraCount; };
    group.add(mesh);
    return mesh;
  });
  const bounds = new THREE.Sphere();
  for (const part of parts) {
    if (!part.geometry.boundingSphere) part.geometry.computeBoundingSphere();
    bounds.union(part.geometry.boundingSphere);
  }
  const poses = new Array(capacity);
  function sync(animals, camera) {
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    cameraCount = 0;
    let back = capacity;
    for (const animal of animals) {
      if (!animal.visible || animal.userData.type !== 'animal') continue;
      animal.updateMatrix();
      sphere.copy(bounds).applyMatrix4(animal.matrix);
      poses[frustum.intersectsSphere(sphere) ? cameraCount++ : --back] = animal.matrix;
    }
    activeCount = cameraCount + capacity - back;
    group.visible = activeCount > 0;
    for (const mesh of parts) {
      for (let i = 0; i < cameraCount; i++) mesh.setMatrixAt(i, poses[i]);
      for (let i = back; i < capacity; i++) mesh.setMatrixAt(cameraCount + i - back, poses[i]);
      mesh.count = cameraCount;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
  return { group, sync };
}
