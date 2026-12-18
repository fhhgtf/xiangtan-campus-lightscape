import * as THREE from 'three';

export function createPicker(camera, canvas, campus, handlers) {
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let down = null;
  canvas.addEventListener('pointerdown', e => { down = e.button === 0 ? [e.clientX, e.clientY] : null; });
  canvas.addEventListener('pointerup', e => {
    if (e.button !== 0 || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
    const r = canvas.getBoundingClientRect();
    pointer.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(campus.pickables, true);
    const hit = hits.find(item => item.object.userData.landmarkId);
    if (hit) {
      const id = hit.object.userData.landmarkId;
      const landmark = campus.landmarks.find(item => item.id === id);
      if (landmark) handlers.select(landmark);
    }
  });
  return raycaster;
}
