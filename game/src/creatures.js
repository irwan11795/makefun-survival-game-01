// Sagebrush Forest — the creatures: hunter, elk, coyote.
// One job: build believable animals and a hunter from primitives, and pose
// them. The camera sees the hunter from behind (no face needed) and the elk
// from the front quarter — the two angles the reference video lives in.
// Models face +Z at rotation.y = 0; set group.rotation.y = face to aim them.
import * as THREE from '../vendor/three.module.min.js';
import { plaidTexture, deerCoatTexture, plaidNormalTexture, clothRoughnessTexture, hideNormalTexture, hideRoughnessTexture } from './textures.js';
import { PALETTE } from './config.js';
import { clamp, lerp } from './random.js';

function std(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0, ...opts });
}

export function buildHunter() {
  const group = new THREE.Group();
  const inner = new THREE.Group();
  group.add(inner);
  const skin = std(PALETTE.skin);
  const pants = std(PALETTE.pants);
  const hatMat = std(PALETTE.hat);
  const scarfMat = std(PALETTE.scarf);
  const plaidTex = new THREE.CanvasTexture(plaidTexture());
  plaidTex.colorSpace = THREE.SRGBColorSpace;
  const plaidNTex = new THREE.CanvasTexture(plaidNormalTexture());
  const clothRTex = new THREE.CanvasTexture(clothRoughnessTexture());
  const shirtMat = new THREE.MeshStandardMaterial({
    map: plaidTex, roughness: 1,
    normalMap: plaidNTex, normalScale: new THREE.Vector2(0.5, 0.5),
    roughnessMap: clothRTex,
  });

  // Legs (round cylinders) + rounded boots — no boxes on the body.
  // Each leg + boot hangs from a hip group so the pose can stagger the
  // stance (front foot forward, back foot back) without detaching a boot.
  function leg(side) {
    const g = new THREE.Group();
    g.position.set(side * 0.11, 0.87, 0);
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 0.82, 12), pants);
    l.position.set(0, -0.41, 0);
    const boot = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), std('#2e2620'));
    boot.scale.set(0.9, 0.55, 1.7);
    boot.position.set(0, -0.82, 0.05);
    g.add(l, boot);
    inner.add(g);
    return g;
  }
  const legL = leg(-1);
  const legR = leg(1);
  // Torso: a rounded capsule, flattened front-to-back — a body, not a
  // box. The user called the boxy human body out by name.
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.34, 6, 16), shirtMat);
  torso.position.set(0, 1.18, 0);
  torso.scale.set(1, 1, 0.62);
  // Belt: a round band hugging the waist, not a slab.
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.07, 12), std('#2e2620'));
  belt.position.set(0, 0.9, 0);
  belt.scale.set(1, 1, 0.62);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.02), std('#c9a227', { metalness: 0.6, roughness: 0.4 }));
  buckle.position.set(0, 0.9, 0.17);
  inner.add(torso, belt, buckle);
  // Round shoulders bridging torso and arms.
  for (const sx of [-1, 1]) {
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), shirtMat);
    shoulder.position.set(sx * 0.27, 1.45, 0);
    inner.add(shoulder);
  }
  // Scarf: ring + hanging flap.
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.05, 8, 16), scarfMat);
  scarf.position.set(0, 1.52, 0);
  scarf.rotation.x = Math.PI / 2;
  const flap = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.3, 0.03), scarfMat);
  flap.position.set(0.08, 1.36, 0.17);
  flap.rotation.z = -0.12;
  inner.add(scarf, flap);
  // Head + hat in one group (pivot at the neck) so the pose can pitch
  // the head down the arrow line when aiming. The head itself is a
  // featureless sphere — the hat's tilt is what reads as "looking".
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.66, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), skin);
  headGroup.add(head);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.03, 20), hatMat);
  brim.position.set(0, 0.1, 0);
  brim.rotation.x = -0.06;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 10), hatMat);
  dome.scale.set(1, 0.72, 1);
  dome.position.set(0, 0.14, 0);
  dome.rotation.x = -0.06;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.05, 16), std('#2e2620'));
  band.position.set(0, 0.12, 0);
  band.rotation.x = -0.06;
  headGroup.add(brim, dome, band);
  inner.add(headGroup);
  // Quiver on the back with three arrow shafts.
  const quiver = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.5, 12), std('#5a4632'));
  quiver.position.set(-0.14, 1.3, -0.22);
  quiver.rotation.z = 0.25;
  quiver.rotation.x = -0.15;
  inner.add(quiver);
  for (let i = 0; i < 3; i += 1) {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 4), std('#d8c9a3'));
    shaft.position.set(-0.14 + (i - 1) * 0.035, 1.62, -0.24);
    shaft.rotation.z = 0.25;
    inner.add(shaft);
  }

  // Arms: groups at the shoulders; cylinders hang down from them.
  function arm(side) {
    const g = new THREE.Group();
    g.position.set(side * 0.3, 1.44, 0);
    const a = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.56, 10), shirtMat);
    a.position.set(0, -0.28, 0);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), skin);
    hand.position.set(0, -0.56, 0);
    g.add(a, hand);
    inner.add(g);
    return g;
  }
  const armL = arm(-1);
  const armR = arm(1);

  // Bow: a curved arc held in the left hand, vertical, + string (a line
  // whose midpoint pulls back with the draw).
  const bowGroup = new THREE.Group();
  const bowMat = std('#6b4a2f');
  const bowArc = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.02, 8, 24, 2.3), bowMat);
  bowArc.rotation.z = Math.PI / 2 - 1.15;
  bowGroup.add(bowArc);
  const stringGeo = new THREE.BufferGeometry();
  stringGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
  const string = new THREE.Line(stringGeo, new THREE.LineBasicMaterial({ color: '#e8e0c8' }));
  bowGroup.add(string);
  // Arrow nocked: thin shaft + head, pointing forward from the bow.
  const nocked = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.85, 5), std('#d8c9a3'));
  shaft.rotation.x = Math.PI / 2;
  const headTip = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.09, 5), std('#8a8f96', { metalness: 0.6, roughness: 0.4 }));
  headTip.rotation.x = Math.PI / 2;
  headTip.position.z = 0.46;
  nocked.add(shaft, headTip);
  bowGroup.add(nocked);
  bowGroup.position.set(-0.15, 1.15, 0.42);
  inner.add(bowGroup);

  const parts = { inner, armL, armR, bowGroup, string, nocked, head, headGroup, legL, legR };
  return { group, parts };
}

