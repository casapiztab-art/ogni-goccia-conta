// La foglia in controluce, calcolata tutta in uno shader (nessuna foto).
// Un solo "viaggio" a quattro livelli, scelto con level:
//   0 = la foglia intera   1 = le cellule con i cloroplasti
//   2 = la superficie con gli stomi   3 = il carbone che brucia
import * as THREE from 'three';
import { isLowPower } from './post.js';

const LIB = /* glsl */`
vec2 hash2(vec2 p){
  p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
  return fract(sin(p) * 43758.5453);
}
float hash1(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f*f*(3.0-2.0*f);
  return mix(mix(hash1(i), hash1(i+vec2(1,0)), f.x), mix(hash1(i+vec2(0,1)), hash1(i+vec2(1,1)), f.x), f.y);
}
float fbm(vec2 p){
  float s = 0.0, a = 0.5;
  for(int i=0;i<4;i++){ s += a*noise(p); p = p*2.07 + 3.1; a *= 0.5; }
  return s;
}
// x = distanza dal bordo della cella, yz = vettore verso il centro, w = numero casuale della cella
vec4 voro(vec2 x, float jit){
  vec2 n = floor(x), f = fract(x), mg, mr;
  float md = 8.0;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
    vec2 g = vec2(float(i), float(j));
    vec2 r = g + 0.5 + (hash2(n+g)-0.5)*jit - f;
    float d = dot(r,r);
    if(d < md){ md = d; mr = r; mg = g; }
  }
  float e = 8.0;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
    vec2 g = mg + vec2(float(i), float(j));
    vec2 r = g + 0.5 + (hash2(n+g)-0.5)*jit - f;
    if(dot(mr-r, mr-r) > 0.0001) e = min(e, dot(0.5*(mr+r), normalize(r-mr)));
  }
  return vec4(e, mr, hash1(n+mg));
}`;

// La trama fine della foglia e' la parte piu' pesante: si calcola una volta sola e si salva in una texture.
// r, g = bordi delle areole grandi e piccole; b = variazione di luce; a = macchie larghe
const BAKE = /* glsl */`
precision highp float;
varying vec2 vUv;
${LIB}
void main(){
  vec2 q = (vUv - 0.5)*vec2(2.2, 1.1);
  vec2 wq = q + 0.012*vec2(noise(q*18.0), noise(q*18.0+9.0));
  vec4 a = voro(wq*21.0, 0.9);
  vec4 b = voro(wq*74.0, 0.95);
  gl_FragColor = vec4(a.x*2.0, b.x*2.0, 0.5 + 0.4*(a.w-0.5) + 0.48*(b.w-0.5), fbm(q*3.1));
}`;

