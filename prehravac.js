/* Trenažér: společné jeviště pro obličej i celou postavu, odpočet, zvuk a hlas. */
import { zapis } from './data.js';
const $ = (i) => document.getElementById(i);
const skript = (src) => new Promise((ok, ko) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = ko; document.head.append(s); });
export const S3 = { hlava: null, telo: null, kdo: '' };
const nacitam = {};
function nacti(kdo) {
  return nacitam[kdo] ||= (async () => {
    const c = $('c-' + kdo), redu = matchMedia('(prefers-reduced-motion:reduce)').matches; let api;
    if (kdo === 'hlava') { const [m] = await Promise.all([import('./scena.js'), skript('hlava.js'), skript('telo.js')]); await new Promise((r) => setTimeout(r, 20)); api = m.createScene(c); S3.ZONES = m.ZONES; }
    else { const [m] = await Promise.all([import('./postava.js'), skript('postava-data.js'), skript('kostra-data.js')]); await new Promise((r) => setTimeout(r, 20)); api = m.createBody(c); }
    api.reduced = redu; new ResizeObserver(() => api.resize()).observe($('view')); S3[kdo] = api; return api;
  })();
}
export async function ukaz(kdo) {
  S3.kdo = kdo; for (const k of ['hlava', 'telo']) $('c-' + k).hidden = k !== kdo; $('load').hidden = !!S3[kdo]; $('load').textContent = 'Chystám 3D model…';
  try { const a = await nacti(kdo); if (S3.kdo === kdo) { $('load').hidden = true; a.resize(); } return a; }
  catch (e) { console.error(e); delete nacitam[kdo]; if (S3.kdo === kdo) $('load').textContent = 'Tenhle prohlížeč 3D model nezobrazí. Pokyny a odpočet fungují i bez něj.'; return null; }
}

/* zvuk, hlas, displej */
export const volby = Object.assign({ svaly: true, zvuk: true, hlas: false }, (() => { try { return JSON.parse(localStorage.getItem('volby')); } catch { return null; } })());
let ac = null, voice = null, rekl = '', zamek = null;
export function cink(f = 660, v = .1, d = .5) { if (!volby.zvuk) return; try { ac ||= new AudioContext(); if (ac.state === 'suspended') ac.resume(); const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d); } catch { /* bez zvuku */ } }
const hlasy = () => { try { voice = speechSynthesis.getVoices().find((v) => /^cs/i.test(v.lang)) || null; } catch { voice = null; } $('o-hlas').hidden = !voice; };
export const ovladaniHlasu = hlasy;
try { speechSynthesis.addEventListener('voiceschanged', hlasy); } catch { /* bez hlasu */ }
const ticho = () => { rekl = ''; try { speechSynthesis.cancel(); } catch { /* nic */ } };
function rekni(t) { if (!volby.hlas || !voice || !st.run || t === rekl) return; rekl = t; try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.voice = voice; u.lang = 'cs-CZ'; speechSynthesis.speak(u); } catch { /* nic */ } }
async function displej(on) { try { if (on) zamek = await navigator.wakeLock.request('screen'); else { await zamek?.release(); zamek = null; } } catch { /* řídí se telefonem */ } }

/* ---- přehrávání lekce ---- */
const opak = (n, f) => Array.from({ length: n }, (_, i) => f(i + 1, n)).flat();
const naTele = (l, p) => l.kresba?.kde === 'telo' || !!p?.telo; // celá lekce, nebo jen jeden její krok
const faze = (l, serie) => serie && l.series ? opak(l.series, (k, n) => l.ph.map((p) => ({ ...p, ser: [k, n] }))) : l.ph;
const ukazka = (l) => { const seen = new Set(), out = []; for (const p of l.ph) { const k = p.t + (p.view ? p.view[0] : ''); if (seen.has(k)) continue; seen.add(k); out.push({ ...p, s: p.period ? p.period * 2 : p.hold ? 2 : p.po ? 3.6 : p.telo ? 5 : p.pasy ? 2.6 : Math.min(p.s || 3, 1.8) }); } return out; };
export const st = { l: null, ph: [], dm: [], k: 0, t: 0, dk: 0, dt: 0, run: false, volne: false, serie: false, konec: null };
const vUkazce = () => !st.run && !st.k && !st.t;
export const delka = (l, serie) => l.ph.reduce((a, p) => a + p.s, 0) * (serie && l.series ? l.series : 1);
export const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

