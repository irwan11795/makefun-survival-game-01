// Sagebrush Forest — deterministic screenshot scenarios.
// Each shot sets the whole visible state by hand (positions, inventory,
// time of day, animals, camera), so the same seed always renders the same
// frame. No simulation steps run in shot mode: renderT is frozen, so
// clouds, flames and embers never drift between runs.
// Camera coordinates are world metres: the hunter stands at the camp
// (0, 2) facing north (-Z); the elk are ahead of him, in the trees.
import { DAY_LEN } from './config.js';
import { Deer, Coyote } from './entities.js';

function fixedDeer(x, z, dir, state, alert, bull, face) {
  const d = new Deer(x, z, dir);
  d.ph = 1.3; d.wanderA = 0.6; d.stepT = 0.4;
  d.state = state; d.alert = alert; d.bull = !!bull;
  if (face !== undefined) d.face = face; // explicit facing (render.js)
  d.headDown = state === 'graze' ? 1 : 0;
  return d;
}
function fixedCoyote(x, z, circleA, dir) {
  const c = new Coyote(x, z);
  c.ph = 2.0; c.circleDir = dir; c.circleA = circleA;
  return c;
}

export function applyShot(game, name) {
  const p = game.player;
  const W = game.world;
  game.craftOpen = false;
  game.message = '';
  p.x = W.camp.x; p.z = W.camp.z;
  p.face = Math.PI; // north, into the forest
  // Clear the live herd: each shot stages exactly the animals it wants.
  // (The constructor spawns a herd at random positions; leaving it in
  // would crowd the frame with 5 deer and hide the staged bull.)
  game.deer.length = 0;
  game.coyotes.length = 0;
  if (name === 'title') {
    // Title screen: bright late morning, hunter mid-draw on a big bull
    // between the trees, the title drawn over the living forest.
    game.state = 'title';
    game.day = 1; game.dayT = 30;
    p.hp = 100; p.hunger = 85;
    p.arrows = 6; p.drawing = true; p.drawT = 0.7;
    game.inv = { wood: 4, stone: 2, berry: 3, herb: 2, grass: 1, meat: 0, cooked: 0, bandage: 0 };
    game.deer.push(fixedDeer(3.0, -7, -1, 'graze', 20, true));
    game.deer.push(fixedDeer(-8, -15, 1, 'graze', 8, false));
    game.gatherHint = '';
    game.renderT = 12.34;
    return {
      screen: 'title',
      camera: { pos: [1.2, 2.6, 7.4], look: [1.0, 1.0, -10] },
    };
  }
  if (name === 'day') {
    // Cover: bright late morning, hunter mid-draw on a grazing bull.
    // Camera is a true side-on from the draw side (east): the hunter in
    // full profile facing the bull, the pulled string and the draw hand
    // on the near side of the body — never occluded by the torso. The
    // bull is staged closer (2.5, -5) and facing NORTH (face = π) so its
    // whole side is in profile from this camera — end-on it loomed over
    // the frame edge. ELEVATED (y 4.0, looking down 20°): the east side
    // is dense with boulders, and a low camera puts a giant one in the
    // foreground — from up here the near rocks fall below the frame.
    // Hunter 24° off-centre, bull 21–34°.
    game.state = 'playing';
    game.day = 1; game.dayT = 30;
    p.hp = 100; p.hunger = 82;
    p.arrows = 6; p.drawing = true; p.drawT = 0.8;
    p.face = Math.PI - 0.34; // aim straight at the bull at (2.5, -5)
    game.inv = { wood: 4, stone: 2, berry: 3, herb: 2, grass: 1, meat: 0, cooked: 0, bandage: 0 };
    game.deer.push(fixedDeer(2.5, -5, -1, 'graze', 20, true, Math.PI));
    game.deer.push(fixedDeer(-8, -15, 1, 'graze', 8, false));
    game.gatherHint = 'Hold E — Gather yarrow';
    game.renderT = 12.34;
    return {
      screen: 'play',
      camera: { pos: [8.5, 4.0, 0.5], look: [0.5, 1.0, -1.5] },
    };
  }
  if (name === 'night') {
    // Night: campfire burning, blind built, coyotes circling its glow.
    game.state = 'playing';
    game.day = 1; game.dayT = DAY_LEN + 16;
    p.hp = 88; p.hunger = 58;
    p.arrows = 5; p.drawT = 0; p.drawing = false;
    game.inv = { wood: 6, stone: 3, berry: 1, herb: 2, grass: 0, meat: 2, cooked: 1, bandage: 1 };
    game.campfires.push({ x: p.x + 2.5, z: p.z - 1.5, r: 1.1, born: 0 });
    game.blinds.push({ x: p.x - 3.5, z: p.z - 1.0, r: 1.4 });
    const fx = p.x + 2.5; const fz = p.z - 1.5;
    // Coyotes north-west of the fire — inside the camera's view, eyes lit.
    game.coyotes.push(
      fixedCoyote(fx + 7 * Math.cos(-2.6), fz + 7 * Math.sin(-2.6), -2.6, 1),
      fixedCoyote(fx + 7 * Math.cos(-1.7), fz + 7 * Math.sin(-1.7), -1.7, -1),
    );
    game.message = 'Coyotes circle the fire — stay in the light';
    game.renderT = 12.34;
    return {
      screen: 'play',
      camera: { pos: [6.5, 4.5, 8.5], look: [0.5, 1.0, -1.5] },
    };
  }
  // kill: the payoff, straight from the reference — the bull down in the
  // grass, antlers still showing, red X above it.
  game.state = 'playing';
  game.day = 2; game.dayT = 40;
  p.hp = 92; p.hunger = 66;
  p.arrows = 3; p.drawT = 0; p.drawing = false;
  p.face = Math.PI + 0.5; // turning away, glancing back
  game.inv = { wood: 2, stone: 1, berry: 4, herb: 1, grass: 0, meat: 2, cooked: 1, bandage: 0 };
  const fallen = fixedDeer(p.x + 3.0, p.z - 7.5, 1, 'fallen', 0, true);
  fallen.fallT = 0.5;
  game.deer.push(fallen);
  game.deer.push(fixedDeer(p.x - 8, p.z - 16, -1, 'graze', 6, false));
  game.floaters.push({ x: p.x + 3.0, y: 2.2, z: p.z - 7.5, text: '+2 Venison', t: 0.2, life: 1.4, color: '#ffd166' });
  game.message = 'Clean kill.';
  game.renderT = 12.34;
  return {
    screen: 'play',
    camera: { pos: [1.6, 2.6, 7.0], look: [2.8, 0.9, -8] },
  };
}
