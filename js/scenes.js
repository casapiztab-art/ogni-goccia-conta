// I disegni vettoriali: la pianta con le radici, il campo e il ciclo del carbonio.
const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const rnd = (i, s = 1) => { const x = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453; return x - Math.floor(x); };

// ---------- pianta ----------
// Riquadro 600 x 800, il terreno comincia a y = 400.
const leafAt = (x, y, L, rot, flip) => `
  <g transform="translate(${x} ${y}) scale(${flip ? -1 : 1} 1) rotate(${rot})">
    <path class="lf" d="M0 0C${L * 0.22} ${-L * 0.4} ${L * 0.72} ${-L * 0.36} ${L} 0C${L * 0.72} ${L * 0.24} ${L * 0.24} ${L * 0.26} 0 0Z"/>
    <path class="vn" d="M${L * 0.04} 0Q${L * 0.5} ${-L * 0.07} ${L * 0.9} 0M${L * 0.3} ${-L * 0.035}L${L * 0.46} ${-L * 0.2}M${L * 0.52} ${-L * 0.04}L${L * 0.67} ${-L * 0.16}M${L * 0.32} ${-L * 0.035}L${L * 0.46} ${L * 0.1}M${L * 0.54} ${-L * 0.04}L${L * 0.67} ${L * 0.08}" fill="none" stroke-width="3" stroke-linecap="round"/>
  </g>`;

// dalla punta della radice fino al fusto: e' la strada che fanno i minerali
const ROOTS = [
  'M300 735C292 640 312 560 300 400',
  'M110 640C170 600 250 560 300 408',
  'M492 655C430 610 350 560 300 408',
  'M64 500C150 500 240 480 300 404',
  'M540 520C450 515 360 480 300 404',
  'M205 720C235 640 270 560 300 420',
  'M402 735C372 650 330 560 300 420',
];

export function plantSVG({ roots = true } = {}) {
  const ion = (cls, label) =>
    `<g class="mineral ${cls}"><circle r="20" fill="${cls === 'mg' ? '#f4f1e4' : '#f0a21c'}"/><text y="6" text-anchor="middle" font-size="17" font-weight="800" fill="#2a170e">${label}</text></g>`;
  let under = '';
  if (roots) {
    under = `<g fill="none" stroke="#d9bd92" stroke-linecap="round">${ROOTS.map((d, i) => `<path d="${d}" stroke-width="${i ? 6 : 9}"/>`).join('')}
      <path d="M160 608L120 575M200 583L190 640M430 610L470 590M395 583L412 640M150 496L110 530M450 512L490 555M297 620L262 660M301 560L340 600" stroke-width="3.5"/></g>`;
    if (!still) {
      ROOTS.forEach((d, i) => {
        const cls = i % 2 ? 'mg' : 'no';
        const T = 5.5 + i * 0.35;
        for (const off of [0, 0.5]) {
          // l'animazione sta nel gruppo esterno, cosi' gli interruttori possono spegnere quello interno
          const when = `dur="${T}s" begin="${-(off * T + i * 0.8)}s" repeatCount="indefinite"`;
          under += `<g>${ion(cls, cls === 'mg' ? 'Mg' : 'NO₃')}
            <animateMotion ${when} path="${d}"/>
            <animate attributeName="opacity" ${when} values="0;1;1;0" keyTimes="0;.12;.84;1"/></g>`;
        }
      });
    } else {
      under += [[110, 660, 'mg'], [490, 670, 'no'], [70, 530, 'no'], [535, 555, 'mg']].map(([x, y, c]) => `<g transform="translate(${x} ${y})">${ion(c, c === 'mg' ? 'Mg' : 'NO₃')}</g>`).join('');
    }
  }
  return `<svg class="plant" viewBox="0 0 600 ${roots ? 800 : 452}" aria-hidden="true">${under}
    <g class="grow">
      <path d="M300 406C296 320 308 220 300 92" fill="none" stroke="#4c7a1c" stroke-width="13" stroke-linecap="round"/>
      ${leafAt(301, 332, 205, -16, false)}${leafAt(299, 300, 205, -18, true)}
      ${leafAt(303, 226, 172, -30, false)}${leafAt(302, 200, 168, -32, true)}
      ${leafAt(302, 138, 122, -44, false)}${leafAt(301, 122, 116, -48, true)}
      ${leafAt(300, 100, 88, -88, false)}
    </g></svg>`;
}