const FRAG = /* glsl */`
precision highp float;
uniform sampler2D uTex;
uniform vec2 uRes, uOff, uSun;
uniform float uTime, uZoom, uRot, uLevel, uShade, uOpen;

${LIB}
// ---------- livello 0: la foglia ----------
vec3 leaf(vec2 q, float px, float sun){
  vec3 sky = mix(vec3(0.80,0.90,0.62), vec3(1.0,0.97,0.78), sun);
  q.y -= 0.07*sin(q.x*1.7);
  float t = (q.x+1.0)*0.5;
  float ay = abs(q.y), side = q.y < 0.0 ? -1.0 : 1.0;
  float tc = clamp(t, 0.0, 1.0);
  float w = 1.02*pow(tc, 0.62)*pow(1.0-tc, 0.88);
  // margine appena ondulato
  w *= 1.0 + 0.012*sin(q.x*46.0 + side);
  float inside = smoothstep(-px, px, w-ay) * step(0.0, t) * step(t, 1.0);
  // picciolo
  float stem = smoothstep(px, -px, abs(q.y + 1.4*t*t) - 0.014) * step(t, 0.004) * step(-0.24, t);

  // nervature secondarie, curve verso la punta
  float sp = 0.15;
  float u = (q.x - 0.62*ay - 0.75*ay*ay) + (side > 0.0 ? 0.0 : sp*0.5);
  float slope = sqrt(1.0 + pow(0.62+1.5*ay, 2.0));
  float f2 = fract(u/sp) - 0.5;
  float d2 = abs(f2)*sp/slope;
  float edge = clamp(ay/max(w,0.001), 0.0, 1.0);
  float th2 = mix(0.0062, 0.0012, edge);
  float v2 = smoothstep(th2+px, th2-px*0.5, d2) * (1.0-0.45*edge);
  float th1 = 0.015*(1.0-tc) + 0.0025;
  float v1 = smoothstep(th1+px, th1-px*0.5, ay);

  // reticolo: areole grandi e piccole
  vec4 tx = texture2D(uTex, q/vec2(2.2, 1.1) + 0.5);
  float fa = smoothstep(0.075+px*21.0, 0.015, tx.r*0.5) * smoothstep(0.5, 0.15, px*21.0);
  float fb = smoothstep(0.13+px*74.0, 0.02, tx.g*0.5) * smoothstep(0.5, 0.12, px*74.0);

  // rilievo: la lamina si gonfia tra una nervatura e l'altra
  float quilt = smoothstep(0.0, 0.5, abs(f2));
  float light = 0.30 + 0.95*sun;
  light *= 0.86 + 0.22*quilt + (tx.b-0.5)*0.25;
  light *= 0.84 + 0.34*tx.a;
  light += 0.10*smoothstep(0.75, 1.0, edge);
  vec3 col = mix(vec3(0.020,0.105,0.030), vec3(0.18,0.42,0.045), smoothstep(0.1, 0.62, light));
  col = mix(col, vec3(0.60,0.78,0.10), smoothstep(0.5, 1.05, light));
  col = mix(col, vec3(0.98,0.96,0.46), smoothstep(0.98, 1.45, light));
  vec3 vein = mix(vec3(0.16,0.33,0.09), vec3(0.95,0.97,0.60), smoothstep(0.15, 1.05, (0.30 + 0.95*sun)*(0.84 + 0.34*tx.a)));
  col = mix(col, vein, fb*0.26);
  col = mix(col, vein, fa*0.50);
  col *= 1.0 - 0.30*smoothstep(0.022, 0.004, d2)*(1.0-v2);   // ombra accanto alle nervature
  col = mix(col, vein, v2*0.88);
  col = mix(col, vein*1.05, v1*0.95);
  vec3 outC = mix(sky, vec3(0.45,0.58,0.16), stem);
  return mix(outC, col, inside);
}

// ---------- livello 1: cellule e cloroplasti ----------
vec3 cells(vec2 q, float sun){
  vec2 p = q*2.1 + vec2(3.3, 1.7);
  p += 0.06*vec2(noise(p*1.7+uTime*0.05), noise(p*1.7+7.0));
  vec4 v = voro(p, 0.62);
  float wall = smoothstep(0.045, 0.018, v.x);
  float glow = 0.35 + 0.9*sun;
  vec3 col = mix(vec3(0.07,0.22,0.06), vec3(0.62,0.80,0.28), glow*0.75);
  col *= 0.78 + 0.35*smoothstep(0.0, 0.42, v.x) + 0.12*(v.w-0.5);
  vec2 c = -v.yz;                       // posizione dentro la cella
  float dir = v.w > 0.5 ? 1.0 : -1.0;
  for(int k=0;k<15;k++){
    float fk = float(k);
    vec2 h = hash2(vec2(fk, v.w*91.0));
    float an = fk/15.0*6.2832 + h.x*0.35 + dir*uTime*0.055;   // scorrono lungo la parete
    float r = mix(0.27, 0.41, h.y);
    if(k > 11) r *= 0.42;
    vec2 d = c - r*vec2(cos(an), sin(an));
    float ca = cos(an+1.57+h.x*0.6), sa = sin(an+1.57+h.x*0.6);
    d = vec2(ca*d.x+sa*d.y, -sa*d.x+ca*d.y);
    d.y *= 1.55;
    float rr = 0.066 + 0.018*h.x;
    float dd = length(d);
    if(dd > rr + 0.06) continue;
    float m = smoothstep(rr, rr-0.008, dd) * smoothstep(0.05, 0.075, v.x);
    float sh = smoothstep(rr+0.035, rr, length(d-vec2(0.010,-0.018))) * smoothstep(0.05, 0.075, v.x);
    col *= 1.0 - 0.28*sh*(1.0-m);
    vec3 cc = mix(vec3(0.035,0.20,0.035), vec3(0.24,0.56,0.07), smoothstep(rr, 0.0, dd)*0.6 + 0.4*sun);
    // i grana: le pilette dove sta la clorofilla
    float gr = smoothstep(0.35, 0.65, noise(d*95.0 + fk*7.0));
    cc = mix(cc, cc*0.50, gr*0.75);
    cc += vec3(0.30,0.36,0.12)*smoothstep(0.035, 0.0, length(d-vec2(-0.02,0.03)))*0.6;
    col = mix(col, cc, m);
  }
  vec3 wc = mix(vec3(0.20,0.38,0.12), vec3(0.93,0.98,0.66), 0.25+0.65*sun);
  return mix(col, wc, wall);
}

// ---------- livello 2: epidermide con gli stomi ----------
void stoma(inout vec3 col, vec2 q, float size, float open, float sun, float px){
  q /= size; px /= size;
  float pinch = 1.0 - 0.10*exp(-q.x*q.x*9.0);
  float outer = length(q/vec2(0.46, 0.33*pinch)) - 1.0;
  if(outer > 0.6) return;
  float ow = 0.015 + 0.105*open;
  float pore = length(q/vec2(0.25, ow)) - 1.0;
  float m = smoothstep(px*3.0, -px*3.0, outer);
  col *= 1.0 - 0.35*smoothstep(0.35, 0.0, outer)*(1.0-m);
  float body = clamp(-outer, 0.0, 1.0);
  vec3 g = mix(vec3(0.10,0.28,0.06), vec3(0.52,0.76,0.17), smoothstep(0.0, 0.5, body)*0.55 + 0.45*sun);
  vec4 v = voro(q*13.0 + 4.0, 0.8);     // cloroplasti nelle cellule di guardia
  float ch = smoothstep(0.36, 0.28, length(v.yz)) * smoothstep(0.10, 0.22, body) * smoothstep(0.25, 0.6, pore);
  g = mix(g, vec3(0.05,0.27,0.04), ch*0.85);
  // le due cellule si toccano alle estremita'
  float seam = smoothstep(0.014, 0.004, abs(q.y)) * step(0.25, abs(q.x));
  g = mix(g, vec3(0.75,0.88,0.48), seam*0.8);
  g = mix(g, vec3(0.83,0.93,0.55), smoothstep(0.14, 0.02, abs(outer+0.05))*0.6);
  g = mix(g, vec3(0.88,0.95,0.58), smoothstep(0.55, 0.05, pore)*0.75);
  g = mix(g, vec3(0.012,0.055,0.02), smoothstep(0.06, -0.10, pore));
  col = mix(col, g, m);
}
vec3 surface(vec2 q, float sun, float px){
  vec2 p = q*3.0 + 5.0;
  p += 0.20*vec2(sin(p.y*7.0+noise(p*2.0)*4.0), sin(p.x*7.0+noise(p*2.0+5.0)*4.0));   // cellule a puzzle
  vec4 v = voro(p, 0.7);
  float wall = smoothstep(0.055, 0.02, v.x);
  vec3 col = mix(vec3(0.07,0.21,0.08), vec3(0.50,0.69,0.30), 0.18+0.7*sun);
  col *= 0.80 + 0.35*smoothstep(0.0, 0.35, v.x) + 0.18*(v.w-0.5);
  col *= 0.92 + 0.16*noise(q*60.0);
  col = mix(col, mix(vec3(0.17,0.34,0.14), vec3(0.83,0.92,0.60), 0.2+0.7*sun), wall*0.8);
  stoma(col, q, 1.0, uOpen, sun, px);
  mat2 r1 = mat2(0.8,0.6,-0.6,0.8), r2 = mat2(0.5,-0.866,0.866,0.5);
  stoma(col, r1*(q-vec2(0.92,0.46)), 0.50, uOpen*0.9, sun, px);
  stoma(col, r2*(q-vec2(-0.98,0.44)), 0.50, uOpen*0.8, sun, px);
  stoma(col, r2*(q-vec2(0.74,-0.66)), 0.50, uOpen*0.9, sun, px);
  stoma(col, r1*(q-vec2(-0.72,-0.70)), 0.50, uOpen, sun, px);
  return col;
}

// ---------- livello 3: carbone ardente ----------
vec3 coal(vec2 q, float sun){
  vec2 p = q*2.3 + 2.0;
  p += 0.16*vec2(noise(p*3.0), noise(p*3.0+8.0));
  vec4 a = voro(p, 0.95);
  vec4 b = voro(p*3.1+a.w*7.0, 0.95);
  vec2 tilt = hash2(vec2(a.w, b.w)) - 0.5;
  float facet = 0.5 + dot(tilt, normalize(uSun+0.001))*0.9;
  vec3 col = mix(vec3(0.010,0.009,0.011), vec3(0.085,0.078,0.082), facet*smoothstep(0.0,0.10,b.x));
  col += vec3(0.10,0.095,0.11)*pow(max(facet,0.0), 9.0)*0.8;
  float n = fbm(q*1.6 + vec2(uTime*0.05, -uTime*0.12));
  float heat = smoothstep(0.30, 0.80, n*0.75 + sun*0.62);
  heat *= 0.82 + 0.18*sin(uTime*2.1 + a.w*20.0);
  float cr = smoothstep(0.10, 0.0, a.x) + 0.55*smoothstep(0.10, 0.0, b.x);
  float halo = exp(-a.x*7.0)*0.55;
  vec3 fire = mix(vec3(0.75,0.09,0.01), vec3(1.0,0.62,0.16), clamp(cr*heat, 0.0, 1.0));
  col += fire*(cr + halo)*heat*1.15;
  col += vec3(0.42,0.07,0.01)*b.w*heat*0.6;
  return col;
}

void main(){
  float mr = min(uRes.x, uRes.y);
  vec2 s = (gl_FragCoord.xy - 0.5*uRes)/mr;      // schermo
  vec2 o = uOff*uRes/mr;
  vec2 sv = uSun*uRes/mr;
  float c = cos(uRot), sn = sin(uRot);
  vec2 r = s - o;
  r = vec2(c*r.x + sn*r.y, -sn*r.x + c*r.y);
  float sun = exp(-dot(s-sv, s-sv)*1.5);
  float L = uLevel;
  vec3 col = vec3(0.0);
  float w0 = clamp(1.0-L, 0.0, 1.0), w1 = clamp(1.0-abs(L-1.0), 0.0, 1.0);
  float w2 = clamp(1.0-abs(L-2.0), 0.0, 1.0), w3 = clamp(L-2.0, 0.0, 1.0);
  // mentre si cambia livello l'immagine si ingrandisce: sembra di tuffarsi dentro
  if(w0 > 0.001){ float z = uZoom*exp(L*1.9); col += w0*leaf(r/z, 1.0/(mr*z), sun); }
  if(w1 > 0.001){ float z = exp((L-1.0)*1.1); col += w1*cells(r/z, sun); }
  if(w2 > 0.001){ float z = exp((L-2.0)*1.1)*0.95; col += w2*surface(r/z, sun, 1.0/(mr*z)); }
  if(w3 > 0.001){ float z = exp((L-3.0)*0.8); col += w3*coal(r/z, sun); }
  // zona piu' scura dove sta il testo (a sinistra, o in basso sul telefono)
  float side = uRes.x > uRes.y*1.1 ? gl_FragCoord.x/uRes.x : gl_FragCoord.y/uRes.y;
  float sh = uRes.x > uRes.y*1.1 ? smoothstep(0.70, 0.22, side) : smoothstep(0.64, 0.40, side);
  vec3 tint = mix(vec3(0.018,0.085,0.028), vec3(0.020,0.014,0.013), w3);
  col = mix(col, tint, sh*uShade);
  col += (hash1(gl_FragCoord.xy + fract(uTime)) - 0.5)*0.018;
  gl_FragColor = vec4(col, 1.0);
}`;

