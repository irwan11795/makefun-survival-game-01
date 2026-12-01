// Sagebrush Forest — input. One job: keys + mouse, nothing else.
// The game reads keys/pressed/mouse each step; endFrame() clears the
// pressed set. moveVector(heading) turns WASD into a world-space move
// relative to the camera heading.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set();
    this.mouse = { x: 0, y: 0, down: false, clicked: false, seen: false };
    this.canvas = canvas;
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.keys.add(e.code);
      this.pressed.add(e.code);
      if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouse.down = false;
    });
    canvas.addEventListener('mousedown', (e) => {
      this.mouse.down = true;
      this.mouse.clicked = true;
      this.mouse.seen = true;
      this.mouse.x = e.offsetX;
      this.mouse.y = e.offsetY;
    });
    window.addEventListener('mouseup', () => { this.mouse.down = false; });
    canvas.addEventListener('mousemove', (e) => {
      this.mouse.seen = true;
      this.mouse.x = e.offsetX;
      this.mouse.y = e.offsetY;
    });
  }
  down(code) { return this.keys.has(code); }
  wasPressed(code) { return this.pressed.has(code); }
  get sprint() { return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'); }
  get crouch() { return this.keys.has('KeyC'); }
  moveVector(heading) {
    let fx = 0; let fz = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) { fx += 1; }
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) { fx -= 1; }
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) { fz -= 1; }
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) { fz += 1; }
    if (fx === 0 && fz === 0) return { x: 0, z: 0 };
    const len = Math.hypot(fx, fz);
    fx /= len; fz /= len;
    // Camera forward is (sin(heading), cos(heading)) in (x, z).
    const cfX = Math.sin(heading); const cfZ = Math.cos(heading);
    const crX = -cfZ; const crZ = cfX;
    return { x: cfX * fx + crX * fz, z: cfZ * fx + crZ * fz };
  }
  endFrame() {
    this.pressed.clear();
    this.mouse.clicked = false;
  }
}
