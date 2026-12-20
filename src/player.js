// Player controller: third-person matryoshka with size mechanics
import * as THREE from 'three';
import { createDoll, restyleDoll } from './dolls.js';

export const SIZE_SCALE = [0.42, 0.6, 0.85, 1.15];
export const SIZE_NAME = ['Крошечная', 'Маленькая', 'Средняя', 'Большая'];

const GRAVITY = 22;
const JUMP_V = 7.2;
const MOUSE_SENS = 0.0024;

export class Player {
  constructor(scene, opts = {}) {
    this.size = 2;
    this.pos = new THREE.Vector3(0, 0, 26);
    this.vel = new THREE.Vector3();
    this.yaw = 0;                // camera yaw (0 => camera at +Z looking -Z toward village)
    this.pitch = 0.32;           // camera height angle
    this.onGround = true;
    this.speedBonus = opts.speedBonus || 1;
    this.facing = Math.PI;       // doll rotation
    this._bob = 0;
    this._wasAir = false;
    this.moving = false;
    this.runFactor = 0;

    this.group = createDoll(opts.doll || {});
    scene.add(this.group);
    this.onLand = null;          // callback
    this.onJump = null;
  }

  get scale() { return SIZE_SCALE[this.size]; }
  get radius() { return 0.42 * this.scale; }
  get speed() { return (5.6 - this.size * 0.55) * this.speedBonus; }

  setSize(n) {
    this.size = Math.max(0, Math.min(3, n));
    this.group.scale.setScalar(this.scale);
  }

  restyle(opts) { restyleDoll(this.group, opts); }

  /** Apply mouse look (only while pointer locked) */
  look(dx, dy) {
    this.yaw -= dx * MOUSE_SENS;
    this.pitch += dy * MOUSE_SENS;
    this.pitch = Math.max(-0.25, Math.min(1.15, this.pitch));
  }

  update(dt, input, world) {
    // ---- desired horizontal velocity (camera relative)
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    // forward = from camera toward player on XZ
    const fx = -sin, fz = -cos;
    const rx = -fz, rz = fx; // right vector
    let mx = 0, mz = 0;
    if (input.f) { mx += fx; mz += fz; }
    if (input.b) { mx -= fx; mz -= fz; }
    if (input.r) { mx += rx; mz += rz; }
    if (input.l) { mx -= rx; mz -= rz; }
    const len = Math.hypot(mx, mz);
    const running = input.run ? 1.55 : 1;
    const targetSpeed = this.speed * running;
    let tx = 0, tz = 0;
    if (len > 0.001) {
      tx = (mx / len) * targetSpeed;
      tz = (mz / len) * targetSpeed;
    }
    this.moving = len > 0.001;
    this.runFactor = input.run && this.moving ? 1 : 0;

    // accel / friction
    const accel = this.onGround ? 14 : 6;
    const k = Math.min(1, accel * dt);
    this.vel.x += (tx - this.vel.x) * k;
    this.vel.z += (tz - this.vel.z) * k;

    // ---- jump & gravity
    if (input.jump && this.onGround) {
      this.vel.y = JUMP_V;
      this.onGround = false;
      if (this.onJump) this.onJump();
    }
    if (!this.onGround) this.vel.y -= GRAVITY * dt;

    const prevY = this.pos.y;
    // ---- integrate horizontal with collision
    const nx = this.pos.x + this.vel.x * dt;
    const nz = this.pos.z + this.vel.z * dt;
    world.resolveMove(this, nx, nz);

    // ---- vertical: gravity + landing on ground / box tops
    let ny = this.pos.y + this.vel.y * dt;
    if (this.vel.y <= 0) {
      const g = world.groundHeightAt(this.pos.x, this.pos.z, this.radius, prevY + 0.06);
      if (ny <= g) {
        if (!this.onGround && this.onLand) this.onLand(Math.abs(this.vel.y));
        ny = g;
        this.vel.y = 0;
        this.onGround = true;
      } else {
        this.onGround = false;
      }
    } else {
      this.onGround = false;
    }
    this.pos.y = ny;

    // ---- hard world bounds
    const B = world.bounds;
    if (this.pos.x < B.min.x + this.radius) { this.pos.x = B.min.x + this.radius; this.vel.x = Math.max(0, this.vel.x); }
    if (this.pos.x > B.max.x - this.radius) { this.pos.x = B.max.x - this.radius; this.vel.x = Math.min(0, this.vel.x); }
    if (this.pos.z < B.min.z + this.radius) { this.pos.z = B.min.z + this.radius; this.vel.z = Math.max(0, this.vel.z); }
    if (this.pos.z > B.max.z - this.radius) { this.pos.z = B.max.z - this.radius; this.vel.z = Math.min(0, this.vel.z); }

    // ---- doll orientation
    const spd2 = this.vel.x * this.vel.x + this.vel.z * this.vel.z;
    if (spd2 > 0.4) {
      const want = Math.atan2(this.vel.x, this.vel.z);
      let d = want - this.facing;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      this.facing += d * Math.min(1, 12 * dt);
    }

    // ---- visual transform (bob while moving)
    let bobY = 0;
    if (this.moving && this.onGround) {
      this._bob += dt * (6 + this.runFactor * 5) * (this.speed / 4.5);
      bobY = Math.abs(Math.sin(this._bob)) * 0.045 * (0.6 + this.scale);
    }
    this.group.position.set(this.pos.x, this.pos.y + bobY, this.pos.z);
    this.group.rotation.y = this.facing;
    const t = performance.now() * 0.001;
    const breathe = 1 + Math.sin(t * 1.6) * 0.008;
    this.group.scale.set(this.scale * breathe, this.scale * (2 - breathe), this.scale * breathe);
  }

  /** Third-person camera placement */
  placeCamera(camera) {
    const target = new THREE.Vector3(
      this.pos.x,
      this.pos.y + 0.95 * this.scale + 0.3,
      this.pos.z
    );
    const dist = 2.6 + 2.5 * this.scale;
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const off = new THREE.Vector3(
      Math.sin(this.yaw) * cp * dist,
      sp * dist + 0.2,
      Math.cos(this.yaw) * cp * dist
    );
    const camPos = target.clone().add(off);
    if (camPos.y < 0.35) camPos.y = 0.35;
    camera.position.copy(camPos);
    camera.lookAt(target);
  }

  serialize() {
    return {
      size: this.size,
      pos: [+this.pos.x.toFixed(2), +this.pos.y.toFixed(2), +this.pos.z.toFixed(2)],
      yaw: +this.yaw.toFixed(3),
      facing: +this.facing.toFixed(3),
    };
  }

  restore(s) {
    if (!s) return;
    this.size = s.size ?? 2;
    this.pos.fromArray(s.pos || [0, 0, 26]);
    this.yaw = s.yaw ?? 0;
    this.facing = s.facing ?? Math.PI;
    this.group.scale.setScalar(this.scale);
    this.group.position.copy(this.pos);
    this.group.rotation.y = this.facing;
  }
}
