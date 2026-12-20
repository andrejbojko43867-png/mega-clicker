// Матрёшка: procedural lathe doll mesh
import * as THREE from 'three';
import { dollTexture } from './textures.js';

export const DOLL_H = 1.06;

// profile: [radius, y] — index/16 = v coordinate of the texture
const PROFILE = [
  [0.001, 0.000], // 0  bottom
  [0.300, 0.000], // 1
  [0.400, 0.030], // 2
  [0.450, 0.120], // 3
  [0.470, 0.260], // 4  hips (widest)
  [0.450, 0.400], // 5
  [0.400, 0.540], // 6
  [0.330, 0.660], // 7
  [0.270, 0.730], // 8  shoulders
  [0.235, 0.780], // 9
  [0.225, 0.820], // 10 neck
  [0.245, 0.860], // 11 head start   -> v .6875 = scarf hem
  [0.250, 0.920], // 12
  [0.225, 0.980], // 13
  [0.160, 1.030], // 14
  [0.080, 1.055], // 15
  [0.001, 1.060], // 16 crown
];

let geoCache = null;
function dollGeometry() {
  if (!geoCache) {
    const pts = PROFILE.map(([x, y]) => new THREE.Vector2(x, y));
    // phiStart = PI  ->  u = 0.5 (canvas centre = face) points to +Z
    geoCache = new THREE.LatheGeometry(pts, 56, Math.PI);
    geoCache.computeVertexNormals();
  }
  return geoCache;
}

let capGeo = null;
function baseCapGeometry() {
  if (!capGeo) capGeo = new THREE.CircleGeometry(0.3, 24);
  return capGeo;
}

/**
 * Create a matryoshka doll group (origin at feet, front = +Z, height ≈ 1.06)
 * opts: { dress, scarf, apron, hair, skin, pattern, scale }
 */
export function createDoll(opts = {}) {
  const o = {
    dress: '#d8352a',
    scarf: '#ffd166',
    apron: '#fff3d6',
    hair: '#4a2c14',
    skin: '#ffe3c8',
    pattern: 'classic',
    ...opts,
  };
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    map: dollTexture(o),
    roughness: 0.62,
    metalness: 0.02,
  });
  const mesh = new THREE.Mesh(dollGeometry(), mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);

  // wooden base cap (bottom is open in the lathe)
  const cap = new THREE.Mesh(
    baseCapGeometry(),
    new THREE.MeshStandardMaterial({ color: '#caa06a', roughness: 0.9 })
  );
  cap.rotation.x = -Math.PI / 2;
  cap.position.y = 0.002;
  cap.receiveShadow = true;
  group.add(cap);

  if (o.scale) group.scale.setScalar(o.scale);
  group.userData.dollMesh = mesh;
  group.userData.dollOpts = o;
  return group;
}

/** Swap paint of an existing doll (keeps mesh/transform). */
export function restyleDoll(group, opts = {}) {
  const o = { ...group.userData.dollOpts, ...opts };
  const mesh = group.userData.dollMesh;
  const old = mesh.material;
  const mat = new THREE.MeshStandardMaterial({
    map: dollTexture(o),
    roughness: 0.62,
    metalness: 0.02,
  });
  mesh.material = mat;
  old.dispose();
  group.userData.dollOpts = o;
}

/** Tiny shelf matryoshka (decor). */
export function createMiniDoll(opts = {}) {
  return createDoll({ scale: 0.16, ...opts });
}
