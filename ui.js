import { WEAPONS, BOSS_ORDER, writeSave } from './constants.js';
export const NAMES = { sentinel: 'The Sentinel', gemini: 'Gemini Twin-Blades', pyro: 'Pyro-Core Reactor', leviathan: 'Leviathan Serpent', omega: 'Omega Sovereign' };
export const fmt = t => String(Math.floor(t / 60)).padStart(2, '0') + ':' + (t % 60).toFixed(2).padStart(5, '0');
export class UI {
  constructor(save, audio) {
    this.save = save; this.audio = audio; this.o = document.getElementById('overlay'); this.h = document.getElementById('hud'); this.$ = id => document.getElementById(id);
    for (let i = 0; i < 5; i++) this.$('hp-blocks').appendChild(document.createElement('i'));
    this.$('btn-mute').onclick = () => this.toggleMute();
    this.$('btn-pause').onclick = () => dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyP' }));
    this.$('btn-mute').style.opacity = save.mute ? 0.4 : 1;
  }
  toggleMute() { this.save.mute = this.audio.toggleMute(); writeSave(this.save); this.$('btn-mute').style.opacity = this.save.mute ? 0.4 : 1; }
  setCrt(on) { this.save.crt = on; document.body.classList.toggle('crt', on); writeSave(this.save); }
  showHud(v) { this.h.hidden = !v; }
  panel(html) { this.o.innerHTML = `<div class="panel">${html}</div>`; return this.o; }
  clear() { this.o.innerHTML = ''; }
  menu(onStart) {
    const rows = Object.keys(WEAPONS).map(k => `<div>${WEAPONS[k].name}: ${this.save.best[k] ? fmt(this.save.best[k]) : 'no clear yet'}</div>`).join('');
    this.panel(`<h1>AEGIS PROTOCOL</h1><div><b>Best clear times</b>${rows}</div><div><button id="go">Start</button></div><div><button id="m">Mute</button> <button id="c">CRT filter</button></div>`);
    this.$('go').onclick = onStart; this.$('m').onclick = () => this.toggleMute(); this.$('c').onclick = () => this.setCrt(!this.save.crt);
  }
  select(onGo) {
    let weapon = 'pulse';
    this.panel(`<h2>Choose your weapon</h2><div class="cards">${Object.entries(WEAPONS).map(([k, w]) => `<div class="card ${k === 'pulse' ? 'sel' : ''}" data-w="${k}" tabindex="0"><b>${w.name}</b><br>${w.desc}</div>`).join('')}</div>
      <div><select id="mode"><option value="gauntlet">Gauntlet (all 5 bosses)</option><option value="practice">Boss practice</option></select> <select id="boss" hidden></select></div>
      <label><input type="checkbox" id="ua" ${this.save.unlockAll ? 'checked' : ''}> Unlock all bosses</label><div><button id="fight">Launch</button></div>`);
    const fill = () => { this.$('boss').innerHTML = BOSS_ORDER.filter(b => this.save.unlockAll || this.save.unlocked.includes(b)).map(b => `<option value="${b}">${NAMES[b]}</option>`).join(''); };
    fill();
    this.o.querySelectorAll('.card').forEach(c => { c.onclick = () => { weapon = c.dataset.w; this.o.querySelectorAll('.card').forEach(x => x.classList.toggle('sel', x === c)); }; });
    this.$('mode').onchange = e => { this.$('boss').hidden = e.target.value !== 'practice'; };
    this.$('ua').onchange = e => { this.save.unlockAll = e.target.checked; writeSave(this.save); fill(); };
    this.$('fight').onclick = () => onGo({ weapon, mode: this.$('mode').value, boss: this.$('boss').value });
  }
  end(title, lines, buttons) {
    this.panel(`<h1 style="font-size:clamp(28px,5vw,56px)">${title}</h1>${lines.map(l => `<div>${l}</div>`).join('')}<div>${buttons.map((b, i) => `<button data-i="${i}">${b[0]}</button>`).join(' ')}</div>`);
    this.o.querySelectorAll('button').forEach(b => { b.onclick = () => buttons[b.dataset.i][1](); });
  }
  pause(cb) {
    this.panel(`<h2>Paused</h2><label>Volume <input id="vol" type="range" min="0" max="1" step="0.05" value="${this.audio.volume}"></label>
      <div><button id="m2">Mute</button> <button id="c2">CRT filter</button></div><div><button id="rs">Resume</button> <button id="rt">Restart</button> <button id="ld">Loadout</button></div>`);
    this.$('vol').oninput = e => { this.audio.setVolume(+e.target.value); this.save.volume = +e.target.value; writeSave(this.save); };
    this.$('m2').onclick = () => this.toggleMute(); this.$('c2').onclick = () => this.setCrt(!this.save.crt);
    this.$('rs').onclick = cb.resume; this.$('rt').onclick = cb.restart; this.$('ld').onclick = cb.loadout;
  }
  hud(p, b, time, weapon) {
    const $ = this.$, segs = $('hp-blocks').children;
    for (let i = 0; i < 5; i++) segs[i].classList.toggle('off', p.hp <= i * 20);
    $('boss-name').textContent = `${b.name} // ${b.title}`;
    $('boss-fill').style.width = (100 * b.hp / b.max) + '%'; $('boss-lag').style.width = (100 * b.lag / b.max) + '%';
    $('dash-state').textContent = p.dashCd > 0 ? `Dash ${(p.dashCd).toFixed(1)}s` : 'Dash ready';
    $('super-fill').style.width = Math.min(100, p.superM * 100) + '%'; $('super-bar').classList.toggle('ready', p.superM >= 1);
    $('super-label').textContent = p.superM >= 1 ? '[Q] AEGIS BEAM READY' : `Super ${Math.floor(p.superM * 100)}%`;
    $('timer').textContent = fmt(time); $('weapon-badge').textContent = weapon;
  }
}
