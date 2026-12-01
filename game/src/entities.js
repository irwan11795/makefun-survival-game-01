// Sagebrush Forest — entities: the hunter, the elk, the coyotes, arrows,
// particles. One job: the living things and what they do, in 3D.
// Positions are (x, z) on the ground; y is height above the terrain.
import { clamp, angleDiff, dist2 } from './random.js';
import { terrainHeight, isHidden } from './world.js';
import { WALK_SPEED, SPRINT_MULT, CROUCH_SPEED, ARROW_SPEED, ARROW_RANGE,
  DEER_FLEE_SPEED, COYOTE_SPEED, COYOTE_DAMAGE } from './config.js';

export class Player {
  constructor(x, z) {
    this.x = x; this.z = z;
    this.face = Math.PI; // facing north (-z) into the forest
    this.hp = 100; this.hunger = 85;
    this.arrows = 6;
    this.drawT = 0; this.drawing = false;
    this.crouching = false; this.moving = false; this.sprinting = false;
    this.walkPh = 0;
    this.gatherTarget = null; this.gatherT = 0;
    this.hurtT = 0; this.lastHurt = -99;
    this.r = 0.45;
  }
  get y() { return 0; }
}

export class Deer {
  constructor(x, z, dir) {
    this.x = x; this.z = z;
    this.dir = dir; // -1 / 1, which way the body faces
    this.bull = false; // set by the spawner / staging: the herd's bull
    this.state = 'graze'; // graze | alert | flee | fallen | gone
    this.alert = 0;
    this.ph = Math.random() * 6; // replaced by shot staging; sim uses it for bob
    this.wanderA = 0; this.stepT = 0;
    this.fallT = 0;
    this.headDown = 1; // 1 = grazing head down, 0 = head up
    this.speed = 0;
  }
  update(dt, game) {
    const p = game.player;
    const d = Math.hypot(p.x - this.x, p.z - this.z);
    if (this.state === 'fallen') {
      this.fallT += dt;
      return;
    }
    // How visible is the hunter? Close + standing + moving + loud = seen.
    let vis = 0;
    if (d < 26) {
      vis = 1 - d / 26;
      if (p.crouching) vis *= 0.45;
      if (p.sprinting) vis *= 1.6;
      if (game.isPlayerHidden(this)) vis *= 0.25;
    }
    if (this.state === 'graze') {
      this.headDown = clamp(this.headDown + dt * 0.8, 0, 1);
      this.alert = clamp(this.alert + vis * dt * 55 - dt * 6, 0, 100);
      this.stepT -= dt;
      if (this.stepT <= 0) {
        this.stepT = 2 + Math.random() * 3;
        this.wanderA = Math.random() * Math.PI * 2;
      }
      // Slow wander while grazing.
      this.x += Math.cos(this.wanderA) * 0.25 * dt;
      this.z += Math.sin(this.wanderA) * 0.25 * dt;
      this.dir = Math.cos(this.wanderA) >= 0 ? 1 : -1;
      this.ph += dt * 1.5;
      if (this.alert > 55) {
        this.state = 'alert';
        this.headDown = 0;
      }
    } else if (this.state === 'alert') {
      this.headDown = clamp(this.headDown - dt * 3, 0, 1);
      this.alert = clamp(this.alert + vis * dt * 70 - dt * 4, 0, 100);
      // Stare at the hunter.
      this.dir = p.x >= this.x ? 1 : -1;
      if (this.alert > 85 || d < 4) {
        this.state = 'flee';
        this.speed = DEER_FLEE_SPEED;
      } else if (this.alert < 25) {
        this.state = 'graze';
      }
    } else if (this.state === 'flee') {
      const a = Math.atan2(this.z - p.z, this.x - p.x);
      this.x += Math.cos(a) * this.speed * dt;
      this.z += Math.sin(a) * this.speed * dt;
      this.dir = Math.cos(a) >= 0 ? 1 : -1;
      this.ph += dt * 9;
      const rr = Math.hypot(this.x, this.z);
      if (d > 34 || rr > 52) this.state = 'gone';
    }
  }
}

