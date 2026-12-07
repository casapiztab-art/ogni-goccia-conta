import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger.js';
import Lenis from 'lenis';
import { getLang, applyLang } from './i18n.js';
import { createPlanetScene } from './planet.js';
import { createBarrelScene } from './barrel.js';
import { createDiveScene } from './dive.js';

gsap.registerPlugin(ScrollTrigger);
document.documentElement.classList.add('js');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- lingua ----------
let lang = getLang();
applyLang(lang);
document.querySelectorAll('[data-lang-btn]').forEach((btn) => {
  btn.addEventListener('click', () => {
    lang = btn.dataset.langBtn;
    applyLang(lang);
  });
});
const locale = () => (lang === 'it' ? 'it-IT' : 'en-GB');

// ---------- scroll morbido ----------
let lenis = null;
if (!reduced) {
  lenis = new Lenis({ lerp: 0.09 });
  window.lenis = lenis; // utile per provare il sito dalla console
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
document.querySelectorAll('a[href^="#"]').forEach((a) => {
  a.addEventListener('click', (e) => {
    const target = document.querySelector(a.getAttribute('href'));
    if (!target) return;
    e.preventDefault();
    if (lenis) lenis.scrollTo(target, { duration: 1.6 });
    else target.scrollIntoView();
  });
});

// ---------- testi che entrano ----------
if (reduced) {
  gsap.set('.reveal', { opacity: 1, y: 0 });
} else {
  // l'intro entra subito al caricamento, il resto quando ci arrivi scorrendo
  gsap.to('#hero .reveal', { opacity: 1, y: 0, duration: 1.4, ease: 'power3.out', stagger: 0.15, delay: 0.3 });
  ScrollTrigger.batch('main > section:not(#hero) .reveal', {
    start: 'top 88%',
    onEnter: (els) => gsap.to(els, { opacity: 1, y: 0, duration: 1.1, ease: 'power3.out', stagger: 0.09 }),
  });
}

// numeri che contano
document.querySelectorAll('.count').forEach((el) => {
  const to = parseFloat(el.dataset.to);
  const decimals = parseInt(el.dataset.decimals, 10);
  const obj = { v: 0 };
  const draw = () => { el.textContent = obj.v.toLocaleString(locale(), { minimumFractionDigits: decimals, maximumFractionDigits: decimals }); };
  ScrollTrigger.create({
    trigger: el,
    start: 'top 98%',
    once: true,
    onEnter: () => gsap.to(obj, { v: to, duration: reduced ? 0 : 2, ease: 'power2.out', onUpdate: draw }),
  });
  document.addEventListener('langchange', draw);
});

// ---------- pianeta 3D guidato dallo scroll ----------
// Per ogni sezione, dove sta il pianeta e com'è messo. Tra una sezione e l'altra si sfuma.
const P0 = { rays: 0, fire: 0 };
const KEYS = {
  hero:       { ...P0, x: 0.6,   y: 0.05, scale: 0.95, health: 0,   heat: 0,   opacity: 1 },
  greenhouse: { ...P0, rays: 1, x: 0.62,  y: 0,    scale: 1,   health: 0.2, heat: 1,   opacity: 1 },
  impact:     { ...P0, fire: 1, x: -0.62, y: 0,    scale: 1,   health: 1,   heat: 1,   opacity: 1 },
  future:     { ...P0, x: 0.62,  y: 0,    scale: 0.9, health: 1,   heat: 0.7, opacity: 1 },
  dive:       { ...P0, x: 0,     y: 0,    scale: 3.2, health: 0.7, heat: 0.3, opacity: 0 },
  school:     { ...P0, x: 0,     y: 0,    scale: 3,   health: 0.5, heat: 0,   opacity: 0 },
  product:    { ...P0, x: 0,     y: 0,    scale: 3,   health: 0.5, heat: 0,   opacity: 0 },
  exploded:   { ...P0, x: 0,     y: 0,    scale: 3,   health: 0.5, heat: 0,   opacity: 0 },
  filter:     { ...P0, x: 0,     y: 0,    scale: 3,   health: 0.5, heat: 0,   opacity: 0 },
  fill:       { ...P0, x: 0,     y: 0,    scale: 3,   health: 0.5, heat: 0,   opacity: 0 },
  why:       { ...P0, x: 0,     y: 0,    scale: 3,   health: 0.5, heat: 0,   opacity: 0 },
  calc:       { ...P0, x: 0,     y: -0.6, scale: 0.6, health: 0.6, heat: 0,   opacity: 0 },
  gestures:   { ...P0, x: 0,     y: -0.6, scale: 0.6, health: 0.6, heat: 0,   opacity: 0.25 },
  heal:       { ...P0, x: 0,     y: 0,    scale: 1.05, health: 0,  heat: 0,   opacity: 1 },
};

// Il bidone: dove sta, quanto è "esploso", quanta acqua contiene, ecc.
const B_OFF = { opacity: 0, x: 0, turn: -0.6, explode: 0, zoom: 0, rain: 0, glass: 0, fill: 0, tap: 0 };
const BARREL = {
  school:   { ...B_OFF },
  product:  { ...B_OFF, opacity: 1, turn: -0.6 },
  exploded: { ...B_OFF, opacity: 1, x: -0.6, turn: 0.45, explode: 1 },
  filter:   { ...B_OFF, opacity: 1, x: -0.6, turn: 0.3, explode: 0.7, zoom: 1, rain: 1 },
  fill:     { ...B_OFF, opacity: 1, x: 0.8, turn: 0.9, rain: 0.7, glass: 1, fill: 1 },
  why:      { ...B_OFF, opacity: 1, x: 0.8, turn: 0.35, glass: 0.75, fill: 0.85, tap: 1 },
};

// La discesa dallo spazio al tetto della scuola
const D_OFF = { opacity: 0, dive: 0 };
const DIVE = {
  future:  { opacity: 0, dive: 0 },
  dive:    { opacity: 1, dive: 0.55 },
  school:  { opacity: 1, dive: 1 },
  product: { opacity: 0, dive: 1 },
};

const canvas = document.getElementById('scene');
let planet = null;
try {
  planet = createPlanetScene(canvas);
} catch (err) {
  console.warn('WebGL non disponibile, il sito funziona senza 3D.', err);
  canvas.remove();
}

const barrelCanvas = document.getElementById('barrel');
const partLabels = {};
document.querySelectorAll('[data-part]').forEach((el) => { partLabels[el.dataset.part] = el; });
let barrel = null;
try {
  barrel = createBarrelScene(barrelCanvas, partLabels);
} catch (err) {
  console.warn('Bidone 3D non disponibile.', err);
  barrelCanvas.remove();
}
const diveCanvas = document.getElementById('dive');
let dive = null;
try {
  dive = createDiveScene(diveCanvas);
} catch (err) {
  console.warn('Transizione 3D non disponibile.', err);
  diveCanvas.remove();
}
const litreNow = document.getElementById('litreNow');
const litreBar = document.getElementById('litreBar');

const sections = [...document.querySelectorAll('[data-scene]')];
const ease = (t) => t * t * (3 - 2 * t);
function blend(map, a, b, t, fallback) {
  const ka = map[sections[a].dataset.scene] || fallback;
  const kb = map[sections[b].dataset.scene] || fallback;
  const out = {};
  for (const key in ka) out[key] = ka[key] + (kb[key] - ka[key]) * t;
  return out;
}

function updateScene() {
  const mid = window.innerHeight / 2;
  const centers = sections.map((s) => {
    const r = s.getBoundingClientRect();
    return r.top + r.height / 2;
  });
  let a = 0, b = 0, t = 0;
  if (mid <= centers[0]) { a = b = 0; }
  else if (mid >= centers[centers.length - 1]) { a = b = centers.length - 1; }
  else {
    for (let i = 0; i < centers.length - 1; i++) {
      if (mid >= centers[i] && mid <= centers[i + 1]) {
        a = i; b = i + 1; t = ease((mid - centers[i]) / (centers[i + 1] - centers[i]));
        break;
      }
    }
  }
  if (planet) planet.set(blend(KEYS, a, b, t, KEYS.calc));
  if (dive) dive.set(blend(DIVE, a, b, t, D_OFF));
  const bs = blend(BARREL, a, b, t, B_OFF);
  if (barrel) barrel.set(bs);
  const litres = Math.round(bs.fill * 100);
  if (litreNow.textContent !== String(litres)) {
    litreNow.textContent = litres;
    litreBar.style.width = `${litres}%`;
  }
}
gsap.ticker.add(updateScene);

// ricalcola le posizioni dello scroll quando caratteri e testi hanno cambiato le altezze
window.addEventListener('load', () => ScrollTrigger.refresh());
document.fonts?.ready.then(() => ScrollTrigger.refresh());
document.addEventListener('langchange', () => ScrollTrigger.refresh());

// ---------- calcolatore ----------
const $ = (id) => document.getElementById(id);
function calc() {
  const area = +$('area').value, rain = +$('rain').value, schools = +$('schools').value;
  const litres = Math.round(area * rain * 0.8 * schools);
  const fmt = (n) => Math.round(n).toLocaleString(locale());
  $('areaOut').textContent = `${fmt(area)} m²`;
  $('rainOut').textContent = `${fmt(rain)} mm`;
  $('schoolsOut').textContent = fmt(schools);
  $('litres').textContent = fmt(litres);
  $('barrels').textContent = fmt(litres / 100);
  $('cans').textContent = fmt(litres / 10);
  for (const id of ['area', 'rain', 'schools']) {
    const el = $(id);
    el.style.setProperty('--fill', `${((el.value - el.min) / (el.max - el.min)) * 100}%`);
  }
}
['area', 'rain', 'schools'].forEach((id) => $(id).addEventListener('input', calc));
document.addEventListener('langchange', calc);
calc();

// ---------- schede che si inclinano col mouse ----------
if (!reduced) {
  document.querySelectorAll('.tilt').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      gsap.to(card, { rotateY: px * 18, rotateX: -py * 18, duration: 0.4, ease: 'power2.out' });
    });
    card.addEventListener('pointerleave', () => gsap.to(card, { rotateX: 0, rotateY: 0, duration: 0.8, ease: 'elastic.out(1, 0.5)' }));
  });
}