// ---------- campo ----------
export function cropSVG() {
  const N = window.innerWidth < 700 ? 34 : 84, W = 1000, H = 300;
  const k = window.innerWidth < 700 ? 1.7 : 1;
  let s = '';
  for (let i = 0; i < N; i++) {
    const x = (i + 0.5 + (rnd(i) - 0.5) * 0.8) * W / N;
    const h = 190 + rnd(i, 2) * 85, b = (rnd(i, 3) - 0.5) * 18;
    let ear = '';
    for (let j = 0; j < 6; j++) {
      const y = -h + j * 9 * k;
      ear += `<ellipse cx="${b - 2.5 * k}" cy="${y}" rx="${2 * k}" ry="${6.6 * k}" transform="rotate(-24 ${b - 2.5 * k} ${y})"/><ellipse cx="${b + 2.5 * k}" cy="${y}" rx="${2 * k}" ry="${6.6 * k}" transform="rotate(24 ${b + 2.5 * k} ${y})"/>`;
    }
    s += `<g transform="translate(${x.toFixed(1)} ${H})"><g class="stalk" style="--d:${(0.5 + rnd(i, 4) * 0.7).toFixed(2)}s">
      <path d="M0 2Q0 ${-h * 0.6} ${b} ${-h}" fill="none" stroke-width="${2.6 * k}"/>
      <path d="M0 ${-h * 0.2}Q${9 * k} ${-h * 0.42} ${17 * k} ${-h * 0.4}M0 ${-h * 0.34}Q${-9 * k} ${-h * 0.58} ${-16 * k} ${-h * 0.53}" fill="none" stroke-width="${2.4 * k}" stroke-linecap="round"/>
      <g class="ear">${ear}</g></g></g>`;
  }
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${s}</svg>`;
}

// ---------- ciclo del carbonio ----------
const WAYS = [
  { c: 'w1', d: 'M300 128C200 142 142 188 138 246', label: 'fotosintesi', at: [80, 152] },
  { c: 'w2', d: 'M236 372L548 372', label: 'nutrimento', at: [318, 346] },
  { c: 'w3', d: 'M146 478C156 552 212 596 290 604', label: '', at: [0, 0] },
  { c: 'w3', d: 'M654 478C644 552 588 596 510 604', label: 'decomposizione', at: [700, 598] },
  { c: 'w4', d: 'M662 280C658 200 600 142 500 128', label: 'respirazione', at: [684, 172] },
  { c: 'w4', d: 'M432 520C462 420 462 270 424 190', label: '', at: [0, 0] },
  { c: 'w4', d: 'M204 262C230 216 280 182 334 172', label: '', at: [0, 0] },
];

export function cycleSVG() {
  const ways = WAYS.map((w, i) => {
    const n = still ? 0 : 2, T = 5.2;
    let atoms = '';
    for (let j = 0; j < n; j++) {
      const begin = -(j * T / n + i * 0.7);
      atoms += `<g class="atom"><circle r="15"/><text y="6">C</text>
        <animateMotion dur="${T}s" begin="${begin}s" repeatCount="indefinite" path="${w.d}"/>
        <animate attributeName="opacity" dur="${T}s" begin="${begin}s" repeatCount="indefinite" values="0;1;1;0" keyTimes="0;.12;.88;1"/></g>`;
    }
    return `<g class="way ${w.c}"><path d="${w.d}" marker-end="url(#tip)"/>${w.label ? `<text class="way-label" x="${w.at[0]}" y="${w.at[1]}">${w.label}</text>` : ''}${atoms}</g>`;
  }).join('');
  const shroom = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-9 0C-6-20-7-34-8-44H8C7-34 6-20 9 0Z" fill="#f3e6cf"/><path d="M-38-40C-36-76 36-76 38-40C20-34-20-34-38-40Z" fill="#b4472c"/><g fill="#f3e6cf"><circle cx="-14" cy="-52" r="5"/><circle cx="8" cy="-58" r="6"/><circle cx="22" cy="-47" r="4"/></g></g>`;
  return `<svg viewBox="0 0 800 690" role="img" aria-label="Schema del ciclo del carbonio: aria, piante, animali, funghi e batteri">
    <defs><marker id="tip" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M1 1L8 5L1 9" fill="none" stroke="#10301a" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></marker></defs>
    <!-- aria -->
    <g fill="#fff"><ellipse cx="400" cy="112" rx="88" ry="44"/><circle cx="360" cy="84" r="42"/><circle cx="418" cy="68" r="52"/><circle cx="462" cy="98" r="34"/></g>
    <text x="406" y="112">Aria</text>
    <!-- piante -->
    <g><path d="M126 432C130 400 130 360 128 330H150C148 360 148 400 154 432Z" fill="#6b4526"/><g fill="#3f8a1f"><circle cx="138" cy="300" r="46"/><circle cx="98" cy="334" r="38"/><circle cx="180" cy="334" r="38"/></g><g fill="#63ab2c"><circle cx="126" cy="290" r="26"/><circle cx="90" cy="324" r="17"/><circle cx="172" cy="322" r="18"/></g></g>
    <text x="140" y="462">Piante</text>
    <!-- animali: un coniglio -->
    <g fill="#8a6344"><ellipse cx="668" cy="388" rx="54" ry="42"/><circle cx="614" cy="352" r="28"/><ellipse cx="618" cy="306" rx="9" ry="33" transform="rotate(8 618 306)"/><ellipse cx="636" cy="310" rx="9" ry="32" transform="rotate(26 636 310)"/><ellipse cx="690" cy="424" rx="32" ry="10"/><ellipse cx="628" cy="424" rx="18" ry="8"/></g>
    <ellipse cx="686" cy="396" rx="28" ry="26" fill="#9d7451"/><circle cx="724" cy="382" r="14" fill="#fff"/><circle cx="604" cy="346" r="4.5" fill="#10301a"/><circle cx="587" cy="356" r="4" fill="#e9a08c"/>
    <text x="660" y="462">Animali</text>
    <!-- decompositori -->
    ${shroom(396, 636, 1.15)}${shroom(352, 637, 0.68)}${shroom(446, 637, 0.78)}
    <g fill="#4f8f87"><rect x="476" y="622" width="26" height="11" rx="5.5" transform="rotate(-20 489 627)"/><rect x="300" y="624" width="24" height="10" rx="5" transform="rotate(16 312 629)"/></g>
    <text x="400" y="674">Funghi e batteri</text>
    ${ways}</svg>`;
}
