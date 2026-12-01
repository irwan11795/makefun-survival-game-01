// Sagebrush Forest — world generation + spatial queries.
// One job: build the same forest from a seed, every time.
// Terrain: gentle hills (fbm), flattened in the clearing, rising slightly
// toward the forest wall. The renderer uses terrainHeight() too, so the
// ground the player walks on is the ground that is drawn.
import { RNG, fbm, clamp, dist2 } from './random.js';
import { WORLD_R, CLEARING_R, FOREST_INNER_R, FOREST_OUTER_R, POND } from './config.js';

// Smoothstep helper (0 at a, 1 at b).
function smooth01(t) { return t * t * (3 - 2 * t); }

export function terrainHeight(x, z, seed) {
  const r = Math.hypot(x, z);
  // Flat in the clearing, hills outside, a gentle rise at the wall.
  const flat = 1 - clamp((CLEARING_R + 4 - r) / 8, 0, 1);
  const hills = fbm(x * 0.03 + 7.3, z * 0.03 + 2.9, seed, 3) * 2.2;
  const rim = clamp((r - 44) / 12, 0, 1) * 2.0;
  // The pond: a shallow bowl (0.55 m deep, feathered over ~1.9 m) so the
  // water sits IN the ground instead of floating on it.
  const pd = Math.hypot(x - POND.x, z - POND.z);
  const dipR = POND.r + 0.6;
  const dipT = clamp((dipR - pd) / (dipR - POND.r * 0.55), 0, 1);
  const dip = -0.55 * smooth01(dipT);
  return hills * flat + rim + dip;
}

// Distance from (x,z) to the winding dirt path (camp -> north, one bend).
// The path is a quadratic curve; used for vertex colours and tree placement.
export function pathDist(x, z) {
  // Curve: starts at camp (0,0), heads north with a west bend.
  // Parametrize by z: px(z) = -6*sin(z*0.045) - z*z*0.0012
  const px = -6 * Math.sin(z * 0.045) - z * z * 0.0012;
  return Math.abs(x - px);
}

export function generateWorld(seed) {
  const rng = new RNG(seed);
  const world = {
    seed,
    trees: [],      // {x,z,type:'pine'|'oak',h,rot,lean,hue}
    rocks: [],      // {x,z,r}
    logs: [],       // {x,z,rot,len,r}
    grass: [],      // {x,z,s,rot} tuft positions — generated only, never
                    // rendered (tufts removed from the scene per user
                    // feedback, 1 Des); kept so the seeded RNG stream —
                    // and therefore every other placement — stays
                    // identical to before.
    bushes: [],     // {x,z,r} ferns / sage
    herbs: [], berries: [], branches: [], flints: [], grassClumps: [],
    camp: { x: 0, z: 2 },
  };

  // Trees: dense annulus, kept off the clearing and off the path.
  let guard = 0;
  while (world.trees.length < 240 && guard < 4000) {
    guard += 1;
    const a = rng.next() * Math.PI * 2;
    const r = FOREST_INNER_R + Math.pow(rng.next(), 0.7) * (FOREST_OUTER_R - FOREST_INNER_R);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (pathDist(x, z) < 2.2) continue;
    if (Math.hypot(x - world.camp.x, z - world.camp.z) < CLEARING_R - 1) continue;
    // Keep a little space between neighbours so trunks don't overlap.
    let ok = true;
    for (const t of world.trees) {
      if (dist2(x, z, t.x, t.z) < 3.2) { ok = false; break; }
    }
    if (!ok) continue;
    world.trees.push({
      x, z,
      type: rng.next() < 0.62 ? 'pine' : 'oak',
      h: rng.range(0.8, 1.35),
      rot: rng.next() * Math.PI * 2,
      lean: (rng.next() - 0.5) * 0.06,
      hue: (rng.next() - 0.5) * 0.14,
    });
  }
  // The wall: a ring of tall pines at the edge so the forest never ends.
  for (let i = 0; i < 64; i += 1) {
    const a = (i / 64) * Math.PI * 2 + rng.next() * 0.08;
    const r = FOREST_OUTER_R + 2 + rng.next() * 4;
    world.trees.push({
      x: Math.cos(a) * r, z: Math.sin(a) * r,
      type: 'pine', h: rng.range(1.25, 1.6), rot: rng.next() * Math.PI * 2,
      lean: 0, hue: (rng.next() - 0.5) * 0.1, wall: true,
    });
  }

  // Rocks, logs, bushes. Grass tuft positions are still generated
  // (see the grass field above): they consume the same seeded RNG draws
  // as before, so the gather nodes scattered below land in exactly the
  // same spots. Nothing renders the tufts anymore.
  // Nothing is scattered in the pond (water + wet bank): the RNG draws
  // still happen for a skipped spot, so the seeded stream — and every
  // other placement — stays identical.
  const inPond = (x, z) => Math.hypot(x - POND.x, z - POND.z) < POND.r + 1.2;
  for (let i = 0; i < 46; i += 1) {
    const a = rng.next() * Math.PI * 2;
    const r = 4 + Math.pow(rng.next(), 0.8) * (WORLD_R - 6);
    const x = Math.cos(a) * r; const z = Math.sin(a) * r;
    const rr = rng.range(0.4, 1.3);
    if (inPond(x, z)) continue;
    world.rocks.push({ x, z, r: rr });
  }
  for (let i = 0; i < 18; i += 1) {
    const a = rng.next() * Math.PI * 2;
    const r = 6 + rng.next() * 30;
    const x = Math.cos(a) * r; const z = Math.sin(a) * r;
    const rot = rng.next() * Math.PI;
    const len = rng.range(2.2, 4.2); const lr = rng.range(0.28, 0.45);
    if (inPond(x, z)) continue;
    world.logs.push({ x, z, rot, len, r: lr });
  }
  for (let i = 0; i < 90; i += 1) {
    const a = rng.next() * Math.PI * 2;
    const r = 3 + Math.pow(rng.next(), 0.7) * (WORLD_R - 5);
    const x = Math.cos(a) * r; const z = Math.sin(a) * r;
    const br = rng.range(0.5, 1.1);
    if (inPond(x, z)) continue;
    world.bushes.push({ x, z, r: br });
  }
  for (let i = 0; i < 520; i += 1) {
    const a = rng.next() * Math.PI * 2;
    const r = 1 + Math.pow(rng.next(), 0.6) * (WORLD_R - 2);
    world.grass.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, s: rng.range(0.5, 1.3), rot: rng.next() * Math.PI });
  }

  // Gather nodes, scattered in the clearing and the near forest.
  function scatterNodes(list, kind, n, rMin, rMax) {
    for (let i = 0; i < n; i += 1) {
      const a = rng.next() * Math.PI * 2;
      const r = rMin + rng.next() * (rMax - rMin);
      const x = Math.cos(a) * r; const z = Math.sin(a) * r;
      if (inPond(x, z)) continue; // never in the pond (draws already made)
      list.push({ x, z, kind, hp: kind === 'rock' ? 3 : 2 });
    }
  }
  scatterNodes(world.herbs, 'herb', 10, 3, 26);
  scatterNodes(world.berries, 'berry', 8, 4, 28);
  scatterNodes(world.branches, 'branch', 10, 3, 30);
  scatterNodes(world.flints, 'rock', 8, 4, 26);
  scatterNodes(world.grassClumps, 'grass', 10, 3, 24);
  // Pond rim: a few round boulders at the water's edge (drawn last, so
  // they cannot shift any earlier placement).
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 + rng.next() * 0.5;
    const rr = POND.r + 0.5 + rng.next() * 0.6;
    world.rocks.push({
      x: POND.x + Math.cos(a) * rr, z: POND.z + Math.sin(a) * rr,
      r: rng.range(0.22, 0.45),
    });
  }
  return world;
}

