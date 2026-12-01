// Sagebrush Forest — inventory + crafting. One job: what the hunter
// carries and what it can become. Pure logic, no rendering.
import { RECIPES } from './config.js';

export function createInventory() {
  return { wood: 0, stone: 0, berry: 0, herb: 0, grass: 0, meat: 0, cooked: 0, bandage: 0 };
}

export function canCraft(inv, recipe, game) {
  for (const [item, n] of Object.entries(recipe.cost)) {
    if ((inv[item] ?? 0) < n) return false;
  }
  if (recipe.id === 'cook' && !game.nearCampfire(4)) return false;
  return true;
}

export function craft(inv, recipe, game) {
  if (!canCraft(inv, recipe, game)) return false;
  for (const [item, n] of Object.entries(recipe.cost)) inv[item] -= n;
  const p = game.player;
  if (recipe.id === 'arrows') {
    p.arrows += 3;
    game.say('Crafted 3 arrows.', 3);
  } else if (recipe.id === 'campfire') {
    game.campfires.push({ x: p.x + 1.6, z: p.z - 1.2, r: 1.1, born: game.now });
    game.say('Campfire lit — the light is safety.', 4);
  } else if (recipe.id === 'blind') {
    game.blinds.push({ x: p.x + 1.2, z: p.z - 1.0, r: 1.4 });
    game.say('Brush blind raised — crouch behind it.', 4);
  } else if (recipe.id === 'cook') {
    inv.cooked += 1;
    game.say('Cooked venison — +40 hunger, +8 health.', 3);
  } else if (recipe.id === 'bandage') {
    inv.bandage += 1;
    game.say('Yarrow bandage ready — press X to use.', 3);
  }
  game.sfx.craft();
  return true;
}

// Eat the best food at hand: cooked, then berries, then a bandage.
export function eatBest(inv, game) {
  const p = game.player;
  if (inv.cooked > 0) {
    inv.cooked -= 1;
    p.hunger = Math.min(100, p.hunger + 40);
    p.hp = Math.min(100, p.hp + 8);
    game.say('Ate cooked venison.', 2);
  } else if (inv.berry > 0) {
    inv.berry -= 1;
    p.hunger = Math.min(100, p.hunger + 12);
    game.say('Ate berries.', 2);
  } else if (inv.bandage > 0) {
    inv.bandage -= 1;
    p.hp = Math.min(100, p.hp + 15);
    game.say('Bandaged up.', 2);
  } else {
    game.say('Nothing to eat.', 2);
  }
}

// What a gather node yields when its hp runs out.
export function gatherYield(node, rand) {
  const table = {
    herb: [{ item: 'herb', n: 2 }],
    berry: [{ item: 'berry', n: 2 }],
    branch: [{ item: 'wood', n: 2 }],
    rock: [{ item: 'stone', n: 2 }],
    grass: [{ item: 'grass', n: 2 }],
  };
  return table[node.kind] || [];
}

export { RECIPES };