export function createLeaf(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  let ratio = Math.min(window.devicePixelRatio, isLowPower() ? 1 : 1.25);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const u = {
    uRes: { value: new THREE.Vector2(1, 1) },
    uOff: { value: new THREE.Vector2() },
    uSun: { value: new THREE.Vector2() },
    uTex: { value: null },
    uTime: { value: 0 }, uZoom: { value: 1 }, uRot: { value: 0 },
    uLevel: { value: 0 }, uShade: { value: 0 }, uOpen: { value: 1 },
  };
  const quad = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: FRAG }),
  );
  quad.frustumCulled = false;
  scene.add(quad);

  const tw = isLowPower() ? 2048 : 4096;
  const baked = new THREE.WebGLRenderTarget(tw, tw / 2, {
    generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4, depthBuffer: false,
  });
  const bakeMat = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: BAKE });
  const finalMat = quad.material;
  quad.material = bakeMat;
  renderer.setRenderTarget(baked);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  quad.material = finalMat;
  bakeMat.dispose();
  u.uTex.value = baked.texture;

  function resize() {
    renderer.setPixelRatio(ratio);
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.getDrawingBufferSize(u.uRes.value);
  }
  window.addEventListener('resize', resize);
  resize();

  const state = { x: 0, y: 0, zoom: 1, rot: 0, level: 0, sunx: 0, suny: 0, shade: 0, opacity: 1 };
  const shown = { ...state };
  const pointer = { x: 0, y: 0 };
  window.addEventListener('pointermove', (e) => {
    pointer.x = e.clientX / window.innerWidth - 0.5;
    pointer.y = 0.5 - e.clientY / window.innerHeight;
  });
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sun = { x: 0, y: 0 };
  let first = true, slow = 0, frames = 0, time = 0;

  return {
    shown,
    set(next) {
      Object.assign(state, next);
      if (first) { Object.assign(shown, state); first = false; }
    },
    // visible: false quando la foglia e' coperta da un'altra sezione (cosi' non si spreca lavoro)
    render(dt, visible) {
      const k = reduced ? 1 : 1 - Math.pow(0.02, dt);
      for (const key in state) shown[key] += (state[key] - shown[key]) * k;
      canvas.style.opacity = shown.opacity.toFixed(3);
      if (!visible || shown.opacity < 0.01) return;
      time += reduced ? 0 : dt;
      sun.x += (pointer.x * 0.22 - sun.x) * k;
      sun.y += (pointer.y * 0.22 - sun.y) * k;
      u.uTime.value = time;
      u.uOff.value.set(shown.x, shown.y);
      u.uSun.value.set(shown.sunx + sun.x, shown.suny + sun.y);
      u.uZoom.value = shown.zoom;
      u.uRot.value = shown.rot + (reduced ? 0 : Math.sin(time * 0.5) * 0.012);
      u.uLevel.value = shown.level;
      u.uShade.value = shown.shade;
      u.uOpen.value = reduced ? 0.8 : 0.62 + 0.38 * Math.sin(time * 0.9);
      // computer lento: si abbassa la risoluzione finche' scorre bene
      frames++;
      if (frames > 10 && dt > 0.042) slow++;
      if (frames > 40) {
        if (slow > 20 && ratio > 0.5) { ratio = Math.max(0.5, ratio * 0.75); resize(); }
        frames = 10; slow = 0;
      }
      renderer.render(scene, camera);   // dopo l'eventuale resize, che svuota la tela
    },
  };
}
