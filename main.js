import { W, H, COLORS, FIXED_DT, MAX_FRAME, FX, BOSS_ORDER, WEAPONS, PLAYER, loadSave, writeSave } from './constants.js';
import { Input, fitCanvas } from './input.js';
import { SoundEngine } from './audio.js';
import { Effects } from './particles.js';
import { Projectiles } from './projectiles.js';
import { Player, PARRY_R } from './player.js';
import { makeBoss } from './bosses.js';
import { UI, fmt } from './ui.js';

const canvas = document.getElementById('game'), ctx = canvas.getContext('2d');
const save = loadSave(), audio = new SoundEngine(save), input = new Input(canvas), fx = new Effects(), proj = new Projectiles(), ui = new UI(save, audio);
document.body.classList.toggle('crt', !!save.crt);
let scale = fitCanvas(canvas); addEventListener('resize', () => { scale = fitCanvas(canvas); });
addEventListener('pointerdown', () => audio.unlock()); addEventListener('keydown', () => audio.unlock());
const g = { player: null, proj, fx, audio, boss: null };
let state = 'MENU', stateT = 0, slow = 1, player = null, boss = null, accent = COLORS.cyan, run = {}, resumeTo = 'FIGHT';
const IDLE = ['MENU', 'WEAPON_SELECT'];

