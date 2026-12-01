// Sagebrush Forest — 3D forest survival hunt. Tuning, recipes and palette.
// One clear job: every number the game balances on lives here.
// Units are metres; the forest is a small diorama (~110 m across) because
// the screenshots are the deliverable, not a big map.
export const VIEW_W = 1280;
export const VIEW_H = 720;

// Forest: a clearing in dense woods. Trees live in the annulus between the
// clearing edge and the forest wall; the wall itself is a ring of tall pines.
export const WORLD_R = 55;          // playable radius (m)
export const CLEARING_R = 13;       // open ground around the camp
export const FOREST_INNER_R = 15;   // first trees
export const FOREST_OUTER_R = 52;   // last trees before the wall

// The pond: a small irregular pool in the clearing, north-west of camp —
// visible in the day + title + kill shots, off the hunter's aim line.
// Water sits in a shallow dip in the terrain (see terrainHeight).
export const POND = { x: -2, z: -4, r: 2.2 };

export const DAY_LEN = 75;
export const NIGHT_LEN = 45;
export const CYCLE_LEN = DAY_LEN + NIGHT_LEN;
export const WIN_DAY = 4; // survive until the dawn of day 4

export const PLAYER_R = 0.45;export const WALK_SPEED = 3.4;
export const SPRINT_MULT = 1.55;
export const CROUCH_SPEED = 1.6;
export const ARROW_SPEED = 30;
export const DRAW_TIME = 0.9; // seconds to a full, tense draw
export const ARROW_RANGE = 42;

export const HUNGER_DRAIN = 0.5;
export const HUNGER_DRAIN_SPRINT = 1.1;
export const STARVE_DPS = 2.0;
export const REGEN_PER_SEC = 1.0;
export const BERRY_HUNGER = 12;
export const HERB_HEAL = 6;
export const COOKED_HUNGER = 40;
export const COOKED_HEAL = 8;

export const COYOTE_DAMAGE = 10;
export const COYOTE_SPEED = 3.4;
export const DEER_FLEE_SPEED = 7.5;

export const GATHER_TIME = 0.55;

// Crafting recipes. cost is paid from the inventory.
export const RECIPES = [
  { id: 'arrows', key: '1', name: 'Arrows ×3', cost: { wood: 1, stone: 1 }, kind: 'item',
    desc: 'Three straight arrows. A hunter without arrows is just walking.' },
  { id: 'campfire', key: '2', name: 'Campfire', cost: { wood: 3, stone: 2 }, kind: 'place',
    desc: 'Light and heat. Coyotes will not enter its glow. Cook meat beside it.' },
  { id: 'blind', key: '3', name: 'Brush blind', cost: { wood: 4, grass: 2 }, kind: 'place',
    desc: 'A lean-to of branches and grass. Crouch behind it: deer cannot see you.' },
  { id: 'cook', key: '4', name: 'Cook meat', cost: { meat: 1 }, kind: 'item',
    desc: '+40 hunger, +8 health. Needs a campfire nearby.' },
  { id: 'bandage', key: '5', name: 'Yarrow bandage', cost: { herb: 2 }, kind: 'item',
    desc: '+15 health. Press X to use when hurt.' },
];

export const ITEM_NAMES = {
  wood: 'Wood', stone: 'Flint', berry: 'Berry', herb: 'Yarrow',
  grass: 'Grass', meat: 'Venison', cooked: 'Cooked', arrows: 'Arrows',
};

export const ITEM_COLORS = {
  wood: '#b07a3e', stone: '#b9bec4', berry: '#e5484d', herb: '#7fae5a',
  grass: '#c9b458', meat: '#a34a3a', cooked: '#ff9f43', arrows: '#d8c9a3',
};

// Palette: a warm late-morning forest — sun through the canopy, deep green
// shade, golden grass in the clearing. Never cartoon-bright.
export const PALETTE = {
  skyDayTop: '#2e6fc4', skyDayMid: '#7db4e6', skyHorizon: '#d8e8c8',
  skyNightTop: '#05081f', skyNightMid: '#0e1738', skyNightHor: '#1a2344',
  fogDay: '#c3d4c2', fogNight: '#0a1024',
  groundGrass: '#5d7f3a', groundGrassDry: '#8a9a4a', groundDirt: '#8a6f4d',
  pathDirt: '#a8875a', pathEdge: '#7d6242',
  pineDark: '#243d20', pineMid: '#2f4d28', pineLight: '#3d5c2e',
  oakDark: '#2c4526', oakMid: '#38572f', oakLight: '#476b38',
  trunk: '#5a4632', trunkDark: '#463626',
  rock: '#9a938a', rockDark: '#6f6a62',
  shirtBase: '#7d6b52', shirtDark: '#5a4a38', shirtLight: '#a08b6a',
  scarf: '#b3271e', pants: '#3a3630', hat: '#6b4a2f', skin: '#c9a184',
  deerBody: '#a07a4e', deerBelly: '#d8b98a', deerDark: '#8a6b45', antler: '#e0d2b2',
  coyote: '#8d8272', coyoteDark: '#6b6156',
  fireCore: '#ffd166', fireMid: '#ff9f43', fireEdge: '#e5484d',
};