export class Coyote {
  constructor(x, z) {
    this.x = x; this.z = z;
    this.hp = 30;
    this.ph = Math.random() * 6;
    this.circleDir = Math.random() < 0.5 ? -1 : 1;
    this.circleA = Math.atan2(z, x);
    this.attackT = 0;
    this.biteT = 0;
  }
  update(dt, game, now) {
    const p = game.player;
    this.biteT = Math.max(0, this.biteT - dt);
    const fire = game.nearestFire(this.x, this.z);
    const fireD = fire ? Math.hypot(fire.x - this.x, fire.z - this.z) : Infinity;
    const pd = Math.hypot(p.x - this.x, p.z - this.z);
    const playerNearFire = game.nearestFireDist(p.x, p.z) < 7;
    // If the hunter strays from the firelight, a coyote closes in to bite.
    if (!playerNearFire && pd < 14 && this.attackT <= 0) {
      const a = Math.atan2(p.z - this.z, p.x - this.x);
      this.x += Math.cos(a) * COYOTE_SPEED * 1.25 * dt;
      this.z += Math.sin(a) * COYOTE_SPEED * 1.25 * dt;
      this.ph += dt * 8;
      if (pd < 1.1 && this.biteT <= 0) {
        this.biteT = 1.6;
        p.hp = clamp(p.hp - COYOTE_DAMAGE, 0, 100);
        p.lastHurt = now;
        p.hurtT = 0.6;
        game.onPlayerHurt();
      }
    } else {
      // Circle the fire just outside its glow, waiting.
      this.circleA += this.circleDir * dt * 0.35;
      const targetR = 9.5;
      const tx = (fire ? fire.x : 0) + Math.cos(this.circleA) * targetR;
      const tz = (fire ? fire.z : 0) + Math.sin(this.circleA) * targetR;
      const dx = tx - this.x; const dz = tz - this.z;
      const dl = Math.hypot(dx, dz) || 1;
      this.x += (dx / dl) * COYOTE_SPEED * 0.7 * dt;
      this.z += (dz / dl) * COYOTE_SPEED * 0.7 * dt;
      this.ph += dt * 5;
      this.attackT = Math.max(0, this.attackT - dt);
    }
  }
}

export class Arrow {
  constructor(x, y, z, vx, vy, vz) {
    this.x = x; this.y = y; this.z = z;
    this.vx = vx; this.vy = vy; this.vz = vz;
    this.stuck = false;
    this.life = 0;
  }
  update(dt, game) {
    if (this.stuck) { this.life += dt; return; }
    const nx = this.x + this.vx * dt;
    const ny = this.y + this.vy * dt;
    const nz = this.z + this.vz * dt;
    this.vy -= 6 * dt; // slight drop
    // Hit a deer? Body centre ~1.0 m above the ground, radius ~0.9 m.
    for (const d of game.deer) {
      if (d.state === 'fallen' || d.state === 'gone') continue;
      const gy = terrainHeight(d.x, d.z, game.world.seed);
      const dx = nx - d.x; const dy = ny - (gy + 1.0); const dz = nz - d.z;
      if (dx * dx + dy * dy + dz * dz < 0.95 * 0.95) {
        this.stuck = true; this.life = 0;
        this.x = nx; this.y = ny; this.z = nz;
        game.onDeerHit(d);
        return;
      }
    }
    // Hit the ground or a tree trunk.
    const gy = terrainHeight(nx, nz, game.world.seed);
    if (ny <= gy + 0.05) {
      this.stuck = true; this.life = 0;
      this.x = nx; this.y = Math.max(ny, gy + 0.05); this.z = nz;
      return;
    }
    this.x = nx; this.y = ny; this.z = nz;
    this.life += dt;
    if (this.life > ARROW_RANGE / ARROW_SPEED + 0.5) this.stuck = true;
  }
}

export class Particles {
  constructor() {
    this.list = [];
  }
  burst(x, y, z, n, color, speed, life, size) {
    for (let i = 0; i < n; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const up = Math.random() * 0.8 + 0.2;
      this.list.push({
        x, y, z,
        vx: Math.cos(a) * speed * (0.4 + Math.random() * 0.6),
        vy: up * speed,
        vz: Math.sin(a) * speed * (0.4 + Math.random() * 0.6),
        life: 0, max: life * (0.6 + Math.random() * 0.7),
        color, size: size * (0.7 + Math.random() * 0.6),
        kind: 'dot',
      });
    }
  }
  update(dt) {
    for (const p of this.list) {
      p.life += dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.vy -= 2 * dt;
    }
    this.list = this.list.filter((p) => p.life < p.max);
  }
}
