// Regia del sito: decide cosa mostrano gli sfondi in ogni sezione e fa funzionare i pulsanti.
import { icon, createMolecules } from './molecules.js';
import { plantSVG, cropSVG, cycleSVG } from './scenes.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const R = Math.random;

// ---------- disegni ----------
$$('[data-mol]').forEach((el) => { el.innerHTML = icon(el.dataset.mol); });
$('#soil-plant').innerHTML = plantSVG();
$('#breath-plant').innerHTML = plantSVG({ roots: false });
$('#crop').innerHTML = cropSVG();
$('#cycle-diagram').innerHTML = cycleSVG();

// ---------- sfondi 3D ----------
const { isMobile } = await import('./post.js').catch(() => ({ isMobile: () => window.innerWidth <= 820 }));
let leaf = null, planet = null;
try {
  const [l, p] = await Promise.all([import('./leaf.js'), import('./planet.js')]);
  leaf = l.createLeaf($('#leaf'));
  planet = p.createPlanetScene($('#planet'));
} catch (err) {
  console.warn('Sfondi 3D non disponibili:', err);
  document.documentElement.classList.add('no-gl');
}
const molecules = createMolecules($('#molecules'));

// Cosa mostra ogni sezione. leaf: livelli spiegati in js/leaf.js. planet: vedi js/planet.js.
// x e y sono frazioni dello schermo a partire dal centro.
const EARTH = { x: 0.85, y: 0, scale: 1.15, health: 0.1, heat: 0, rays: 0, fire: 0, ice: 0, city: 0, impact: false };
const VIEWS = {
  inizio: { leaf: { x: 0.04, y: 0, zoom: 2.05, rot: 0.42, level: 0, sunx: 0.3, suny: 0.16, shade: 0.78 } },
  fotosintesi: { leaf: { x: 0.23, y: 0.02, zoom: 0.42, rot: 0.55, level: 0, sunx: 0.3, suny: 0.14, shade: 0 } },
  importanza: { leaf: { x: 0.24, y: -0.04, zoom: 0.47, rot: 0.95, level: 0, sunx: 0.28, suny: 0.1, shade: 0 } },
  clorofilla: { leaf: { x: 0.2, y: 0, zoom: 1, rot: 0.1, level: 1, sunx: 0.27, suny: 0.12, shade: 0.86 } },
  foglia: { leaf: { x: 0.22, y: 0, zoom: 0.78, rot: 0.06, level: 2, sunx: 0.24, suny: 0.05, shade: 0.84 } },
  fossili: { leaf: { x: 0.2, y: 0, zoom: 1, rot: 0, level: 3, sunx: 0.28, suny: -0.22, shade: 0.8 } },
  serra: { planet: { scale: 1, rays: 1, heat: 0.45, city: 1 } },
  passato: { planet: { scale: 1.25, ice: 1, health: 0 } },
  asteroidi: { planet: { scale: 1.25, health: 0, impact: true } },
  oggi: { planet: { scale: 1.2, health: 0.6, heat: 0.7, city: 1 } },
  conseguenze: { planet: { scale: 1.3, health: 1, heat: 1, fire: 1, city: 1 } },
  fine: { planet: { x: 0, y: -1.2, scale: 1.75, health: 0, ice: -0.16 } },
};
// sul telefono la figura sta in alto e il testo sotto
const PHONE = {
  inizio: { x: 0, y: 0.15, zoom: 2.1, sunx: 0.1, suny: 0.26 },
  fotosintesi: { x: 0.02, y: 0.3, zoom: 0.42, sunx: 0.1, suny: 0.32 },
  importanza: { x: 0, y: 0.25, zoom: 0.46, sunx: 0.1, suny: 0.28 },
  clorofilla: { x: 0, y: 0.25, zoom: 0.85, sunx: 0.1, suny: 0.28 },
  foglia: { x: 0, y: 0.25, zoom: 0.85, sunx: 0.1, suny: 0.26 },
  fossili: { x: 0, y: 0.2, sunx: 0.15, suny: 0.2 },
  oggi: { y: 0.27, scale: 0.85 },
  fine: { y: -1.5, scale: 1.5 },
};

