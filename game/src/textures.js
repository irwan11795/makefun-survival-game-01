// Procedural canvas textures. One job: give flat geometry a surface that
// reads as real material — plaid cloth, bark, leafy canopy, grassy ground,
// soft light — without any external asset. All canvases are drawn once from
// a seeded RNG, so they are identical on every run.
import { mulberry32 } from './random.js';

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

// Hunter's plaid shirt: fine grey-brown checks with a darker over-check,
// a faint red thread (ties to the scarf), and a soft vertical shade so the
// cloth reads as cloth, not flat colour.
export function plaidTexture() {
  const [c, g] = canvas(128, 128);
  g.fillStyle = '#7d6b52'; g.fillRect(0, 0, 128, 128);
  const bands = [0, 16, 32, 48, 64, 80, 96, 112];
  for (const x of bands) {
    g.fillStyle = 'rgba(90,74,56,0.5)'; g.fillRect(x, 0, 5, 128);
    g.fillStyle = 'rgba(160,139,106,0.32)'; g.fillRect(x + 7, 0, 2, 128);
    g.fillStyle = 'rgba(179,39,30,0.22)'; g.fillRect(x + 11, 0, 2, 128);
  }
  for (const y of bands) {
    g.fillStyle = 'rgba(90,74,56,0.5)'; g.fillRect(0, y, 128, 5);
    g.fillStyle = 'rgba(160,139,106,0.32)'; g.fillRect(0, y + 7, 128, 2);
    g.fillStyle = 'rgba(179,39,30,0.22)'; g.fillRect(0, y + 11, 128, 2);
  }
  // Soft vertical shade: lighter at the shoulders, darker at the hem.
  const shade = g.createLinearGradient(0, 0, 0, 128);
  shade.addColorStop(0, 'rgba(255,255,255,0.07)');
  shade.addColorStop(1, 'rgba(0,0,0,0.09)');
  g.fillStyle = shade; g.fillRect(0, 0, 128, 128);
  // Thread weave: faint horizontal + vertical speckle.
  const rnd = mulberry32(7);
  for (let i = 0; i < 900; i += 1) {
    g.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.06)';
    g.fillRect(Math.floor(rnd() * 128), Math.floor(rnd() * 128), 2, 1);
  }
  return c;
}

// Elk coat: dark back fading to a pale belly, with faint darker speckles
// near the spine — the classic elk gradient, baked into the hide.
export function deerCoatTexture() {
  const [c, g] = canvas(128, 128);
  const grad = g.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, '#7d5f3c');
  grad.addColorStop(0.45, '#a07a4e');
  grad.addColorStop(1, '#c9a06a');
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  const rnd = mulberry32(41);
  for (let i = 0; i < 240; i += 1) {
    g.fillStyle = rnd() < 0.6 ? 'rgba(90,66,38,0.16)' : 'rgba(216,185,138,0.14)';
    const y = rnd() * 70;
    g.beginPath(); g.arc(rnd() * 128, y, 1 + rnd() * 2.5, 0, Math.PI * 2); g.fill();
  }
  return c;
}

// Foliage light: a soft vertical gradient (bright crown, shaded base) used
// as the map on pine cones and oak blobs, so each canopy shades smoothly
// from sunlit top to shadowed underside instead of one flat colour.
export function foliageGradientTexture() {
  const [c, g] = canvas(64, 64);
  const grad = g.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.55, '#e8ecdf');
  grad.addColorStop(1, '#aeb89e');
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  return c;
}

// Tree bark: vertical dark streaks on brown.
export function barkTexture() {
  const [c, g] = canvas(128, 128);
  g.fillStyle = '#5a4632'; g.fillRect(0, 0, 128, 128);
  const rnd = mulberry32(21);
  for (let i = 0; i < 46; i += 1) {
    const x = Math.floor(rnd() * 128);
    const w = 2 + rnd() * 5;
    g.fillStyle = rnd() < 0.5 ? 'rgba(40,28,18,0.5)' : 'rgba(120,96,66,0.4)';
    g.fillRect(x, 0, w, 128);
  }
  for (let i = 0; i < 160; i += 1) {
    g.fillStyle = 'rgba(0,0,0,0.12)';
    g.fillRect(Math.floor(rnd() * 128), Math.floor(rnd() * 128), 3, 1);
  }
  return c;
}

