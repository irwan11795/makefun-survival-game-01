// Sagebrush Forest — game state and loop.
// One clear job: own the state, advance it in fixed 1/60s steps, and hand
// it to the renderer. Shot mode (?shot=title|day|night|kill) builds a fixed
// state by hand and renders frozen frames instead of looping.
import { VIEW_W, VIEW_H, DAY_LEN, NIGHT_LEN, CYCLE_LEN, WIN_DAY,
  WALK_SPEED, SPRINT_MULT, CROUCH_SPEED, DRAW_TIME,
  HUNGER_DRAIN, HUNGER_DRAIN_SPRINT, STARVE_DPS, REGEN_PER_SEC, RECIPES } from './config.js';
import { RNG, clamp } from './random.js';
import { generateWorld, nearestNode, collideSolids, isHidden, terrainHeight } from './world.js';
import { Sfx } from './audio.js';
import { Input } from './input.js';
import { Player, Deer, Coyote, Arrow, Particles } from './entities.js';
import { createInventory, canCraft, craft, eatBest, gatherYield } from './crafting.js';
import { createRenderer } from './render.js';
import { applyShot } from './shots.js';

const NODE_MAX_HP = { herb: 2, berry: 2, branch: 2, rock: 3, grass: 2 };
const NODE_VERB = { herb: 'yarrow', berry: 'berries', branch: 'wood', rock: 'flint', grass: 'grass' };

export class Game {
  constructor(canvas, seed) {
    this.canvas = canvas;
    this.seed = seed;
    this.rng = new RNG(seed);
    this.world = generateWorld(seed);
    this.input = new Input(canvas);
    this.sfx = new Sfx();
    this.player = new Player(this.world.camp.x, this.world.camp.z);
    this.inv = createInventory();
    this.deer = []; this.coyotes = []; this.arrows = [];
    this.campfires = []; this.blinds = [];
    this.particles = new Particles();
    this.floaters = [];
    this.state = 'title';
    this.day = 1; this.dayT = 0; this.now = 0; this.renderT = 0;
    this.craftOpen = false;
    this.gatherHint = ''; this.message = ''; this.messageT = 0;
    this.deerHunted = 0;
    this.coyoteT = 0; this.herdT = 0; this.coyotesSpawnedTonight = false;
    this.shotMode = false;
    this.renderer = null;
    this.recipes = RECIPES;
    this.spawnHerd();
  }

  spawnHerd() {
    const p = this.player;
    for (let i = 0; i < 3; i++) {
      const a = Math.PI + (this.rng.next() - 0.5) * 1.6; // north of the hunter
      const d = 9 + this.rng.next() * 9;
      const x = clamp(p.x + Math.sin(a) * d, -40, 40);
      const z = clamp(p.z + Math.cos(a) * d, -40, 40);
      const deer = new Deer(x, z, this.rng.next() < 0.5 ? -1 : 1);
      deer.bull = i === 0; // one bull per herd
      this.deer.push(deer);
    }
  }
  nearestFire(x, z) {
    let best = null; let bd = Infinity;
    for (const c of this.campfires) {
      const d = Math.hypot(c.x - x, c.z - z);
      if (d < bd) { bd = d; best = c; }
    }
    return best;
  }
  nearestFireDist(x, z) {
    const f = this.nearestFire(x, z);
    return f ? Math.hypot(f.x - x, f.z - z) : Infinity;
  }
  nearCampfire(d) {
    return this.campfires.some((c) => Math.hypot(c.x - this.player.x, c.z - this.player.z) < d + c.r);
  }
  isPlayerHidden(deer) {
    const p = this.player;
    if (!p.crouching) return false;
    if (this.blinds.some((b) => Math.hypot(b.x - p.x, b.z - p.z) < 3)) return true;
    return isHidden(this.world, p.x, p.z, deer.x, deer.z, this.blinds);
  }
  canCraftRecipe(r) { return canCraft(this.inv, r, this); }
  onPlayerHurt() {
    this.sfx.bite();
    const p = this.player;
    const gy = terrainHeight(p.x, p.z, this.world.seed);
    this.particles.burst(p.x, gy + 1.2, p.z, 8, '#e5484d', 2.2, 0.4, 3);
  }
  onDeerHit(deer) {
    deer.state = 'fallen'; deer.fallT = 0;
    this.deerHunted += 1;
    this.inv.meat += 2;
    this.sfx.deerFall();
    const gy = terrainHeight(deer.x, deer.z, this.world.seed);
    this.particles.burst(deer.x, gy + 1, deer.z, 14, '#c9a06a', 2.6, 0.6, 3);
    this.floaters.push({ x: deer.x, y: gy + 2.2, z: deer.z, text: '+2 Venison', t: 0, life: 1.6, color: '#ffd166' });
    this.say('Clean kill — +2 venison.', 4);
  }
  say(text, secs = 4) { this.message = text; this.messageT = secs; }

  start() {
    this.state = 'playing';
    this.sfx.ensure();
    this.say('Day 1 — stalk slow, draw slow. The elk are ahead.', 5);
  }
  reset() {
    const seed = (Math.random() * 1e9) | 0;
    const fresh = new Game(this.canvas, seed);
    Object.assign(this, fresh);
    this.state = 'title';
  }