// ---------- molecole ----------
// trasforma un punto della foglia (x da -1 a 1) in un punto dello schermo
function onLeaf(qx, qy) {
  const s = leaf ? leaf.shown : { x: 0.23, y: 0, zoom: 0.42, rot: 0.5 };
  const z = s.zoom * Math.min(innerWidth, innerHeight), c = Math.cos(s.rot), n = Math.sin(s.rot);
  qy += 0.07 * Math.sin(qx * 1.7);
  return [innerWidth * (0.5 + s.x) + (c * qx - n * qy) * z, innerHeight * (0.5 - s.y) - (n * qx + c * qy) * z];
}
const inLeaf = () => onLeaf(-0.55 + R() * 1.05, (R() - 0.5) * 0.32);
const size = () => (isMobile() ? 0.62 : Math.min(1.15, innerWidth / 1400));
const { spawn, every } = molecules;

const EMIT = {
  fotosintesi(dt) {
    const k = size(), m = isMobile();
    every('co2', 0.75, dt, () => {
      const to = inLeaf();
      const a = -2.5 + R() * 1.1, d = innerHeight * (m ? 0.28 : 0.5);
      spawn('co2', { from: [to[0] + Math.cos(a) * d, to[1] + Math.sin(a) * d], to, dur: 3.2, s0: k * 1.1, s1: k * 0.7 });
    });
    every('h2o', 0.8, dt, () => spawn('h2o', { from: onLeaf(-1.24, -0.12), mid: onLeaf(-0.8, 0), to: onLeaf(-0.1 + R() * 0.7, 0), dur: 4, s0: k, s1: k * 0.75 }));
    every('ray', 0.28, dt, () => {
      const to = inLeaf(), d = innerHeight * 0.75;
      spawn('ray', { from: [to[0] + d * 0.62, to[1] - d * 0.78], to, dur: 1.5, s0: k });
    });
    every('o2', 0.85, dt, () => {
      const from = inLeaf();
      spawn('o2', { from, to: [from[0] + innerWidth * (0.1 + R() * 0.2), from[1] + innerHeight * (-0.1 + R() * (m ? 0.2 : 0.5))], dur: 3.6, s0: k * 0.5, s1: k * 1.2 });
    });
    every('glu', 1.5, dt, () => {
      const from = inLeaf();
      spawn('glu', { from, to: [from[0], from[1] - 24], dur: 3.2, s0: k * 0.5, s1: k * 1.35 });
    });
  },
  importanza(dt) {
    const k = size();
    every('o2', 0.22, dt, () => {
      const from = inLeaf(), a = R() * 6.28, d = innerHeight * (0.25 + R() * 0.35);
      const to = [from[0] + Math.cos(a) * d, from[1] + Math.sin(a) * d * 0.8 - innerHeight * 0.1];
      if (!isMobile() && to[0] < innerWidth * 0.52) to[0] = innerWidth * (0.52 + R() * 0.1);
      if (isMobile() && to[1] > innerHeight * 0.45) to[1] = innerHeight * (0.05 + R() * 0.35);
      spawn('o2', { from, to, dur: 4 + R() * 2, s0: k * 0.4, s1: k * (0.9 + R() * 0.7) });
    });
  },
  foglia(dt) {
    const m = isMobile(), k = m ? 0.8 : 1.3;
    const pore = () => [innerWidth * (m ? 0.5 : 0.72) + (R() - 0.5) * 90 * k, innerHeight * (m ? 0.25 : 0.5) + (R() - 0.5) * 14];
    const away = (s) => [innerWidth * (m ? 0.5 : 0.72) + (R() - 0.5) * innerWidth * (m ? 0.5 : 0.26), innerHeight * (m ? 0.25 + s * 0.17 : 0.5 + s * 0.36)];
    every('in', 0.8, dt, () => spawn('co2', { from: away(-1), to: pore(), dur: 3.4, s0: k * 1.25, s1: k * 0.3 }));
    every('out', 0.8, dt, () => spawn('o2', { from: pore(), to: away(1), dur: 3.4, s0: k * 0.3, s1: k * 1.25 }));
  },
  fertilizzanti(dt) {
    if (feedRain <= 0) return;
    feedRain -= dt;
    const box = $('#crop').getBoundingClientRect();
    every('grain', 0.025, dt, () => {
      const x = R() * innerWidth;
      spawn('grain', { from: [x, box.top - 60 - R() * 80], to: [x + 20, box.bottom - 40 + R() * 24], dur: 1 + R() * 0.5, s0: 0.9, s1: 0.7 });
    });
  },
  respirazione(dt) {
    const b = $('#breath-plant').getBoundingClientRect(), k = size();
    const at = () => [b.left + b.width * (0.3 + R() * 0.4), b.top + b.height * (0.3 + R() * 0.4)];
    const out = (side) => [b.left + b.width * (side < 0 ? 0.02 + R() * 0.12 : 0.92 + R() * 0.14), b.top + b.height * (0.02 + R() * 0.75)];
    const night = $('#respirazione').classList.contains('night');
    // respirazione: sempre. Entra ossigeno, escono anidride carbonica e acqua
    every('r1', 1.25, dt, () => spawn('o2', { from: out(-1), to: at(), dur: 3.4, s0: k, s1: k * 0.5 }));
    every('r2', 1.25, dt, () => spawn('co2', { from: at(), to: out(1), dur: 3.4, s0: k * 0.5, s1: k }));
    every('r3', 1.7, dt, () => spawn('h2o', { from: at(), to: out(1), dur: 3.6, s0: k * 0.5, s1: k }));
    if (night) return;
    // fotosintesi: solo con la luce, e molto piu' intensa
    every('p1', 0.42, dt, () => spawn('co2', { from: out(-1), to: at(), dur: 3, s0: k, s1: k * 0.5 }));
    every('p2', 0.42, dt, () => spawn('o2', { from: at(), to: out(1), dur: 3, s0: k * 0.5, s1: k }));
    every('ray', 0.35, dt, () => {
      const o = $('.orb').getBoundingClientRect(), from = [o.left + o.width * 0.4, o.top + o.height * 0.7];
      spawn('ray', { from, to: at(), dur: 1.5, s0: k });
    });
  },
  fossili(dt) {
    const m = isMobile(), k = size();
    every('co2', 0.2, dt, () => {
      const x = innerWidth * (m ? 0.05 + R() * 0.9 : 0.55 + R() * 0.42);
      const y = innerHeight * (m ? 0.42 : 1.03);
      spawn('co2', { from: [x, y], to: [x + (R() - 0.5) * 160, -50], mid: [x + (R() - 0.5) * 260, y * 0.5], dur: 5 + R() * 3, s0: k * 0.7, s1: k * (1 + R() * 0.6) });
    });
  },
};

