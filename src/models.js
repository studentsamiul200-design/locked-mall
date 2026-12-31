import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
const cache = new Map();

const WEATHER_TINT = new THREE.Color(0x6e6a60);

function weatherObject(root) {
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.castShadow = false;
    obj.receiveShadow = false;
    if (!obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const cloned = mats.map((m) => {
      const nm = m.clone();
      if (nm.color) {
        nm.color.multiply(WEATHER_TINT);
      }
      if ('roughness' in nm) nm.roughness = Math.min(1, (nm.roughness ?? 0.7) + 0.25);
      if ('metalness' in nm) nm.metalness = Math.max(0, (nm.metalness ?? 0.1) * 0.65);
      return nm;
    });
    obj.material = Array.isArray(obj.material) ? cloned : cloned[0];
  });
}

function makePlaceholder(targetHeight = 1.0, color = 0x55524a) {
  const geo = new THREE.BoxGeometry(targetHeight * 0.7, targetHeight, targetHeight * 0.7);
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0.05 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = targetHeight * 0.5;
  const group = new THREE.Group();
  group.add(mesh);
  return group;
}

export async function preloadModels(names) {
  await Promise.all(
    names.map(async (name) => {
      if (cache.has(name)) return;
      try {
        const gltf = await loader.loadAsync(`./assets/models/${name}.glb`);
        const scene = gltf.scene;
        weatherObject(scene);
        cache.set(name, scene);
      } catch (err) {
        console.warn(`Model failed to load (${name}), using placeholder`, err);
        cache.set(name, null);
      }
    })
  );
}

export function spawnModel(name, targetHeight = 1.0, { x = 0, y = 0, z = 0, rotY = 0, scaleMul = 1 } = {}) {
  const src = cache.get(name);
  let instance;
  if (src) {
    instance = src.clone(true);
    // Compute bbox to auto-scale and seat on floor
    const box = new THREE.Box3().setFromObject(instance);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const h = Math.max(0.05, size.y);
    const s = (targetHeight / h) * scaleMul;
    instance.scale.setScalar(s);

    // Recompute to ground y=0 and center xz
    instance.updateMatrixWorld(true);
    const box2 = new THREE.Box3().setFromObject(instance);
    const center2 = new THREE.Vector3();
    box2.getCenter(center2);
    instance.position.set(x - center2.x, y - box2.min.y, z - center2.z);

    // Wrap so rotation pivots cleanly around (x, y, z)
    const wrapper = new THREE.Group();
    wrapper.position.set(x, y, z);
    instance.position.sub(wrapper.position);
    wrapper.add(instance);
    wrapper.rotation.y = rotY;
    return wrapper;
  }

  const placeholder = makePlaceholder(targetHeight * scaleMul);
  placeholder.position.set(x, y, z);
  placeholder.rotation.y = rotY;
  return placeholder;
}

// Procedural missing props (flashlight, key, padlock, food can, water bottle, battery, charger, mannequin, cobweb)
export function makeKeyMesh() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xe3b952,
    metalness: 0.7,
    roughness: 0.3,
    emissive: 0x3b2a05,
    emissiveIntensity: 0.65,
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.02, 6, 12), mat);
  ring.position.y = 0.08;
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.2, 0.02), mat);
  shaft.position.y = -0.04;
  const tooth1 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.025, 0.02), mat);
  tooth1.position.set(0.035, -0.1, 0);
  const tooth2 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.022, 0.02), mat);
  tooth2.position.set(0.03, -0.05, 0);
  g.add(ring, shaft, tooth1, tooth2);
  g.scale.setScalar(1.25);
  return g;
}

export function makeFoodMesh() {
  const g = new THREE.Group();
  const can = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 0.22, 10),
    new THREE.MeshStandardMaterial({ color: 0xb85234, roughness: 0.65, metalness: 0.25, emissive: 0x260c05, emissiveIntensity: 0.4 })
  );
  can.position.y = 0.11;
  const label = new THREE.Mesh(
    new THREE.CylinderGeometry(0.113, 0.113, 0.11, 10),
    new THREE.MeshStandardMaterial({ color: 0xd9c28a, roughness: 0.85 })
  );
  label.position.y = 0.11;
  g.add(can, label);
  return g;
}

export function makeWaterMesh() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.09, 0.28, 10),
    new THREE.MeshStandardMaterial({
      color: 0x4aa8d8,
      transparent: true,
      opacity: 0.85,
      roughness: 0.2,
      emissive: 0x0b2a3c,
      emissiveIntensity: 0.5,
    })
  );
  body.position.y = 0.14;
  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.045, 0.05, 8),
    new THREE.MeshStandardMaterial({ color: 0x20689a, roughness: 0.5 })
  );
  cap.position.y = 0.3;
  g.add(body, cap);
  return g;
}

export function makeBatteryMesh() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.065, 0.22, 10),
    new THREE.MeshStandardMaterial({ color: 0x3b3d3e, roughness: 0.5, metalness: 0.4, emissive: 0x1a1e08, emissiveIntensity: 0.4 })
  );
  body.position.y = 0.11;
  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.068, 0.08, 10),
    new THREE.MeshStandardMaterial({ color: 0xd4b638, roughness: 0.45, emissive: 0x382f05, emissiveIntensity: 0.5 })
  );
  band.position.y = 0.14;
  g.add(body, band);
  return g;
}

export function makeChargerMesh() {
  const g = new THREE.Group();
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.6, 0.16),
    new THREE.MeshStandardMaterial({ color: 0x3c4142, roughness: 0.6, metalness: 0.45 })
  );
  box.position.y = 1.15;
  const led = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.07, 0.02),
    new THREE.MeshBasicMaterial({ color: 0x38e878 })
  );
  led.position.set(0, 1.32, 0.09);
  led.name = 'charger-led';
  const socket = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.22, 0.03),
    new THREE.MeshStandardMaterial({ color: 0x1b1d1e, roughness: 0.9 })
  );
  socket.position.set(0, 1.07, 0.085);
  g.add(box, led, socket);
  return g;
}

export function makeMannequinMesh() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x8f887a, roughness: 0.65, metalness: 0.05 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.06, 10), mat);
  base.position.y = 0.03;
  const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.85, 8), mat);
  legs.position.y = 0.46;
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.13, 0.58, 8), mat);
  torso.position.y = 1.15;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), mat);
  head.position.y = 1.58;
  g.add(base, legs, torso, head);
  return g;
}

export function makeFlashlightViewModel() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.036, 0.26, 10),
    new THREE.MeshStandardMaterial({ color: 0x26282a, metalness: 0.65, roughness: 0.4 })
  );
  body.rotation.x = Math.PI / 2;
  const head = new THREE.Mesh(
    new THREE.CylinderGeometry(0.048, 0.034, 0.07, 10),
    new THREE.MeshStandardMaterial({ color: 0x3b3e42, metalness: 0.7, roughness: 0.35 })
  );
  head.rotation.x = Math.PI / 2;
  head.position.z = -0.15;
  const lens = new THREE.Mesh(
    new THREE.CircleGeometry(0.042, 10),
    new THREE.MeshBasicMaterial({ color: 0xfff1c4 })
  );
  lens.position.z = -0.186;
  lens.rotation.y = Math.PI;
  lens.name = 'torch-lens';
  g.add(body, head, lens);
  return g;
}