// Aim a one-segment arm (shoulder pivot, length 0.56) at a target point:
// solve the Euler (x, z) that puts the hand on the target, clamping the
// reach when the target is further than the arm. Rotation order is XYZ,
// so R = Rx(x) * Rz(z) maps the hanging arm (0,-1,0) to
// (sin z, -cos z cos x, -cos z sin x).
function aimArm(arm, sx, sy, sz, tx, ty, tz) {
  let dx = tx - sx; let dy = ty - sy; let dz = tz - sz;
  const len = Math.hypot(dx, dy, dz);
  if (len < 0.0001) return;
  // The arm is a fixed 0.56 segment: the hand lands at full reach along
  // the target direction — on the target when it is within reach, short
  // of it when the string is still forward (low drawT).
  dx /= len; dy /= len; dz /= len;
  arm.rotation.z = Math.asin(clamp(dx, -1, 1));
  arm.rotation.x = Math.atan2(-dz, -dy);
}

export function poseHunter(h, drawT, walkPh, crouching, moving, aiming) {
  const { inner, armL, armR, bowGroup, string, nocked, headGroup, legL, legR } = h.parts;
  // Crouch: lower the body, bend the knees (scale trick, reads well at range).
  inner.position.y = crouching ? -0.14 : 0;
  inner.scale.y = crouching ? 0.88 : 1;
  // Walk bob + leg swing is on the inner group (legs are children).
  inner.position.y += moving ? Math.abs(Math.sin(walkPh)) * 0.03 : 0;
  if (drawT > 0.02 || aiming) {
    // Archery stance: front (left) foot forward, back foot back, weight
    // settled — a planted stance, not two feet together.
    legL.rotation.x = -0.14; legL.rotation.z = -0.05;
    legR.rotation.x = 0.16; legR.rotation.z = 0.05;
    // Head pitches slightly down the arrow line: looking at the target.
    headGroup.rotation.x = 0.1;
    // Bow arm forward and straight, draw arm pulling the string to the face.
    armL.rotation.x = -1.35;
    armL.rotation.z = 0.15;
    // Draw hand ON the pulled string: aim the right arm analytically at
    // the string's pulled midpoint (it slides back with drawT), so the
    // hand never floats in front of the string. At low drawT the string
    // is still forward and the arm reaches for it (clamped to its length).
    const pull = drawT * 0.34;
    aimArm(armR, 0.3, 1.44, 0, -0.15, 1.15, 0.42 - pull);
    bowGroup.visible = true;
    nocked.visible = drawT > 0.02;
  } else {
    legL.rotation.x = 0; legL.rotation.z = 0;
    legR.rotation.x = 0; legR.rotation.z = 0;
    headGroup.rotation.x = 0;
    armL.rotation.x = 0.08;
    armL.rotation.z = 0.08;
    armR.rotation.x = 0.08;
    armR.rotation.z = -0.08;
    bowGroup.visible = true; // bow stays in the left hand, lowered
    bowGroup.position.set(-0.15, 0.95, 0.3);
    nocked.visible = false;
  }
  if (drawT > 0.02 || aiming) {
    bowGroup.position.set(-0.15, 1.15, 0.42);
  }
  // String: top tip -> pulled midpoint -> bottom tip.
  const pull = drawT * 0.34;
  const pos = string.geometry.attributes.position;
  pos.setXYZ(0, 0, 0.52, 0);
  pos.setXYZ(1, 0, 0, -pull);
  pos.setXYZ(2, 0, -0.52, 0);
  pos.needsUpdate = true;
  // Nocked arrow slides back with the string.
  nocked.position.set(0, 0, -pull * 0.9);
}