// Canopy: soft leafy blobs — used as an alpha map on foliage cones/spheres
// so the silhouette breaks up instead of reading as a smooth solid.
export function foliageTexture() {
  const [c, g] = canvas(128, 128);
  g.clearRect(0, 0, 128, 128);
  const rnd = mulberry32(33);
  for (let i = 0; i < 260; i += 1) {
    const r = 4 + rnd() * 10;
    const x = rnd() * 128; const y = rnd() * 128;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(255,255,255,0.9)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  return c;
}

// Ground: grass green with dry patches, dirt speckle and tiny stones.
export function groundTexture() {
  const [c, g] = canvas(256, 256);
  g.fillStyle = '#5d7f3a'; g.fillRect(0, 0, 256, 256);
  const rnd = mulberry32(55);
  for (let i = 0; i < 2600; i += 1) {
    const x = rnd() * 256; const y = rnd() * 256;
    const r = 1 + rnd() * 3;
    const pick = rnd();
    g.fillStyle = pick < 0.45 ? 'rgba(70,100,44,0.5)'
      : pick < 0.75 ? 'rgba(138,154,74,0.45)'
      : pick < 0.9 ? 'rgba(138,111,77,0.4)' : 'rgba(154,147,138,0.35)';
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  // Grass blades: short vertical strokes.
  for (let i = 0; i < 700; i += 1) {
    const x = rnd() * 256; const y = rnd() * 256;
    g.strokeStyle = rnd() < 0.5 ? 'rgba(90,130,55,0.6)' : 'rgba(160,170,90,0.5)';
    g.lineWidth = 1;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 3, y - 3 - rnd() * 4); g.stroke();
  }
  return c;
}

// Soft round dot for particle sprites (embers, smoke, fireflies).
export function softDotTexture() {
  const [c, g] = canvas(64, 64);
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.4, 'rgba(255,255,255,0.5)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return c;
}

// Cloud: a cluster of soft white blobs on a transparent tile.
export function cloudTexture() {
  const [c, g] = canvas(256, 128);
  g.clearRect(0, 0, 256, 128);
  const rnd = mulberry32(77);
  for (let i = 0; i < 26; i += 1) {
    const x = 30 + rnd() * 196; const y = 45 + rnd() * 40;
    const r = 16 + rnd() * 26;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(255,255,255,0.85)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  return c;
}

// ---------------------------------------------------------------------------
// HIGH-POLY + PBR (user: "pakai high poly+pbr bisa?" — 15:09 WIB 1 Des).
// All PBR maps are procedural canvases: colour maps (sRGB) plus matching
// roughness maps and normal maps (linear) derived from a heightfield by a
// Sobel pass. No external asset anywhere. Every canvas is drawn from a
// fixed seed, so the render is identical on every run.
// ---------------------------------------------------------------------------

// Sobel normal map from a greyscale height canvas. Edges wrap (toroidal)
// so the map tiles cleanly. strength ~1.5-3 for visible relief.
export function heightToNormal(heightCanvas, strength = 2) {
  const w = heightCanvas.width; const h = heightCanvas.height;
  const src = heightCanvas.getContext('2d').getImageData(0, 0, w, h).data;
  const [c, g] = canvas(w, h);
  const out = g.createImageData(w, h);
  const H = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const dx = (H(x + 1, y) - H(x - 1, y)) * strength;
      const dy = (H(x, y + 1) - H(x, y - 1)) * strength;
      const inv = 1 / Math.hypot(dx, dy, 1);
      const i = (y * w + x) * 4;
      out.data[i] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      out.data[i + 1] = Math.round((dy * inv * 0.5 + 0.5) * 255);
      out.data[i + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      out.data[i + 3] = 255;
    }
  }
  g.putImageData(out, 0, 0);
  return c;
}

// A heightfield of soft seeded bumps (radial gradients, random grey).
function bumpHeight(seed, size, count, rMin, rMax, base = 128) {
  const [c, g] = canvas(size, size);
  g.fillStyle = `rgb(${base},${base},${base})`;
  g.fillRect(0, 0, size, size);
  const rnd = mulberry32(seed);
  for (let i = 0; i < count; i += 1) {
    const x = rnd() * size; const y = rnd() * size;
    const r = rMin + rnd() * (rMax - rMin);
    const v = Math.floor(40 + rnd() * 170);
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(${v},${v},${v},0.85)`);
    grad.addColorStop(1, `rgba(${v},${v},${v},0)`);
    g.fillStyle = grad;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  return c;
}

// ---- Stone (boulders, flint) ----
export function stoneTexture() {
  const [c, g] = canvas(256, 256);
  g.fillStyle = '#cfcbc2'; g.fillRect(0, 0, 256, 256);
  const rnd = mulberry32(91);
  // Speckle: darker + lighter grains.
  for (let i = 0; i < 2200; i += 1) {
    const x = rnd() * 256; const y = rnd() * 256;
    const r = 0.6 + rnd() * 2.2;
    g.fillStyle = rnd() < 0.55 ? `rgba(90,86,78,${0.12 + rnd() * 0.25})`
      : `rgba(235,230,220,${0.12 + rnd() * 0.22})`;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  // Cracks: thin dark wandering lines.
  for (let i = 0; i < 14; i += 1) {
    let x = rnd() * 256; let y = rnd() * 256;
    g.strokeStyle = `rgba(70,66,60,${0.25 + rnd() * 0.25})`;
    g.lineWidth = 0.8 + rnd() * 0.8;
    g.beginPath(); g.moveTo(x, y);
    for (let s = 0; s < 6; s += 1) {
      x += (rnd() - 0.5) * 46; y += (rnd() - 0.5) * 46;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  // Lichen: faint pale-green patches.
  for (let i = 0; i < 26; i += 1) {
    const x = rnd() * 256; const y = rnd() * 256;
    const r = 3 + rnd() * 9;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(150,160,110,0.20)');
    grad.addColorStop(1, 'rgba(150,160,110,0)');
    g.fillStyle = grad;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  return c;
}
export function stoneNormalTexture() {
  return heightToNormal(bumpHeight(93, 128, 90, 4, 18), 2.2);
}
export function stoneRoughnessTexture() {
  const [c, g] = canvas(128, 128);
  g.fillStyle = '#e8e8e8'; g.fillRect(0, 0, 128, 128); // mostly rough
  const rnd = mulberry32(95);
  for (let i = 0; i < 40; i += 1) {
    const x = rnd() * 128; const y = rnd() * 128;
    const r = 3 + rnd() * 10;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(120,120,120,0.6)'); // smoother worn patches
    grad.addColorStop(1, 'rgba(120,120,120,0)');
    g.fillStyle = grad;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  return c;
}

// ---- Bark: normal + roughness from vertical streaks ----
export function barkNormalTexture() {
  const [c, g] = canvas(128, 128);
  g.fillStyle = 'rgb(128,128,128)'; g.fillRect(0, 0, 128, 128);
  const rnd = mulberry32(97);
  for (let i = 0; i < 60; i += 1) {
    const x = rnd() * 128; const w = 1.5 + rnd() * 4;
    const v = Math.floor(60 + rnd() * 130);
    g.fillStyle = `rgba(${v},${v},${v},0.7)`;
    g.fillRect(x, 0, w, 128);
  }
  return heightToNormal(c, 2.4);
}
export function barkRoughnessTexture() {
  const [c, g] = canvas(128, 128);
  g.fillStyle = '#e2e2e2'; g.fillRect(0, 0, 128, 128);
  const rnd = mulberry32(99);
  for (let i = 0; i < 60; i += 1) {
    const x = rnd() * 128; const w = 1.5 + rnd() * 4;
    g.fillStyle = rnd() < 0.5 ? 'rgba(150,150,150,0.5)' : 'rgba(240,240,240,0.5)';
    g.fillRect(x, 0, w, 128);
  }
  return c;
}

// ---- Ground: normal + roughness from mottled height ----
export function groundNormalTexture() {
  return heightToNormal(bumpHeight(101, 256, 160, 6, 26), 1.6);
}
export function groundRoughnessTexture() {
  const [c, g] = canvas(128, 128);
  g.fillStyle = '#ededed'; g.fillRect(0, 0, 128, 128);
  const rnd = mulberry32(103);
  for (let i = 0; i < 300; i += 1) {
    const x = rnd() * 128; const y = rnd() * 128;
    const r = 1 + rnd() * 4;
    g.fillStyle = rnd() < 0.5 ? 'rgba(190,190,190,0.4)' : 'rgba(245,245,245,0.4)';
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  return c;
}

// ---- Canopy: leaf mottling over a light-top vertical gradient.
// Near-white base so the per-instance colour still drives the hue.
export function canopyTexture() {
  const [c, g] = canvas(128, 128);
  const grad = g.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.55, '#eef0e6');
  grad.addColorStop(1, '#b9c2a8');
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  const rnd = mulberry32(105);
  for (let i = 0; i < 420; i += 1) {
    const x = rnd() * 128; const y = rnd() * 128;
    const rx = 2 + rnd() * 5; const ry = 1.5 + rnd() * 3.5;
    const rot = rnd() * Math.PI;
    g.fillStyle = rnd() < 0.5 ? `rgba(120,140,90,${0.10 + rnd() * 0.16})`
      : `rgba(230,235,215,${0.10 + rnd() * 0.14})`;
    g.beginPath();
    g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    g.fill();
  }
  return c;
}

// ---- Elk hide: fine grain normal + roughness variation ----
export function hideNormalTexture() {
  return heightToNormal(bumpHeight(107, 128, 500, 1, 3, 128), 1.2);
}
export function hideRoughnessTexture() {
  const [c, g] = canvas(128, 128);
  g.fillStyle = '#d9d9d9'; g.fillRect(0, 0, 128, 128); // hide ~0.85 rough
  const rnd = mulberry32(109);
  for (let i = 0; i < 200; i += 1) {
    const x = rnd() * 128; const y = rnd() * 128;
    const r = 2 + rnd() * 6;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(160,160,160,0.5)');
    grad.addColorStop(1, 'rgba(160,160,160,0)');
    g.fillStyle = grad;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  return c;
}

// ---- Plaid weave: a woven normal map (cross-hatch) + cloth roughness ----
export function plaidNormalTexture() {
  const [c, g] = canvas(128, 128);
  g.fillStyle = 'rgb(128,128,128)'; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 2) {
    for (let x = 0; x < 128; x += 2) {
      const horiz = ((x + y) >> 1) % 2 === 0;
      const v = horiz ? 150 : 105;
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(x, y, 2, 2);
    }
  }
  return heightToNormal(c, 1.0);
}
export function clothRoughnessTexture() {
  const [c, g] = canvas(64, 64);
  g.fillStyle = '#e6e6e6'; g.fillRect(0, 0, 64, 64); // cloth ~0.9 rough
  const rnd = mulberry32(111);
  for (let i = 0; i < 120; i += 1) {
    g.fillStyle = rnd() < 0.5 ? 'rgba(200,200,200,0.5)' : 'rgba(240,240,240,0.5)';
    g.fillRect(Math.floor(rnd() * 64), Math.floor(rnd() * 64), 2, 1);
  }
  return c;
}

// ---- Water: gentle ripple normal map (crossed sine waves, tiles) ----
export function waterNormalTexture() {
  const size = 128;
  const [c, g] = canvas(size, size);
  const img = g.createImageData(size, size);
  const rnd = mulberry32(117);
  const ph1 = rnd() * Math.PI * 2; const ph2 = rnd() * Math.PI * 2;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const u = (x / size) * Math.PI * 2; const v = (y / size) * Math.PI * 2;
      const h = 128 + 34 * Math.sin(u * 3 + ph1) * Math.sin(v * 2 + ph2)
        + 18 * Math.sin(u * 5 - v * 3 + ph1 * 2);
      const i = (y * size + x) * 4;
      const vv = Math.max(0, Math.min(255, Math.round(h)));
      img.data[i] = vv; img.data[i + 1] = vv; img.data[i + 2] = vv; img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return heightToNormal(c, 1.6);
}

// ---- Contact shadow: soft radial black blob (alpha via luminance) ----
export function blobShadowTexture() {
  const [c, g] = canvas(128, 128);
  const grad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.85)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.4)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return c;
}

// ---- Light shaft: vertical gradient, bright middle, fading ends ----
export function shaftTexture() {
  const [c, g] = canvas(64, 256);
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(0.25, 'rgba(255,255,255,0.8)');
  grad.addColorStop(0.6, 'rgba(255,255,255,0.75)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 64, 256);
  // Soften the side edges too.
  const side = g.createLinearGradient(0, 0, 64, 0);
  side.addColorStop(0, 'rgba(0,0,0,1)');
  side.addColorStop(0.25, 'rgba(0,0,0,0)');
  side.addColorStop(0.75, 'rgba(0,0,0,0)');
  side.addColorStop(1, 'rgba(0,0,0,1)');
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = side; g.fillRect(0, 0, 64, 256);
  g.globalCompositeOperation = 'source-over';
  return c;
}

// ---- Environment: procedural equirect sky for the PMREM IBL.
// Zenith blue, warm horizon, sun disc, dark green ground below the horizon.
export function envTexture() {
  const [c, g] = canvas(512, 256);
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#2f6cb0');
  grad.addColorStop(0.42, '#7fb0dd');
  grad.addColorStop(0.5, '#e8d9b0');
  grad.addColorStop(0.55, '#6a7a45');
  grad.addColorStop(1, '#3d4a2a');
  g.fillStyle = grad; g.fillRect(0, 0, 512, 256);
  // Sun disc + glow (matches the sky sun direction: east-north, high).
  const sx = 512 * 0.68; const sy = 256 * 0.30;
  const glow = g.createRadialGradient(sx, sy, 0, sx, sy, 90);
  glow.addColorStop(0, 'rgba(255,242,207,0.95)');
  glow.addColorStop(0.25, 'rgba(255,230,170,0.45)');
  glow.addColorStop(1, 'rgba(255,230,170,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, 512, 256);
  // Soft clouds.
  const rnd = mulberry32(113);
  for (let i = 0; i < 18; i += 1) {
    const x = rnd() * 512; const y = 30 + rnd() * 70;
    const r = 14 + rnd() * 30;
    const cg = g.createRadialGradient(x, y, 0, x, y, r);
    cg.addColorStop(0, 'rgba(255,255,255,0.35)');
    cg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = cg;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  return c;
}
