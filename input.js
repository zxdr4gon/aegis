import { W, H, PLAYER } from './constants.js';
const MOVE = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
const ACTIONS = { Space: 'dash', ShiftLeft: 'dash', ShiftRight: 'dash', KeyE: 'parry', KeyQ: 'super', KeyF: 'super', KeyR: 'restart', KeyP: 'pause', Escape: 'pause', KeyM: 'mute' };
export class Input {
  constructor(canvas) {
    this.canvas = canvas; this.keys = new Set(); this.mouse = { x: W / 2, y: H / 2 };
    this.fire = false; this.pressed = new Set(); this.buffer = {}; this.touch = { x: 0, y: 0, active: false };
    addEventListener('keydown', e => {
      if (e.code in MOVE || e.code === 'Space') e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      const a = ACTIONS[e.code]; if (a) this.press(a);
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.fire = false; });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    canvas.addEventListener('mousemove', e => this.aim(e.clientX, e.clientY));
    canvas.addEventListener('mousedown', e => { this.aim(e.clientX, e.clientY); if (e.button === 0) this.fire = true; if (e.button === 2) this.press('parry'); });
    addEventListener('mouseup', e => { if (e.button === 0) this.fire = false; });
    canvas.addEventListener('touchstart', e => { e.preventDefault(); this.touchAt(e); this.fire = true; }, { passive: false });
    canvas.addEventListener('touchmove', e => { e.preventDefault(); this.touchAt(e); }, { passive: false });
    canvas.addEventListener('touchend', () => { this.fire = false; this.touch.active = false; });
  }
  // Screen px -> logical 1280x720, accounting for letterboxing (canvas CSS box is already the letterboxed area).
  aim(cx, cy) {
    const r = this.canvas.getBoundingClientRect();
    this.mouse.x = ((cx - r.left) / r.width) * W; this.mouse.y = ((cy - r.top) / r.height) * H;
  }
  touchAt(e) { const t = e.touches[0]; this.aim(t.clientX, t.clientY); this.touch.active = true; }
  press(a) { this.pressed.add(a); this.buffer[a] = PLAYER.inputBuffer; }
  // Returns true once per press; buffered presses stay valid for 120ms so cooldown-end frames still fire.
  consume(a) { if (this.buffer[a] > 0) { this.buffer[a] = 0; return true; } return false; }
  tick(dt) { for (const k in this.buffer) if (this.buffer[k] > 0) this.buffer[k] -= dt; this.pressed.clear(); }
  once(a) { return this.pressed.has(a); }
  get move() {
    let x = 0, y = 0;
    for (const k of this.keys) if (MOVE[k]) { x += MOVE[k][0]; y += MOVE[k][1]; }
    const l = Math.hypot(x, y); return l ? { x: x / l, y: y / l } : { x: 0, y: 0 };
  }
}
export function fitCanvas(canvas) {
  const dpr = window.devicePixelRatio || 1, s = Math.min(innerWidth / W, innerHeight / H);
  canvas.style.width = W * s + 'px'; canvas.style.height = H * s + 'px';
  canvas.width = Math.round(W * s * dpr); canvas.height = Math.round(H * s * dpr);
  return (W * s * dpr) / W; // ctx scale factor
}