export function buildDeer(bull) {
  const group = new THREE.Group();
  const inner = new THREE.Group();
  inner.scale.setScalar(1.25); // elk read big — they are the hero animal
  group.add(inner);
  // Coat: the baked gradient hide (dark back → pale belly) instead of a
  // flat colour — the body shades smoothly like a real elk. Plus a fine
  // grain normal map and roughness variation for the PBR hide.
  const coatTex = new THREE.CanvasTexture(deerCoatTexture());
  coatTex.colorSpace = THREE.SRGBColorSpace;
  const hideNTex = new THREE.CanvasTexture(hideNormalTexture());
  const hideRTex = new THREE.CanvasTexture(hideRoughnessTexture());
  const bodyMat = new THREE.MeshStandardMaterial({
    map: coatTex, roughness: 1, metalness: 0,
    normalMap: hideNTex, normalScale: new THREE.Vector2(0.5, 0.5),
    roughnessMap: hideRTex,
  });
  const bellyMat = std(PALETTE.deerBelly);
  const darkMat = std(PALETTE.deerDark);
  const antlerMat = std(PALETTE.antler, { roughness: 0.7 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 28, 20), bodyMat);
  body.scale.set(0.62, 0.78, 1.55);
  body.position.set(0, 1.02, 0);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 14), bellyMat);
  belly.scale.set(0.6, 0.6, 1.4);
  belly.position.set(0, 0.88, 0.05);
  const rump = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), std('#efe6d4'));
  rump.scale.set(0.7, 0.9, 0.4);
  rump.position.set(0, 1.08, -0.74);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.3, 8), darkMat);
  tail.position.set(0, 1.2, -0.82);
  tail.rotation.x = -0.5;
  // Dorsal stripe: a dark rounded ridge along the spine.
  const stripe = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), darkMat);
  stripe.scale.set(1, 0.45, 9);
  stripe.position.set(0, 1.4, 0);
  inner.add(body, belly, rump, tail, stripe);

  // Neck + head group (headDown rotates this).
  const neckGroup = new THREE.Group();
  neckGroup.position.set(0, 1.28, 0.62);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.2, 0.62, 14), bodyMat);
  neck.position.set(0, 0.26, 0.06);
  neck.rotation.x = 0.35;
  neckGroup.add(neck);
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.58, 0.16);
  // Rounded skull + muzzle — no boxes on the animal.
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), bodyMat);
  skull.scale.set(0.95, 0.9, 1.6);
  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 10), bellyMat);
  snout.scale.set(0.95, 0.85, 1.8);
  snout.position.set(0, -0.03, 0.28);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), darkMat);
  nose.position.set(0, -0.01, 0.42);
  headGroup.add(skull, snout, nose);
  // Ears.
  const earGeo = new THREE.ConeGeometry(0.07, 0.22, 8);
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, bodyMat);
    ear.position.set(sx * 0.13, 0.12, -0.02);
    ear.rotation.z = sx * -0.5;
    ear.rotation.x = -0.3;
    headGroup.add(ear);
  }
  // Eyes.
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), std('#1a1210'));
    eye.position.set(sx * 0.1, 0.03, 0.16);
    headGroup.add(eye);
  }
  // Antlers (bull only): main beam + brow tine + three tines per side,
  // lengths tapering toward the tip, thick enough to read at 15 m.
  if (bull) {
    for (const sx of [-1, 1]) {
      const ant = new THREE.Group();
      ant.position.set(sx * 0.09, 0.1, -0.02);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.68, 8), antlerMat);
      beam.position.set(0, 0.32, -0.05);
      beam.rotation.x = -0.25;
      beam.rotation.z = sx * -0.38;
      ant.add(beam);
      // Brow tine: short, pointing forward over the eyes.
      const brow = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.028, 0.22, 8), antlerMat);
      brow.position.set(sx * 0.05, 0.12, 0.1);
      brow.rotation.x = 0.9;
      brow.rotation.z = sx * -0.3;
      ant.add(brow);
      const tineLens = [0.32, 0.28, 0.24];
      for (let i = 0; i < 3; i += 1) {
        const tine = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, tineLens[i], 8), antlerMat);
        tine.position.set(sx * 0.09 * (i + 1), 0.26 + i * 0.2, 0.04 - i * 0.06);
        tine.rotation.z = sx * -0.75;
        tine.rotation.x = 0.3;
        ant.add(tine);
      }
      headGroup.add(ant);
    }
  }
  neckGroup.add(headGroup);
  inner.add(neckGroup);

  // Legs + dark hooves.
  const legs = [];
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.85, 10), darkMat);
    leg.position.set(sx * 0.2, 0.48, sz * 0.5);
    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.07, 10), std('#2e2620'));
    hoof.position.set(sx * 0.2, 0.06, sz * 0.5);
    inner.add(leg, hoof);
    legs.push(leg);
  }

  const parts = { inner, neckGroup, headGroup, legs };
  return { group, parts };
}

