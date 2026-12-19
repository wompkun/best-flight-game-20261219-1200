// Keyboard + mouse. Held keys polled per frame; discrete presses queued for menus.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = [];
    this.mouse = { x: 0, y: 0, down: false, clicked: null, steer: false };
    addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (!e.repeat) this.pressed.push(k);
      this.keys.add(k);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    canvas.addEventListener('pointermove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
    });
    canvas.addEventListener('pointerdown', () => {
      this.mouse.down = true;
      this.mouse.clicked = { x: this.mouse.x, y: this.mouse.y };
    });
    addEventListener('pointerup', () => { this.mouse.down = false; });
  }
  held(...ks) { return ks.some((k) => this.keys.has(k)); }
  takePressed() { const p = this.pressed; this.pressed = []; return p; }
  takeClick() { const c = this.mouse.clicked; this.mouse.clicked = null; return c; }
  // Flight axes: keyboard primary, mouse-drag steering blends in while held.
  axes(canvas) {
    let pitch = (this.held('w', 'arrowup') ? 1 : 0) - (this.held('s', 'arrowdown') ? 1 : 0);
    let roll = (this.held('d', 'arrowright') ? 1 : 0) - (this.held('a', 'arrowleft') ? 1 : 0);
    if (this.mouse.down && this.mouse.steer) {
      roll += Math.max(-1, Math.min(1, (this.mouse.x - canvas.width / 2) / (canvas.width * 0.32)));
      pitch += Math.max(-1, Math.min(1, (canvas.height * 0.52 - this.mouse.y) / (canvas.height * 0.3)));
    }
    const throttleDelta =
      (this.held('shift', 'e', '=') ? 0.55 : 0) - (this.held('control', 'q', '-') ? 0.55 : 0);
    return {
      pitch: Math.max(-1, Math.min(1, pitch)),
      roll: Math.max(-1, Math.min(1, roll)),
      throttleDelta, brake: this.held('b', ' '),
    };
  }
}
