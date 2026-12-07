import { W, H, COLORS, PLAYER, WEAPONS } from './constants.js';
export const PARRY_R = 44;
const cl = (v, a, b) => Math.max(a, Math.min(b, v));
export class Player {
  constructor(id) { this.id = id; this.w = WEAPONS[id]; this.reset(); }
  reset() { Object.assign(this, { x: W / 2, y: H * 0.8, vx: 0, vy: 0, hp: PLAYER.maxHp, dashT: 0, dashCd: 0, parryT: 0, parryCd: 0, fireT: 0, superM: 0, superT: 0, inv: 0, ang: -Math.PI / 2, dx: 0, dy: -1, taken: 0, parries: 0, dead: false, gT: 0 }); }
  get safe() { return this.dashT > 0 || this.inv > 0; }
  update(dt, inp, g) {
    const m = inp.move; this.ang = Math.atan2(inp.mouse.y - this.y, inp.mouse.x - this.x);
    this.dashCd = Math.max(0, this.dashCd - dt); this.parryCd = Math.max(0, this.parryCd - dt); this.parryT -= dt; this.inv -= dt; this.fireT -= dt;
    if (this.dashCd <= 0 && inp.consume('dash')) {
      const d = m.x || m.y ? m : { x: Math.cos(this.ang), y: Math.sin(this.ang) };
      this.dx = d.x; this.dy = d.y; this.dashT = PLAYER.dashTime; this.dashCd = PLAYER.dashCd; this.gT = 0; g.audio.sfx('dash'); g.fx.shake(0.15);
    }
    if (this.parryCd <= 0 && inp.consume('parry')) { this.parryT = PLAYER.parryTime; this.parryCd = PLAYER.parryCd; }
    if (this.superM >= 1 && this.superT <= 0 && inp.consume('super')) { this.superT = PLAYER.superTime; this.superM = 0; g.audio.sfx('super'); g.fx.shake(0.5); }
    if (this.dashT > 0) {
      this.dashT -= dt; this.vx = this.dx * PLAYER.dashSpeed; this.vy = this.dy * PLAYER.dashSpeed;
      if ((this.gT -= dt) <= 0) { g.fx.ghost(this.x, this.y, 20, this.ang); this.gT = 0.036; }
    } else {
      const ax = m.x * PLAYER.speed - this.vx, ay = m.y * PLAYER.speed - this.vy, l = Math.hypot(ax, ay);
      if (l > 0) { const s = Math.min(l, (m.x || m.y ? PLAYER.accel : PLAYER.friction) * dt); this.vx += ax / l * s; this.vy += ay / l * s; }
    }
    this.x = cl(this.x + this.vx * dt, 20, W - 20); this.y = cl(this.y + this.vy * dt, 20, H - 20);
    if (this.superT > 0) this.superBeam(dt, g);
    else if (inp.fire && this.fireT <= 0) this.shoot(g);
  }
  shoot(g) {
    const w = this.w, a = this.ang, add = (ang, o) => g.proj.add({ x: this.x + Math.cos(a) * 22, y: this.y + Math.sin(a) * 22, vx: Math.cos(ang) * w.speed, vy: Math.sin(ang) * w.speed, kind: 'player', dmg: w.damage, ...o });
    if (this.id === 'pulse') { add(a + (Math.random() - 0.5) * 0.07, { r: 5, color: COLORS.cyan, life: 1.5 }); this.fireT = 1 / w.rate; g.audio.sfx('pulse'); }
    else if (this.id === 'rail') { add(a, { r: 8, color: '#fff', pierce: true, life: 1.2 }); this.fireT = w.interval; g.audio.sfx('rail'); g.fx.shake(0.12); }
    else { const blast = { hits: 0 }; for (let i = 0; i < w.pellets; i++) add(a + (i - 2.5) * (w.spread / 5) * Math.PI / 180, { r: 4, color: '#9ff', life: 0.35, blast }); this.fireT = w.interval; g.audio.sfx('arc'); g.fx.shake(0.1); }
  }
  superBeam(dt, g) {
    this.superT -= dt; const a = this.ang, b = g.boss;
    const m = b && !b.dead ? b.rayHit(this.x, this.y, a, 24) : 0;
    if (m && b.damage(PLAYER.superDps * dt, m)) { g.fx.spark(b.x, b.y, a + Math.PI, 2, COLORS.gold); this.superM = 0; }
    for (const p of g.proj.list) if (p.kind !== 'player' && p.kind !== 'reflect') {
      const dx = p.x - this.x, dy = p.y - this.y; if (Math.cos(a) * dx + Math.sin(a) * dy > 0 && Math.abs(-Math.sin(a) * dx + Math.cos(a) * dy) < 40) { p.dead = true; g.fx.spark(p.x, p.y, a, 2, COLORS.gold); }
    }
    g.fx.shake(0.04);
  }
  hit(dmg, g) {
    if (this.safe || this.dead) return false;
    if (this.superT > 0) dmg *= 0.4;
    this.hp -= dmg; this.taken += dmg; this.inv = 0.9; g.fx.shake(0.6); g.fx.freeze(0.05); g.audio.sfx('hit'); g.fx.burst(this.x, this.y, 14, COLORS.red, 300);
    if (this.hp <= 0) { this.hp = 0; this.dead = true; }
    return true;
  }
  draw(c) {
    c.save();
    if (this.superT > 0) { c.save(); c.translate(this.x, this.y); c.rotate(this.ang); const gr = c.createLinearGradient(0, 0, 1600, 0); gr.addColorStop(0, COLORS.cyan); gr.addColorStop(1, COLORS.gold); c.fillStyle = gr; c.globalAlpha = 0.85; c.shadowColor = COLORS.gold; c.shadowBlur = 30; c.fillRect(0, -16 - Math.random() * 6, 1600, 32); c.restore(); }
    c.translate(this.x, this.y); c.globalAlpha = this.inv > 0 && Math.floor(this.inv * 20) % 2 ? 0.35 : this.dashT > 0 ? 0.6 : 1;
    c.save(); c.rotate(this.ang); c.strokeStyle = COLORS.cyan; c.fillStyle = '#0b1a26'; c.lineWidth = 3; c.shadowColor = COLORS.cyan; c.shadowBlur = 12;
    c.beginPath(); c.moveTo(20, 0); c.lineTo(-16, 14); c.lineTo(-8, 0); c.lineTo(-16, -14); c.closePath(); c.fill(); c.stroke(); c.restore();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, 4, 0, 6.283); c.fill();
    if (this.dashCd > 0) { c.strokeStyle = '#38f2ff66'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 30, -Math.PI / 2, -Math.PI / 2 + 6.283 * (1 - this.dashCd / PLAYER.dashCd)); c.stroke(); }
    if (this.parryT > 0) { c.strokeStyle = '#ff7ad9'; c.lineWidth = 4; c.shadowColor = '#fff'; c.shadowBlur = 16; c.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * PARRY_R, Math.sin(a) * PARRY_R); } c.closePath(); c.stroke(); }
    c.restore();
  }
}
