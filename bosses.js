import { W, H, COLORS, PLAYER, BOSS_HP } from './constants.js';
const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a), cl = (v, a, b) => Math.max(a, Math.min(b, v));
function poly(c, x, y, r, n, rot, col, fill = '#0b0e1a') {
  c.beginPath(); for (let i = 0; i < n; i++) { const a = rot + i * TAU / n; c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); }
  c.closePath(); c.fillStyle = fill; c.fill(); c.strokeStyle = col; c.lineWidth = 3; c.stroke();
}
class Boss {
  constructor(id, name, title, color, x, y, accent2 = '#ff9f1c') {
    Object.assign(this, { id, name, title, color, x, y, accent2, max: BOSS_HP[id], hp: BOSS_HP[id], phase: 1, t: 0, flash: 0, invuln: false, dead: false, beams: [], rings: [], zones: [], tele: [], decoys: [], gen: null, wait: 1, idx: 0, g: null, r: 40, hover: true, stop: false, lunge: 0, lag: BOSS_HP[id] });
  }
  get pl() { return this.g.player; }
  aim(x = this.x, y = this.y) { return Math.atan2(this.pl.y - y, this.pl.x - x); }
  shoot(x, y, a, s, o = {}) { this.g.proj.add({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, ...o }); }
  ring(x, y, n, s, off = 0, o = {}) { for (let i = 0; i < n; i++) this.shoot(x, y, off + i * TAU / n, s, o); }
  pink(x, y, a, s, o = {}) { this.shoot(x, y, a, s, { kind: 'parry', color: COLORS.pink, r: 9, ...o }); }
  tel(x, y, a, dur) { this.tele.push({ x, y, a, t: dur, dur }); this.g.audio.sfx('telegraph'); }
  beam(x, y, a, w, life, da = 0) { this.beams.push({ x, y, a, w, life, da }); this.g.fx.shake(0.3); }
  circles() { return [{ x: this.x, y: this.y, r: this.r, m: 1 }]; }
  hitTest(x, y, r) { let m = 0; for (const c of this.circles()) if (Math.hypot(x - c.x, y - c.y) < c.r + r) m = Math.max(m, c.m); return m; }
  rayHit(x, y, a, w) { let m = 0; for (const c of this.circles()) { const dx = c.x - x, dy = c.y - y; if (Math.cos(a) * dx + Math.sin(a) * dy > 0 && Math.abs(-Math.sin(a) * dx + Math.cos(a) * dy) < c.r + w) m = Math.max(m, c.m); } return m; }
  damage(n, m) { if (this.invuln || this.dead) return false; this.hp -= n * m; this.flash = 0.033; if (this.hp <= 0) { this.hp = 0; this.dead = true; } return true; }
  onPhase2() { this.hover = true; this.stop = false; this.lunge = 0; }
  clearHazards() { this.beams = []; this.tele = []; this.rings = []; this.zones = []; this.decoys = []; this.gen = null; this.wait = 1; }
  nextAttack() { if (this.forced) { const f = this.forced; this.forced = null; return f.call(this); } const l = this.attacks(); return l[this.idx++ % l.length].call(this); }
  pause() { return this.phase === 1 ? 0.8 : 0.5; }
  update(dt, g) {
    this.g = g; this.t += dt; this.flash -= dt;
    for (const b of this.beams) { b.a += b.da * dt; b.life -= dt; } this.beams = this.beams.filter(b => b.life > 0);
    for (const r of this.rings) r.r += r.sp * dt; this.rings = this.rings.filter(r => r.r < 1500);
    for (const q of this.tele) q.t -= dt; this.tele = this.tele.filter(q => q.t > 0);
    for (const z of this.zones) { z.t -= dt; if (z.t <= 0 && !z.boom) { z.boom = true; g.fx.burst(z.x, z.y, 20, '#ff7b3a', 350); g.fx.shake(0.3); } } this.zones = this.zones.filter(z => z.t > -0.25);
    for (const d of this.decoys) { d.t -= dt; if (d.t <= 0) { this.beam(d.x, d.y, d.a, 16, 0.3); d.dead = true; } } this.decoys = this.decoys.filter(d => !d.dead);
    if (this.dead) return;
    this.move(dt);
    this.wait -= dt;
    for (let n = 0; this.wait <= 0 && n < 8; n++) {
      if (!this.gen) this.gen = this.nextAttack();
      const r = this.gen.next();
      if (r.done) { this.gen = null; this.wait += this.pause(); } else this.wait += r.value;
    }
  }
  checkPlayer(p) {
    let d = 0, R = PLAYER.coreR;
    for (const b of this.beams) { const dx = p.x - b.x, dy = p.y - b.y; if (Math.cos(b.a) * dx + Math.sin(b.a) * dy > 0 && Math.abs(-Math.sin(b.a) * dx + Math.cos(b.a) * dy) < b.w / 2 + R) d = Math.max(d, 20); }
    for (const r of this.rings) if (Math.abs(Math.hypot(p.x - r.x, p.y - r.y) - r.r) < r.th / 2 + R) d = Math.max(d, 25);
    for (const z of this.zones) if (z.t <= 0 && !z.checked) { z.checked = true; if (Math.hypot(p.x - z.x, p.y - z.y) < z.r) d = Math.max(d, 30); }
    return d;
  }
  draw(c) {
    const col = this.flash > 0 ? '#fff' : this.color;
    for (const q of this.tele) { c.save(); c.setLineDash([14, 10]); c.strokeStyle = '#ff3b3b'; c.globalAlpha = 0.9; c.lineWidth = 1 + 6 * q.t / q.dur; c.beginPath(); c.moveTo(q.x, q.y); c.lineTo(q.x + Math.cos(q.a) * 1700, q.y + Math.sin(q.a) * 1700); c.stroke(); c.restore(); }
    for (const z of this.zones) { c.save(); c.globalAlpha = z.t > 0 ? 0.15 + 0.3 * (1 - z.t / z.dur) : 0.6; c.fillStyle = '#ff5533'; c.strokeStyle = '#ff9a6b'; c.setLineDash([8, 6]); c.beginPath(); c.arc(z.x, z.y, z.r, 0, TAU); c.fill(); c.stroke(); c.restore(); }
    for (const r of this.rings) { c.save(); c.strokeStyle = '#ffb347'; c.lineWidth = r.th; c.shadowColor = '#ff7b3a'; c.shadowBlur = 20; c.beginPath(); c.arc(r.x, r.y, r.r, 0, TAU); c.stroke(); c.restore(); }
    for (const d of this.decoys) { c.save(); c.globalAlpha = 0.4; poly(c, d.x, d.y, 34, 6, 0, '#ffe9a8'); c.restore(); }
    this.body(c, col);
    for (const b of this.beams) { c.save(); c.translate(b.x, b.y); c.rotate(b.a); c.shadowColor = '#ff3b3b'; c.shadowBlur = 24; c.fillStyle = '#ff3b3b'; c.fillRect(0, -b.w / 2, 1800, b.w); c.fillStyle = '#fff'; c.fillRect(0, -b.w / 6, 1800, b.w / 3); c.restore(); }
  }
}
class Sentinel extends Boss {
  constructor() { super('sentinel', 'THE SENTINEL', 'BASTION CONSTRUCT', COLORS.red, W / 2, 170); this.r = 46; this.rot = 0; }
  plate(i) { const a = this.rot + i * TAU / 3, d = this.phase === 1 ? 84 : 230; return { x: this.x + Math.cos(a) * d, y: this.y + Math.sin(a) * d * (this.phase === 1 ? 1 : 0.6) }; }
  move(dt) { this.x = W / 2 + Math.sin(this.t * 0.5) * 280; this.rot += dt * (this.phase === 1 ? 1 : 1.6); }
  circles() { const cs = [{ x: this.x, y: this.y, r: 46, m: 1 }]; for (let i = 0; i < 3; i++) { const p = this.plate(i); cs.push({ x: p.x, y: p.y, r: this.phase === 1 ? 24 : 18, m: this.phase === 1 ? 0.25 : 1 }); } return cs; }
  attacks() { return [this.spread, this.sweep, this.orbs]; }
  *spread() {
    for (let k = 0; k < 3; k++) {
      const a = this.aim(); for (let i = -2; i <= 2; i++) this.shoot(this.x, this.y, a + i * 0.14, 380, { r: 7 });
      if (this.phase === 2) this.ring(this.x, this.y, 14, 250, k);
      yield this.phase === 1 ? 0.45 : 0.28;
    }
  }
  *sweep() {
    const p1 = this.phase === 1, src = p1 ? [{ x: this.x, y: this.y }] : [0, 1, 2].map(i => this.plate(i));
    const as = src.map(s => this.aim(s.x, s.y) - (p1 ? 0.4 : 0)); src.forEach((s, i) => this.tel(s.x, s.y, as[i], 0.6)); yield 0.65;
    src.forEach((s, i) => this.beam(s.x, s.y, as[i], 22, 1.2, p1 ? 0.65 : 0.2)); yield 1.3;
  }
  *orbs() { const o = Math.random(); for (let i = 0; i < 18; i++) { const a = o + i * TAU / 18; if (i % 6 === 0) this.pink(this.x, this.y, a, 230); else this.shoot(this.x, this.y, a, 230); } yield 1; }
  body(c, col) {
    poly(c, this.x, this.y, 46, 8, this.rot * 0.2, col);
    for (let i = 0; i < 3; i++) { const p = this.plate(i); if (this.phase === 1) { c.beginPath(); c.arc(this.x, this.y, 84, this.rot + i * TAU / 3 - 0.45, this.rot + i * TAU / 3 + 0.45); c.strokeStyle = col; c.lineWidth = 12; c.stroke(); } else poly(c, p.x, p.y, 18, 4, this.rot, col); }
  }
}
class Gemini extends Boss {
  constructor() { super('gemini', 'GEMINI TWIN-BLADES', 'VANGUARD ASSASSINS', '#ff5470', W / 2, 150); this.a = { x: W / 2 - 180, y: 150 }; this.b = { x: W / 2 + 180, y: 150 }; this.vortex = 0; }
  move(dt) {
    if (this.hover) { this.a.x += (W / 2 - 180 + Math.sin(this.t) * 80 - this.a.x) * dt * 3; this.a.y += (150 - this.a.y) * dt * 3; this.b.x += (W / 2 + 180 - Math.sin(this.t) * 80 - this.b.x) * dt * 3; this.b.y += (150 - this.b.y) * dt * 3; }
    this.x = (this.a.x + this.b.x) / 2; this.y = (this.a.y + this.b.y) / 2;
  }
  circles() { return [{ x: this.a.x, y: this.a.y, r: 26, m: 1 }, { x: this.b.x, y: this.b.y, r: 26, m: 1 }]; }
  attacks() { return this.phase === 1 ? [this.xslash, this.pinwheel] : [this.vortex_, this.xslash, this.pinwheel]; }
  *go(p, q, d) { const s = { a: { ...this.a }, b: { ...this.b } }; for (let i = 1; i <= 10; i++) { const f = i / 10; this.a.x = s.a.x + (p[0] - s.a.x) * f; this.a.y = s.a.y + (p[1] - s.a.y) * f; this.b.x = s.b.x + (q[0] - s.b.x) * f; this.b.y = s.b.y + (q[1] - s.b.y) * f; yield d / 10; } }
  trail(t) { this.shoot(t.x, t.y, 0, 0, { r: 9, life: 1.4, color: '#ff8a8a' }); }
  *xslash() {
    this.hover = false; const c = [[90, 80], [W - 90, H - 80], [W - 90, 80], [90, H - 80]];
    for (let k = 0; k < this.phase; k++) {
      yield* this.go(c[0], c[2], 0.7);
      this.tel(c[0][0], c[0][1], Math.atan2(c[1][1] - c[0][1], c[1][0] - c[0][0]), 0.55); this.tel(c[2][0], c[2][1], Math.atan2(c[3][1] - c[2][1], c[3][0] - c[2][0]), 0.55); yield 0.6;
      for (let i = 1; i <= 14; i++) { const f = i / 14; this.a.x = c[0][0] + (c[1][0] - c[0][0]) * f; this.a.y = c[0][1] + (c[1][1] - c[0][1]) * f; this.b.x = c[2][0] + (c[3][0] - c[2][0]) * f; this.b.y = c[2][1] + (c[3][1] - c[2][1]) * f; this.trail(this.a); this.trail(this.b); yield 0.03; }
      this.g.fx.shake(0.4);
    }
    this.hover = true;
  }
  *pinwheel() {
    this.hover = false; let a = 0;
    for (let i = 0; i < 24; i++) {
      a += 0.35; const p = this.pl; this.a.x = cl(p.x + Math.cos(a) * 300, 40, W - 40); this.a.y = cl(p.y + Math.sin(a) * 300, 40, H - 40);
      this.shoot(this.a.x, this.a.y, this.aim(this.a.x, this.a.y), 420, { r: 6, color: '#ff6b6b' });
      this.b.x = W / 2; this.b.y = 200; if (i % 5 === 0) for (let j = -1; j <= 1; j++) this.pink(this.b.x, this.b.y, this.aim(this.b.x, this.b.y) + j * 0.3, 260, { r: 10 });
      yield 0.2;
    }
    this.hover = true;
  }
  *vortex_() {
    this.hover = false; yield* this.go([W / 2 - 60, H / 2], [W / 2 + 60, H / 2], 0.8);
    const a = this.aim(W / 2, H / 2); this.tel(W / 2, H / 2, a, 0.6); this.tel(W / 2, H / 2, a + Math.PI, 0.6); yield 0.65;
    this.beam(W / 2, H / 2, a, 24, 4, 1.1); this.beam(W / 2, H / 2, a + Math.PI, 24, 4, 1.1);
    for (let i = 0; i < 80; i++) { const p = this.pl, d = Math.hypot(W / 2 - p.x, H / 2 - p.y) || 1; p.x += (W / 2 - p.x) / d * 2; p.y += (H / 2 - p.y) / d * 2; yield 0.05; }
    this.hover = true;
  }
  body(c, col) {
    c.save(); c.strokeStyle = '#8fd'; c.lineWidth = 2; c.shadowColor = '#8fd'; c.shadowBlur = 12; c.beginPath(); c.moveTo(this.a.x, this.a.y); c.lineTo(this.b.x, this.b.y); c.stroke(); c.restore();
    poly(c, this.a.x, this.a.y, 30, 4, Math.PI / 2, this.flash > 0 ? '#fff' : '#ff4d6d'); poly(c, this.b.x, this.b.y, 30, 4, Math.PI / 2, this.flash > 0 ? '#fff' : '#4d8bff');
  }
}
class Pyro extends Boss {
  constructor() { super('pyro', 'PYRO-CORE REACTOR', 'ORBITAL FORGE', '#ff9f43', W / 2, 150); this.r = 52; this.rot = 0; this.dir = 1; this.fl = 0; }
  move(dt) { this.x = W / 2 + Math.sin(this.t * 0.4) * 200; this.rot += this.dir * dt; this.fl -= dt; }
  attacks() { return this.phase === 1 ? [this.spiral, this.nova, this.mortar] : [this.spiral, this.missiles, this.nova, this.mortar]; }
  *spiral() {
    if (this.phase === 2 && Math.random() < 0.5) { this.g.audio.sfx('telegraph'); yield 0.5; this.dir *= -1; }
    const arms = this.phase === 1 ? 2 : 4;
    for (let i = 0; i < 70; i++) { const a = i * 0.28 * this.dir; for (let k = 0; k < arms; k++) this.shoot(this.x, this.y, a + k * TAU / arms, 210, { r: 6, color: '#ffa94d' }); yield 0.07; }
  }
  *nova() { this.fl = 0.5; this.g.audio.sfx('telegraph'); yield 0.55; this.rings.push({ x: this.x, y: this.y, r: 50, sp: 360, th: 18 }); this.g.fx.shake(0.5); yield 2; }
  *mortar() { for (let k = 0; k < 4; k++) { const p = this.pl; this.zones.push({ x: cl(p.x + rnd(-150, 150), 60, W - 60), y: cl(p.y + rnd(-150, 150), 60, H - 60), r: 70, t: 0.8, dur: 0.8 }); yield 0.1; } yield 1.2; }
  *missiles() { for (let k = 0; k < 3; k++) { this.pink(this.x, this.y, this.aim() + (k - 1) * 0.5, 170, { homing: true, r: 12, life: 5 }); yield 0.5; } yield 0.5; }
  body(c, col) {
    for (let i = 0; i < 2; i++) { const R = 100 + i * 34, s = (i ? -1 : 1) * this.rot; for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(this.x, this.y, R, s + k * Math.PI / 2, s + k * Math.PI / 2 + 1.2); c.strokeStyle = '#ff7b3a88'; c.lineWidth = 8; c.stroke(); } }
    poly(c, this.x, this.y, this.r, 12, this.rot, this.fl > 0 ? '#fff' : col, '#2a1408');
  }
}
class Leviathan extends Boss {
  constructor() {
    super('leviathan', 'LEVIATHAN SERPENT', 'ABYSSAL WYRM', '#3ddc97', W / 2, -50);
    this.segs = Array.from({ length: 14 }, (_, i) => ({ x: W / 2 - i * 34, y: -50 })); this.hd = Math.PI / 2; this.wp = 0;
  }
  move(dt) {
    const h = this.segs[0], P = [[100, 100], [W - 100, 100], [W - 100, H - 100], [100, H - 100]];
    if (!this.stop) {
      let sp = this.phase === 1 ? 260 : 300;
      if (this.lunge > 0) { this.lunge -= dt; sp = 1150; } else {
        const t = P[this.wp % 4]; let d = Math.atan2(t[1] - h.y, t[0] - h.x) - this.hd; d = Math.atan2(Math.sin(d), Math.cos(d)); this.hd += cl(d, -2.2 * dt, 2.2 * dt);
        if (Math.hypot(t[0] - h.x, t[1] - h.y) < 70) this.wp++;
      }
      h.x += Math.cos(this.hd) * sp * dt; h.y += Math.sin(this.hd) * sp * dt;
    }
    for (let i = 1; i < 14; i++) { const p = this.segs[i - 1], s = this.segs[i], d = Math.hypot(p.x - s.x, p.y - s.y); if (d > 34) { s.x += (p.x - s.x) / d * (d - 34); s.y += (p.y - s.y) / d * (d - 34); } }
    this.x = h.x; this.y = h.y;
  }
  circles() { return this.segs.map((s, i) => ({ x: s.x, y: s.y, r: i === 0 ? 28 : i === 13 ? 20 : 22, m: i === 0 || i === 13 ? 1 : 0.25 })); }
  attacks() { return this.phase === 1 ? [this.broadside, this.lunger] : [this.broadside, this.mines, this.lunger]; }
  *broadside() { for (let i = 0; i < 18; i++) { const s = this.segs[(i * 3) % 14]; this.shoot(s.x, s.y, this.aim(s.x, s.y) + rnd(-0.1, 0.1), 300, { r: 6, color: '#4dffb0' }); yield 0.22; } }
  *lunger() {
    for (let k = 0; k < this.phase; k++) { const a = this.aim(); this.hd = a; this.stop = true; this.tel(this.x, this.y, a, 0.6); yield 0.65; this.stop = false; this.lunge = 0.85; this.g.fx.shake(0.5); yield 1.3; }
  }
  *mines() { for (let i = 0; i < 6; i++) { const t = this.segs[13]; this.g.proj.add({ x: t.x, y: t.y, vx: 0, vy: 0, kind: 'mine', color: COLORS.pink, r: 13, life: 14 }); yield 0.5; } }
  body(c, col) {
    for (let i = 13; i >= 0; i--) { const s = this.segs[i], cc = this.circles()[i]; c.beginPath(); c.arc(s.x, s.y, cc.r, 0, TAU); c.fillStyle = '#0b1a14'; c.fill(); c.strokeStyle = i === 13 ? '#ffe066' : i === 0 ? '#fff' : col; c.lineWidth = i === 0 || i === 13 ? 4 : 2; c.stroke(); }
  }
}
class Omega extends Boss {
  constructor() { super('omega', 'OMEGA SOVEREIGN', 'THE ARCHITECT', '#ffe9a8', W / 2, 200, '#ff4d4d'); this.r = 44; this.final = false; }
  move(dt) { this.y += Math.sin(this.t * 2) * 12 * dt; if (this.phase === 2 && !this.final && this.hp <= this.max * 0.15) { this.final = true; this.forced = this.barrage; this.gen = null; this.wait = 0; } }
  clones() { return this.phase === 2 ? [{ x: W - this.x, y: this.y }, { x: this.x, y: H - this.y - 80 }] : []; }
  attacks() { return this.phase === 1 ? [this.blink, this.web] : [this.blink, this.web, this.cross]; }
  *blink() {
    for (let i = 0; i < 3 + this.phase; i++) { const a = this.aim(); this.decoys.push({ x: this.x, y: this.y, a, t: 0.65 }); this.tel(this.x, this.y, a, 0.6); this.x = rnd(160, W - 160); this.y = rnd(110, 320); yield 0.5; }
  }
  *web() {
    for (let k = 0; k < 3; k++) {
      for (const s of [{ x: this.x, y: this.y }, ...this.clones()]) { const o = Math.random(); for (let i = 0; i < 20; i++) { const a = o + i * TAU / 20, v = { r: 7, delay: 0.7, color: COLORS.gold }; if (i % 5 === 0) this.pink(s.x, s.y, a, 260, { delay: 0.7 }); else this.shoot(s.x, s.y, a, 260, v); } }
      yield 0.7;
    }
  }
  *cross() { const o = rnd(0, 1); [0.8, 0.8 + Math.PI / 2].forEach(a => this.tel(this.x, this.y, a + o, 0.6)); yield 0.65; [0.8, 0.8 + Math.PI / 2].forEach(a => { this.beam(this.x, this.y, a + o, 24, 2.2, 0.35); this.beam(this.x, this.y, a + o + Math.PI, 24, 2.2, 0.35); }); yield 2.4; }
  *barrage() { for (let w = 0; w < 10; w++) { this.ring(this.x, this.y, 28, 200 + w * 15, w * 0.2, { r: 6, color: '#ff8a5c' }); yield 0.18; } }
  body(c, col) {
    for (const k of this.clones()) { c.save(); c.globalAlpha = 0.35; poly(c, k.x, k.y, 44, 6, this.t, '#ff9a5c'); c.restore(); }
    c.save(); c.strokeStyle = col; c.lineWidth = 2; c.beginPath(); c.arc(this.x, this.y, 70, this.t, this.t + 4); c.stroke(); c.restore();
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(this.x + s * 40, this.y); c.lineTo(this.x + s * 120, this.y - 40); c.lineTo(this.x + s * 90, this.y + 30); c.closePath(); c.strokeStyle = col; c.stroke(); }
    poly(c, this.x, this.y, 44, 6, this.t * 0.5, col, '#2a2410');
  }
}
export function makeBoss(id) { return new { sentinel: Sentinel, gemini: Gemini, pyro: Pyro, leviathan: Leviathan, omega: Omega }[id](); }
