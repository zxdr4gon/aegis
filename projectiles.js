import { W, H, COLORS } from './constants.js';
const ENEMY = k => k === 'enemy' || k === 'parry' || k === 'mine';
export class Projectiles {
  constructor() { this.list = []; }
  add(p) {
    const b = { r: 6, life: 6, dmg: 10, kind: 'enemy', color: COLORS.red, pierce: false, delay: 0, ...p };
    if (b.kind === 'mine') b.dmg = 20;
    b.hit = new Set(); this.list.push(b); return b;
  }
  update(dt, target) {
    for (const b of this.list) {
      b.life -= dt;
      if (b.delay > 0) { b.delay -= dt; continue; }
      if (b.homing && target) { // pink homing missiles steer toward the player
        const cur = Math.atan2(b.vy, b.vx); let d = Math.atan2(target.y - b.y, target.x - b.x) - cur; d = Math.atan2(Math.sin(d), Math.cos(d));
        const n = cur + Math.max(-1.6 * dt, Math.min(1.6 * dt, d)), s = Math.hypot(b.vx, b.vy); b.vx = Math.cos(n) * s; b.vy = Math.sin(n) * s;
      }
      b.x += b.vx * dt; b.y += b.vy * dt;
    }
    this.list = this.list.filter(b => !b.dead && b.life > 0 && b.x > -80 && b.x < W + 80 && b.y > -80 && b.y < H + 80);
  }
  sweep() { this.list = this.list.filter(b => !b.dead); }
  clearEnemy(fx) { for (const b of this.list) if (ENEMY(b.kind)) { fx.spark(b.x, b.y, Math.random() * 6.28, 3, COLORS.gold, 160); b.dead = true; } this.sweep(); }
  draw(c) {
    for (const b of this.list) {
      c.save(); c.translate(b.x, b.y);
      if (b.kind === 'player' || b.kind === 'reflect') {
        c.rotate(Math.atan2(b.vy, b.vx)); c.strokeStyle = b.color; c.lineWidth = b.pierce ? 5 : 3; c.shadowColor = b.color; c.shadowBlur = 10;
        c.beginPath(); c.moveTo(-b.r * 2.5, 0); c.lineTo(b.r * 1.5, 0); c.stroke();
      } else {
        c.shadowColor = b.color; c.shadowBlur = 12; c.fillStyle = b.color; c.beginPath(); c.arc(0, 0, b.r, 0, 6.283); c.fill();
        if (b.kind !== 'enemy') { c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke(); }
        if (b.kind === 'mine') { c.rotate(performance.now() / 300); c.strokeRect(-b.r * 0.8, -b.r * 0.8, b.r * 1.6, b.r * 1.6); }
      }
      c.restore();
    }
  }
}
