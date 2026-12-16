// Le molecole che viaggiano sullo schermo, disegnate come modellini:
// carbonio = grigio scuro, ossigeno = rosso, idrogeno = bianco.
const ATOMS = {
  co2: [[-13, 0, 8.5, 'O'], [13, 0, 8.5, 'O'], [0, 0, 9.5, 'C']],
  o2: [[-7, 0, 9, 'O'], [7, 0, 9, 'O']],
  h2o: [[-9.5, 6.5, 6, 'H'], [9.5, 6.5, 6, 'H'], [0, -2, 9.5, 'O']],
};
const COLORS = { C: ['#6b747b', '#22272b'], O: ['#ff7a66', '#c9281b'], H: ['#ffffff', '#c3d3dd'] };
const HEX = [...Array(6)].map((_, i) => [Math.cos(i * Math.PI / 3 + Math.PI / 6) * 13, Math.sin(i * Math.PI / 3 + Math.PI / 6) * 13]);

// ---------- icone per il testo ----------
export function icon(type) {
  if (type === 'sun') {
    const rays = [...Array(8)].map((_, i) => `<path d="M0-13V-18" transform="rotate(${i * 45})"/>`).join('');
    return `<svg viewBox="-28 -19 56 38" aria-hidden="true"><circle r="9" fill="#f5b400"/><g stroke="#f5b400" stroke-width="3.4" stroke-linecap="round">${rays}</g></svg>`;
  }
  if (type === 'glu') {
    return `<svg viewBox="-28 -19 56 38" aria-hidden="true"><polygon points="${HEX.map((p) => p.map((n) => (n * 1.2).toFixed(1)).join()).join(' ')}" fill="#f0a21c" stroke="#b96c05" stroke-width="2.5" stroke-linejoin="round"/></svg>`;
  }
  return `<svg viewBox="-28 -19 56 38" aria-hidden="true">${ATOMS[type].map(([x, y, r, a]) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${COLORS[a][1]}"/><circle cx="${x - r * 0.25}" cy="${y - r * 0.28}" r="${r * 0.55}" fill="${COLORS[a][0]}" opacity=".75"/>`).join('')}</svg>`;
}

// ---------- disegnini pronti per la tela ----------
function sprite(type) {
  const S = 3, c = document.createElement('canvas');
  c.width = c.height = 60 * S;
  const g = c.getContext('2d');
  g.scale(S, S);
  g.translate(30, 30);
  if (type === 'glu') {
    g.beginPath();
    HEX.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.lineJoin = 'round'; g.lineWidth = 3; g.strokeStyle = '#b96c05';
    const f = g.createLinearGradient(-10, -12, 8, 12);
    f.addColorStop(0, '#ffd070'); f.addColorStop(1, '#ec9410');
    g.fillStyle = f; g.fill(); g.stroke();
  } else if (type === 'grain') {
    g.fillStyle = '#fff'; g.strokeStyle = '#c9c2a4'; g.lineWidth = 1.5;
    g.beginPath(); g.arc(0, 0, 5, 0, 7); g.fill(); g.stroke();
  } else {
    for (const [x, y, r, a] of ATOMS[type]) {
      const f = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
      f.addColorStop(0, COLORS[a][0]); f.addColorStop(1, COLORS[a][1]);
      g.fillStyle = f;
      g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      g.lineWidth = 0.8; g.strokeStyle = 'rgba(255,255,255,.35)'; g.stroke();
    }
  }
  return c;
}

export function createMolecules(canvas) {
  const g = canvas.getContext('2d');
  const sprites = {};
  for (const t of ['co2', 'o2', 'h2o', 'glu', 'grain']) sprites[t] = sprite(t);
  let list = [], emit = null, timers = {}, W = 0, H = 0, dirty = false;

  function resize() {
    const r = Math.min(window.devicePixelRatio, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = W * r; canvas.height = H * r;
    g.setTransform(r, 0, 0, r, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  // from → to lungo una curva che passa vicino a mid; s0/s1 = grandezza all'inizio e alla fine
  function spawn(type, { from, to, mid, dur = 3, s0 = 1, s1 = 1 }) {
    if (list.length > 90) return;
    mid = mid || [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
    list.push({ type, from, to, mid, dur, s0, s1, t: 0, a: Math.random() * 6.28, va: (Math.random() - 0.5) * 1.2, out: 0 });
  }
  // every('nome', secondi, dt, cosa fare): ripete a intervalli regolari
  function every(name, sec, dt, fn) {
    timers[name] = (timers[name] ?? Math.random() * sec) + dt;
    if (timers[name] >= sec) { timers[name] = 0; fn(); }
  }

  return {
    spawn,
    every,
    setEmitter(fn) {
      if (fn === emit) return;
      emit = fn; timers = {};
      for (const p of list) p.out = p.out || 0.001;   // quelle vecchie svaniscono
    },
    render(dt) {
      if (emit) emit(dt);
      if (!list.length && !dirty) return;
      g.clearRect(0, 0, W, H);
      dirty = list.length > 0;
      for (const p of list) {
        p.t += dt / p.dur;
        if (p.out) p.out += dt * 3;
        p.a += p.va * dt;
        const t = p.t < 0.5 ? 2 * p.t * p.t : 1 - Math.pow(-2 * p.t + 2, 2) / 2;   // parte e arriva piano
        const i = 1 - t;
        const x = i * i * p.from[0] + 2 * i * t * p.mid[0] + t * t * p.to[0];
        const y = i * i * p.from[1] + 2 * i * t * p.mid[1] + t * t * p.to[1];
        const alpha = Math.min(1, p.t * 6, (1 - p.t) * 6) * Math.max(0, 1 - p.out);
        if (alpha <= 0) continue;
        g.globalAlpha = alpha;
        if (p.type === 'ray') {
          const dx = p.to[0] - p.from[0], dy = p.to[1] - p.from[1], L = Math.hypot(dx, dy);
          g.strokeStyle = '#f5b400'; g.lineWidth = 4 * p.s0; g.lineCap = 'round';
          g.beginPath(); g.moveTo(x, y); g.lineTo(x - dx / L * 34 * p.s0, y - dy / L * 34 * p.s0); g.stroke();
          continue;
        }
        const s = (p.s0 + (p.s1 - p.s0) * t) * 60;
        g.save();
        g.translate(x, y);
        g.rotate(p.a);
        g.drawImage(sprites[p.type], -s / 2, -s / 2, s, s);
        g.restore();
      }
      g.globalAlpha = 1;
      list = list.filter((p) => p.t < 1 && p.out < 1);
    },
  };
}
