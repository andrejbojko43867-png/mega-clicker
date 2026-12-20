// Деревня Матрёшкино — world building, colliders, pickups, interactions
import * as THREE from 'three';
import {
  grassTexture, dirtTexture, woodTexture, plankTexture, roofTexture,
  stoneTexture, birchTexture, signTexture, clothTexture,
} from './textures.js';
import { createDoll, createMiniDoll } from './dolls.js';

const DEG = Math.PI / 180;

function box(w, h, d, mat) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function plane(w, h, mat) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.receiveShadow = true;
  return m;
}

/* ============================================================
   buildWorld(scene) — returns world API
   ============================================================ */
export function buildWorld(scene) {
  const colliders = [];  // {x1,z1,x2,z2,top,active?}
  const circles = [];    // {x,z,r,top,active?}
  const interactables = [];
  const pickups = [];
  const updaters = [];
  const doors = [];

  const world = {
    colliders, circles, interactables, pickups,
    bounds: { min: { x: -44, z: -44 }, max: { x: 44, z: 44 } },
    playerSize: 2,
    isWater: () => false,
    update,
    resolveMove(p, nx, nz) { resolveMove(p, nx, nz, world); },
    groundHeightAt(x, z, r, maxTop) { return groundHeightAt(world, x, z, r, maxTop); },
  };

  // ---------- shared materials ----------
  const mat = {
    grass: new THREE.MeshStandardMaterial({ map: grassTexture(), roughness: 1 }),
    dirt: new THREE.MeshStandardMaterial({ map: dirtTexture(), roughness: 1 }),
    wall: new THREE.MeshStandardMaterial({ map: woodTexture('#a4682e', '#7a4a1d'), roughness: 0.9 }),
    wallDark: new THREE.MeshStandardMaterial({ map: woodTexture('#8a5526', '#5f3a15'), roughness: 0.9 }),
    plank: new THREE.MeshStandardMaterial({ map: plankTexture('#b98a4e'), roughness: 0.9 }),
    plankDark: new THREE.MeshStandardMaterial({ map: plankTexture('#8f6a3e'), roughness: 0.9 }),
    roof: new THREE.MeshStandardMaterial({ map: roofTexture(), roughness: 0.85 }),
    stone: new THREE.MeshStandardMaterial({ map: stoneTexture(), roughness: 0.95 }),
    birch: new THREE.MeshStandardMaterial({ map: birchTexture(), roughness: 0.9 }),
    white: new THREE.MeshStandardMaterial({ color: '#f4efe6', roughness: 0.8 }),
    dark: new THREE.MeshStandardMaterial({ color: '#2e2117', roughness: 0.9 }),
    gold: new THREE.MeshStandardMaterial({ color: '#ffb703', roughness: 0.35, metalness: 0.7 }),
    leaf: new THREE.MeshStandardMaterial({ color: '#4f9a43', roughness: 1, flatShading: true }),
    leafDark: new THREE.MeshStandardMaterial({ color: '#3d7f36', roughness: 1, flatShading: true }),
    glass: new THREE.MeshStandardMaterial({
      color: '#cfeaff', emissive: '#ffdf8a', emissiveIntensity: 0.5, roughness: 0.25,
    }),
    water: new THREE.MeshStandardMaterial({
      color: '#2f7fc4', transparent: true, opacity: 0.88, roughness: 0.15, metalness: 0.35,
    }),
    sand: new THREE.MeshStandardMaterial({ color: '#d9c391', roughness: 1 }),
    red: new THREE.MeshStandardMaterial({ color: '#d8352a', roughness: 0.8 }),
    cream: new THREE.MeshStandardMaterial({ color: '#fff3d6', roughness: 0.85 }),
    green: new THREE.MeshStandardMaterial({ color: '#2f7d3a', roughness: 0.9 }),
  };

  /* ---------------- helpers ---------------- */
  function addCollider(x1, z1, x2, z2, top, active) {
    const c = {
      x1: Math.min(x1, x2), z1: Math.min(z1, z2),
      x2: Math.max(x1, x2), z2: Math.max(z1, z2),
      top, active,
    };
    colliders.push(c);
    return c;
  }
  function addCircle(x, z, r, top, active) {
    const c = { x, z, r, top, active };
    circles.push(c);
    return c;
  }

  // rotate local (lx,lz) around house origin by k*90°
  function rotPt(k, lx, lz) {
    switch (k & 3) {
      case 0: return [lx, lz];
      case 1: return [lz, -lx];
      case 2: return [-lx, -lz];
      default: return [-lz, lx];
    }
  }
  function localBox(cx, cz, k, lx1, lz1, lx2, lz2, top, active) {
    const pts = [rotPt(k, lx1, lz1), rotPt(k, lx2, lz1), rotPt(k, lx1, lz2), rotPt(k, lx2, lz2)];
    const xs = pts.map(p => p[0]), zs = pts.map(p => p[1]);
    addCollider(cx + Math.min(...xs), cz + Math.min(...zs), cx + Math.max(...xs), cz + Math.max(...zs), top, active);
  }
  function localPt(cx, cz, k, lx, lz) {
    const [x, z] = rotPt(k, lx, lz);
    return { x: cx + x, z: cz + z };
  }

  /* ================= SKY / LIGHT ================= */
  scene.background = new THREE.Color('#a8d4f5');
  scene.fog = new THREE.Fog('#cfe8f7', 70, 175);

  const hemi = new THREE.HemisphereLight('#cfe8ff', '#7fae5a', 0.85);
  scene.add(hemi);
  const amb = new THREE.AmbientLight('#ffffff', 0.25);
  scene.add(amb);
  const sun = new THREE.DirectionalLight('#fff2d0', 1.75);
  sun.position.set(42, 62, 28);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -58;
  sun.shadow.camera.right = 58;
  sun.shadow.camera.top = 58;
  sun.shadow.camera.bottom = -58;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 180;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);
  scene.add(sun.target);

  // sun disc
  const sunTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,240,1)');
    gr.addColorStop(0.4, 'rgba(255,240,180,0.9)');
    gr.addColorStop(1, 'rgba(255,230,150,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTex, fog: false, depthWrite: false }));
  sunSprite.position.set(190, 270, 125);
  sunSprite.scale.set(90, 90, 1);
  scene.add(sunSprite);

  // clouds
  const cloudMat = new THREE.MeshBasicMaterial({ color: '#ffffff', fog: true });
  const clouds = [];
  for (let i = 0; i < 8; i++) {
    const g = new THREE.Group();
    const n = 3 + (i % 3);
    for (let j = 0; j < n; j++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(4 + Math.random() * 4, 10, 8), cloudMat);
      s.position.set(j * 6 - n * 3 + Math.random() * 3, Math.random() * 2, Math.random() * 4 - 2);
      s.scale.y = 0.55;
      g.add(s);
    }
    g.position.set(-130 + Math.random() * 260, 42 + Math.random() * 16, -120 + Math.random() * 240);
    scene.add(g);
    clouds.push(g);
  }

  // distant hills
  const hillMat = new THREE.MeshStandardMaterial({ color: '#5f8f5a', roughness: 1, flatShading: true });
  const hillMat2 = new THREE.MeshStandardMaterial({ color: '#4a7a6a', roughness: 1, flatShading: true });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.3;
    const d = 115 + Math.random() * 35;
    const r = 26 + Math.random() * 26;
    const h = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), i % 2 ? hillMat : hillMat2);
    h.position.set(Math.cos(a) * d, -r * 0.45, Math.sin(a) * d);
    h.scale.y = 0.7 + Math.random() * 0.5;
    scene.add(h);
  }
  // far forest ring
  const treeFarMat = new THREE.MeshStandardMaterial({ color: '#3f7a46', roughness: 1, flatShading: true });
  const farGeo = new THREE.ConeGeometry(4, 12, 6);
  const farTrees = new THREE.InstancedMesh(farGeo, treeFarMat, 70);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 70; i++) {
    const a = Math.random() * Math.PI * 2;
    const d = 62 + Math.random() * 45;
    const s = 0.7 + Math.random() * 1.4;
    m4.makeScale(s, s, s);
    m4.setPosition(Math.cos(a) * d, 5.5 * s, Math.sin(a) * d);
    farTrees.setMatrixAt(i, m4);
  }
  farTrees.instanceMatrix.needsUpdate = true;
  scene.add(farTrees);

  /* ================= GROUND / PATHS ================= */
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), mat.grass);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  function makePath(ax, az, bx, bz, w) {
    const dx = bx - ax, dz = bz - az;
    const len = Math.hypot(dx, dz);
    const p = plane(w, len + 0.6, mat.dirt);
    p.rotation.x = -Math.PI / 2;
    p.rotation.z = -Math.atan2(dx, dz);
    p.position.set((ax + bx) / 2, 0.03, (az + bz) / 2);
    scene.add(p);
  }
  // plaza
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(7.5, 40), mat.dirt);
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.y = 0.03;
  plaza.receiveShadow = true;
  scene.add(plaza);
  makePath(0, 44, 0, -9, 4.4);        // main street from the gate
  makePath(-1, -2, -13.5, -14, 3);    // to Бабушка
  makePath(1, -2, 12.5, -12, 3);      // to Федот
  makePath(-3, 3, -14, 10, 3);        // to Семён
  makePath(3, 3, 13, 12, 3);          // to Рита
  makePath(-4, -1, -24, -2.5, 2.6);   // to pond
  makePath(6, -6, 23, -23.5, 2.6);    // to cave

  /* ================= FENCE ================= */
  function fenceRun(x1, z1, x2, z2) {
    // posts + rails between two points (axis aligned)
    const horiz = Math.abs(x2 - x1) > Math.abs(z2 - z1);
    const len = horiz ? Math.abs(x2 - x1) : Math.abs(z2 - z1);
    const n = Math.max(2, Math.round(len / 2.5));
    const postGeo = new THREE.BoxGeometry(0.14, 1.5, 0.14);
    const posts = new THREE.InstancedMesh(postGeo, mat.wallDark, n + 1);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t;
      m4.identity();
      m4.setPosition(x, 0.75, z);
      posts.setMatrixAt(i, m4);
    }
    posts.instanceMatrix.needsUpdate = true;
    posts.castShadow = true;
    scene.add(posts);
    for (const y of [0.55, 1.15]) {
      const rail = horiz
        ? box(len, 0.1, 0.07, mat.wallDark)
        : box(0.07, 0.1, len, mat.wallDark);
      rail.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
      scene.add(rail);
    }
    const t = 0.18;
    if (horiz) addCollider(Math.min(x1, x2) - t, Math.min(z1, z2) - t, Math.max(x1, x2) + t, Math.max(z1, z2) + t, 1.5);
    else addCollider(Math.min(x1, x2) - t, Math.min(z1, z2) - t, Math.max(x1, x2) + t, Math.max(z1, z2) + t, 1.5);
  }
  // inner fence with gate (south gap x -4..4)
  fenceRun(-40, -40, 40, -40);
  fenceRun(-40, -40, -40, 40);
  fenceRun(40, -40, 40, 40);
  fenceRun(-40, 40, -4, 40);
  fenceRun(4, 40, 40, 40);
  // entry corridor outer fence
  fenceRun(-44, 44, 44, 44);
  fenceRun(-44, 40, -44, 44);
  fenceRun(44, 40, 44, 44);
  // gate posts
  for (const gx of [-4, 4]) {
    const p = box(0.3, 2.1, 0.3, mat.wallDark);
    p.position.set(gx, 1.05, 40);
    scene.add(p);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), mat.gold);
    cap.position.set(gx, 2.2, 40);
    cap.castShadow = true;
    scene.add(cap);
    addCircle(gx, 40, 0.3, 2.1);
  }

  /* ================= SIGN at the gate ================= */
  function makeSign(x, z, ry, title, sub, withPosts = true) {
    const g = new THREE.Group();
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 1.25, 0.1),
      new THREE.MeshStandardMaterial({ map: signTexture(title, sub), roughness: 0.85 })
    );
    board.castShadow = true;
    board.position.y = 1.75;
    g.add(board);
    if (withPosts) {
      for (const sx of [-1.1, 1.1]) {
        const post = box(0.16, 2.4, 0.16, mat.wallDark);
        post.position.set(sx, 1.2, 0);
        g.add(post);
        addCircle(x + sx * Math.cos(ry), z - sx * Math.sin(ry), 0.18, 2.4);
      }
    }
    g.position.set(x, 0, z);
    g.rotation.y = ry;
    scene.add(g);
    return g;
  }
  makeSign(-6.5, 38.5, 0.25, 'МАТРЁШКИНО', 'село матрёшек');
  const gateSign = scene.children[scene.children.length - 1];
  interactables.push({
    kind: 'sign', x: -6.5, y: 1.6, z: 38.5, radius: 2.6,
    title: 'Добро пожаловать в Матрёшкино!',
    text: 'Здесь живут матрёшки разных размеров. Помогай жителям, ищи потерянных малышек, разделяйся (G) и собирай панно обратно (F). А ещё… говорят, в горе за кузницей есть тайный погреб — пролезет только самая крошечная матрёшка.',
  });

  /* ================= HOUSES ================= */
  function buildHouse(opt) {
    const { x, z, facing, doorColor = '#7a4a1d', name, light = true } = opt;
    const k = { S: 0, E: 1, N: 2, W: 3 }[facing];
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = k * Math.PI / 2;
    scene.add(g);

    const W = 6, D = 5, H = 2.6, T = 0.3, DW = 1.4, DH = 2.1;

    // walls
    const walls = [
      [W, H, T, 0, H / 2, -D / 2 + T / 2],                 // back
      [(W - DW) / 2, H, T, -(W + DW) / 4, H / 2, D / 2 - T / 2], // front left
      [(W - DW) / 2, H, T, (W + DW) / 4, H / 2, D / 2 - T / 2],  // front right
      [DW, H - DH, T, 0, DH + (H - DH) / 2, D / 2 - T / 2],       // lintel
      [T, H, D, -W / 2 + T / 2, H / 2, 0],                 // left
      [T, H, D, W / 2 - T / 2, H / 2, 0],                  // right
    ];
    for (const [bw, bh, bd, bx, by, bz] of walls) {
      const m = box(bw, bh, bd, mat.wall);
      m.position.set(bx, by, bz);
      g.add(m);
    }
    // colliders (local -> world)
    localBox(x, z, k, -W / 2, -D / 2, W / 2, -D / 2 + T, H);            // back
    localBox(x, z, k, -W / 2, D / 2 - T, -DW / 2, D / 2, H);            // front L
    localBox(x, z, k, DW / 2, D / 2 - T, W / 2, D / 2, H);              // front R
    localBox(x, z, k, -W / 2, -D / 2, -W / 2 + T, D / 2, H);            // left
    localBox(x, z, k, W / 2 - T, -D / 2, W / 2, D / 2, H);              // right

    // gables (DoubleSide: видны и изнутри, и снаружи)
    const shape = new THREE.Shape();
    shape.moveTo(-D / 2, H);
    shape.lineTo(D / 2, H);
    shape.lineTo(0, H + 1.8);
    shape.closePath();
    const gableGeo = new THREE.ShapeGeometry(shape);
    if (!mat.wallDouble) {
      mat.wallDouble = new THREE.MeshStandardMaterial({
        map: mat.wall.map, roughness: 0.9, side: THREE.DoubleSide,
      });
    }
    for (const sx of [-1, 1]) {
      const gm = new THREE.Mesh(gableGeo, mat.wallDouble);
      gm.rotation.y = sx * Math.PI / 2;
      gm.position.set(sx * W / 2, 0, 0);
      gm.castShadow = true;
      gm.receiveShadow = true;
      g.add(gm);
    }
    // roof slopes
    const ov = 0.45, roofH = 1.8;
    const halfD = D / 2 + ov;
    const slopeLen = Math.hypot(halfD, roofH);
    const ang = Math.atan2(roofH, halfD);
    for (const sz of [1, -1]) {
      const s = box(W + ov * 2, 0.14, slopeLen, mat.roof);
      s.rotation.x = sz * ang;
      s.position.set(0, H + roofH / 2, sz * halfD / 2);
      g.add(s);
    }

    // floor
    const fl = plane(W - T * 2, D - T * 2, mat.plank);
    fl.rotation.x = -Math.PI / 2;
    fl.position.y = 0.05;
    g.add(fl);

    // windows
    function windowAt(lx, lz, ry) {
      const wg = new THREE.Group();
      const frame = box(1.0, 1.0, 0.1, mat.white);
      wg.add(frame);
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.8), mat.glass);
      glass.position.z = 0.06;
      wg.add(glass);
      const barV = box(0.07, 0.84, 0.03, mat.white); barV.position.z = 0.07; wg.add(barV);
      const barH = box(0.84, 0.07, 0.03, mat.white); barH.position.z = 0.07; wg.add(barH);
      // flower box
      const fb = box(1.0, 0.16, 0.2, mat.plankDark);
      fb.position.set(0, -0.58, 0.08);
      wg.add(fb);
      for (let i = -1; i <= 1; i++) {
        const f = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), i === 0 ? mat.red : mat.cream);
        f.position.set(i * 0.28, -0.47, 0.1);
        wg.add(f);
      }
      wg.position.set(lx, 1.55, lz);
      wg.rotation.y = ry;
      g.add(wg);
    }
    windowAt(-W / 2 - 0.02, -1.1, -Math.PI / 2);
    windowAt(-W / 2 - 0.02, 1.1, -Math.PI / 2);
    windowAt(W / 2 + 0.02, -1.1, Math.PI / 2);
    windowAt(W / 2 + 0.02, 1.1, Math.PI / 2);
    windowAt(-1.9, -D / 2 - 0.02, Math.PI);
    windowAt(1.9, -D / 2 - 0.02, Math.PI);
    windowAt(-1.9, D / 2 + 0.02, 0);
    windowAt(1.9, D / 2 + 0.02, 0);

    // door
    const doorHinge = new THREE.Group();
    doorHinge.position.set(-DW / 2, 0, D / 2 + 0.03);
    const panel = box(DW - 0.06, DH - 0.04, 0.09,
      new THREE.MeshStandardMaterial({ color: doorColor, roughness: 0.8 }));
    panel.position.set((DW - 0.06) / 2, (DH - 0.04) / 2, 0);
    doorHinge.add(panel);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), mat.gold);
    knob.position.set(DW - 0.16, 1.0, 0.07);
    doorHinge.add(knob);
    g.add(doorHinge);

    const door = { open: true, angle: -2.1, target: -2.1, hinge: doorHinge };
    const dpt = localPt(x, z, k, 0, D / 2);
    const doorCol = localBoxActive(x, z, k, -DW / 2, D / 2 - T, DW / 2, D / 2, H, () => !door.open);
    doors.push(door);
    interactables.push({
      kind: 'door', x: dpt.x, y: 1, z: dpt.z, radius: 2.4, door, name,
    });

    // interior props
    // stove
    const stove = box(1.0, 1.5, 0.9, mat.white);
    stove.position.set(-1.7, 0.75, -1.4);
    g.add(stove);
    const stoveTop = box(1.06, 0.08, 0.96, mat.dark);
    stoveTop.position.set(-1.7, 1.54, -1.4);
    g.add(stoveTop);
    const oven = box(0.4, 0.34, 0.06, mat.dark);
    oven.position.set(-1.7, 0.9, -0.93);
    g.add(oven);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.7, 10), mat.dark);
    pipe.position.set(-1.7, 2.9, -1.4);
    pipe.castShadow = true;
    g.add(pipe);
    localBox(x, z, k, -2.3, -1.95, -1.15, -0.85, 1.6); // stove collider

    // table
    const table = new THREE.Group();
    const top = box(1.5, 0.08, 0.9, mat.plank); top.position.y = 0.72; table.add(top);
    for (const [lx, lz] of [[-0.65, -0.35], [0.65, -0.35], [-0.65, 0.35], [0.65, 0.35]]) {
      const leg = box(0.08, 0.72, 0.08, mat.plankDark);
      leg.position.set(lx, 0.36, lz);
      table.add(leg);
    }
    table.position.set(1.2, 0, 0.5);
    g.add(table);
    localBox(x, z, k, 0.4, 0.0, 2.0, 1.0, 0.8);

    // bench
    const bench = box(1.5, 0.42, 0.4, mat.plankDark);
    bench.position.set(1.0, 0.21, -1.7);
    g.add(bench);
    localBox(x, z, k, 0.2, -1.95, 1.8, -1.45, 0.5);

    // shelf with mini matryoshkas
    const shelf = box(1.3, 0.06, 0.3, mat.plankDark);
    shelf.position.set(1.4, 1.7, -2.3);
    g.add(shelf);
    const miniCols = [
      { dress: '#d8352a', scarf: '#ffd166' },
      { dress: '#2a5db0', scarf: '#fff3d6' },
      { dress: '#2f8f4e', scarf: '#ffd166' },
    ];
    miniCols.forEach((c, i) => {
      const d = createMiniDoll({ ...c, pattern: i === 1 ? 'dots' : 'classic' });
      d.position.set(1.0 + i * 0.4, 1.73, -2.3);
      g.add(d);
    });

    // rug
    const rug = new THREE.Mesh(new THREE.CircleGeometry(1.0, 24),
      new THREE.MeshStandardMaterial({ map: clothTexture(), roughness: 1 }));
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0.3, 0.06, 0.6);
    rug.receiveShadow = true;
    g.add(rug);

    if (light) {
      const pl = new THREE.PointLight('#ffd9a0', 6, 9, 1.6);
      pl.position.set(0, 2.1, 0);
      g.add(pl);
    }
    return { group: g, door };
  }

  function localBoxActive(cx, cz, k, lx1, lz1, lx2, lz2, top, active) {
    const pts = [rotPt(k, lx1, lz1), rotPt(k, lx2, lz1), rotPt(k, lx1, lz2), rotPt(k, lx2, lz2)];
    const xs = pts.map(p => p[0]), zs = pts.map(p => p[1]);
    return addCollider(cx + Math.min(...xs), cz + Math.min(...zs), cx + Math.max(...xs), cz + Math.max(...zs), top, active);
  }

  buildHouse({ x: -16, z: -14, facing: 'E', doorColor: '#8a4a6a', name: 'Изба Бабушки' });
  buildHouse({ x: 16, z: -12, facing: 'W', doorColor: '#5a3a1a', name: 'Кузня Федота' });
  buildHouse({ x: -17, z: 10, facing: 'E', doorColor: '#3a6a3a', name: 'Лавка Семёна' });
  buildHouse({ x: 17, z: 12, facing: 'W', doorColor: '#2a5db0', name: 'Изба Риты' });
  buildHouse({ x: 8, z: 17, facing: 'S', doorColor: '#a9241b', name: 'Почта' });
  makePath(1, 15, 7.6, 19.6, 2.4);    // ветка к почте

  /* ================= WELL ================= */
  {
    const g = new THREE.Group();
    g.position.set(5.5, 3.5, 0);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.25, 0.95, 16), mat.stone);
    base.position.y = 0.475;
    base.castShadow = base.receiveShadow = true;
    g.add(base);
    for (const sx of [-1, 1]) {
      const p = box(0.14, 2.1, 0.14, mat.wallDark);
      p.position.set(sx, 2.0, 0);
      g.add(p);
    }
    const beam = box(2.3, 0.12, 0.12, mat.wallDark);
    beam.position.y = 3.0;
    g.add(beam);
    for (const sz of [1, -1]) {
      const s = box(2.8, 0.1, 1.5, mat.roof);
      s.rotation.x = sz * 0.7;
      s.position.set(0, 3.55, sz * 0.55);
      g.add(s);
    }
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.8, 6), mat.dark);
    rope.position.y = 2.55;
    g.add(rope);
    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.24, 10), mat.plankDark);
    bucket.position.y = 2.05;
    bucket.castShadow = true;
    g.add(bucket);
    scene.add(g);
    addCircle(5.5, 3.5, 1.3, 1.0);
    interactables.push({
      kind: 'sign', x: 5.5, y: 1.4, z: 3.5, radius: 2.4,
      title: 'Колодец',
      text: 'Вода здесь ледяная, а на дне — монеты. Но нырять в колодец матрёшкам не положено: деревня решила, что туда письма кидают только почтальоны.',
    });
  }

  /* ================= GIANT MATRYOSHKA ================= */
  {
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.35, 0.55, 24), mat.stone);
    ped.position.set(0, 0.275, -10);
    ped.castShadow = ped.receiveShadow = true;
    scene.add(ped);
    addCircle(0, -10, 2.35, 0.55);
    const giant = createDoll({ dress: '#d8352a', scarf: '#ffd166', pattern: 'classic' });
    giant.scale.setScalar(6.5);
    giant.position.set(0, 0.55, -10);
    scene.add(giant);
    updaters.push((dt, t) => {
      giant.rotation.y = Math.sin(t * 0.18) * 0.35;
    });
    const plaque = makeSign(3.4, -8.6, -0.5, 'МАТУШКА', 'покровительница деревни', false);
    interactables.push({
      kind: 'sign', x: 3.4, y: 1.4, z: -8.6, radius: 2.6,
      title: 'Матушка-матрёшка',
      text: 'Первая кукла, из которой выросла вся деревня. Говорят, если обойти её три раза и поклониться — узор на переднике станет счастливым. (Ну, или просто позовут в гости на пироги.)',
    });
  }

  /* ================= POND ================= */
  const POND = { x: -26, z: -3, r: 6 };
  {
    const water = new THREE.Mesh(new THREE.CircleGeometry(POND.r, 40), mat.water);
    water.rotation.x = -Math.PI / 2;
    water.position.set(POND.x, 0.05, POND.z);
    scene.add(water);
    const shore = new THREE.Mesh(new THREE.RingGeometry(POND.r, POND.r + 1.0, 40), mat.sand);
    shore.rotation.x = -Math.PI / 2;
    shore.position.set(POND.x, 0.035, POND.z);
    shore.receiveShadow = true;
    scene.add(shore);
    // reeds
    const reedGeo = new THREE.ConeGeometry(0.06, 1.2, 5);
    const reeds = new THREE.InstancedMesh(reedGeo, mat.green, 26);
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2;
      const rr = POND.r + 0.5 + Math.random() * 0.7;
      const s = 0.7 + Math.random() * 0.9;
      m4.makeRotationY(Math.random() * 3);
      m4.scale(new THREE.Vector3(s, s, s));
      m4.setPosition(POND.x + Math.cos(a) * rr, 0.55 * s, POND.z + Math.sin(a) * rr);
      reeds.setMatrixAt(i, m4);
    }
    reeds.instanceMatrix.needsUpdate = true;
    scene.add(reeds);
    // lily pads
    for (let i = 0; i < 5; i++) {
      const pad = new THREE.Mesh(new THREE.CircleGeometry(0.4 + Math.random() * 0.3, 12),
        new THREE.MeshStandardMaterial({ color: '#3d8f4a', roughness: 0.9 }));
      pad.rotation.x = -Math.PI / 2;
      const a = Math.random() * Math.PI * 2, rr = Math.random() * (POND.r - 1.4);
      pad.position.set(POND.x + Math.cos(a) * rr, 0.07, POND.z + Math.sin(a) * rr);
      scene.add(pad);
    }
    updaters.push((dt, t) => {
      water.position.y = 0.05 + Math.sin(t * 1.4) * 0.012;
    });
  }
  world.isWater = (x, z) => Math.hypot(x - POND.x, z - POND.z) < POND.r - 0.3;

  /* ================= TREES ================= */
  function birch(x, z, s = 1) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.15 * s, 0.2 * s, 3.4 * s, 8), mat.birch);
    trunk.position.y = 1.7 * s;
    trunk.castShadow = true;
    g.add(trunk);
    const blobs = [
      [0, 3.9, 0, 1.35], [0.7, 3.4, 0.3, 0.95], [-0.65, 3.5, -0.25, 0.9], [0.1, 4.6, -0.4, 0.85],
    ];
    for (const [bx, by, bz, br] of blobs) {
      const b = new THREE.Mesh(new THREE.IcosahedronGeometry(br * s, 0), Math.random() < 0.5 ? mat.leaf : mat.leafDark);
      b.position.set(bx * s, by * s, bz * s);
      b.rotation.set(Math.random() * 3, Math.random() * 3, 0);
      b.castShadow = true;
      g.add(b);
    }
    g.position.set(x, 0, z);
    scene.add(g);
    addCircle(x, z, 0.34 * s, 3.4);
    return g;
  }
  const treeSpots = [
    [-34, -30], [-30, -35], [-37, -22], [-24, -37], [-38, -10], [-34, 2], [-37, 16],
    [-31, 27], [-23, 33], [-15, 36], [-18, -36], [-8, -34], [12, -36], [22, -34],
    [34, -31], [37, -18], [36, -6], [37, 8], [35, 20], [31, 29], [22, 35], [12, 37],
    [-9, -24], [9, -23], [-26, 19], [26, -3], [-33, 33], [36, 33],
  ];
  for (const [tx, tz] of treeSpots) birch(tx, tz, 0.85 + Math.random() * 0.5);

  /* ================= CRATES / BARRELS ================= */
  function crate(x, z, s = 0.8, ry = 0) {
    const c = box(s, s, s, mat.plankDark);
    c.position.set(x, s / 2, z);
    c.rotation.y = ry;
    scene.add(c);
    addCollider(x - s / 2, z - s / 2, x + s / 2, z + s / 2, s);
    return c;
  }
  crate(14, -9, 0.7);
  crate(15, -9.6, 0.8, 0.4);
  crate(-14.6, 13.4, 0.75, 0.2);
  crate(23.5, -20.5, 0.8, -0.3);
  function barrel(x, z) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 1.0, 12), mat.wallDark);
    b.position.set(x, 0.5, z);
    b.castShadow = b.receiveShadow = true;
    scene.add(b);
    for (const y of [0.2, 0.8]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.03, 6, 16), mat.dark);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(x, y, z);
      scene.add(ring);
    }
    addCircle(x, z, 0.5, 1.0);
  }
  barrel(-15.4, 12.4);
  barrel(-14.8, 11.4);
  barrel(14.6, -13.4);

  /* ================= CAVE (погреб в горе) ================= */
  const CAVE = { x: 24, z: -24, gap1: -24.21, gap2: -23.79 };
  {
    // room walls (stone) — x 24..30, z -27..-21
    const wallH = 2.6, ceilY = 2.6;
    const wallDefs = [
      [24, -27.4, 30, -27.0],           // north
      [24, -21.4, 30, -21.0],           // south
      [29.6, -27.4, 30.0, -21.0],       // east
      [23.6, -27.4, 24.0, CAVE.gap1],   // west-north (gap2 side handled below)
      [23.6, CAVE.gap2, 24.0, -21.0],   // west-south
    ];
    for (const [x1, z1, x2, z2] of wallDefs) {
      const w = box(x2 - x1, wallH, z2 - z1, mat.stone);
      w.position.set((x1 + x2) / 2, wallH / 2, (z1 + z2) / 2);
      scene.add(w);
      addCollider(x1, z1, x2, z2, wallH);
    }
    // visual lintel above the hole (no collider)
    const lint = box(0.4, wallH - 0.75, CAVE.gap2 - CAVE.gap1, mat.stone);
    lint.position.set(23.8, 0.75 + (wallH - 0.75) / 2, (CAVE.gap1 + CAVE.gap2) / 2);
    scene.add(lint);
    // ceiling
    const ceil = box(6, 0.4, 6, mat.stone);
    ceil.position.set(27, ceilY + 0.2, -24);
    scene.add(ceil);
    // floor
    const cf = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), mat.plank);
    cf.rotation.x = -Math.PI / 2;
    cf.position.set(27, 0.06, -24);
    cf.receiveShadow = true;
    scene.add(cf);
    // conditional blocker: only крошечная passes
    addCollider(23.6, CAVE.gap1, 24.0, CAVE.gap2, 0.75, () => world.playerSize > 0);

    // exterior stones around the hole
    const flankN = box(0.8, 1.5, 1.1, mat.stone);
    flankN.position.set(23.6, 0.75, -24.85);
    scene.add(flankN);
    addCollider(23.2, -25.4, 24.0, -24.3, 1.5);
    const flankS = box(0.8, 1.5, 1.1, mat.stone);
    flankS.position.set(23.6, 0.75, -23.15);
    scene.add(flankS);
    addCollider(23.2, -23.7, 24.0, -22.6, 1.5);
    const arch = box(0.8, 0.75, 0.6, mat.stone);
    arch.position.set(23.6, 1.12, -24);
    scene.add(arch);

    // hill mound (spheres placed so they never poke into the room)
    const moundMat = new THREE.MeshStandardMaterial({ color: '#63a34e', roughness: 1, flatShading: true });
    const moundDefs = [
      [27, 10, -24, 7],
      [27, 2, -34.5, 7],
      [37, 2, -24, 7],
      [27, 1.5, -15, 6],
      [34, 4, -33, 6],
      [34, 4, -15, 6],
    ];
    for (const [mx, my, mz, mr] of moundDefs) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(mr, 14, 10), moundMat);
      s.position.set(mx, my, mz);
      s.castShadow = s.receiveShadow = true;
      scene.add(s);
    }
    // stones on the mound
    for (let i = 0; i < 7; i++) {
      const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.3 + Math.random() * 0.5, 0), mat.stone);
      st.position.set(24.5 + Math.random() * 6, 0.2, -30 - Math.random() * 4);
      st.rotation.set(Math.random() * 3, Math.random() * 3, 0);
      st.castShadow = true;
      scene.add(st);
    }

    // sign by the hole
    makeSign(21.6, -26.4, -0.7, 'НОРА', 'только для самых маленьких');
    interactables.push({
      kind: 'sign', x: 21.6, y: 1.5, z: -26.4, radius: 2.8,
      title: 'Табличка у норы',
      text: '«Только для самых маленьких!» — Если не влезаешь — разделись (G) и стань крошечной. Внутри погреба говорят лежит сундук с узором «Секрет».',
    });

    // chest
    const chest = new THREE.Group();
    const cbase = box(0.95, 0.5, 0.62, mat.plankDark);
    cbase.position.y = 0.25;
    chest.add(cbase);
    const lid = new THREE.Group();
    const lidMesh = box(0.95, 0.18, 0.62, mat.plank);
    lidMesh.position.set(0, 0.09, 0.31);
    lid.add(lidMesh);
    lid.position.set(0, 0.5, -0.31);
    chest.add(lid);
    const band = box(0.99, 0.1, 0.66, mat.gold);
    band.position.y = 0.42;
    chest.add(band);
    chest.position.set(28.6, 0.06, -24);
    chest.rotation.y = -0.3;
    scene.add(chest);
    addCollider(28.1, -24.4, 29.1, -23.6, 0.6);
    const chestState = { opened: false, lid, target: 0 };
    doors.push({ chestAnim: chestState }); // reuse door anim channel
    interactables.push({
      kind: 'chest', x: 28.6, y: 0.6, z: -24, radius: 1.6, state: chestState,
    });

    // lantern light
    const lantern = new THREE.PointLight('#ffca7a', 7, 9, 1.6);
    lantern.position.set(27, 2.2, -24);
    scene.add(lantern);
    const lampMesh = box(0.2, 0.28, 0.2, new THREE.MeshStandardMaterial({
      color: '#ffd98a', emissive: '#ffb703', emissiveIntensity: 1.4, roughness: 0.4,
    }));
    lampMesh.position.set(27, 2.3, -24);
    scene.add(lampMesh);
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.5, 5), mat.dark);
    chain.position.set(27, 2.7, -24);
    scene.add(chain);
  }

  /* ================= GRASS TUFTS & WILD FLOWERS ================= */
  {
    const tuftGeo = new THREE.ConeGeometry(0.06, 0.4, 4);
    const tuftMat = new THREE.MeshStandardMaterial({ color: '#5fa83f', roughness: 1 });
    const tufts = new THREE.InstancedMesh(tuftGeo, tuftMat, 420);
    let placed = 0;
    for (let i = 0; i < 420; i++) {
      const x = -39 + Math.random() * 78;
      const z = -39 + Math.random() * 78;
      if (Math.abs(x) < 2.8 && z > -10 && z < 44) continue;      // main street
      if (Math.hypot(x - POND.x, z - POND.z) < POND.r + 1.4) continue;
      const s = 0.6 + Math.random() * 1.1;
      m4.makeRotationY(Math.random() * 3);
      m4.scale(new THREE.Vector3(s, s, s));
      m4.setPosition(x, 0.2 * s, z);
      tufts.setMatrixAt(placed++, m4);
    }
    tufts.count = placed;
    tufts.instanceMatrix.needsUpdate = true;
    scene.add(tufts);

    const dotGeo = new THREE.SphereGeometry(0.07, 6, 5);
    const dotMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 });
    const dots = new THREE.InstancedMesh(dotGeo, dotMat, 240);
    const palette = [new THREE.Color('#ffffff'), new THREE.Color('#ffd166'), new THREE.Color('#ff8fb1'), new THREE.Color('#c9a0ff')];
    for (let i = 0; i < 240; i++) {
      const x = -38 + Math.random() * 76;
      const z = -38 + Math.random() * 76;
      if (Math.abs(x) < 2.8 && z > -10 && z < 44) { i--; continue; }
      if (Math.hypot(x - POND.x, z - POND.z) < POND.r + 1.2) { i--; continue; }
      const s = 0.7 + Math.random() * 0.9;
      m4.makeScale(s, s, s);
      m4.setPosition(x, 0.16 * s, z);
      dots.setMatrixAt(i, m4);
      dots.setColorAt(i, palette[i % palette.length]);
    }
    dots.instanceMatrix.needsUpdate = true;
    if (dots.instanceColor) dots.instanceColor.needsUpdate = true;
    scene.add(dots);
  }

  /* ================= PICKUPS ================= */
  function addPickup(type, x, y, z, extra = {}) {
    let mesh;
    if (type === 'coin') {
      mesh = new THREE.Group();
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.045, 16), mat.gold);
      c.rotation.x = Math.PI / 2;
      c.castShadow = true;
      mesh.add(c);
      const glow = new THREE.Mesh(new THREE.CircleGeometry(0.3, 16),
        new THREE.MeshBasicMaterial({ color: '#ffe9a0', transparent: true, opacity: 0.3, depthWrite: false }));
      glow.position.z = -0.02;
      mesh.add(glow);
    } else if (type === 'doll') {
      mesh = createDoll({
        dress: extra.dress || '#e85d9c', scarf: extra.scarf || '#fff3d6',
        pattern: 'classic', scale: 0.42,
      });
    } else if (type === 'mushroom') {
      mesh = new THREE.Group();
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.3, 8), mat.cream);
      stem.position.y = 0.15;
      stem.castShadow = true;
      mesh.add(stem);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat.red);
      cap.position.y = 0.3;
      cap.castShadow = true;
      mesh.add(cap);
      for (let i = 0; i < 5; i++) {
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 5), mat.cream);
        const a = Math.random() * Math.PI * 2, rr = Math.random() * 0.14;
        dot.position.set(Math.cos(a) * rr, 0.3 + 0.14 - rr * 0.5, Math.sin(a) * rr);
        mesh.add(dot);
      }
    } else if (type === 'flower') {
      mesh = new THREE.Group();
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.4, 6), mat.green);
      stem.position.y = 0.2;
      mesh.add(stem);
      const petalCol = extra.color || '#ff8fb1';
      const petalMat = new THREE.MeshStandardMaterial({ color: petalCol, roughness: 0.8 });
      for (let i = 0; i < 6; i++) {
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), petalMat);
        const a = (i / 6) * Math.PI * 2;
        p.position.set(Math.cos(a) * 0.11, 0.44, Math.sin(a) * 0.11);
        p.scale.set(1, 0.5, 0.7);
        p.castShadow = true;
        mesh.add(p);
      }
      const center = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), mat.gold);
      center.position.y = 0.45;
      mesh.add(center);
    } else if (type === 'berry') {
      mesh = new THREE.Group();
      const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 0), mat.leafDark);
      bush.position.y = 0.42;
      bush.scale.y = 0.8;
      bush.castShadow = true;
      mesh.add(bush);
      for (let i = 0; i < 7; i++) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.08, 7, 6),
          new THREE.MeshStandardMaterial({ color: '#e0452a', roughness: 0.6 }));
        const a = Math.random() * Math.PI * 2, rr = 0.28 + Math.random() * 0.16;
        b.position.set(Math.cos(a) * rr, 0.5 + Math.random() * 0.3, Math.sin(a) * rr);
        mesh.add(b);
      }
    }
    mesh.position.set(x, y, z);
    scene.add(mesh);
    const p = {
      type, x, y, z, mesh, taken: false, respawnAt: 0,
      phase: Math.random() * Math.PI * 2, ...extra,
    };
    pickups.push(p);
    return p;
  }

  // — 5 потерянных матрёшек
  addPickup('doll', 7.2, 0, 4.6, { dress: '#ff8fb1', scarf: '#fff3d6', quest: 'dolls' });
  addPickup('doll', -23.5, 0, 4.4, { dress: '#2a5db0', scarf: '#ffd166', quest: 'dolls' });
  addPickup('doll', 14, 0.7, -9, { dress: '#7b3fbf', scarf: '#fff3d6', quest: 'dolls' }); // на ящике
  addPickup('doll', -8.5, 0, 15.5, { dress: '#2f8f4e', scarf: '#ffd166', quest: 'dolls' });
  addPickup('doll', 25.6, 0.06, -25.6, { dress: '#e07f1a', scarf: '#fff3d6', quest: 'dolls' }); // в погребе
  // — мухоморы
  const shrooms = [
    [-6, -30], [-13, -33], [10, -34], [-30, -15], [24, 6], [-2, -36], [30, 14],
  ];
  for (const [sx, sz] of shrooms) addPickup('mushroom', sx, 0, sz, { quest: 'mush' });
  // — цветы
  const flowers = [
    [4, 28, '#ff8fb1'], [9, 31, '#ffd166'], [14, 27, '#c9a0ff'],
    [-4, 30, '#ff8fb1'], [-9, 33, '#fff'], [19, 31, '#ffd166'],
  ];
  for (const [fx, fz, fc] of flowers) addPickup('flower', fx, 0, fz, { color: fc, quest: 'flow' });
  // — монеты
  const coins = [
    [2, 12], [-3, 21], [6.5, -6], [-12, -4], [16.5, 4], [-20, 16],
    [-29, -9], [8, -26], [0, -18], [22, -13], [-6, 36], [12, 36],
    [26, -22], [28.4, -26.2], [5.5, -3], [-34, 6],
  ];
  for (const [cx, cz] of coins) addPickup('coin', cx, 0.55, cz);
  // — ягоды
  const bushes = [
    [-20, -20], [-26, -15], [18, -25], [29, 10], [-33, 9], [4, 24], [-12, 24],
  ];
  for (const [bx, bz] of bushes) addPickup('berry', bx, 0, bz, { respawn: true });

  /* ================= update loop ================= */
  let waterSoundCooldown = 0;
  function update(dt, t, playerPos) {
    // clouds drift
    for (const c of clouds) {
      c.position.x += dt * 1.1;
      if (c.position.x > 150) c.position.x = -150;
    }
    // doors
    for (const d of doors) {
      if (d.chestAnim) {
        const st = d.chestAnim;
        st.lid.rotation.x += (st.target - st.lid.rotation.x) * Math.min(1, dt * 6);
        continue;
      }
      d.angle += (d.target - d.angle) * Math.min(1, dt * 7);
      d.hinge.rotation.y = d.angle;
    }
    // pickups: bob & spin
    for (const p of pickups) {
      if (p.taken) {
        if (p.respawnAt && t > p.respawnAt) { p.taken = false; p.respawnAt = 0; p.mesh.visible = true; }
        continue;
      }
      const bob = Math.sin(t * 2.2 + p.phase) * 0.07;
      if (p.type === 'coin') {
        p.mesh.position.y = p.y + bob;
        p.mesh.rotation.y = t * 2.4 + p.phase;
      } else if (p.type === 'doll') {
        p.mesh.position.y = p.y + bob * 0.6;
        p.mesh.rotation.y = Math.sin(t * 0.9 + p.phase) * 0.5;
      } else if (p.type === 'flower' || p.type === 'mushroom') {
        p.mesh.position.y = p.y + bob * 0.35;
        p.mesh.rotation.y = Math.sin(t * 1.1 + p.phase) * 0.25;
      }
    }
    updaters.forEach(fn => fn(dt, t));
  }

  world.doors = doors;
  return world;
}