export function poseDeer(d, state, ph, headDown, fallT) {
  const { inner, neckGroup, headGroup, legs } = d.parts;
  if (state === 'fallen') {
    // Lying on the side: roll the body, legs stiff out.
    inner.rotation.z = lerp(inner.rotation.z, Math.PI / 2 * 0.92, 0.5);
    inner.position.y = -0.35;
    neckGroup.rotation.x = 0.4;
    legs.forEach((leg, i) => { leg.rotation.x = (i % 2 === 0 ? 0.4 : -0.3); });
    return;
  }
  inner.rotation.z = 0;
  inner.position.y = 0;
  // Head: down to graze, up to watch.
  neckGroup.rotation.x = lerp(-0.15, 0.85, headDown);
  headGroup.rotation.x = lerp(0, 0.35, headDown);
  if (state === 'flee') {
    const s = Math.sin(ph);
    legs[0].rotation.x = s * 0.8;
    legs[1].rotation.x = -s * 0.8;
    legs[2].rotation.x = -s * 0.8;
    legs[3].rotation.x = s * 0.8;
    inner.position.y = Math.abs(Math.cos(ph)) * 0.08;
    neckGroup.rotation.x = -0.3;
  } else {
    // Idle / graze: near-still legs, a slow breathing bob.
    legs.forEach((leg) => { leg.rotation.x = 0; });
    inner.position.y = Math.sin(ph * 0.8) * 0.015;
  }
}

export function buildCoyote() {
  const group = new THREE.Group();
  const inner = new THREE.Group();
  inner.scale.setScalar(1.2);
  group.add(inner);
  const fur = std(PALETTE.coyote);
  const dark = std(PALETTE.coyoteDark);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.34, 18, 12), fur);
  body.scale.set(0.62, 0.72, 1.35);
  body.position.set(0, 0.52, 0);
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), std('#b9ac96'));
  chest.scale.set(0.7, 0.8, 0.9);
  chest.position.set(0, 0.48, 0.32);
  inner.add(body, chest);
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.68, 0.48);
  // Rounded skull + muzzle — no boxes on the animal.
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), fur);
  skull.scale.set(0.95, 0.85, 1.5);
  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 10), dark);
  snout.scale.set(0.9, 0.8, 2.2);
  snout.position.set(0, -0.03, 0.24);
  headGroup.add(skull, snout);
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 6), dark);
    ear.position.set(sx * 0.09, 0.14, -0.02);
    headGroup.add(ear);
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.03, 6, 5),
      new THREE.MeshStandardMaterial({ color: '#ffd76a', emissive: '#ffbf40', emissiveIntensity: 3 }),
    );
    eye.position.set(sx * 0.09, 0.03, 0.14);
    headGroup.add(eye);
  }
  inner.add(headGroup);
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, 0.5, 10), dark);
  tail.position.set(0, 0.42, -0.5);
  tail.rotation.x = 0.9;
  inner.add(tail);
  const legs = [];
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.5, 8), dark);
    leg.position.set(sx * 0.13, 0.25, sz * 0.3);
    inner.add(leg);
    legs.push(leg);
  }
  const parts = { inner, headGroup, legs };
  return { group, parts };
}

export function poseCoyote(c, ph) {
  const { inner, legs } = c.parts;
  const s = Math.sin(ph);
  legs[0].rotation.x = s * 0.6;
  legs[1].rotation.x = -s * 0.6;
  legs[2].rotation.x = -s * 0.6;
  legs[3].rotation.x = s * 0.6;
  inner.position.y = Math.abs(Math.cos(ph)) * 0.03;
}