// ---------- pulsanti ----------
// 6: minerali
const soil = $('#minerali');
function updateSoil() {
  const on = (m) => $(`[data-mineral="${m}"]`).getAttribute('aria-checked') === 'true';
  const mg = on('mg'), no = on('no');
  soil.classList.toggle('no-mg', !mg);
  soil.classList.toggle('no-no', !no);
  soil.style.setProperty('--grow', no ? (mg ? 1 : 0.86) : (mg ? 0.6 : 0.5));
  soil.style.setProperty('--leaf-c', mg ? (no ? '#5f9e1b' : '#a9b32f') : (no ? '#e3c52f' : '#d9b233'));
  soil.style.setProperty('--vein', mg ? '#cfe58a' : '#8da32a');
  $('#soil-status').textContent = mg && no ? 'La pianta ha tutto quello che le serve: cresce bene ed è verde.'
    : no ? 'Senza magnesio produce poca clorofilla: le foglie diventano gialle.'
      : mg ? 'Senza nitrati produce poche proteine: la pianta cresce poco.'
        : 'Senza minerali la pianta cresce poco e ha le foglie gialle.';
}
$$('[data-mineral]').forEach((b) => b.addEventListener('click', () => {
  b.setAttribute('aria-checked', b.getAttribute('aria-checked') !== 'true');
  updateSoil();
}));
updateSoil();

// 7: fertilizzante
let feedRain = 0;
$('#feed').addEventListener('click', (e) => {
  const fed = $('#fertilizzanti').classList.toggle('fed');
  e.currentTarget.setAttribute('aria-pressed', fed);
  e.currentTarget.textContent = fed ? 'Torna al terreno povero' : 'Aggiungi il fertilizzante';
  feedRain = fed && !reduced ? 1.1 : 0;
});

// 8: ciclo
$$('[data-step]').forEach((b) => b.addEventListener('click', () => {
  const was = b.getAttribute('aria-pressed') === 'true';
  $$('[data-step]').forEach((o) => o.setAttribute('aria-pressed', 'false'));
  b.setAttribute('aria-pressed', !was);
  if (was) $('#cycle-diagram').removeAttribute('data-only');
  else $('#cycle-diagram').dataset.only = b.dataset.step;
}));

// 9: giorno e notte
$('#night').addEventListener('click', (e) => {
  const night = $('#respirazione').classList.toggle('night');
  e.currentTarget.setAttribute('aria-pressed', night);
  e.currentTarget.textContent = night ? 'Fai sorgere il sole' : 'Fai scendere la notte';
  $('#act-photo').classList.toggle('off', night);
  $('#act-photo dd').textContent = night ? 'ferma, manca la luce' : 'in corso';
});

