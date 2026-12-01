// Sagebrush Forest — the sky: gradient dome, sun, moon, stars, clouds.
// One job: the air above the forest. Colours lerp between day and night
// palettes from the game clock; clouds drift on frozen renderT in shot mode,
// so a staged frame is identical on every run.
import * as THREE from '../vendor/three.module.min.js';
import { RNG, clamp, lerp } from './random.js';
import { PALETTE } from './config.js';
import { softDotTexture, cloudTexture } from './textures.js';

const DAY = {
  top: new THREE.Color(PALETTE.skyDayTop),
  mid: new THREE.Color(PALETTE.skyDayMid),
  hor: new THREE.Color(PALETTE.skyHorizon),
  fog: new THREE.Color(PALETTE.fogDay),
  sun: new THREE.Color('#fff2cf'),
  hemiSky: new THREE.Color('#9cc4e8'),
  hemiGround: new THREE.Color('#5d7f3a'),
};
const NIGHT = {
  top: new THREE.Color(PALETTE.skyNightTop),
  mid: new THREE.Color(PALETTE.skyNightMid),
  hor: new THREE.Color(PALETTE.skyNightHor),
  fog: new THREE.Color(PALETTE.fogNight),
  sun: new THREE.Color('#dfe8ff'),
  hemiSky: new THREE.Color('#1a2344'),
  hemiGround: new THREE.Color('#0e1a12'),
};

export function createSky(seed) {
  const group = new THREE.Group();
  const rng = new RNG(seed + 77);

  // Gradient dome: a big sphere, BackSide, shader mixing top/mid/horizon
  // by height, plus a warm glow around the sun direction.
  const uniforms = {
    topColor: { value: DAY.top.clone() },
    midColor: { value: DAY.mid.clone() },
    horColor: { value: DAY.hor.clone() },
    sunDir: { value: new THREE.Vector3(0.5, 0.75, -0.4).normalize() },
    sunColor: { value: DAY.sun.clone() },
  };
  const skyMat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 topColor; uniform vec3 midColor; uniform vec3 horColor;
      uniform vec3 sunDir; uniform vec3 sunColor;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, -0.05, 1.0);
        vec3 col = mix(horColor, midColor, smoothstep(0.0, 0.22, h));
        col = mix(col, topColor, smoothstep(0.18, 0.65, h));
        float s = max(dot(normalize(vDir), normalize(sunDir)), 0.0);
        col += sunColor * (pow(s, 220.0) * 0.9 + pow(s, 8.0) * 0.22);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(420, 24, 16), skyMat);
  group.add(dome);

  // Sun disc: a bright additive sprite riding the sun direction.
  const dotTex = new THREE.CanvasTexture(softDotTexture());
  const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: dotTex, color: '#fff6d8', transparent: true, opacity: 0.95,
    blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false,
  }));
  sunSprite.scale.set(90, 90, 1);
  group.add(sunSprite);

  // Moon disc.
  const moonSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: dotTex, color: '#e8eefc', transparent: true, opacity: 0,
    depthWrite: false, depthTest: false,
  }));
  moonSprite.scale.set(42, 42, 1);
  group.add(moonSprite);

  // Stars: fixed points on the upper hemisphere, seeded.
  const starGeo = new THREE.BufferGeometry();
  const starPos = new Float32Array(420 * 3);
  for (let i = 0; i < 420; i += 1) {
    const a = rng.next() * Math.PI * 2;
    const e = Math.asin(rng.next() * 0.9 + 0.08);
    const r = 400;
    starPos[i * 3] = Math.cos(a) * Math.cos(e) * r;
    starPos[i * 3 + 1] = Math.sin(e) * r;
    starPos[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r;
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: '#dfe8ff', size: 1.6, sizeAttenuation: false,
    transparent: true, opacity: 0, depthWrite: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  group.add(stars);

  // Clouds: soft billboards drifting slowly.
  const cloudTex = new THREE.CanvasTexture(cloudTexture());
  const clouds = [];
  for (let i = 0; i < 9; i += 1) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: cloudTex, transparent: true, opacity: 0.85, depthWrite: false,
    }));
    const a = rng.next() * Math.PI * 2;
    const r = 140 + rng.next() * 180;
    const y = 55 + rng.next() * 45;
    s.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    const sc = 55 + rng.next() * 60;
    s.scale.set(sc, sc * 0.45, 1);
    s.userData = { baseX: s.position.x, drift: 0.4 + rng.next() * 0.5, phase: rng.next() * 10 };
    clouds.push(s);
    group.add(s);
  }

  const sunDir = new THREE.Vector3(0.5, 0.75, -0.4).normalize();
  const moonDir = new THREE.Vector3(-0.55, 0.6, 0.35).normalize();

  return {
    group,
    sunDir,
    moonDir,
    update(t, nightFrac) {
      // nightFrac 0 = full day, 1 = full night.
      const f = clamp(nightFrac, 0, 1);
      uniforms.topColor.value.copy(DAY.top).lerp(NIGHT.top, f);
      uniforms.midColor.value.copy(DAY.mid).lerp(NIGHT.mid, f);
      uniforms.horColor.value.copy(DAY.hor).lerp(NIGHT.hor, f);
      uniforms.sunColor.value.copy(DAY.sun).lerp(NIGHT.sun, f);
      uniforms.sunDir.value.copy(sunDir).lerp(moonDir, f).normalize();
      // Sun disc by day, moon by night.
      sunSprite.position.copy(sunDir).multiplyScalar(390);
      sunSprite.material.opacity = 0.95 * (1 - f);
      moonSprite.position.copy(moonDir).multiplyScalar(390);
      moonSprite.material.opacity = 0.9 * f;
      starMat.opacity = 0.85 * f;
      for (const c of clouds) {
        c.position.x = c.userData.baseX + Math.sin(t * 0.01 * c.userData.drift + c.userData.phase) * 12;
        c.material.opacity = 0.85 * (1 - f * 0.75);
      }
    },
    dayColors: DAY,
    nightColors: NIGHT,
  };
}