export function allNodes(world) {
  return [...world.herbs, ...world.berries, ...world.branches, ...world.flints, ...world.grassClumps];
}

export function nearestNode(world, x, z, range) {
  let best = null; let bd = range * range;
  for (const n of allNodes(world)) {
    if (n.hp <= 0) continue;
    const d = dist2(x, z, n.x, n.z);
    if (d < bd) { bd = d; best = n; }
  }
  return best;
}

// Push a circle (player) out of tree trunks and rocks. Returns {x, z}.
export function collideSolids(world, x, z, r) {
  for (const t of world.trees) {
    const tr = 0.35 * t.h;
    const dx = x - t.x; const dz = z - t.z;
    const d2 = dx * dx + dz * dz;
    const min = r + tr;
    if (d2 < min * min && d2 > 0.0001) {
      const d = Math.sqrt(d2);
      x = t.x + (dx / d) * min;
      z = t.z + (dz / d) * min;
    }
  }
  for (const rock of world.rocks) {
    const dx = x - rock.x; const dz = z - rock.z;
    const d2 = dx * dx + dz * dz;
    const min = r + rock.r * 0.8;
    if (d2 < min * min && d2 > 0.0001) {
      const d = Math.sqrt(d2);
      x = rock.x + (dx / d) * min;
      z = rock.z + (dz / d) * min;
    }
  }
  // Keep the player inside the forest.
  const rr = Math.hypot(x, z);
  if (rr > WORLD_R) {
    x = (x / rr) * WORLD_R;
    z = (z / rr) * WORLD_R;
  }
  return { x, z };
}

// Is the line of sight from (x1,z1) to (x2,z2) blocked by a tree trunk,
// a bush, or a brush blind? Used for deer alertness: a crouched hunter
// behind cover is hard to spot.
export function isHidden(world, x1, z1, x2, z2, blinds) {
  const dx = x2 - x1; const dz = z2 - z1;
  const len2 = dx * dx + dz * dz;
  if (len2 < 0.01) return false;
  const check = (cx, cz, r) => {
    const t = clamp(((cx - x1) * dx + (cz - z1) * dz) / len2, 0, 1);
    const px = x1 + dx * t; const pz = z1 + dz * t;
    return dist2(cx, cz, px, pz) < r * r;
  };
  for (const t of world.trees) {
    if (check(t.x, t.z, 0.9)) return true;
  }
  for (const b of world.bushes) {
    if (check(b.x, b.z, b.r + 0.5)) return true;
  }
  for (const bl of blinds || []) {
    if (check(bl.x, bl.z, 2.2)) return true;
  }
  return false;
}
