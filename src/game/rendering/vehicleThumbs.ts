import * as THREE from 'three';
import { VEHICLES, paintColor } from '../../shared/config';
import type { PaintId, VehicleId, WheelStyleId } from '../../shared/types';
import { VehicleView } from './vehicleView';

const WIDTH = 264;
const HEIGHT = 150;
const cache = new Map<string, string>();
/** Pictures of the last few looks. An older look is drawn again when it comes back. */
const CACHE_LIMIT = 44;

/**
 * Renders each vehicle into a small picture with the given paint and wheels. One context does them all and is released
 * at the end. Returns false when it stopped early.
 */
export async function vehicleThumbs(
  paintOf: (id: VehicleId) => PaintId,
  wheels: WheelStyleId,
  onReady: (id: VehicleId, url: string) => void,
  cancelled: () => boolean,
): Promise<boolean> {
  const ids = Object.keys(VEHICLES) as VehicleId[];
  const keyOf = (id: VehicleId) => `${id}:${paintOf(id)}:${wheels}`;
  for (const id of ids) if (cache.has(keyOf(id))) onReady(id, cache.get(keyOf(id))!);
  const missing = ids.filter((id) => !cache.has(keyOf(id)));
  if (missing.length === 0) return true;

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
      if (cancelled()) return false;
      const view = new VehicleView({ ...VEHICLES[id], color: paintColor(VEHICLES[id], paintOf(id)) }, paintOf(id), wheels, 'medium', {});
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
      cache.set(keyOf(id), url);
      if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value!);
      onReady(id, url);
      scene.remove(view.group);
      view.dispose();
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  } finally {
    renderer.dispose();
    renderer.forceContextLoss();
  }
  return true;
}
