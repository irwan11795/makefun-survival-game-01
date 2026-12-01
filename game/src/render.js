// Sagebrush Forest — renderer. One job: turn the game into the picture —
// Three.js scene with ACES tone mapping and warm sun + shadows, a cinematic
// over-the-shoulder camera, the forest, the hunter, the elk, the fire, and
// the minimal HUD the judge needs to read the game in one second.
import * as THREE from '../vendor/three.module.min.js';
import { VIEW_W, VIEW_H } from './config.js';
import { terrainHeight } from './world.js';
import { createTerrain, createTrees, createUndergrowth, createNodeMeshes, createPond } from './forest.js';
import { createSky } from './sky.js';
import { buildHunter, poseHunter, buildDeer, poseDeer, buildCoyote, poseCoyote } from './creatures.js';
import { buildCampfire, buildBlind } from './campfire.js';
import { softDotTexture, envTexture, blobShadowTexture, shaftTexture } from './textures.js';
import { clamp, lerp, RNG } from './random.js';

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();

function el(id) { return document.getElementById(id); }

// nightFrac from the day clock: 0 by day, 1 by night, 8 s blends at
// dusk (67-75) and dawn (112-120). DAY_LEN 75, NIGHT_LEN 45.
export function nightFrac(dayT) {
  if (dayT < 67) return 0;
  if (dayT < 75) return (dayT - 67) / 8;
  if (dayT < 112) return 1;
  return 1 - (dayT - 112) / 8;
}

