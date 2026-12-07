export const W = 1280, H = 720, FIXED_DT = 1 / 60, MAX_FRAME = 0.05;
export const COLORS = { bg: '#07080f', cyan: '#38f2ff', pink: '#ff2a85', gold: '#ffd166', red: '#ff4d4d', white: '#ffffff' };
export const PLAYER = {
  maxHp: 100, segHp: 20, speed: 360, accel: 2800, friction: 2400,
  drawR: 20, coreR: 7,
  dashSpeed: 950, dashTime: 0.18, dashCd: 0.85,
  parryTime: 0.15, parryCd: 0.6, parryHeal: 5, parrySuper: 0.35, parryDamage: 150,
  superTime: 1.5, superDps: 420, inputBuffer: 0.12,
};
export const WEAPONS = {
  pulse: { name: 'PULSE RIFLE', rate: 9, damage: 14, speed: 1100, spread: 2, desc: 'Balanced, rapid fire.' },
  rail: { name: 'RAIL LANCE', interval: 0.55, damage: 75, speed: 2200, pierce: true, desc: 'Piercing precision slugs.' },
  arc: { name: 'ARC SCATTER', interval: 0.42, damage: 11, pellets: 6, speed: 1000, spread: 16, bonusSuper: 0.04, desc: 'Close-range 6-pellet burst.' },
};
export const BOSS_HP = { sentinel: 1800, gemini: 2200, pyro: 2600, leviathan: 3000, omega: 3600 };
export const BOSS_ORDER = ['sentinel', 'gemini', 'pyro', 'leviathan', 'omega'];
export const FX = { hitStopMin: 0.035, hitStopMax: 0.055, flashTime: 0.033, introTime: 2.2, phaseShiftTime: 1.2, telegraph: 0.5 };
export const SAVE_KEY = 'aegis_protocol_save_v1';
export const DEFAULT_SAVE = { best: { pulse: null, rail: null, arc: null }, unlockAll: true, unlocked: ['sentinel'], volume: 0.6, mute: false, crt: false };
export function loadSave() {
  try { return { ...DEFAULT_SAVE, ...JSON.parse(localStorage.getItem(SAVE_KEY) || '{}') }; } catch { return { ...DEFAULT_SAVE }; }
}
export function writeSave(s) { try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch { /* storage unavailable */ } }