function begin(cfg) {
  run = { ...cfg, idx: cfg.mode === 'practice' ? BOSS_ORDER.indexOf(cfg.boss) : 0, time: 0, done: false };
  player = new Player(cfg.weapon); g.player = player; loadBoss(true);
}
function loadBoss(first) {
  boss = makeBoss(BOSS_ORDER[run.idx]); g.boss = boss; proj.list.length = 0; fx.parts.length = 0; accent = boss.color;
  state = 'INTRO'; stateT = 0; slow = 1; ui.clear(); ui.showHud(true); audio.stop(); audio.setPhase(1);
  player.x = W / 2; player.y = H * 0.8; if (!first) player.hp = Math.min(PLAYER.maxHp, player.hp + 30);
}
function restart() { begin({ mode: run.mode, weapon: run.weapon, boss: run.mode === 'practice' ? BOSS_ORDER[run.idx] : 'sentinel' }); }
function toLoadout() { state = 'WEAPON_SELECT'; boss = null; player = null; g.boss = null; proj.list.length = 0; ui.showHud(false); audio.stop(); ui.select(begin); }
function phaseShift() {
  state = 'PHASE_SHIFT'; stateT = 0; boss.phase = 2; boss.invuln = true; boss.onPhase2(); boss.clearHazards();
  proj.clearEnemy(fx); fx.burst(boss.x, boss.y, 60, boss.color, 600); fx.shake(0.8); audio.sfx('explode'); audio.setPhase(2); accent = boss.accent2;
}
function gameOver() {
  state = 'GAME_OVER'; stateT = 0; run.done = false; fx.burst(player.x, player.y, 70, COLORS.cyan, 500); fx.shake(1); audio.sfx('explode'); audio.stop();
}
function victory() {
  state = 'VICTORY'; stateT = 0; slow = 0.3; run.done = false; boss.beams = []; boss.tele = []; boss.rings = []; boss.zones = []; proj.clearEnemy(fx);
  for (let i = 0; i < 6; i++) fx.burst(boss.x + (Math.random() - 0.5) * 120, boss.y + (Math.random() - 0.5) * 120, 40, boss.color, 600);
  fx.shake(1); audio.sfx('explode'); audio.stop();
}
function finishVictory() {
  run.done = true; slow = 1; const next = BOSS_ORDER[run.idx + 1];
  if (next && !save.unlocked.includes(next)) save.unlocked.push(next);
  if (run.mode === 'gauntlet' && next) { run.idx++; loadBoss(false); return; }
  const k = run.weapon; if (run.mode === 'gauntlet' && (!save.best[k] || run.time < save.best[k])) save.best[k] = run.time; writeSave(save);
  const score = run.time + player.taken * 0.5, par = run.mode === 'gauntlet' ? 600 : 140;
  const rank = score < par ? 'S' : score < par * 1.5 ? 'A' : score < par * 2.2 ? 'B' : 'C';
  ui.end('VICTORY', [`Total time: ${fmt(run.time)}`, `Parries landed: ${player.parries}`, `Damage taken: ${Math.round(player.taken)}`, `Rank: <b>${rank}</b>`], [['Retry', restart], ['Return to loadout', toLoadout]]);
}
function showGameOver() {
  run.done = true; const pct = Math.round(100 * boss.hp / boss.max);
  ui.end('SHATTERED', [`BOSS INTEGRITY REMAINING: ${pct}%`, 'Press R to retry'], [['Retry (R)', restart], ['Return to loadout', toLoadout]]);
}
function parry(b) {
  b.dead = true; fx.freeze(0.045); audio.sfx('parry'); fx.shake(0.3); player.parries++;
  player.hp = Math.min(PLAYER.maxHp, player.hp + PLAYER.parryHeal); player.superM = Math.min(1, player.superM + PLAYER.parrySuper); player.parryCd = 0;
  fx.text(player.x, player.y - 30, 'PARRY!', COLORS.pink); fx.burst(b.x, b.y, 16, COLORS.pink, 300);
  const a = Math.atan2(boss.y - b.y, boss.x - b.x);
  proj.add({ x: b.x, y: b.y, vx: Math.cos(a) * 1700, vy: Math.sin(a) * 1700, kind: 'reflect', dmg: PLAYER.parryDamage, pierce: true, r: 10, color: '#fff', life: 3 });
}
function collide() {
  for (const b of proj.list) {
    if (b.dead) continue;
    if (b.kind === 'player' || b.kind === 'reflect') {
      if (b.hit.has(boss)) continue; const m = boss.hitTest(b.x, b.y, b.r); if (!m) continue;
      if (boss.invuln) { if (!b.pierce) b.dead = true; continue; }
      b.hit.add(boss);
      if (boss.damage(b.dmg, m)) {
        fx.spark(b.x, b.y, Math.atan2(b.vy, b.vx) + Math.PI, 4); player.superM = Math.min(1, player.superM + b.dmg * m * 0.00025);
        if (b.blast && ++b.blast.hits === 4) player.superM = Math.min(1, player.superM + WEAPONS.arc.bonusSuper);
        if (b.dmg >= 60) { fx.text(b.x, b.y - 12, b.kind === 'reflect' ? `${b.dmg}!` : `${Math.round(b.dmg * m)}!`, COLORS.gold); fx.freeze(0.035); fx.shake(0.25); }
        else if (Math.random() < 0.15) fx.text(b.x, b.y - 12, String(Math.round(b.dmg * m)));
      }
      if (!b.pierce) b.dead = true; continue;
    }
    if (player.dead) continue;
    const dist = Math.hypot(b.x - player.x, b.y - player.y), pink = b.kind === 'parry' || b.kind === 'mine';
    if (pink && player.parryT > 0 && dist < PARRY_R + b.r) { parry(b); continue; }
    if (dist < b.r + PLAYER.coreR && player.hit(b.dmg, g)) b.dead = true;
  }
  proj.sweep();
  if (!player.dead && !boss.dead) {
    const hd = boss.checkPlayer(player); if (hd) player.hit(hd, g);
    if (boss.hitTest(player.x, player.y, PLAYER.coreR)) player.hit(15, g);
  }
}
function step(dt) {
  if (input.once('mute')) ui.toggleMute();
  if (input.once('pause')) {
    if (state === 'PAUSED') { state = resumeTo; ui.clear(); }
    else if (['INTRO', 'FIGHT', 'PHASE_SHIFT'].includes(state)) { resumeTo = state; state = 'PAUSED'; ui.pause({ resume: () => { state = resumeTo; ui.clear(); }, restart, loadout: toLoadout }); }
  }
  if (input.once('restart') && !IDLE.includes(state) && run.weapon) restart();
  audio.update();
  if (state === 'PAUSED' || IDLE.includes(state)) { fx.update(dt); input.tick(dt); return; }
  if (state === 'INTRO') { stateT += dt; fx.update(dt); input.tick(dt); if (stateT >= FX.introTime) { state = 'FIGHT'; audio.start(); } return; }
  if (fx.hitStop > 0) { fx.hitStop -= dt; fx.update(dt); input.tick(dt); return; }
  const d = dt * slow;
  if (state === 'FIGHT' || state === 'PHASE_SHIFT') run.time += dt;
  if (!player.dead) player.update(d, input, g);
  boss.update(d, g); proj.update(d, player); collide();
  boss.lag = boss.lag > boss.hp ? Math.max(boss.hp, boss.lag - boss.max * 0.25 * dt) : boss.hp;
  if (player.dead && state !== 'GAME_OVER' && state !== 'VICTORY') gameOver();
  else if (boss.dead && state !== 'VICTORY' && state !== 'GAME_OVER') victory();
  else if (state === 'FIGHT' && boss.phase === 1 && boss.hp <= boss.max / 2) phaseShift();
  if (state === 'PHASE_SHIFT' && (stateT += dt) >= FX.phaseShiftTime) { boss.invuln = false; state = 'FIGHT'; }
  if (state === 'VICTORY' && !run.done && (stateT += dt) >= 2.2) finishVictory();
  if (state === 'GAME_OVER' && !run.done && (stateT += dt) >= 1) showGameOver();
  fx.update(dt); input.tick(dt);
}
function render() {
  ctx.setTransform(scale, 0, 0, scale, 0, 0); ctx.fillStyle = COLORS.bg; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.translate(fx.shakeX, fx.shakeY); fx.drawGrid(ctx, W, H, accent);
  const t = performance.now() / 1000;
  if (IDLE.includes(state)) { ctx.strokeStyle = COLORS.cyan; ctx.globalAlpha = 0.25; ctx.lineWidth = 2; for (let i = 1; i < 8; i++) { ctx.beginPath(); for (let k = 0; k < 6; k++) { const a = t * 0.2 * (i % 2 ? 1 : -1) + k * Math.PI / 3; ctx[k ? 'lineTo' : 'moveTo'](W / 2 + Math.cos(a) * i * 70, H / 2 + Math.sin(a) * i * 70); } ctx.closePath(); ctx.stroke(); } ctx.globalAlpha = 1; }
  else {
    if (boss) { ctx.globalAlpha = state === 'INTRO' ? Math.min(1, stateT / FX.introTime * 1.5) : 1; boss.draw(ctx); ctx.globalAlpha = 1; }
    proj.draw(ctx); if (player && !player.dead) player.draw(ctx);
    fx.draw(ctx);
    if (state === 'INTRO') {
      const p = stateT / FX.introTime; ctx.save(); ctx.globalAlpha = Math.sin(Math.min(1, p) * Math.PI); ctx.fillStyle = '#b0002a'; ctx.fillRect(0, 300, W, 90);
      ctx.fillStyle = '#fff'; ctx.font = '700 30px "Trebuchet MS",sans-serif'; ctx.textAlign = 'center'; ctx.fillText(`WARNING // CLASS-5 ENTITY DETECTED: ${boss.name}`, W / 2 + (0.5 - p) * 300, 355); ctx.restore();
    }
  }
  ctx.restore();
  if (boss && player && !IDLE.includes(state)) ui.hud(player, boss, run.time, WEAPONS[run.weapon].name);
}
let last = 0, acc = 0;
function frame(ts) {
  requestAnimationFrame(frame); const dt = Math.min((ts - last) / 1000, MAX_FRAME); last = ts; acc += dt;
  while (acc >= FIXED_DT) { step(FIXED_DT); acc -= FIXED_DT; }
  render();
}
ui.menu(() => { state = 'WEAPON_SELECT'; ui.select(begin); });
requestAnimationFrame(ts => { last = ts; frame(ts); });
