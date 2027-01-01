import * as THREE from 'three';
import { VEHICLES } from '../../shared/config';
import type { VehicleId } from '../../shared/types';
import { VehicleView } from './vehicleView';

const WIDTH = 264;
const HEIGHT = 150;
const cache = new Map<VehicleId, string>();

/** Renders each vehicle once into a small picture. One context does them all and is released at the end. */
export async function vehicleThumbs(onReady: (id: VehicleId, url: string) => void, cancelled: () => boolean): Promise<void> {
  const ids = Object.keys(VEHICLES) as VehicleId[];
  for (const [id, url] of cache) onReady(id, url);
  const missing = ids.filter((id) => !cache.has(id));
  if (missing.length === 0) return;

  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(WIDTH, HEIGHT, false);
  const scene = new THREE.Scene();
  const sun = new THREE.DirectionalLight(0xfff4dc, 2.3);
  sun.position.set(-3, 6, 6);
  const rim = new THREE.DirectionalLight(0xe8b423, 0.9);
  rim.position.set(4, 3, -5);
  scene.add(new THREE.HemisphereLight(0xe2f0ff, 0x4a5a4c, 1.5), sun, rim);
  const camera = new THREE.PerspectiveCamera(24, WIDTH / HEIGHT, 0.1, 60);
  const box = new THREE.Box3();
  const centre = new THREE.Vector3();
  const size = new THREE.Vector3();
  try {
    for (const id of missing) {
      if (cancelled()) return;
      const view = new VehicleView(VEHICLES[id], 'stock', 'rally', 'medium', {});
      view.group.rotation.y = 0.5;
      scene.add(view.group);
      box.setFromObject(view.group);
      box.getCenter(centre);
      box.getSize(size);
      const half = Math.tan(THREE.MathUtils.degToRad(12));
      const distance = Math.max(size.y / 2 / half, size.x / 2 / half / camera.aspect) * 1.12 + size.z / 2;
      camera.position.set(centre.x, centre.y + distance * 0.2, centre.z + distance);
      camera.lookAt(centre);
      renderer.render(scene, camera);
      const url = canvas.toDataURL('image/webp', 0.86);
      cache.set(id, url);
      onReady(id, url);
      scene.remove(view.group);
      view.dispose();
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  } finally {
    renderer.dispose();
    renderer.forceContextLoss();
  }
}