/* ============================================================
   Collision queries
   ============================================================ */
function circleHitsRect(x, z, r, c) {
  const cx = Math.max(c.x1, Math.min(x, c.x2));
  const cz = Math.max(c.z1, Math.min(z, c.z2));
  const dx = x - cx, dz = z - cz;
  return dx * dx + dz * dz < r * r;
}

/** Push player circle out of all active colliders (sets player.pos.x/z). */
export function resolveMove(player, nx, nz, world) {
  const r = player.radius;
  const feetY = player.pos.y;
  let x = nx, z = nz;
  const list = world.colliders;
  for (let iter = 0; iter < 2; iter++) {
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      if (c.active && !c.active()) continue;
      if (feetY >= c.top - 0.02) continue;
      const cx = Math.max(c.x1, Math.min(x, c.x2));
      const cz = Math.max(c.z1, Math.min(z, c.z2));
      let dx = x - cx, dz = z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-9) {
        const d = Math.sqrt(d2);
        const push = (r - d);
        x += (dx / d) * push;
        z += (dz / d) * push;
      } else {
        // center inside the rect: push out along the shallowest axis
        const pxL = x - c.x1, pxR = c.x2 - x;
        const pzL = z - c.z1, pzR = c.z2 - z;
        const m = Math.min(pxL, pxR, pzL, pzR);
        if (m === pxL) x = c.x1 - r;
        else if (m === pxR) x = c.x2 + r;
        else if (m === pzL) z = c.z1 - r;
        else z = c.z2 + r;
      }
    }
    for (let i = 0; i < world.circles.length; i++) {
      const c = world.circles[i];
      if (c.active && !c.active()) continue;
      if (feetY >= c.top - 0.02) continue;
      const dx = x - c.x, dz = z - c.z;
      const rr = r + c.r;
      const d2 = dx * dx + dz * dz;
      if (d2 >= rr * rr || d2 < 1e-9) continue;
      const d = Math.sqrt(d2);
      x += (dx / d) * (rr - d);
      z += (dz / d) * (rr - d);
    }
  }
  player.pos.x = x;
  player.pos.z = z;
}

/** Highest walkable surface at/below maxTop under the player circle (0 = ground). */
export function groundHeightAt(world, x, z, r, maxTop) {
  let best = 0;
  for (let i = 0; i < world.colliders.length; i++) {
    const c = world.colliders[i];
    if (c.active && !c.active()) continue;
    if (c.top > maxTop + 1e-4) continue;
    if (c.top <= best) continue;
    if (circleHitsRect(x, z, r, c)) best = c.top;
  }
  for (let i = 0; i < world.circles.length; i++) {
    const c = world.circles[i];
    if (c.active && !c.active()) continue;
    if (c.top > maxTop + 1e-4) continue;
    if (c.top <= best) continue;
    const dx = x - c.x, dz = z - c.z;
    if (dx * dx + dz * dz < (r + c.r) * (r + c.r)) best = c.top;
  }
  return best;
}
