// Sagebrush Forest — the forest itself: terrain, trees, undergrowth,
// rocks, logs, gather nodes. One job: turn the seeded world into meshes.
// Trees are InstancedMesh (few draw calls); foliage gets
// per-instance colour jitter so no two trees read the same.
import * as THREE from '../vendor/three.module.min.js';
import { terrainHeight, pathDist } from './world.js';
import { RNG, fbm, clamp, lerp } from './random.js';
import { PALETTE, POND } from './config.js';
import { groundTexture, barkTexture, canopyTexture, stoneTexture, stoneNormalTexture, stoneRoughnessTexture, barkNormalTexture, barkRoughnessTexture, groundNormalTexture, groundRoughnessTexture, waterNormalTexture } from './textures.js';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

function jitterColor(base, amt, rng, hueShift = 0) {
  _c.set(base);
  const h = hueShift + (rng() - 0.5) * amt;
  const l = (rng() - 0.5) * amt * 0.7;
  _c.offsetHSL(h, 0, l);
  return _c.clone();
}

// A round, irregular boulder: a sphere whose radius is wobbled by smooth
// seeded fbm noise, then smoothed. Broad gentle bumps — reads as a natural
// stone, never a block (and never crumpled paper: white-noise hash per
// vertex spikes too sharply). The user called the boxy rocks out by name.
export function noisyBoulderGeo(seed, amp = 0.18) {
  const geo = new THREE.SphereGeometry(1, 32, 24);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i);
    const n = 1 + fbm(v.x * 1.2 + seed * 0.7, v.y * 1.2 + v.z * 1.1, seed, 3) * amp;
    v.multiplyScalar(n);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