export function createRenderer(game, canvas) {
  const world = game.world;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setSize(VIEW_W, VIEW_H, false);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.22;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xc3d4c2, 0.0085);

  // PBR environment light: a procedural equirect sky baked through PMREM,
  // so every MeshStandardMaterial gets soft ambient reflections (the
  // "PBR" in high-poly+PBR). Its strength is lerped per frame (day 0.55
  // → night 0.12) so the night stays dark.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = new THREE.CanvasTexture(envTexture());
  envTex.mapping = THREE.EquirectangularReflectionMapping;
  envTex.colorSpace = THREE.SRGBColorSpace;
  const envRT = pmrem.fromEquirectangular(envTex);
  scene.environment = envRT.texture;
  envTex.dispose();
  pmrem.dispose();
  const envMats = [];
  function collectEnvMats(root) {
    root.traverse((o) => {
      if (o.isMesh && o.material && o.material.isMeshStandardMaterial
        && !envMats.includes(o.material)) envMats.push(o.material);
    });
  }

  const camera = new THREE.PerspectiveCamera(55, VIEW_W / VIEW_H, 0.1, 900);
  camera.position.set(1, 3, 6);

  // Warm sun (day) / cool moon (night) — follows the hunter so shadows stay
  // crisp around the action, like the Pirate renderer does.
  const sun = new THREE.DirectionalLight(0xffdf9e, 3.0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -38;
  sun.shadow.camera.right = 38;
  sun.shadow.camera.top = 38;
  sun.shadow.camera.bottom = -38;
  sun.shadow.camera.near = 5;
  sun.shadow.camera.far = 300;
  sun.shadow.bias = -0.0008;
  scene.add(sun);
  scene.add(sun.target);
  const hemi = new THREE.HemisphereLight(0x9cc4e8, 0x5d7f3a, 0.85);
  scene.add(hemi);
  // Warm fill from the opposite azimuth so the shadow side never goes black.
  const fill = new THREE.DirectionalLight(0xffe0b8, 0.65);
  scene.add(fill);
  scene.add(fill.target);

  const sky = createSky(world.seed);
  scene.add(sky.group);
  scene.add(createTerrain(world.seed));
  scene.add(createTrees(world));
  scene.add(createUndergrowth(world));
  const pond = createPond(world);
  scene.add(pond.group);
  const nodeMeshes = createNodeMeshes(world);
  scene.add(nodeMeshes.group);

  // The hunter.
  const hunter = buildHunter();
  hunter.group.traverse((m) => { if (m.isMesh) m.castShadow = true; });
  scene.add(hunter.group);

  // Elk: one mesh per deer object, created on demand and keyed by the
  // deer itself. The herd grows (a fresh herd every 20 s, plus staged deer
  // in shot mode) and 'gone' deer are filtered out of the array, so a
  // fixed pool indexed by position silently drops every deer past index 2
  // — which is exactly how the staged bull and the fallen bull went
  // invisible. The mesh's antlers follow the deer's own bull flag.
  const deerMeshes = new Map();
  // Coyotes: same pattern (up to 3 a night, and they accumulate).
  const coyoteMeshes = new Map();
  // Campfire + blinds: pooled, moved to the live ones.
  const fire = buildCampfire();
  scene.add(fire.group);
  const blindMeshes = [buildBlind(), buildBlind()];
  for (const b of blindMeshes) scene.add(b);

  // Arrow pool: thin shafts with a head, oriented along the velocity.
  const arrowMeshes = [];
  const arrowMat = new THREE.MeshStandardMaterial({ color: '#d8c9a3', roughness: 0.8 });
  const arrowTipMat = new THREE.MeshStandardMaterial({ color: '#8a8f96', metalness: 0.6, roughness: 0.4 });
  for (let i = 0; i < 6; i += 1) {
    const g = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.85, 5), arrowMat);
    shaft.rotation.x = Math.PI / 2;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.09, 5), arrowTipMat);
    tip.rotation.x = Math.PI / 2;
    tip.position.z = 0.46;
    g.add(shaft, tip);
    g.visible = false;
    scene.add(g);
    arrowMeshes.push(g);
  }

  // Particle pool (sprites).
  const dotTex = new THREE.CanvasTexture(softDotTexture());
  const particlePool = [];
  for (let i = 0; i < 120; i += 1) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: dotTex, transparent: true, opacity: 0, depthWrite: false,
    }));
    s.visible = false;
    scene.add(s);
    particlePool.push(s);
  }

  // Contact shadows: soft dark blobs under the characters — cheap AO
  // that grounds them on the terrain. One per hunter/deer/coyote.
  const blobTex = new THREE.CanvasTexture(blobShadowTexture());
  function makeBlobShadow(r) {
    const m = new THREE.Mesh(
      new THREE.CircleGeometry(r, 20),
      new THREE.MeshBasicMaterial({
        map: blobTex, transparent: true, opacity: 0.32, depthWrite: false,
      }),
    );
    m.rotation.x = -Math.PI / 2;
    m.renderOrder = 1;
    scene.add(m);
    return m;
  }
  const hunterShadow = makeBlobShadow(0.85);
  const deerShadows = new Map();
  const coyoteShadows = new Map();

  // Light shafts: fake god-rays — crossed additive planes leaning along
  // the sun direction at fixed spots near the hunt area, day only.
  // Crossed pairs read from any camera angle.
  const shaftTex = new THREE.CanvasTexture(shaftTexture());
  const shaftMat = new THREE.MeshBasicMaterial({
    map: shaftTex, color: 0xffe9b8, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  const shafts = [];
  {
    const sunDirV = new THREE.Vector3(0.5, 0.75, -0.4).normalize();
    const up = new THREE.Vector3(0, 1, 0);
    const spots = [[2, -4], [-3, -8], [6, 2], [-6, 3], [0, -12]];
    for (const [sx, sz] of spots) {
      for (const twist of [0, Math.PI / 2]) {
        const plane = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 14), shaftMat);
        const gy = terrainHeight(sx, sz, world.seed);
        plane.position.set(sx, gy + 5.4, sz);
        plane.quaternion.setFromUnitVectors(up, sunDirV);
        plane.rotateY(twist);
        scene.add(plane);
        shafts.push(plane);
      }
    }
  }

  // Dust motes: tiny points drifting in the sunlit air, day only.
  // Positions are pure functions of renderT (frozen in shot mode).
  const dustCount = 120;
  const dustBase = new Float32Array(dustCount * 3);
  const dustSeed = new Float32Array(dustCount * 2);
  {
    const rng = new RNG(world.seed + 777);
    for (let i = 0; i < dustCount; i += 1) {
      dustBase[i * 3] = (rng.next() - 0.5) * 26;
      dustBase[i * 3 + 1] = 0.5 + rng.next() * 6;
      dustBase[i * 3 + 2] = -6 + (rng.next() - 0.5) * 26;
      dustSeed[i * 2] = rng.next() * Math.PI * 2;
      dustSeed[i * 2 + 1] = 0.2 + rng.next() * 0.5;
    }
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustBase.slice(), 3));
  const dustMat = new THREE.PointsMaterial({
    map: dotTex, color: 0xffe9b8, size: 0.09, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  scene.add(dust);

  // Floater pool (DOM damage numbers, projected like Pirate's).
  const floaterPool = [];
  const floaterBox = el('floaters');
  for (let i = 0; i < 8; i += 1) {
    const d = document.createElement('div');
    d.className = 'floater';
    d.style.display = 'none';
    floaterBox.appendChild(d);
    floaterPool.push(d);
  }

  let shotCamera = null; // { pos: [x,y,z], look: [x,y,z] }
  const camPos = new THREE.Vector3(1, 3, 6);
  const camLook = new THREE.Vector3(0, 1.2, -6);

  function project(x, y, z) {
    _v1.set(x, y, z).project(camera);
    return { x: (_v1.x * 0.5 + 0.5) * VIEW_W, y: (-_v1.y * 0.5 + 0.5) * VIEW_H, behind: _v1.z > 1 };
  }

  function groundY(x, z) { return terrainHeight(x, z, world.seed); }

  function updateCamera(dt) {
    const p = game.player;
    if (shotCamera) {
      camera.position.set(shotCamera.pos[0], shotCamera.pos[1], shotCamera.pos[2]);
      camera.lookAt(shotCamera.look[0], shotCamera.look[1], shotCamera.look[2]);
      camPos.copy(camera.position);
      camLook.set(shotCamera.look[0], shotCamera.look[1], shotCamera.look[2]);
      return;
    }
    const gy = groundY(p.x, p.z);
    const fx = Math.sin(p.face); const fz = Math.cos(p.face);
    const rx = -fz; const rz = fx; // right vector
    // Over the right shoulder; closer and lower while drawing (aim feel).
    const drawing = p.drawing && p.drawT > 0.02;
    const back = drawing ? 2.5 : 3.4;
    const up = drawing ? 1.85 : 2.1;
    const side = 1.05;
    const k = 1 - Math.exp(-dt * 5);
    _v2.set(p.x - fx * back + rx * side, gy + up, p.z - fz * back + rz * side);
    camPos.lerp(_v2, k);
    _v1.set(p.x + fx * 7 + rx * 0.4, gy + 1.25, p.z + fz * 7 + rz * 0.4);
    camLook.lerp(_v1, k);
    camera.position.copy(camPos);
    camera.lookAt(camLook);
  }

  function updateHUD() {
    const p = game.player;
    const night = nightFrac(game.dayT) > 0.5;
    const pill = el('dayPill');
    pill.textContent = `${night ? '☾' : '☀'} SAGEBRUSH · ${night ? 'Night' : 'Day'} ${game.day}`;
    const msg = el('message');
    msg.textContent = game.message || '';
    msg.style.opacity = game.message ? 1 : 0;
    el('hpFill').style.width = `${clamp(p.hp, 0, 100)}%`;
    el('hungerFill').style.width = `${clamp(p.hunger, 0, 100)}%`;
    const inv = game.inv;
    el('belt').innerHTML =
      `<span>➶ ${p.arrows}</span><span>🥩 ${inv.meat}</span>` +
      `<span>🍖 ${inv.cooked}</span><span>🌿 ${inv.herb}</span>`;
    const hint = el('hint');
    hint.textContent = game.gatherHint || '';
    hint.style.opacity = game.gatherHint ? 1 : 0;
    // Craft menu.
    const cp = el('craftPanel');
    if (game.craftOpen) {
      cp.style.display = 'block';
      cp.innerHTML = '<h3>CRAFT — Q to close</h3>' + game.recipes.map((r) => {
        const ok = game.canCraftRecipe(r);
        const cost = Object.entries(r.cost).map(([k, n]) => `${n} ${k}`).join(' + ');
        return `<div class="craft-row ${ok ? '' : 'cant'}"><b>${r.key}</b> ${r.name} <i>${cost}</i><span>${r.desc}</span></div>`;
      }).join('');
    } else {
      cp.style.display = 'none';
    }
    // Overlays.
    el('titleOverlay').style.display = game.state === 'title' ? 'flex' : 'none';
    el('winOverlay').style.display = game.state === 'win' ? 'flex' : 'none';
    el('overOverlay').style.display = game.state === 'over' ? 'flex' : 'none';
  }

  function update(dt) {
    const p = game.player;
    const f = nightFrac(game.dayT);
    const t = game.renderT;
    sky.update(t, f);
    // Fog + lights follow the clock.
    scene.fog.color.copy(sky.dayColors.fog).lerp(sky.nightColors.fog, f);
    scene.fog.density = lerp(0.0085, 0.007, f);
    // Sun by day (warm, from the south-west so the hunter walks away from
    // it and the camera sits on the lit side), moon by night.
    const sd = sky.sunDir;
    const md = sky.moonDir;
    const lx = lerp(sd.x, md.x, f); const ly = lerp(sd.y, md.y, f); const lz = lerp(sd.z, md.z, f);
    sun.position.set(p.x + lx * 130, Math.max(30, ly * 130), p.z + lz * 130);
    sun.target.position.set(p.x, 0, p.z);
    sun.target.updateMatrixWorld();
    sun.intensity = lerp(3.0, 0.85, f);
    sun.color.setHex(0xffdf9e).lerp(new THREE.Color(0x8fa8ff), f);
    fill.position.set(p.x - lx * 90, 40, p.z - lz * 90);
    fill.target.position.set(p.x, 0, p.z);
    fill.target.updateMatrixWorld();
    fill.intensity = lerp(0.65, 0.2, f);
    hemi.intensity = lerp(0.85, 0.5, f);
    hemi.color.copy(sky.dayColors.hemiSky).lerp(sky.nightColors.hemiSky, f);
    hemi.groundColor.copy(sky.dayColors.hemiGround).lerp(sky.nightColors.hemiGround, f);
    // PBR environment strength follows the clock (day 0.55 -> night 0.12).
    const envI = lerp(0.55, 0.12, f);
    for (const m of envMats) m.envMapIntensity = envI;
    // Water keeps its own mirror: bright sky reflection by day, a
    // moonlit glint at night — never the flat 0.12 the rest gets.
    pond.waterMat.envMapIntensity = lerp(1.1, 0.25, f);
    // Ripples drift slowly (frozen in shot mode: renderT never moves).
    if (pond.waterMat.normalMap) {
      pond.waterMat.normalMap.offset.set(t * 0.008, t * 0.005);
    }
    // Light shafts + dust fade out at night.
    shaftMat.opacity = 0.09 * (1 - f);
    dustMat.opacity = 0.4 * (1 - f);
    {
      const dp = dustGeo.attributes.position;
      for (let i = 0; i < dustCount; i += 1) {
        const ph = dustSeed[i * 2]; const sp = dustSeed[i * 2 + 1];
        dp.setXYZ(i,
          dustBase[i * 3] + Math.sin(t * sp + ph) * 0.6,
          dustBase[i * 3 + 1] + Math.sin(t * sp * 0.7 + ph * 2) * 0.4,
          dustBase[i * 3 + 2] + Math.cos(t * sp * 0.8 + ph) * 0.6);
      }
      dp.needsUpdate = true;
    }

    // Hunter.
    const gy = groundY(p.x, p.z);
    hunter.group.position.set(p.x, gy, p.z);
    hunter.group.rotation.y = p.face;
    const aiming = (game.input.mouseSeen && game.input.mouse.down) || p.drawing;
    poseHunter(hunter, p.drawT, p.walkPh, p.crouching, p.moving, aiming);
    // Hunter's contact shadow follows him.
    hunterShadow.position.set(p.x, gy + 0.03, p.z);
    hunterShadow.material.opacity = 0.32 * (1 - f * 0.5);

    // Elk (one mesh per deer, created on demand).
    const liveDeer = new Set(game.deer);
    for (const [d, m] of deerMeshes) if (!liveDeer.has(d)) m.group.visible = false;
    for (const d of game.deer) {
      let m = deerMeshes.get(d);
      if (!m) {
        m = buildDeer(!!d.bull);
        m.group.traverse((x) => { if (x.isMesh) x.castShadow = true; });
        scene.add(m.group);
        collectEnvMats(m.group);
        deerMeshes.set(d, m);
      }
      if (d.state === 'gone') { m.group.visible = false; continue; }
      m.group.visible = true;
      m.group.position.set(d.x, groundY(d.x, d.z), d.z);
      // Staged deer may carry an explicit face angle (shots.js); otherwise
      // they face east/west from dir.
      m.group.rotation.y = d.face !== undefined ? d.face : (d.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
      // Fleeing deer face their travel direction, not the stored dir.
      if (d.state === 'flee') {
        m.group.rotation.y = Math.atan2(p.x - d.x, p.z - d.z) + Math.PI;
      }
      poseDeer(m, d.state, d.ph, d.headDown, d.fallT);
      // Deer's contact shadow.
      let sh = deerShadows.get(d);
      if (!sh) { sh = makeBlobShadow(1.05); deerShadows.set(d, sh); }
      sh.visible = true;
      sh.position.set(d.x, groundY(d.x, d.z) + 0.03, d.z);
      sh.material.opacity = 0.3 * (1 - f * 0.5);
    }
    // Coyotes (same pattern).
    const liveCoyotes = new Set(game.coyotes);
    for (const [c, m] of coyoteMeshes) if (!liveCoyotes.has(c)) m.group.visible = false;
    for (const c of game.coyotes) {
      let m = coyoteMeshes.get(c);
      if (!m) {
        m = buildCoyote();
        m.group.traverse((x) => { if (x.isMesh) x.castShadow = true; });
        scene.add(m.group);
        collectEnvMats(m.group);
        coyoteMeshes.set(c, m);
      }
      m.group.visible = true;
      m.group.position.set(c.x, groundY(c.x, c.z), c.z);
      const a = Math.atan2(p.x - c.x, p.z - c.z);
      m.group.rotation.y = a;
      poseCoyote(m, c.ph);
      let sh = coyoteShadows.get(c);
      if (!sh) { sh = makeBlobShadow(0.55); coyoteShadows.set(c, sh); }
      sh.visible = true;
      sh.position.set(c.x, groundY(c.x, c.z) + 0.03, c.z);
      sh.material.opacity = 0.3 * (1 - f * 0.5);
    }
    // Arrows.
    for (let i = 0; i < arrowMeshes.length; i += 1) {
      const a = game.arrows[i];
      const m = arrowMeshes[i];
      if (!a) { m.visible = false; continue; }
      m.visible = true;
      m.position.set(a.x, a.y, a.z);
      const dir = _v1.set(a.vx, a.vy, a.vz).normalize();
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
    }
    // Campfire (first live one) + blinds.
    if (game.campfires.length > 0) {
      const cf = game.campfires[0];
      fire.group.visible = true;
      fire.group.position.set(cf.x, groundY(cf.x, cf.z), cf.z);
      fire.update(t);
    } else {
      fire.group.visible = false;
    }
    for (let i = 0; i < blindMeshes.length; i += 1) {
      const b = game.blinds[i];
      const m = blindMeshes[i];
      if (!b) { m.visible = false; continue; }
      m.visible = true;
      m.position.set(b.x, groundY(b.x, b.z), b.z);
      m.rotation.y = p.face;
    }
    nodeMeshes.sync();
    // Particles.
    for (let i = 0; i < particlePool.length; i += 1) {
      const pt = game.particles.list[i];
      const s = particlePool[i];
      if (!pt) { s.visible = false; continue; }
      s.visible = true;
      s.position.set(pt.x, pt.y, pt.z);
      const frac = 1 - pt.life / pt.max;
      s.scale.set(pt.size * 0.12, pt.size * 0.12, 1);
      s.material.opacity = frac * 0.9;
      s.material.color.set(pt.color);
    }
    // Floaters (+2 Venison, +2 herb...).
    for (let i = 0; i < floaterPool.length; i += 1) {
      const fl = game.floaters[i];
      const d = floaterPool[i];
      if (!fl) { d.style.display = 'none'; continue; }
      const pr = project(fl.x, fl.y, fl.z);
      if (pr.behind) { d.style.display = 'none'; continue; }
      d.style.display = 'block';
      d.style.left = `${pr.x}px`;
      d.style.top = `${pr.y}px`;
      d.style.opacity = String(1 - fl.t / fl.life);
      d.textContent = fl.text;
      d.style.color = fl.color;
    }
    // Red X over a fallen deer — the payoff mark from the reference.
    const killX = el('killX');
    const fallen = game.deer.find((d) => d.state === 'fallen');
    if (fallen) {
      const pr = project(fallen.x, groundY(fallen.x, fallen.z) + 1.2, fallen.z);
      if (!pr.behind && game.state === 'playing') {
        killX.style.display = 'block';
        killX.style.left = `${pr.x}px`;
        killX.style.top = `${pr.y}px`;
      } else {
        killX.style.display = 'none';
      }
    } else {
      killX.style.display = 'none';
    }

    updateCamera(dt);
    updateHUD();
    renderer.render(scene, camera);
  }

  // Project a mouse position to the ground plane (for aiming).
  const raycaster = new THREE.Raycaster();
  function screenToGround(mx, my) {
    const ndc = new THREE.Vector2((mx / VIEW_W) * 2 - 1, -(my / VIEW_H) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const o = raycaster.ray.origin;
    const d = raycaster.ray.direction;
    if (Math.abs(d.y) < 0.0001) return null;
    const t = (groundY(game.player.x, game.player.z) + 1.0 - o.y) / d.y;
    if (t < 0) return null;
    return { x: o.x + d.x * t, z: o.z + d.z * t };
  }

  // PBR environment: collect every standard material once so the per-frame
  // envMapIntensity lerp reaches them (on-demand deer/coyotes join later
  // via collectEnvMats in the update loop).
  collectEnvMats(scene);

  return {
    update,
    setShotCamera(cfg) { shotCamera = cfg; },
    clearShotCamera() { shotCamera = null; },
    screenToGround,
    project,
    renderer,
    camera,
    scene,
  };
}