  update(dt) {
    const inp = this.input;
    const p = this.player;
    if (this.state === 'title') {
      this.renderT += dt;
      if (inp.wasPressed('Enter') || inp.mouse.clicked) this.start();
      inp.endFrame();
      return;
    }
    if (this.state === 'over' || this.state === 'win') {
      this.renderT += dt;
      if (inp.wasPressed('KeyR')) this.reset();
      inp.endFrame();
      return;
    }
    this.now += dt; this.renderT += dt;
    const wasNight = this.dayT >= DAY_LEN;
    this.dayT += dt;
    if (this.dayT >= CYCLE_LEN) {
      this.dayT -= CYCLE_LEN;
      this.day += 1;
      for (const n of [...this.world.herbs, ...this.world.berries, ...this.world.branches,
        ...this.world.rocks, ...this.world.flints, ...this.world.grassClumps]) n.hp = NODE_MAX_HP[n.kind];
      this.coyotes = [];
      if (this.day >= WIN_DAY) {
        this.state = 'win'; this.sfx.victory();
        inp.endFrame(); return;
      }
      this.sfx.dawn();
      this.say(`Dawn of Day ${this.day} — the grove regrows, a new herd wanders in`, 4);
      this.spawnHerd();
    }
    if (!wasNight && this.dayT >= DAY_LEN) {
      this.sfx.nightfall();
      this.say('Night falls — coyotes are coming. Stay by the fire.', 5);
      this.coyotesSpawnedTonight = false;
      this.coyoteT = 3;
    }
    if (this.messageT > 0) { this.messageT -= dt; if (this.messageT <= 0) this.message = ''; }

    // Hunger, starvation, regeneration.
    const sprinting = inp.sprint && p.hunger > 0;
    p.hunger = clamp(p.hunger - (sprinting ? HUNGER_DRAIN_SPRINT : HUNGER_DRAIN) * dt, 0, 100);
    if (p.hunger <= 0) p.hp = clamp(p.hp - STARVE_DPS * dt, 0, 100);
    else if (p.hunger > 60 && this.now - p.lastHurt > 5) p.hp = clamp(p.hp + REGEN_PER_SEC * dt, 0, 100);
    if (p.hp <= 0) { this.state = 'over'; this.sfx.defeat(); inp.endFrame(); return; }
    p.hurtT = Math.max(0, p.hurtT - dt);

    // Aim: the bow follows the mouse (ground-plane ray); without a mouse,
    // face the forest (north).
    if (inp.mouse.seen && this.renderer) {
      const aim = this.renderer.screenToGround(inp.mouse.x, inp.mouse.y);
      if (aim) p.face = Math.atan2(aim.x - p.x, aim.z - p.z);
    }

    // Movement: walk, sprint (loud), crouch (quiet), camera-relative.
    const mv = inp.moveVector(p.face);
    p.crouching = inp.crouch && !sprinting;
    p.moving = mv.x !== 0 || mv.z !== 0;
    p.sprinting = sprinting && p.moving;
    if (p.moving) {
      const sp = p.crouching ? CROUCH_SPEED : WALK_SPEED * (p.sprinting ? SPRINT_MULT : 1);
      p.x += mv.x * sp * dt; p.z += mv.z * sp * dt;
      p.walkPh += dt * (p.crouching ? 6 : 11);
      const fixed = collideSolids(this.world, p.x, p.z, p.r);
      p.x = fixed.x; p.z = fixed.z;
    }

    // Gathering: hold E on a node.
    const node = nearestNode(this.world, p.x, p.z, 2.4);
    if (node && inp.down('KeyE')) {
      if (p.gatherTarget !== node) { p.gatherTarget = node; p.gatherT = 0; }
      p.gatherT += dt;
      this.gatherHint = `Hold E — Gather ${NODE_VERB[node.kind]}`;
      if (p.gatherT >= 0.55) {
        const yields = gatherYield(node, () => this.rng.next());
        node.hp -= 1;
        p.gatherT = 0; p.gatherTarget = null;
        for (const y of yields) {
          this.inv[y.item] = (this.inv[y.item] ?? 0) + y.n;
          const gy = terrainHeight(p.x, p.z, this.world.seed);
          this.floaters.push({ x: p.x, y: gy + 2, z: p.z, text: `+${y.n} ${y.item}`, t: 0, life: 1.2, color: '#ffd166' });
        }
        const gy = terrainHeight(node.x, node.z, this.world.seed);
        this.particles.burst(node.x, gy + 0.5, node.z, 10, '#c9b458', 1.4, 0.5, 3);
        if (node.kind === 'branch' || node.kind === 'rock') this.sfx.chop();
        else this.sfx.gather();
      }
    } else {
      p.gatherTarget = null; p.gatherT = 0;
      this.gatherHint = node ? `E — Gather ${NODE_VERB[node.kind]}` : '';
    }

    // Bow: hold mouse or Space to draw slow and tense; release to loose.
    const drawHeld = inp.mouse.down || inp.down('Space');
    if (drawHeld && !this.craftOpen) {
      if (!p.drawing) { p.drawing = true; this.sfx.draw(); }
      p.drawT = clamp(p.drawT + dt / DRAW_TIME, 0, 1);
    } else if (p.drawing) {
      if (p.drawT > 0.25 && p.arrows > 0) this.looseArrow();
      p.drawing = false; p.drawT = 0;
    }

    // Crafting menu and actions.
    if (inp.wasPressed('KeyQ')) this.craftOpen = !this.craftOpen;
    if (inp.wasPressed('Escape')) this.craftOpen = false;
    if (this.craftOpen) {
      for (const r of RECIPES) {
        if (inp.wasPressed(`Digit${r.key}`)) craft(this.inv, r, this);
      }
    }
    if (inp.wasPressed('KeyX')) eatBest(this.inv, this);

    // Herds wander in when the field is empty.
    const alive = this.deer.filter((d) => d.state !== 'gone' && d.state !== 'fallen');
    if (alive.length === 0 && this.dayT < DAY_LEN) {
      this.herdT += dt;
      if (this.herdT > 20) { this.herdT = 0; this.spawnHerd(); this.say('A new herd wanders in from the north.', 3); }
    } else this.herdT = 0;

    // Coyotes come with the dark.
    if (this.dayT >= DAY_LEN && !this.coyotesSpawnedTonight) {
      this.coyotesSpawnedTonight = true;
      const n = this.day >= 2 ? 3 : 2;
      for (let i = 0; i < n; i++) this.spawnCoyote();
      this.sfx.coyoteHowl();
    }

    for (const d of this.deer) d.update(dt, this);
    for (const c of this.coyotes) c.update(dt, this, this.now);
    for (const a of this.arrows) a.update(dt, this);
    this.deer = this.deer.filter((d) => d.state !== 'gone');
    this.coyotes = this.coyotes.filter((c) => c.hp > 0);
    this.arrows = this.arrows.filter((a) => !(a.stuck && a.life > 4));
    this.particles.update(dt);
    for (const f of this.floaters) f.t += dt;
    this.floaters = this.floaters.filter((f) => f.t < f.life);
    inp.endFrame();
  }