export function spust(l, { konec, hned } = {}) { st.l = l; st.konec = konec; st.serie = false; postav(); ukaz(naTele(l, st.ph[0]) ? 'telo' : 'hlava').then(() => { if (st.l === l) { st.novy = true; faze1(); if (hned) beh(true); if (l.ph.some((p) => p.telo)) nacti('telo').catch(() => {}); } }); faze1(); }
function postav() { st.ph = faze(st.l, st.serie); st.dm = ukazka(st.l); st.k = st.t = st.dk = st.dt = 0; st.run = false; st.volne = false; ticho(); displej(false); }
export function serie(on) { st.serie = on; postav(); faze1(); }
export function zastav() { if (st.run) beh(false); st.l = null; ticho(); }
export function beh(on) { st.run = on; displej(on); if (!on) ticho(); faze1(); }
export function znovuPohled() { st.volne = false; faze1(); }
function faze1() {
  const l = st.l; if (!l) return; const uk = vUkazce(), p = uk ? st.dm[st.dk] : st.ph[st.k];
  $('say').setAttribute('aria-live', uk ? 'off' : 'polite'); $('say').textContent = p.t;
  $('tah').hidden = p.tah === undefined; if (p.tah !== undefined) $('tah').textContent = p.tah === null ? 'jen lehce' : p.tah ? `napětí asi ${p.tah} %` : 'bez napětí';
  $('warn').hidden = !l.list; if (l.list) $('warn').innerHTML = `<p>${l.tip}</p><ul>${l.list.map((x) => `<li>${x}</li>`).join('')}</ul><p>${l.end}</p>`;
  if ($('bar').childElementCount !== st.ph.length || !st.k) $('bar').innerHTML = st.ph.map((q) => `<i style="flex:${q.s || 10}"><b></b></i>`).join(''); [...$('bar').children].forEach((x, i) => { x.firstChild.style.width = i < st.k ? '100%' : '0%'; });
  const tl = naTele(l, p), kdo = tl ? 'telo' : 'hlava'; if (S3.kdo && S3.kdo !== kdo && S3[S3.kdo]) { ukaz(kdo).then((x) => { if (x && st.l === l) { st.novy = true; faze1(); } }); return; }
  const a = S3[kdo];
  if (a && S3.kdo === 'hlava' && !tl) { a.showMuscles = volby.svaly; a.oil = l.oil && !(l.id === 'serum' && !st.run) ? 1 : 0; a.znacky = true; a.set(p, l); if (!st.volne) { const v = p.view || l.view; a.view(v[0], v[1], v[2] ?? 1, v[3] ?? -1.6); } }
  if (a && tl && (st.novy || st.ukl !== l.id)) { st.ukl = l.id; a.set({ m: 'tejp', l: l.kresba?.l || [], mir: l.kresba?.mir, v: null }); a.poza(null, true); }
  if (a && tl) { a.poza(p.telo ? p.telo.a : l.kresba.po?.[p.po]); if (!st.volne) a.pohled(p.telo?.v || p.v || l.kresba.v); }
  st.novy = false; $('chips').textContent = l.zones?.length && S3.ZONES ? 'Pracuje: ' + (p.zones || l.zones).map((z) => S3.ZONES[z].name).join(', ') : ''; tikni(); rekni(p.t);
}
function tikni() {
  const l = st.l, uk = vUkazce(), p = st.ph[st.k], r = [];
  if (uk) r.push('Ukázka'); else { if (p.ser) r.push(`Série ${p.ser[0]} ze ${p.ser[1]}`); if (p.rep) r.push(`Opakování ${p.rep[0]} z ${p.rep[1]}`); if (p.n) r.push(`Tah ${Math.min(p.n, Math.floor(st.t / p.period) + 1)} z ${p.n}`); }
  const rt = r.join(', ') || `Krok ${st.k + 1} z ${st.ph.length}`; if ($('rep').textContent !== rt) $('rep').textContent = rt;
  const sec = p.s && !uk ? String(Math.max(1, Math.ceil(p.s - st.t))) : ''; if ($('sec').textContent !== sec) { if (st.run && p.hold && sec && +sec <= 3) cink(520, .05, .12); $('sec').textContent = sec; }
  const b = $('bar').children[st.k]?.firstChild; if (b) b.style.width = p.s ? 100 * st.t / p.s + '%' : '0%';
  const g = !st.run ? (uk ? 'Začít' : 'Pokračovat') : p.s ? 'Pauza' : 'Hotovo, dál'; if ($('go').textContent !== g) $('go').textContent = g;
}
export function dalsiFaze() { if (st.k < st.ph.length - 1) { st.k++; st.t = 0; cink(st.ph[st.k].hold ? 740 : 600); faze1(); return; } const l = st.l, s = delka(l, st.serie) || 30; zapis(s); cink(880, .12, .9); const f = st.konec; postav(); faze1(); f?.(l); }
export const krok = (d) => { if (!st.l) return; if (d > 0 && st.k < st.ph.length - 1) { st.k++; st.t = 0; faze1(); } else if (d < 0) { if (st.t > 2) st.t = 0; else if (st.k) { st.k--; st.t = 0; } else st.t = 0; faze1(); } };
export const hlavni = () => { if (!st.l) return; if (st.run && !st.ph[st.k].s) return dalsiFaze(); beh(!st.run); if (st.run) cink(); };