export function createTerrain(seed) {
  const size = 130; const seg = 120;
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cGrass = new THREE.Color(PALETTE.groundGrass);
  const cDry = new THREE.Color(PALETTE.groundGrassDry);
  const cDirt = new THREE.Color(PALETTE.groundDirt);
  const cPath = new THREE.Color(PALETTE.pathDirt);
  const cDapple = new THREE.Color('#d9c98e');
  const cMoss = new THREE.Color('#3d5c2e');
  const cWet = new THREE.Color('#2e2620'); // dark wet mud at the pond bank
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i); const z = pos.getZ(i);
    pos.setY(i, terrainHeight(x, z, seed));
    const n = fbm(x * 0.06 + 3.1, z * 0.06 + 8.7, seed, 3); // -1..1
    const dry = clamp((n + 0.25) * 0.8, 0, 1);
    _c.copy(cGrass).lerp(cDry, dry * 0.7);
    // Dirt patches where the ground is worn.
    const worn = clamp((fbm(x * 0.11 + 11, z * 0.11 + 4, seed + 5, 2) - 0.25) * 1.6, 0, 1);
    _c.lerp(cDirt, worn * 0.45);
    // Moss: dark green damp patches under the canopy.
    const moss = clamp((fbm(x * 0.2 + 51, z * 0.2 + 9, seed + 13, 2) - 0.3) * 1.4, 0, 1);
    _c.lerp(cMoss, moss * 0.4);
    // The path: a dirt stripe along the curve, feathered at the edges.
    const pd = pathDist(x, z);
    const path = 1 - clamp((pd - 0.9) / 1.1, 0, 1);
    _c.lerp(cPath, path * 0.85);
    // Sun dapples: warm light breaking through the canopy, soft patches
    // a few metres across on the forest floor.
    const dap = fbm(x * 0.16 + 31.7, z * 0.16 + 17.3, seed + 9, 3);
    const dapAmt = clamp((dap - 0.28) * 1.1, 0, 1) * 0.5;
    _c.lerp(cDapple, dapAmt);
    // Wet bank: dark damp mud ringing the pond (fades out 1.6 m past the rim).
    const pdd = Math.hypot(x - POND.x, z - POND.z);
    const wet = 1 - clamp((pdd - POND.r) / 1.6, 0, 1);
    _c.lerp(cWet, wet * 0.55);
    colors[i * 3] = _c.r; colors[i * 3 + 1] = _c.g; colors[i * 3 + 2] = _c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const tex = new THREE.CanvasTexture(groundTexture());
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(26, 26);
  tex.colorSpace = THREE.SRGBColorSpace;
  const nTex = new THREE.CanvasTexture(groundNormalTexture());
  nTex.wrapS = THREE.RepeatWrapping; nTex.wrapT = THREE.RepeatWrapping;
  nTex.repeat.set(26, 26);
  const rTex = new THREE.CanvasTexture(groundRoughnessTexture());
  rTex.wrapS = THREE.RepeatWrapping; rTex.wrapT = THREE.RepeatWrapping;
  rTex.repeat.set(26, 26);
  const mat = new THREE.MeshStandardMaterial({
    map: tex, vertexColors: true, roughness: 1, metalness: 0,
    normalMap: nTex, normalScale: new THREE.Vector2(0.6, 0.6),
    roughnessMap: rTex,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

export function createPond(world) {
  const group = new THREE.Group();
  const seed = world.seed;
  // Water: a flat disc with a wobbled, irregular rim (seeded fbm on the
  // rim radius — never a perfect circle), sitting in the terrain bowl
  // 0.22 m below the surrounding ground. PBR water: dark blue-green,
  // almost no roughness so it mirrors the sky env, ripple normal map.
  const geo = new THREE.CircleGeometry(POND.r, 48);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i); const z = pos.getZ(i);
    const rr = Math.hypot(x, z);
    if (rr < 0.1) continue;
    const a = Math.atan2(z, x);
    const wob = 1 + 0.16 * fbm(Math.cos(a) * 1.3 + 7, Math.sin(a) * 1.3 + 3, seed + 4242, 2);
    pos.setX(i, x * wob);
    pos.setZ(i, z * wob);
  }
  geo.computeVertexNormals();
  const nTex = new THREE.CanvasTexture(waterNormalTexture());
  nTex.wrapS = THREE.RepeatWrapping; nTex.wrapT = THREE.RepeatWrapping;
  nTex.repeat.set(3, 3);
  const waterMat = new THREE.MeshStandardMaterial({
    color: '#1a352c', roughness: 0.08, metalness: 0,
    normalMap: nTex, normalScale: new THREE.Vector2(0.4, 0.4),
    envMapIntensity: 1.1, // render.js re-sets this per frame (day 1.1 -> night 0.25)
  });
  const water = new THREE.Mesh(geo, waterMat);
  // Water level: the dip bottom is -0.55, so terrainHeight(center) + 0.33
  // puts the surface 0.22 m below the undipped ground, 0.33 m above the bowl.
  water.position.set(POND.x, terrainHeight(POND.x, POND.z, seed) + 0.33, POND.z);
  water.receiveShadow = true;
  group.add(water);
  return { group, waterMat };
}