// 14: le lettere che si sciolgono
const year = $('#year'), melt = $('.melt');
let melting = null;
function setYear(y) {
  year.value = y;
  $('#year-out').textContent = Math.round(y);
  melt.style.setProperty('--year', Math.round(y));
}
year.addEventListener('input', () => { melting = 'done'; setYear(+year.value); });

// ---------- navigazione ----------
const sections = $$('main > section');
const rail = $('.rail');
rail.innerHTML = sections.map((s) => `<a href="#${s.id}" aria-label="${s.dataset.title}"><span aria-hidden="true">${s.dataset.title}</span></a>`).join('');
const marks = [...rail.children];

// le sezioni con lo sfondo fisso sono piu' alte dello schermo: ci si ferma a meta'
const stopAt = (s) => s.offsetTop + (s.classList.contains('view') ? Math.max(0, (s.offsetHeight - innerHeight) / 2) : 0);
function goTo(i) {
  const s = sections[Math.max(0, Math.min(sections.length - 1, i))];
  window.scrollTo({ top: s.id === 'inizio' ? 0 : stopAt(s), behavior: reduced ? 'auto' : 'smooth' });
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  e.preventDefault();
  goTo(sections.findIndex((s) => '#' + s.id === a.hash));
});
// frecce destra/sinistra e telecomando da presentazione: una sezione alla volta
let target = null, targetTimer;
window.addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.target.matches('input')) return;
  const step = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[e.key];
  if (!step) return;
  e.preventDefault();
  target = Math.max(0, Math.min(sections.length - 1, (target ?? current) + step));
  clearTimeout(targetTimer);
  targetTimer = setTimeout(() => { target = null; }, 900);
  goTo(target);
});

let current = -1;
function update() {
  const mid = innerHeight * 0.5;
  let i = 0;
  sections.forEach((s, j) => { if (s.getBoundingClientRect().top <= mid) i = j; });
  if (i !== current) {
    current = i;
    const id = sections[i].id;
    sections.forEach((s, j) => s.classList.toggle('on', j === i));
    marks.forEach((m, j) => (j === i ? m.setAttribute('aria-current', 'true') : m.removeAttribute('aria-current')));
    molecules.setEmitter(reduced ? null : EMIT[id] || null);
    if (id === 'oggi' && !melting) melting = 0;
  }
  applyView();
}

// Le sezioni piene coprono lo sfondo: intanto si prepara quello della sezione con sfondo piu' vicina.
let wanted = '';
function applyView() {
  let id = sections[current].id;
  if (!VIEWS[id]) {
    const up = sections[current].getBoundingClientRect().top > 0;
    id = current <= sections.findIndex((s) => s.id === 'minerali') && up ? 'foglia' : 'fossili';
  }
  const key = id + isMobile();
  if (key === wanted) return;
  wanted = key;
  const v = VIEWS[id], phone = isMobile() ? PHONE[id] : null;
  if (leaf) leaf.set(v.leaf ? { ...v.leaf, ...phone, opacity: 1 } : { opacity: 0 });
  if (planet) planet.set(v.planet ? { ...EARTH, y: isMobile() ? 0.12 : 0, ...v.planet, ...phone, opacity: 1 } : { ...EARTH, opacity: 0 });
}
window.addEventListener('scroll', update, { passive: true });
window.addEventListener('resize', () => { wanted = ''; update(); });
update();

// ---------- ciclo di animazione ----------
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const real = Math.min((now - last) / 1000, 0.5), dt = Math.min(real, 0.1);
  last = now;
  // la foglia si disegna solo se almeno una sezione trasparente e' sullo schermo
  const seen = sections.some((s) => {
    if (!VIEWS[s.id]?.leaf) return false;
    const r = s.getBoundingClientRect();
    return r.bottom > 0 && r.top < innerHeight;
  }) || VIEWS[sections[current].id]?.planet;
  if (leaf) leaf.render(dt, seen);
  molecules.render(dt);
  if (typeof melting === 'number') {
    melting += reduced ? 1 : real / 5;
    const t = Math.min(1, melting);
    setYear(1979 + 47 * t * t * (3 - 2 * t));   // si ferma al 2026: oltre si va col cursore
    if (t === 1) melting = 'done';
  }
}
requestAnimationFrame(frame);
