import { COLORS } from './constants.js';
export class Effects {
  constructor() { this.parts = []; this.texts = []; this.ghosts = []; this.trauma = 0; this.shakeX = 0; this.shakeY = 0; this.hitStop = 0; this.ripples = []; }
  spark(x, y, angle, n = 6, color = COLORS.cyan, speed = 320) {
    for (let i = 0; i < n; i++) {
      const a = angle + (Math.random() - 0.5) * 1.2, v = speed * (0.4 + Math.random() * 0.8);
      this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.35 + Math.random() * 0.25, max: 0.6, size: 2 + Math.random() * 2, color });
    }
  }
  burst(x, y, n = 40, color = COLORS.gold, speed = 450) {
    for (let i = 0; i < n; i++) this.spark(x, y, Math.random() * 6.283, 1, color, speed);
    this.ripples.push({ x, y, r: 0, life: 0.8 });
  }
  text(x, y, str, color = COLORS.white) { this.texts.push({ x, y, str, color, life: 0.8 }); }
  ghost(x, y, r, angle) { this.ghosts.push({ x, y, r, angle, life: 0.25 }); }
  shake(amount) { this.trauma = Math.min(1, this.trauma + amount); }
  freeze(seconds) { this.hitStop = Math.max(this.hitStop, seconds); }
  update(dt) {
    for (const p of this.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; p.vy *= 0.96; p.life -= dt; }
    for (const t of this.texts) { t.y -= 40 * dt; t.life -= dt; }
    for (const g of this.ghosts) g.life -= dt;
    for (const r of this.ripples) { r.r += 900 * dt; r.life -= dt; }
    this.parts = this.parts.filter(p => p.life > 0); this.texts = this.texts.filter(t => t.life > 0);
    this.ghosts = this.ghosts.filter(g => g.life > 0); this.ripples = this.ripples.filter(r => r.life > 0);
    this.trauma = Math.max(0, this.trauma - dt * 1.8);
    const s = this.trauma * this.trauma * 18;
    this.shakeX = (Math.random() * 2 - 1) * s; this.shakeY = (Math.random() * 2 - 1) * s;
  }
  draw(ctx) {
    for (const g of this.ghosts) {
      ctx.save(); ctx.globalAlpha = g.life * 2; ctx.translate(g.x, g.y); ctx.rotate(g.angle); ctx.strokeStyle = COLORS.cyan; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(g.r, 0); ctx.lineTo(-g.r, g.r * 0.7); ctx.lineTo(-g.r * 0.5, 0); ctx.lineTo(-g.r, -g.r * 0.7); ctx.closePath(); ctx.stroke(); ctx.restore();
    }
    for (const p of this.parts) { ctx.globalAlpha = Math.max(0, p.life / p.max); ctx.fillStyle = p.color; ctx.fillRect(p.x, p.y, p.size, p.size); }
    ctx.globalAlpha = 1;
    ctx.font = '700 16px "Trebuchet MS",sans-serif'; ctx.textAlign = 'center';
    for (const t of this.texts) { ctx.globalAlpha = Math.min(1, t.life * 2); ctx.fillStyle = t.color; ctx.fillText(t.str, t.x, t.y); }
    ctx.globalAlpha = 1;
  }
  // Perspective grid whose lines bend outward near active ripples.
  drawGrid(ctx, W, H, accent = COLORS.cyan) {
    ctx.strokeStyle = accent; ctx.globalAlpha = 0.12; ctx.lineWidth = 1;
    const off = (r, x, y) => { let d = 0; for (const q of this.ripples) { const dist = Math.hypot(x - q.x, y - q.y), k = Math.max(0, 1 - Math.abs(dist - q.r) / 80); d += k * 10 * q.life; } return d; };
    for (let x = 0; x <= W; x += 64) { ctx.beginPath(); for (let y = 0; y <= H; y += 32) { const o = off(0, x, y); y ? ctx.lineTo(x + o, y) : ctx.moveTo(x + o, y); } ctx.stroke(); }
    for (let y = 0; y <= H; y += 64) { ctx.beginPath(); for (let x = 0; x <= W; x += 32) { const o = off(0, x, y); x ? ctx.lineTo(x, y + o) : ctx.moveTo(x, y + o); } ctx.stroke(); }
    ctx.globalAlpha = 1;
  }
}