export function createTrees(world) {
  const group = new THREE.Group();
  const pines = world.trees.filter((t) => t.type === 'pine');
  const oaks = world.trees.filter((t) => t.type === 'oak');
  const rng = new RNG(world.seed + 500);

  // ---- Pine trunks (instanced) ----
  const trunkGeo = new THREE.CylinderGeometry(0.13, 0.26, 3.4, 12);
  trunkGeo.translate(0, 1.7, 0);
  const barkTex = new THREE.CanvasTexture(barkTexture());
  barkTex.colorSpace = THREE.SRGBColorSpace;
  const barkNTex = new THREE.CanvasTexture(barkNormalTexture());
  const barkRTex = new THREE.CanvasTexture(barkRoughnessTexture());
  const trunkMat = new THREE.MeshStandardMaterial({
    map: barkTex, roughness: 1,
    normalMap: barkNTex, normalScale: new THREE.Vector2(0.8, 0.8),
    roughnessMap: barkRTex,
  });
  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, world.trees.length);
  trunkInst.castShadow = true;
  trunkInst.receiveShadow = true;
  // ---- Pine cones (5 per tree, instanced) ----
  // 16 segments, smooth-shaded, leaf-mottled canopy map: soft foliage,
  // not faceted cones.
  const coneGeo = new THREE.ConeGeometry(1, 1, 16);
  coneGeo.translate(0, 0.5, 0);
  const canopyTex = new THREE.CanvasTexture(canopyTexture());
  canopyTex.colorSpace = THREE.SRGBColorSpace;
  const coneMat = new THREE.MeshStandardMaterial({
    map: canopyTex, roughness: 0.95, flatShading: false,
  });
  const coneInst = new THREE.InstancedMesh(coneGeo, coneMat, pines.length * 5);
  coneInst.castShadow = true;
  coneInst.receiveShadow = true;
  // ---- Oak trunks (instanced) ----
  const oakTrunkGeo = new THREE.CylinderGeometry(0.2, 0.34, 2.4, 12);
  oakTrunkGeo.translate(0, 1.2, 0);
  const oakTrunkInst = new THREE.InstancedMesh(oakTrunkGeo, trunkMat, oaks.length);
  oakTrunkInst.castShadow = true;
  oakTrunkInst.receiveShadow = true;
  // ---- Oak foliage blobs (4 per tree, instanced) ----
  // Detail-3 icosahedra, smooth-shaded, leaf-mottled canopy map:
  // round canopies with visible leaf texture.
  const blobGeo = new THREE.IcosahedronGeometry(1, 3);
  const blobMat = new THREE.MeshStandardMaterial({
    map: canopyTex, roughness: 0.95, flatShading: false,
  });
  const blobInst = new THREE.InstancedMesh(blobGeo, blobMat, oaks.length * 4);
  blobInst.castShadow = true;
  blobInst.receiveShadow = true;

  const seed = world.seed;
  let ti = 0; let ci = 0; let oi = 0; let bi = 0;
  for (const t of world.trees) {
    const gy = terrainHeight(t.x, t.z, seed);
    const lean = t.lean || 0;
    if (t.type === 'pine') {
      _e.set(lean, t.rot, 0); _q.setFromEuler(_e);
      _v.set(t.x, gy - 0.1, t.z); _s.set(t.h, t.h, t.h);
      _m.compose(_v, _q, _s);
      trunkInst.setMatrixAt(ti, _m);
      trunkInst.setColorAt(ti, jitterColor(PALETTE.trunk, 0.05, rng.next));
      ti += 1;
      // Per-tree canopy shape: each pine gets its own radius/height
      // multipliers, so the forest stops reading as a stamp.
      const vr = 0.85 + rng.next() * 0.3;
      const vh = 0.9 + rng.next() * 0.2;
      const layers = [
        { y: 2.1, r: 1.65, h: 2.6, c: PALETTE.pineDark },
        { y: 3.6, r: 1.25, h: 2.3, c: PALETTE.pineMid },
        { y: 5.0, r: 0.85, h: 2.0, c: PALETTE.pineLight },
        { y: 6.2, r: 0.5, h: 1.5, c: PALETTE.pineLight },
        { y: 7.1, r: 0.3, h: 1.1, c: PALETTE.pineLight },
      ];
      for (const L of layers) {
        _e.set(lean, t.rot, 0); _q.setFromEuler(_e);
        _v.set(t.x, gy + L.y * vh * t.h - 0.1, t.z);
        _s.set(L.r * vr * t.h, L.h * vh * t.h, L.r * vr * t.h);
        _m.compose(_v, _q, _s);
        coneInst.setMatrixAt(ci, _m);
        coneInst.setColorAt(ci, jitterColor(L.c, 0.13, rng.next, t.hue || 0));
        ci += 1;
      }
    } else {
      _e.set(lean, t.rot, 0); _q.setFromEuler(_e);
      _v.set(t.x, gy - 0.1, t.z); _s.set(t.h, t.h, t.h);
      _m.compose(_v, _q, _s);
      oakTrunkInst.setMatrixAt(oi, _m);
      oakTrunkInst.setColorAt(oi, jitterColor(PALETTE.trunkDark, 0.05, rng.next));
      oi += 1;
      const blobs = [
        { dx: 0, dy: 3.1, dz: 0, r: 1.7, c: PALETTE.oakMid },
        { dx: 1.1, dy: 2.5, dz: 0.4, r: 1.25, c: PALETTE.oakLight },
        { dx: -1.0, dy: 2.6, dz: -0.5, r: 1.3, c: PALETTE.oakDark },
        { dx: 0.2, dy: 3.9, dz: -0.3, r: 1.1, c: PALETTE.oakLight },
      ];
      for (const B of blobs) {
        // Per-blob jitter: no two oak crowns are the same lump.
        const jr = 0.88 + rng.next() * 0.24;
        const jx = (rng.next() - 0.5) * 0.3;
        const jz = (rng.next() - 0.5) * 0.3;
        const jy = (rng.next() - 0.5) * 0.2;
        _e.set(0, t.rot, 0); _q.setFromEuler(_e);
        _v.set(t.x + (B.dx + jx) * t.h, gy + (B.dy + jy) * t.h, t.z + (B.dz + jz) * t.h);
        _s.set(B.r * jr * t.h, B.r * 0.82 * jr * t.h, B.r * jr * t.h);
        _m.compose(_v, _q, _s);
        blobInst.setMatrixAt(bi, _m);
        blobInst.setColorAt(bi, jitterColor(B.c, 0.14, rng.next, t.hue || 0));
        bi += 1;
      }
    }
  }
  trunkInst.count = ti; coneInst.count = ci;
  oakTrunkInst.count = oi; blobInst.count = bi;
  trunkInst.instanceMatrix.needsUpdate = true;
  coneInst.instanceMatrix.needsUpdate = true;
  oakTrunkInst.instanceMatrix.needsUpdate = true;
  blobInst.instanceMatrix.needsUpdate = true;
  if (trunkInst.instanceColor) trunkInst.instanceColor.needsUpdate = true;
  if (coneInst.instanceColor) coneInst.instanceColor.needsUpdate = true;
  if (oakTrunkInst.instanceColor) oakTrunkInst.instanceColor.needsUpdate = true;
  if (blobInst.instanceColor) blobInst.instanceColor.needsUpdate = true;
  group.add(trunkInst, coneInst, oakTrunkInst, blobInst);
  return group;
}

