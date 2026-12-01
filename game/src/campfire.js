// Sagebrush Forest — campfire + brush blind.
// One job: the one built thing in the game, and the light that keeps the
// hunter alive at night. Fire flicker, embers and smoke are all functions
// of frozen renderT in shot mode, so the night frame is identical on
// every run — no wall clock, no Math.random.
import * as THREE from '../vendor/three.module.min.js';
import { softDotTexture } from './textures.js';

function hash(i, salt) {
  const h = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return h - Math.floor(h);
}

export function buildCampfire() {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#8a8478', roughness: 0.95, flatShading: false });
  // Stone ring: round river stones, varied sizes — no blocks.
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    const stone = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), stoneMat);
    const s = 0.85 + hash(i, 11) * 0.3;
    stone.scale.setScalar(s);
    stone.position.set(Math.cos(a) * 0.55, 0.08, Math.sin(a) * 0.55);
    stone.rotation.y = a;
    stone.castShadow = true;
    group.add(stone);
  }
  // Teepee logs.
  const logMat = new THREE.MeshStandardMaterial({ color: '#4a3421', roughness: 1 });
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * Math.PI * 2;
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.8, 5), logMat);
    log.position.set(Math.cos(a) * 0.16, 0.32, Math.sin(a) * 0.16);
    log.rotation.z = Math.cos(a) * 0.5;
    log.rotation.x = -Math.sin(a) * 0.5;
    log.castShadow = true;
    group.add(log);
  }
  // Flames: three soft additive sprites (a teardrop of light, not a cone)
  // — they read as fire from any angle, unlike geometry.
  const flameTex = new THREE.CanvasTexture(softDotTexture());
  const flames = [];
  const flameDefs = [
    { s: [0.85, 1.25], color: '#ff9f43', op: 0.85 },
    { s: [0.6, 0.95], color: '#ffd166', op: 0.9 },
    { s: [0.38, 0.6], color: '#fff3c4', op: 0.95 },
  ];
  for (let fi = 0; fi < flameDefs.length; fi += 1) {
    const fd = flameDefs[fi];
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: flameTex, color: fd.color, transparent: true, opacity: fd.op,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    s.scale.set(fd.s[0], fd.s[1], 1);
    s.position.y = 0.55;
    // Fixed phase per flame (no Math.random — shot determinism).
    s.userData = { base: fd.s, op: fd.op, ph: fi * 2.1 };
    group.add(s);
    flames.push(s);
  }

  // Warm light that makes the night shot.
  const light = new THREE.PointLight(0xff9f43, 34, 20, 2);
  light.position.set(0, 1.3, 0);
  group.add(light);

  // Embers + smoke: sprites whose positions are pure functions of renderT.
  const dotTex = new THREE.CanvasTexture(softDotTexture());
  const embers = [];
  for (let i = 0; i < 14; i += 1) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: dotTex, color: i % 2 ? '#ff9f43' : '#ffd166',
      transparent: true, opacity: 0.9, depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    s.scale.set(0.16, 0.16, 1);
    s.userData = { phase: hash(i, 1), speed: 0.5 + hash(i, 2) * 0.5, drift: hash(i, 3) };
    group.add(s);
    embers.push(s);
  }
  const smokes = [];
  for (let i = 0; i < 7; i += 1) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: dotTex, color: '#8a8f9a', transparent: true, opacity: 0.22, depthWrite: false,
    }));
    s.scale.set(0.9, 0.9, 1);
    s.userData = { phase: hash(i, 4), speed: 0.22 + hash(i, 5) * 0.14, drift: hash(i, 6) };
    group.add(s);
    smokes.push(s);
  }

  return {
    group,
    update(renderT) {
      // Flicker: layered sines of frozen time.
      for (const f of flames) {
        const u = f.userData;
        const w = 1 + 0.14 * Math.sin(renderT * 11 + u.ph) + 0.07 * Math.sin(renderT * 23 + u.ph * 2);
        f.scale.set(u.base[0] * w, u.base[1] * (1 + 0.18 * Math.sin(renderT * 13 + u.ph)), 1);
        f.material.opacity = u.op * (0.85 + 0.15 * Math.sin(renderT * 17 + u.ph));
      }
      light.intensity = 34 * (0.9 + 0.18 * Math.sin(renderT * 9) + 0.1 * Math.sin(renderT * 19 + 1));
      for (const e of embers) {
        const u = e.userData;
        const cyc = (renderT * u.speed + u.phase) % 1;
        e.position.set(
          (u.drift - 0.5) * 0.5 + Math.sin(renderT * 2 + u.phase * 9) * 0.08,
          0.5 + cyc * 2.2,
          (hash(Math.floor(renderT * u.speed + u.phase), 7) - 0.5) * 0.4,
        );
        e.material.opacity = 0.9 * (1 - cyc);
      }
      for (const s of smokes) {
        const u = s.userData;
        const cyc = (renderT * u.speed + u.phase) % 1;
        s.position.set(
          (u.drift - 0.5) * 0.8 + cyc * 0.7,
          1.2 + cyc * 3.2,
          (u.drift - 0.5) * 0.6,
        );
        const sc = 0.7 + cyc * 1.1;
        s.scale.set(sc, sc, 1);
        s.material.opacity = 0.22 * (1 - cyc) * (0.4 + cyc);
      }
    },
  };
}

// A lean-to of branches and grass: the hunter's blind.
export function buildBlind() {
  const group = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: '#4a3421', roughness: 1 });
  for (const sx of [-1, 1]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.9, 5), poleMat);
    pole.position.set(sx * 1.0, 0.85, 0.3);
    pole.rotation.x = -0.35;
    pole.castShadow = true;
    group.add(pole);
  }
  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 0.1, 1.7),
    new THREE.MeshStandardMaterial({ color: '#5d6b3a', roughness: 1 }),
  );
  roof.position.set(0, 1.15, 0);
  roof.rotation.x = -0.55;
  roof.castShadow = true;
  roof.receiveShadow = true;
  group.add(roof);
  // Grass thatch on the roof.
  const thatchMat = new THREE.MeshStandardMaterial({ color: '#c9b458', roughness: 1, flatShading: true });
  for (let i = 0; i < 9; i += 1) {
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.5, 4), thatchMat);
    const a = (i / 9) * Math.PI * 2;
    tuft.position.set(Math.cos(a) * 0.8, 1.32, Math.sin(a) * 0.5);
    tuft.rotation.z = Math.cos(a) * 0.4;
    group.add(tuft);
  }
  return group;
}
