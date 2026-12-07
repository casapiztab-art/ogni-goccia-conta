// Texture generate in codice (niente foto): rumore, intonaco, cemento, metallo
// spazzolato, legno, rete, foglie, nuvole. Tutte ripetibili senza cuciture.
import * as THREE from 'three';

function hash(x, y, s) {
  const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return v - Math.floor(v);
}
// rumore 2D che si ripete ogni "period" celle (texture senza cuciture)
function vnoise(x, y, period, seed) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const w = (n) => ((n % period) + period) % period;
  const a = hash(w(xi), w(yi), seed), b = hash(w(xi + 1), w(yi), seed);
  const c = hash(w(xi), w(yi + 1), seed), d = hash(w(xi + 1), w(yi + 1), seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm2(x, y, period, octaves = 5, seed = 1) {
  let s = 0, amp = 0.5, f = 1, norm = 0;
  for (let i = 0; i < octaves; i++) {
    s += amp * vnoise(x * f, y * f, period * f, seed + i * 13);
    norm += amp; amp *= 0.5; f *= 2;
  }
  return s / norm;
}

function canvasTex(size, draw, { color = false, repeat = 1 } = {}) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const img = g.createImageData(size, size);
  draw(img.data, size, g);
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = 8;
  if (color) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const cache = new Map();
const once = (key, make) => {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key).clone();
};

// rumore in scala di grigi, per rilievi (bumpMap) e ruvidità
export function noiseTex({ size = 256, scale = 8, octaves = 5, lo = 0, hi = 1, seed = 1, repeat = 1 } = {}) {
  const t = once(`n${size}${scale}${octaves}${lo}${hi}${seed}`, () => canvasTex(size, (d, s) => {
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const n = fbm2((x / s) * scale, (y / s) * scale, scale, octaves, seed);
      const v = Math.round((lo + (hi - lo) * n) * 255);
      const i = (y * s + x) * 4;
      d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
    }
  }));
  t.repeat.set(repeat, repeat);
  t.needsUpdate = true;
  return t;
}

// colore con macchie e variazioni (intonaco, cemento, terra, erba...)
export function mottledTex({ base, dark, light, size = 512, scale = 6, seed = 3, speck = 0, repeat = 1 } = {}) {
  const t = once(`m${base}${dark}${light}${size}${scale}${seed}${speck}`, () => {
    const B = new THREE.Color(base), D = new THREE.Color(dark), L = new THREE.Color(light);
    const tmp = new THREE.Color();
    return canvasTex(size, (d, s) => {
      for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
        const n = fbm2((x / s) * scale, (y / s) * scale, scale, 6, seed);
        const m = fbm2((x / s) * scale * 4, (y / s) * scale * 4, scale * 4, 3, seed + 7);
        tmp.copy(B);
        if (n < 0.5) tmp.lerp(D, (0.5 - n) * 1.6); else tmp.lerp(L, (n - 0.5) * 1.4);
        let k = 0.92 + m * 0.16;
        if (speck && hash(x, y, seed) < speck) k *= 0.6;
        const i = (y * s + x) * 4;
        d[i] = Math.min(255, tmp.r * 255 * k);
        d[i + 1] = Math.min(255, tmp.g * 255 * k);
        d[i + 2] = Math.min(255, tmp.b * 255 * k);
        d[i + 3] = 255;
      }
    }, { color: true });
  });
  t.repeat.set(repeat, repeat);
  t.needsUpdate = true;
  return t;
}

// metallo spazzolato: righe sottili orizzontali (per ruvidità)
export function brushedTex({ repeat = 1 } = {}) {
  const t = once('brushed', () => canvasTex(256, (d, s) => {
    for (let y = 0; y < s; y++) {
      const row = hash(0, y, 5);
      for (let x = 0; x < s; x++) {
        const v = 0.35 + row * 0.25 + vnoise(x / 40, y, 1e6, 9) * 0.15;
        const i = (y * s + x) * 4;
        d[i] = d[i + 1] = d[i + 2] = v * 255; d[i + 3] = 255;
      }
    }
  }));
  t.repeat.set(repeat, repeat);
  t.needsUpdate = true;
  return t;
}

// legno a doghe
export function woodTex({ repeat = 1 } = {}) {
  const t = once('wood', () => {
    const A = new THREE.Color('#7a5536'), Bc = new THREE.Color('#5a3c24');
    const tmp = new THREE.Color();
    return canvasTex(256, (d, s) => {
      for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
        const plank = Math.floor(y / 64);
        const grain = Math.sin((x / s) * 40 + fbm2(x / 32, y / 8, 8, 4, plank + 2) * 8) * 0.5 + 0.5;
        tmp.copy(A).lerp(Bc, grain * 0.6 + hash(plank, 0, 4) * 0.3);
        const edge = y % 64 < 2 ? 0.45 : 1;
        const i = (y * s + x) * 4;
        d[i] = tmp.r * 255 * edge; d[i + 1] = tmp.g * 255 * edge; d[i + 2] = tmp.b * 255 * edge; d[i + 3] = 255;
      }
    }, { color: true });
  });
  t.repeat.set(repeat, repeat);
  t.needsUpdate = true;
  return t;
}

// rete metallica: maglie quadrate (alphaMap)
export function meshNetTex({ cells = 24, repeat = 1 } = {}) {
  const t = once(`net${cells}`, () => canvasTex(256, (d, s) => {
    const step = s / cells;
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const on = (x % step) < 1.6 || (y % step) < 1.6;
      const i = (y * s + x) * 4;
      d[i] = d[i + 1] = d[i + 2] = on ? 255 : 0; d[i + 3] = 255;
    }
  }));
  t.repeat.set(repeat, repeat);
  t.needsUpdate = true;
  return t;
}

// foglia (alphaMap per le chiome degli alberi e le piante)
export function leafAlphaTex() {
  return once('leaf', () => canvasTex(128, (d, s) => {
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const u = x / s - 0.5, v = y / s;
      const w = Math.sin(v * Math.PI) * 0.42 * (1 - v * 0.3);
      const on = Math.abs(u) < w && v > 0.04 && v < 0.98;
      const i = (y * s + x) * 4;
      d[i] = d[i + 1] = d[i + 2] = on ? 255 : 0; d[i + 3] = 255;
    }
  }));
}

// sbuffo di nuvola con bordi irregolari
export function cloudTex(seed = 1) {
  return once(`cloud${seed}`, () => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    const img = g.createImageData(256, 256);
    const d = img.data;
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
      const u = x / 256 - 0.5, v = y / 256 - 0.5;
      const r = Math.sqrt(u * u + v * v * 1.6) * 2;
      const n = fbm2(x / 256 * 5, y / 256 * 5, 5, 6, seed);
      let a = Math.max(0, 1 - r) * 1.6 * (0.45 + n);
      a = Math.min(1, Math.max(0, (a - 0.35) * 1.8));
      const shade = 0.78 + (0.5 - v) * 0.35 + n * 0.1; // più chiara in alto
      const i = (y * 256 + x) * 4;
      d[i] = d[i + 1] = Math.min(255, shade * 255); d[i + 2] = Math.min(255, shade * 262);
      d[i + 3] = a * 255;
    }
    g.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  });
}