export function createUndergrowth(world) {
  const group = new THREE.Group();
  const seed = world.seed;
  const rng = new RNG(seed + 900);

  // Bushes / ferns: flattened dark blobs.
  const bushGeo = new THREE.IcosahedronGeometry(1, 0);
  const bushMat = new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true });
  const bushes = new THREE.InstancedMesh(bushGeo, bushMat, world.bushes.length);
  world.bushes.forEach((b, i) => {
    const gy = terrainHeight(b.x, b.z, seed);
    _e.set(0, rng.next() * Math.PI, 0); _q.setFromEuler(_e);
    _v.set(b.x, gy + b.r * 0.35, b.z);
    _s.set(b.r * 1.4, b.r * 0.7, b.r * 1.4);
    _m.compose(_v, _q, _s);
    bushes.setMatrixAt(i, _m);
    bushes.setColorAt(i, jitterColor('#46543f', 0.1, rng.next));
  });
  bushes.instanceMatrix.needsUpdate = true;
  if (bushes.instanceColor) bushes.instanceColor.needsUpdate = true;
  group.add(bushes);

  // Rocks: round, irregular boulders (seeded-noise sphere, smooth-shaded)
  // with a full PBR stone surface — colour speckle + cracks + lichen,
  // normal relief, roughness variation. Natural stone, never a block.
  const rockGeo = noisyBoulderGeo(seed, 0.18);
  const stoneTex = new THREE.CanvasTexture(stoneTexture());
  stoneTex.colorSpace = THREE.SRGBColorSpace;
  const stoneNTex = new THREE.CanvasTexture(stoneNormalTexture());
  const stoneRTex = new THREE.CanvasTexture(stoneRoughnessTexture());
  const rockMat = new THREE.MeshStandardMaterial({
    map: stoneTex, roughness: 0.95, flatShading: false,
    normalMap: stoneNTex, normalScale: new THREE.Vector2(0.9, 0.9),
    roughnessMap: stoneRTex,
  });
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, world.rocks.length);
  world.rocks.forEach((r, i) => {
    const gy = terrainHeight(r.x, r.z, seed);
    _e.set(rng.next() * 0.6, rng.next() * Math.PI, rng.next() * 0.6);
    _q.setFromEuler(_e);
    _v.set(r.x, gy + r.r * 0.25, r.z);
    _s.set(r.r, r.r * 0.7, r.r);
    _m.compose(_v, _q, _s);
    rocks.setMatrixAt(i, _m);
    rocks.setColorAt(i, jitterColor(PALETTE.rock, 0.08, rng.next));
  });
  rocks.instanceMatrix.needsUpdate = true;
  rocks.castShadow = true;
  if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
  group.add(rocks);

  // Ferns are GONE (user feedback 1 Des: the little green triangles in
  // the grass): the low cone rosettes read as exactly the triangles the
  // user asked to remove. The ground keeps its PBR texture, leaf litter,
  // bushes and the pond — no replacement cones.
  //
  // Leaf litter: small flat autumn leaves scattered on the forest floor.
  const litGeo = new THREE.CircleGeometry(0.45, 6);
  const litMat = new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide });
  const litRng = new RNG(seed + 903);
  const litCount = 130;
  const litter = new THREE.InstancedMesh(litGeo, litMat, litCount);
  {
    let placed = 0; let guard = 0;
    const litColors = ['#a8875a', '#b07a3e', '#c9a227', '#8a6f4d'];
    while (placed < litCount && guard < 3000) {
      guard += 1;
      const a = litRng.next() * Math.PI * 2;
      const r = 2 + Math.pow(litRng.next(), 0.6) * 50;
      const x = Math.cos(a) * r; const z = Math.sin(a) * r;
      if (pathDist(x, z) < 1.2) continue;
      const gy = terrainHeight(x, z, seed);
      const s = 0.6 + litRng.next() * 0.9;
      _e.set(-Math.PI / 2 + (litRng.next() - 0.5) * 0.35, litRng.next() * Math.PI, (litRng.next() - 0.5) * 0.35);
      _q.setFromEuler(_e);
      _v.set(x, gy + 0.05, z);
      _s.set(s, s, s);
      _m.compose(_v, _q, _s);
      litter.setMatrixAt(placed, _m);
      litter.setColorAt(placed, jitterColor(litColors[Math.floor(litRng.next() * litColors.length)], 0.1, litRng.next));
      placed += 1;
    }
    litter.count = placed;
  }
  litter.instanceMatrix.needsUpdate = true;
  if (litter.instanceColor) litter.instanceColor.needsUpdate = true;
  group.add(litter);

  // Fallen logs: bark cylinders lying flat.
  const logGeo = new THREE.CylinderGeometry(0.3, 0.36, 1, 12);
  logGeo.rotateZ(Math.PI / 2);
  const barkTex = new THREE.CanvasTexture(barkTexture());
  barkTex.colorSpace = THREE.SRGBColorSpace;
  const logNTex = new THREE.CanvasTexture(barkNormalTexture());
  const logRTex = new THREE.CanvasTexture(barkRoughnessTexture());
  const logMat = new THREE.MeshStandardMaterial({
    map: barkTex, roughness: 1,
    normalMap: logNTex, normalScale: new THREE.Vector2(0.8, 0.8),
    roughnessMap: logRTex,
  });
  const logs = new THREE.InstancedMesh(logGeo, logMat, world.logs.length);
  world.logs.forEach((L, i) => {
    const gy = terrainHeight(L.x, L.z, seed);
    _e.set(0, L.rot, 0); _q.setFromEuler(_e);
    _v.set(L.x, gy + L.r * 0.7, L.z);
    _s.set(L.len, L.r / 0.3, L.r / 0.3);
    _m.compose(_v, _q, _s);
    logs.setMatrixAt(i, _m);
  });
  logs.instanceMatrix.needsUpdate = true;
  logs.castShadow = true;
  group.add(logs);
  return group;
}