let faz = 0;
function tah(p, t, jede, dt) { if (p.stone?.show) return .4; const h = p.hands && (p.hands.L || p.hands.R || p.hands); if (!p.pasy && (h?.hold || p.hold)) return 1; if (h?.once || p.pasy) return Math.min(1, t / Math.max(1, p.s - .6)); if (p.period) { if (jede && p.s) return (t / p.period) % 1; faz = (faz + dt / p.period) % 1; return faz; } return 0; }
const ease = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
export function tik(dt) {
  const a = S3[S3.kdo]; if (!st.l) { a?.frame(dt, 1); return; }
  const uk = vUkazce(); let p, t, jede;
  if (uk) { st.dt += dt; if (st.dt >= st.dm[st.dk].s && st.dm.length > 1) { st.dk = (st.dk + 1) % st.dm.length; st.dt = 0; faze1(); } p = st.dm[st.dk]; t = st.dt; jede = st.dm.length > 1; }
  else { p = st.ph[st.k]; if (st.run && p.s) { st.t += dt; if (st.t >= p.s) { dalsiFaze(); if (!st.l) return; } else tikni(); } p = st.ph[st.k]; t = st.t; jede = st.run || !!p.s; }
  if (!a) return; if (naTele(st.l, p)) { if (S3.kdo !== 'telo') return; if (p.telo) { if (t > 1.8) a.poza(Math.floor(t / .9) % 2 ? p.telo.b : p.telo.a, false, .85); a.frame(dt); return; } a.lepit(st.l.kresba.l.map((_, i) => i < p.lep ? 1 : i === p.lep ? ease((t - 1.3) / Math.max(.5, p.s - 2.3)) : 0)); a.frame(dt); } else if (S3.kdo === 'hlava' && !naTele(st.l, p)) a.frame(dt, tah(p, t, jede, dt));
}

/* ---- sval na modelu (karta a trénink) ---- */
const PRAZDNO = { t: '', m: null, heat: 0 };
export async function sval(k, { znacky = true } = {}) {
  st.l = null; const a = await ukaz(k.kde); if (!a || S3.kdo !== k.kde) return; st.volne = false; st.ukl = '';
  if (k.kde === 'hlava') { a.oil = 0; a.znacky = znacky; a.set({ ...PRAZDNO, pasy: { m: 'sval', l: k.l } }, {}); a.view(k.v[0], k.v[1], k.v[2] ?? 1, k.v[3] ?? -1.6); } else { a.set({ m: 'sval', l: k.l, mir: 1, v: k.v, znacky }); a.poza(null, true); }
  st.sv = k;
}
export function znacky(k, on) { const a = S3[k.kde]; if (!a) return; if (k.kde === 'hlava') a.znacky = on; else a.set({ m: 'sval', l: k.l, mir: 1, v: null, znacky: on }); }
export function pohledSval() { const k = st.sv, a = S3[S3.kdo]; if (!k || !a) return; if (k.kde === 'hlava') a.view(k.v[0], k.v[1], k.v[2] ?? 1, k.v[3] ?? -1.6); else a.pohled(k.v); }

/* otáčení tažením a přiblížení */
export function ovladani() {
  hlasy(); let d = null; const v = $('view');
  v.addEventListener('pointerdown', (e) => { if (e.target.tagName !== 'CANVAS') return; d = [e.clientX, e.clientY]; e.target.setPointerCapture(e.pointerId); });
  v.addEventListener('pointermove', (e) => { const a = S3[S3.kdo]; if (!d || !a) return; st.volne = true; a.cam.yaw.t -= (e.clientX - d[0]) * .008; a.cam.pitch.t = Math.max(-.6, Math.min(.8, a.cam.pitch.t + (e.clientY - d[1]) * .006)); d = [e.clientX, e.clientY]; });
  for (const n of ['pointerup', 'pointercancel']) v.addEventListener(n, () => { d = null; });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && st.run) displej(true); });
}
export function volba(k) { volby[k] = !volby[k]; try { localStorage.setItem('volby', JSON.stringify(volby)); } catch { /* nic */ } if (k === 'hlas') { ticho(); if (volby.hlas && st.l) rekni(st.ph[st.k].t); } if (S3.hlava) S3.hlava.showMuscles = volby.svaly; }