  spawnCoyote() {
    const p = this.player;
    const a = Math.random() * Math.PI * 2;
    const x = clamp(p.x + Math.cos(a) * 26, -50, 50);
    const z = clamp(p.z + Math.sin(a) * 26, -50, 50);
    this.coyotes.push(new Coyote(x, z));
  }

  looseArrow() {
    const p = this.player;
    const gy = terrainHeight(p.x, p.z, this.world.seed);
    // Shoulder position, half a step ahead of the hunter.
    const sx = p.x + Math.sin(p.face) * 0.45;
    const sz = p.z + Math.cos(p.face) * 0.45;
    const sy = gy + 1.35;
    let tx; let ty; let tz;
    if (this.input.mouse.seen && this.renderer) {
      const aim = this.renderer.screenToGround(this.input.mouse.x, this.input.mouse.y);
      if (aim) {
        tx = aim.x; tz = aim.z;
        ty = terrainHeight(aim.x, aim.z, this.world.seed) + 1.0;
      }
    }
    if (tx === undefined) {
      tx = p.x + Math.sin(p.face) * 20;
      tz = p.z + Math.cos(p.face) * 20;
      ty = terrainHeight(tx, tz, this.world.seed) + 1.0;
    }
    const dx = tx - sx; const dy = ty - sy; const dz = tz - sz;
    const len = Math.hypot(dx, dy, dz) || 1;
    const sp = 30;
    this.arrows.push(new Arrow(sx, sy, sz, (dx / len) * sp, (dy / len) * sp, (dz / len) * sp));
    p.arrows -= 1;
    this.sfx.release();
  }
}

function boot() {
  const canvas = document.getElementById('gl');
  const params = new URLSearchParams(location.search);
  const seed = Number(params.get('seed') || '1') || 1;
  const game = new Game(canvas, seed);
  const renderer = createRenderer(game, canvas);
  game.renderer = renderer;
  window.__game = game;
  window.__renderer = renderer;
  if (params.has('shot')) {
    game.shotMode = true;
    document.body.classList.add('shot');
    const staged = applyShot(game, params.get('shot') || 'day');
    if (staged.camera) renderer.setShotCamera(staged.camera);
    // Paint a few frames so shaders, shadows and DOM settle, then signal.
    let frames = 0;
    const tick = () => {
      frames += 1;
      renderer.update(0);
      if (frames >= 4) {
        window.__ready = true;
        return;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    return;
  }
  let last = performance.now();
  let acc = 0;
  const step = 1 / 60;
  function tick(nowMs) {
    const dt = Math.min(0.1, (nowMs - last) / 1000);
    last = nowMs;
    acc += dt;
    let n = 0;
    while (acc >= step && n < 5) { game.update(step); acc -= step; n++; }
    if (n === 5) acc = 0;
    renderer.update(dt);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

boot();