// Gather-node visuals. Returns { group, sync() } — sync hides nodes whose
// hp ran out, so a harvested node really disappears from the frame.
export function createNodeMeshes(world) {
  const group = new THREE.Group();
  const seed = world.seed;
  const stemMat = new THREE.MeshStandardMaterial({ color: '#5d7f3a', roughness: 1 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: '#f2ead8', roughness: 0.8 });
  const berryMat = new THREE.MeshStandardMaterial({ color: '#e5484d', roughness: 0.6 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#33502a', roughness: 1, flatShading: true });
  const woodMat = new THREE.MeshStandardMaterial({ color: '#b07a3e', roughness: 1 });
  const flintTex = new THREE.CanvasTexture(stoneTexture());
  flintTex.colorSpace = THREE.SRGBColorSpace;
  const flintNTex = new THREE.CanvasTexture(stoneNormalTexture());
  const flintRTex = new THREE.CanvasTexture(stoneRoughnessTexture());
  const flintMat = new THREE.MeshStandardMaterial({
    map: flintTex, roughness: 0.9, flatShading: false,
    normalMap: flintNTex, normalScale: new THREE.Vector2(0.9, 0.9),
    roughnessMap: flintRTex,
  });
  const grassMat = new THREE.MeshStandardMaterial({ color: '#a8934a', roughness: 1, flatShading: true });
  const entries = [];
  const flintGeo = noisyBoulderGeo(seed + 31, 0.2); // one shared round flint
  const all = [
    ...world.herbs, ...world.berries, ...world.branches, ...world.flints, ...world.grassClumps,
  ];
  for (const n of all) {
    const gy = terrainHeight(n.x, n.z, seed);
    const g = new THREE.Group();
    g.position.set(n.x, gy, n.z);
    if (n.kind === 'herb') {
      for (let i = 0; i < 3; i += 1) {
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.55, 4), stemMat);
        stem.position.set((i - 1) * 0.12, 0.27, (i % 2) * 0.1 - 0.05);
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), whiteMat);
        dot.position.set((i - 1) * 0.12, 0.58, (i % 2) * 0.1 - 0.05);
        g.add(stem, dot);
      }
    } else if (n.kind === 'berry') {
      const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 0), leafMat);
      bush.position.y = 0.35; bush.scale.y = 0.7;
      g.add(bush);
      for (let i = 0; i < 5; i += 1) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), berryMat);
        const a = (i / 5) * Math.PI * 2;
        b.position.set(Math.cos(a) * 0.42, 0.35 + (i % 2) * 0.16, Math.sin(a) * 0.42);
        g.add(b);
      }
    } else if (n.kind === 'branch') {
      for (let i = 0; i < 3; i += 1) {
        const br = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.9, 5), woodMat);
        br.rotation.set(Math.PI / 2, 0, (i * 1.1) - 0.5);
        br.position.set(0, 0.08 + i * 0.07, 0);
        g.add(br);
      }
    } else if (n.kind === 'rock') {
      const r = new THREE.Mesh(flintGeo, flintMat);
      r.scale.set(0.32, 0.22, 0.32);
      r.position.y = 0.2;
      g.add(r);
    } else if (n.kind === 'grass') {
      for (let i = 0; i < 5; i += 1) {
        const blade = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.6, 4), grassMat);
        const a = (i / 5) * Math.PI * 2;
        blade.position.set(Math.cos(a) * 0.16, 0.3, Math.sin(a) * 0.16);
        blade.rotation.z = Math.cos(a) * 0.25;
        blade.rotation.x = -Math.sin(a) * 0.25;
        g.add(blade);
      }
    }
    g.traverse((m) => { if (m.isMesh) m.castShadow = true; });
    group.add(g);
    entries.push({ node: n, group: g });
  }
  return {
    group,
    sync() {
      for (const e of entries) e.group.visible = e.node.hp > 0;
    },
  };
}
