// La Terra realistica, calcolata interamente in uno shader (nessuna foto):
// continenti, deserti, montagne, calotte polari, oceano che riflette il sole,
// luci delle città sul lato notte, nuvole e atmosfera.
// health 0 → 1: il pianeta si secca (deserti, ghiacci che si ritirano, nuvole grigie)
// heat 0 → 1: l'atmosfera diventa rossa (effetto serra).
// ice 0 → 1: Terra a palla di neve. impact true: cade l'asteroide e la polvere copre il cielo.
// city 0 → 1: luci delle città (spente nel passato).
import * as THREE from 'three';
import { createPost, isMobile, isLowPower } from './post.js';

// rumore simplex 3D (Ashima Arts / Stefan Gustavson, licenza MIT)
const NOISE = /* glsl */`
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+10.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0);
  const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy));
  vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);
  vec3 l=1.0-g;
  vec3 i1=min(g.xyz,l.zxy);
  vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;
  vec3 x2=x0-i2+C.yyy;
  vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857;
  vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z);
  vec4 x_=floor(j*ns.z);
  vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy;
  vec4 y=y_*ns.x+ns.yyyy;
  vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);
  vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0;
  vec4 s1=floor(b1)*2.0+1.0;
  vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;
  vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);
  vec3 p1=vec3(a0.zw,h.y);
  vec3 p2=vec3(a1.xy,h.z);
  vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(0.5-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);
  m=m*m;
  return 105.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
float fbm(vec3 p, int oct){
  float s=0.0, a=0.5;
  for(int i=0;i<8;i++){ if(i>=oct) break; s+=a*snoise(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=0.5; }
  return s;
}`;

const SURFACE_VERT = /* glsl */`
varying vec3 vObj;     // posizione sulla sfera (ruota col pianeta)
varying vec3 vNormalW;
varying vec3 vPosW;
void main(){
  vObj = position;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vPosW = w.xyz;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const SURFACE_FRAG = /* glsl */`
uniform vec3 uSun;
uniform float uHealth;
uniform float uDetail;
uniform float uFire, uTime, uIce, uCity, uGlow, uDark;
uniform vec3 uImpact;
uniform vec3 cDeep, cShallow, cForest, cGrass, cDry, cDesert, cRock, cSnow, cAtmo;
varying vec3 vObj;
varying vec3 vNormalW;
varying vec3 vPosW;
${NOISE}
void main(){
  vec3 p = normalize(vObj);
  int oct = int(uDetail);
  // continenti: rumore deformato per coste più naturali
  vec3 warp = vec3(fbm(p*1.3+4.0, 3), fbm(p*1.3+11.0, 3), fbm(p*1.3+23.0, 3));
  float h = fbm(p*1.6 + warp*0.55, oct);
  float sea = 0.06 + uHealth*0.02;                // il mare sale un poco
  float land = smoothstep(sea, sea+0.012, h);
  float elev = max(h - sea, 0.0);
  float lat = abs(p.y);

  // umidità: decide foreste, praterie, deserti. Con health il pianeta si secca
  float moist = fbm(p*2.4 + 40.0, 4) * 0.6 + 0.35 - smoothstep(0.15, 0.4, lat)*(1.0-smoothstep(0.4,0.6,lat))*0.35;
  moist -= uHealth * 0.55;
  vec3 landCol = mix(cDesert, cDry, smoothstep(-0.1, 0.15, moist));
  landCol = mix(landCol, cGrass, smoothstep(0.1, 0.3, moist));
  landCol = mix(landCol, cForest, smoothstep(0.3, 0.55, moist));
  landCol = mix(landCol, cRock, smoothstep(0.22, 0.38, elev));
  landCol *= 0.85 + 0.3*fbm(p*18.0, 3);          // dettaglio fine
  // neve sulle montagne e calotte polari (si ritirano col caldo)
  float iceLat = 0.8 + uHealth*0.12 + fbm(p*6.0, 3)*0.06;
  iceLat = mix(iceLat, 0.05 + fbm(p*3.0+8.0, 4)*0.16, uIce);   // palla di neve: ghiaccio fin quasi all'equatore
  float ice = smoothstep(iceLat, iceLat+0.03, lat);
  float snow = smoothstep(0.42 + uHealth*0.15, 0.5 + uHealth*0.15, elev) * land;

  vec3 ocean = mix(cDeep, cShallow, smoothstep(sea-0.12, sea, h) * 0.8);
  vec3 col = mix(ocean, landCol, land);
  vec3 snowCol = cSnow * mix(1.0, 0.74 + 0.34*fbm(p*5.0+2.0, 5) + 0.25*elev, uIce);
  snowCol = mix(snowCol, snowCol*vec3(0.72,0.88,1.0), uIce*(1.0-land)*0.7);
  col = mix(col, snowCol, max(ice, snow));

  // rilievo: perturba la normale con l'altezza (solo terra)
  vec3 N = normalize(vNormalW);
  float hb = (elev*land*1.4 + fbm(p*30.0, 2)*0.01*land) * 0.06 * (1.0 - 0.7*uIce);
  vec3 dpdx = dFdx(vPosW), dpdy = dFdy(vPosW);
  float dhx = dFdx(hb), dhy = dFdy(hb);
  vec3 r1 = cross(dpdy, N), r2 = cross(N, dpdx);
  float det = dot(dpdx, r1);
  vec3 grad = sign(det) * (dhx*r1 + dhy*r2);
  N = normalize(abs(det)*N - grad);

  // luce del sole
  vec3 V = normalize(cameraPosition - vPosW);
  float ndl = dot(N, uSun);
  float diff = smoothstep(-0.08, 1.0, ndl);
  vec3 lit = col * diff * 1.15;
  // riflesso del sole sull'oceano
  float water = (1.0 - land) * (1.0 - ice);
  vec3 H = normalize(uSun + V);
  float spec = pow(max(dot(normalize(vNormalW), H), 0.0), 260.0) * water * 0.55
             + pow(max(dot(normalize(vNormalW), H), 0.0), 30.0) * water * 0.06;
  lit += vec3(1.0, 0.92, 0.8) * spec * step(0.0, ndl);
  // luci delle città sul lato notte
  float night = smoothstep(0.05, -0.2, ndl);
  float city = smoothstep(0.62, 0.8, fbm(p*55.0, 2) * 0.5 + 0.5) * land * (1.0 - ice) * smoothstep(-0.2, 0.2, moist + 0.3);
  lit += vec3(1.0, 0.72, 0.35) * city * night * 1.6 * uCity;
  // un velo di atmosfera verso il bordo
  float fres = pow(1.0 - max(dot(normalize(vNormalW), V), 0.0), 3.0);
  lit += cAtmo * fres * (0.12 + 0.55*max(ndl, 0.0));
  lit += col * 0.012;
  // impatto: ondate di calore (terra arrossata) e incendi che tremolano nelle zone secche
  if (uFire > 0.001) {
    float dry = land * (1.0 - ice) * smoothstep(0.25, -0.05, moist);
    lit = mix(lit, lit * vec3(1.35, 0.8, 0.6), dry * uFire * 0.35 * smoothstep(-0.1, 0.3, ndl));
    float spot = smoothstep(0.64, 0.80, fbm(p*22.0 + 5.0, 3) * 0.5 + 0.5);
    float flick = 0.55 + 0.45 * sin(uTime * 7.0 + fbm(p*70.0, 2) * 25.0);
    float fire = spot * dry * uFire * flick;
    lit += vec3(1.0, 0.38, 0.08) * fire * 2.4;
  }
  // asteroide: polvere che oscura e cratere incandescente
  lit *= 1.0 - 0.75*uDark;
  float hit = acos(clamp(dot(normalize(vNormalW), uImpact), -1.0, 1.0));
  float hn = hit + fbm(p*14.0, 3)*0.06;
  lit += (vec3(1.0,0.35,0.07)*exp(-hn*9.0)*2.4 + vec3(1.0,0.8,0.5)*exp(-hn*30.0)*3.0) * uGlow;
  gl_FragColor = vec4(lit, 1.0);
}`;

const CLOUD_FRAG = /* glsl */`
uniform vec3 uSun;
uniform float uTime, uHealth, uDust, uIce, uGlow;
uniform vec3 cCloud, cSmog, uImpact;
varying vec3 vObj;
varying vec3 vNormalW;
varying vec3 vPosW;
${NOISE}
void main(){
  vec3 p = normalize(vObj);
  vec3 q = p*vec3(1.8, 3.0, 1.8) + vec3(uTime*0.01, 0.0, uTime*0.006);   // stirate in orizzontale
  float n = fbm(q + fbm(q*1.3, 3)*0.9, 5);
  float wisp = fbm(q*4.0, 3) * 0.25;
  float band = 1.0 - abs(p.y)*0.35;
  float a = smoothstep(-0.05, 0.5, n*band + wisp) * 0.8;
  float ndl = dot(normalize(vNormalW), uSun);
  float light = smoothstep(-0.15, 0.7, ndl);
  vec3 c = mix(cCloud, cSmog, uHealth*0.85) * (0.08 + light*1.1);
  a *= 1.0 - 0.55*uIce;
  float vis = 0.35 + 0.65*smoothstep(-0.3, 0.2, ndl);
  // la polvere dell'impatto si allarga dal punto colpito
  float ang = acos(clamp(dot(normalize(vNormalW), uImpact), -1.0, 1.0)) / 3.14159;
  float front = uDust * 1.35;
  float mask = smoothstep(front, front - 0.22, ang + fbm(p*4.0, 4)*0.10) * step(0.001, uDust);
  float tex = 0.55 + 0.75*fbm(q*1.2 + fbm(q*1.6, 3)*1.1 + 3.0, 5);
  vec3 dustC = mix(vec3(0.05,0.032,0.024), vec3(0.34,0.22,0.14), smoothstep(0.25, 1.0, tex)) * (0.10 + light*0.62);
  dustC += vec3(0.9,0.25,0.05) * exp(-ang*14.0) * uGlow;
  c = mix(c, dustC, mask);
  a = mix(a * vis, smoothstep(0.05, 0.55, tex)*0.30 + 0.66, mask);
  gl_FragColor = vec4(c, a);
}`;

const ATMO_VERT = /* glsl */`
varying vec3 vNormalW;
varying vec3 vPosW;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.0);
  vPosW = w.xyz;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const ATMO_FRAG = /* glsl */`
uniform vec3 uSun;
uniform vec3 uColor;
uniform float uPower;
varying vec3 vNormalW;
varying vec3 vPosW;
void main(){
  vec3 V = normalize(cameraPosition - vPosW);
  float d = clamp(-dot(normalize(vNormalW), V), 0.0, 1.0);   // lato posteriore della sfera
  float glow = pow(d, 5.0);
  float sun = 0.25 + 0.75*smoothstep(-0.4, 0.6, dot(normalize(vNormalW), uSun));
  gl_FragColor = vec4(uColor * glow * sun * uPower * 2.2, glow);
}`;

const lin = (hex) => new THREE.Color(hex);

export function createPlanetScene(canvas) {
  const mobile = isLowPower();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  let ratio = Math.min(window.devicePixelRatio, 1.5), slow = 0, frames = 0;
  renderer.setPixelRatio(ratio);
  renderer.setClearColor(0x04070a, 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 400);
  camera.position.set(0, 0, 6);

  const world = new THREE.Group();
  scene.add(world);
  const spin = new THREE.Group();
  spin.rotation.z = 0.41; // inclinazione dell'asse terrestre
  world.add(spin);

  const sun = new THREE.Vector3(-1, 0.35, 0.75).normalize();
  // nell'effetto serra il Sole si sposta in alto a destra, così i raggi non finiscono dietro al testo
  const SUN_A = sun.clone();
  const SUN_B = new THREE.Vector3(0.75, 0.45, 0.6).normalize();
  const sunTurn = new THREE.Quaternion();
  const IMPACT = new THREE.Vector3(-0.42, 0.42, 0.8).normalize();   // punto colpito dall'asteroide
  const seg = mobile ? 96 : 160;

  // ---------- superficie ----------
  const surfaceMat = new THREE.ShaderMaterial({
    uniforms: {
      uSun: { value: sun },
      uHealth: { value: 0 },
      uDetail: { value: mobile ? 5 : 7 },
      uFire: { value: 0 },
      uIce: { value: 0 }, uCity: { value: 1 }, uGlow: { value: 0 }, uDark: { value: 0 },
      uImpact: { value: IMPACT },
      uTime: { value: 0 },
      cDeep: { value: lin('#041a33') },
      cShallow: { value: lin('#0b4a6b') },
      cForest: { value: lin('#1d3d1c') },
      cGrass: { value: lin('#4a6a2c') },
      cDry: { value: lin('#8a7a48') },
      cDesert: { value: lin('#b08d63') },
      cRock: { value: lin('#6a5d50') },
      cSnow: { value: lin('#eef3f6') },
      cAtmo: { value: lin('#5aa8e6') },
    },
    vertexShader: SURFACE_VERT,
    fragmentShader: SURFACE_FRAG,
  });
  const planet = new THREE.Mesh(new THREE.SphereGeometry(1, seg, seg / 2), surfaceMat);
  spin.add(planet);

  // ---------- nuvole ----------
  const cloudMat = new THREE.ShaderMaterial({
    uniforms: {
      uSun: { value: sun },
      uTime: { value: 0 },
      uHealth: { value: 0 },
      cCloud: { value: lin('#ffffff') },
      cSmog: { value: lin('#8c7f72') },
      uDust: { value: 0 }, uIce: { value: 0 }, uGlow: { value: 0 }, uImpact: { value: IMPACT },
    },
    vertexShader: SURFACE_VERT,
    fragmentShader: CLOUD_FRAG,
    transparent: true,
    depthWrite: false,
  });
  const clouds = new THREE.Mesh(new THREE.SphereGeometry(1.012, seg, seg / 2), cloudMat);
  spin.add(clouds);

  // ---------- atmosfera ----------
  const atmoMat = new THREE.ShaderMaterial({
    uniforms: {
      uSun: { value: sun },
      uColor: { value: lin('#4aa3ff') },
      uPower: { value: 1 },
    },
    vertexShader: ATMO_VERT,
    fragmentShader: ATMO_FRAG,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(1.09, 96, 48), atmoMat);
  world.add(atmo);

  // ---------- stelle (di dimensioni e luminosità diverse) ----------
  const starCount = 3500;
  const starPos = new Float32Array(starCount * 3);
  const starCol = new Float32Array(starCount * 3);
  const v = new THREE.Vector3();
  const rnd = (i, s) => { const x = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453; return x - Math.floor(x); };
  for (let i = 0; i < starCount; i++) {
    v.set(rnd(i, 1) - 0.5, rnd(i, 2) - 0.5, rnd(i, 3) - 0.5).normalize().multiplyScalar(80 + rnd(i, 4) * 80);
    starPos.set([v.x, v.y, v.z], i * 3);
    const b = 0.25 + Math.pow(rnd(i, 5), 4) * 1.6;
    const warm = rnd(i, 6);
    starCol.set([b * (0.85 + warm * 0.15), b * 0.92, b * (1.05 - warm * 0.2)], i * 3);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
    size: 0.32, sizeAttenuation: true, vertexColors: true, transparent: true, depthWrite: false,
  }));
  scene.add(stars);

  // ---------- effetto serra ----------
  // La luce del Sole (gialla) arriva e scalda la Terra; la Terra rimanda calore (rosso) verso lo spazio.
  // Una parte viene fermata dai gas serra e torna giù: più CO2 (heat), più calore intrappolato.
  const glow = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.3, 'rgba(255,255,255,0.6)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const PH = mobile ? 50 : 80, TRAIL = 26, GAP = 0.018, SHELL = 1.3;
  const P1 = new THREE.Vector3().crossVectors(sun, new THREE.Vector3(0, 1, 0)).normalize();
  const P2 = new THREE.Vector3().crossVectors(sun, P1).normalize();
  const jitter = (i, s, amt) => new THREE.Vector3(rnd(i, s) - 0.5, rnd(i, s + 1) - 0.5, rnd(i, s + 2) - 0.5).multiplyScalar(amt);
  const toShell = (from, dir) => {
    const b = from.dot(dir), c = from.lengthSq() - SHELL * SHELL;
    return from.clone().addScaledVector(dir, -b + Math.sqrt(b * b - c));
  };
  const makePath = (pts) => {
    const len = [0];
    for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + pts[i].distanceTo(pts[i - 1]));
    return { pts, len, total: len[len.length - 1] };
  };
  const photons = [];
  for (let i = 0; i < PH; i++) {
    const a = rnd(i, 11) * Math.PI * 2, r = Math.sqrt(rnd(i, 12)) * 0.9;
    const H = sun.clone().multiplyScalar(Math.sqrt(1 - r * r)).addScaledVector(P1, Math.cos(a) * r).addScaledVector(P2, Math.sin(a) * r);
    const S = H.clone().addScaledVector(sun, 2.2);
    const d = H.clone().add(jitter(i, 20, 1.2)).normalize();
    const E = H.clone().addScaledVector(d, 2.0);
    const P = toShell(H, d);
    const H2 = P.clone().add(jitter(i, 30, 0.5)).normalize();
    const d2 = H2.clone().add(jitter(i, 40, 1.0)).normalize();
    const E2 = H2.clone().addScaledVector(d2, 2.0);
    photons.push({ free: makePath([S, H, E]), trap: makePath([S, H, P, H2, E2]), seed: rnd(i, 13), k: rnd(i, 14) });
  }
  const phPos = new Float32Array(PH * TRAIL * 3);
  const phCol = new Float32Array(PH * TRAIL * 3);
  const phGeo = new THREE.BufferGeometry();
  phGeo.setAttribute('position', new THREE.BufferAttribute(phPos, 3));
  phGeo.setAttribute('color', new THREE.BufferAttribute(phCol, 3));
  const phMat = new THREE.PointsMaterial({
    size: 0.055, map: glow, vertexColors: true, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const photonPts = new THREE.Points(phGeo, phMat);
  photonPts.frustumCulled = false;
  world.add(photonPts);
  const SUNLIGHT = [1.0, 0.82, 0.42], HEAT = [1.0, 0.32, 0.12], TRAPPED = [1.0, 0.18, 0.06];
  const at = (path, s, out) => {
    let i = 1;
    while (i < path.len.length - 1 && path.len[i] < s) i++;
    const a = path.pts[i - 1], b = path.pts[i];
    const t = (s - path.len[i - 1]) / (path.len[i] - path.len[i - 1]);
    out.lerpVectors(a, b, t);
    return i - 1; // tratto: 0 = luce in arrivo, poi calore
  };

  // molecole di gas serra: un velo di puntini attorno al pianeta
  const GAS = mobile ? 350 : 700;
  const gasPos = new Float32Array(GAS * 3);
  for (let i = 0; i < GAS; i++) {
    v.set(rnd(i, 61) - 0.5, rnd(i, 62) - 0.5, rnd(i, 63) - 0.5).normalize().multiplyScalar(1.12 + rnd(i, 64) * 0.22);
    gasPos.set([v.x, v.y, v.z], i * 3);
  }
  const gasGeo = new THREE.BufferGeometry();
  gasGeo.setAttribute('position', new THREE.BufferAttribute(gasPos, 3));
  const gasMat = new THREE.PointsMaterial({
    size: 0.03, map: glow, color: 0xd08a5a, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const gas = new THREE.Points(gasGeo, gasMat);
  world.add(gas);
  const ph = new THREE.Vector3();

  // ---------- asteroide ----------
  const rockGeo = new THREE.IcosahedronGeometry(0.12, 5);
  const rp = rockGeo.attributes.position;
  for (let i = 0; i < rp.count; i++) {
    v.fromBufferAttribute(rp, i);
    const n = v.clone().normalize();
    const bump = Math.sin(n.x * 5 + 1) * Math.cos(n.y * 4 + 2) * 0.16 + Math.sin(n.z * 11 + n.x * 9) * 0.06 + Math.cos(n.y * 17 + n.z * 13) * 0.035;
    v.multiplyScalar(1 + bump);
    rp.setXYZ(i, v.x * 1.2, v.y * 0.9, v.z);
  }
  rockGeo.computeVertexNormals();
  const rock = new THREE.Mesh(rockGeo, new THREE.MeshStandardMaterial({ color: 0x5d5048, roughness: 1, emissive: 0xff7a2a, emissiveIntensity: 0 }));
  rock.visible = false;
  world.add(rock);
  const rockSun = new THREE.DirectionalLight(0xffffff, 3);
  rockSun.position.copy(SUN_A);
  scene.add(rockSun, new THREE.AmbientLight(0xffffff, 0.12));
  const TR = 90;
  const trPos = new Float32Array(TR * 3), trCol = new Float32Array(TR * 3);
  const trGeo = new THREE.BufferGeometry();
  trGeo.setAttribute('position', new THREE.BufferAttribute(trPos, 3));
  trGeo.setAttribute('color', new THREE.BufferAttribute(trCol, 3));
  const trail = new THREE.Points(trGeo, new THREE.PointsMaterial({ size: 0.19, map: glow, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  trail.frustumCulled = false;
  trail.visible = false;
  world.add(trail);
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0xffe0b0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false }));
  flash.position.copy(IMPACT).multiplyScalar(1.02);
  world.add(flash);
  const hitPos = IMPACT.clone().multiplyScalar(1.0);
  const farPos = IMPACT.clone().multiplyScalar(1.6).add(new THREE.Vector3(-1.5, 1.35, 0.5));
  const FALL = 2.8;
  let impactT = -1;
  function asteroid(dt) {
    if (state.impact) impactT = impactT < 0 ? 0.3 : impactT + dt;
    else impactT = -1;
    const t = impactT, su = surfaceMat.uniforms, cu = cloudMat.uniforms;
    const falling = t >= 0 && t < FALL;
    rock.visible = trail.visible = falling;
    if (falling) {
      const f = Math.pow(t / FALL, 1.5);
      rock.position.lerpVectors(farPos, hitPos, f);
      rock.rotation.set(t * 1.3, t * 2.1, 0);
      const burn = Math.max(0, (f - 0.55) / 0.45);
      rock.material.emissiveIntensity = burn * 0.55;
      for (let i = 0; i < TR; i++) {
        const b = Math.max(0, f - i * 0.0035 * (0.4 + burn));
        ph.lerpVectors(farPos, hitPos, b);
        const j = i / TR;
        trPos.set([ph.x + (rnd(i, 3) - 0.5) * 0.06 * j, ph.y + (rnd(i, 4) - 0.5) * 0.06 * j, ph.z], i * 3);
        const e = (1 - j) * (0.22 + burn * 0.7);
        trCol.set([e, e * (0.55 - j * 0.35), e * (0.2 - j * 0.18)], i * 3);
      }
      trGeo.attributes.position.needsUpdate = trGeo.attributes.color.needsUpdate = true;
    }
    const a = t - FALL;   // secondi dopo l'impatto
    const hit = a >= 0;
    flash.material.opacity = hit ? Math.exp(-a * 2.2) : 0;
    flash.scale.setScalar(hit ? 0.6 + Math.min(a, 1.5) * 2.2 : 0.01);
    // quando si esce dalla sezione la polvere svanisce piano, non di colpo
    const ease = 1 - Math.pow(0.05, dt);
    const dust = hit ? Math.min(1, a / 5) : 0;
    cu.uDust.value = hit ? dust : cu.uDust.value + (0 - cu.uDust.value) * ease;
    if (!hit && cu.uDust.value < 0.01) cu.uDust.value = 0;
    su.uDark.value += ((hit ? dust : 0) - su.uDark.value) * ease;
    const gl = hit ? 0.35 + Math.exp(-a * 0.7) : 0;
    su.uGlow.value += (gl - su.uGlow.value) * (hit && a < 0.2 ? 1 : ease);
    cu.uGlow.value = su.uGlow.value;
  }

  const post = createPost(renderer, scene, camera, { bloom: 0.55, bloomThreshold: 0.75, ao: false });

  // ---------- stato guidato dallo scroll ----------
  const state = { x: 0, y: 0, scale: 1, health: 0, heat: 0, opacity: 0, rays: 0, fire: 0, ice: 0, city: 1 };
  const shown = { ...state };
  state.impact = false;
  const pointer = { x: 0, y: 0 };
  window.addEventListener('pointermove', (e) => {
    pointer.x = e.clientX / window.innerWidth - 0.5;
    pointer.y = e.clientY / window.innerHeight - 0.5;
  });

  const cool = lin('#4aa3ff');
  const hot = lin('#ff5a2a');
  const atmoCool = lin('#5aa8e6');
  const atmoHot = lin('#c8704a');

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    post.setSize(w, h);
    camera.aspect = w / h;
    camera.fov = isMobile() ? 50 : 35;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clock = new THREE.Clock();
  function frame() {
    requestAnimationFrame(frame);
    const real = Math.min(clock.getDelta(), 0.5);   // tempo vero: l'asteroide cade in orario anche se il computer e' lento
    const dt = Math.min(real, 0.1);
    const time = clock.elapsedTime;
    const k = 1 - Math.pow(0.0015, dt);
    for (const key in shown) shown[key] += (state[key] - shown[key]) * k;

    canvas.style.opacity = shown.opacity.toFixed(3);
    if (shown.opacity < 0.01) { impactT = -1; return; }
    if (reduced && state.impact && impactT < 0) impactT = FALL + 5;   // niente animazione: si vede già la polvere
    asteroid(real);
    // computer lento: si abbassa la risoluzione finche' scorre bene
    frames++;
    if (frames > 10 && real > 0.042) slow++;
    if (frames > 40) {
      if (slow > 20 && ratio > 0.6) { ratio = Math.max(0.6, ratio * 0.75); renderer.setPixelRatio(ratio); resize(); }
      frames = 10; slow = 0;
    }

    const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
    const halfW = halfH * camera.aspect;
    const m = isMobile();
    world.position.x = m ? 0 : shown.x * halfW * 0.55;
    world.position.y = (m ? 0.35 : 0) * halfH + shown.y * halfH;
    world.scale.setScalar(shown.scale * (m ? 0.8 : 1));

    surfaceMat.uniforms.uHealth.value = shown.health;
    surfaceMat.uniforms.cAtmo.value.copy(atmoCool).lerp(atmoHot, shown.heat);
    cloudMat.uniforms.uHealth.value = shown.health;
    cloudMat.uniforms.uTime.value = time;
    atmoMat.uniforms.uColor.value.copy(cool).lerp(hot, shown.heat);
    atmoMat.uniforms.uPower.value = 1 + shown.heat * 0.9;
    surfaceMat.uniforms.uFire.value = shown.fire;
    surfaceMat.uniforms.uIce.value = cloudMat.uniforms.uIce.value = shown.ice;
    surfaceMat.uniforms.uCity.value = shown.city;
    surfaceMat.uniforms.uTime.value = time;

    // effetto serra
    const rays = shown.rays;
    sun.copy(SUN_A).lerp(SUN_B, rays).normalize();
    photonPts.quaternion.copy(sunTurn.setFromUnitVectors(SUN_A, sun));
    photonPts.visible = gas.visible = rays > 0.01;
    if (photonPts.visible) {
      phMat.opacity = rays;
      gasMat.opacity = rays * (0.35 + shown.heat * 0.65);
      gas.rotation.y = time * 0.02;
      const trapFrac = 0.15 + shown.heat * 0.55;
      const speed = reduced ? 0.3 : 0.9;
      for (let i = 0; i < PH; i++) {
        const P = photons[i];
        const path = P.k < trapFrac ? P.trap : P.free;
        const span = path.total + TRAIL * GAP;
        const head = ((time * speed + P.seed * span) % span);
        for (let j = 0; j < TRAIL; j++) {
          const o = (i * TRAIL + j) * 3;
          const sj = head - j * GAP;
          if (sj <= 0 || sj >= path.total) { phCol[o] = phCol[o + 1] = phCol[o + 2] = 0; continue; }
          const seg = at(path, sj, ph);
          phPos[o] = ph.x; phPos[o + 1] = ph.y; phPos[o + 2] = ph.z;
          const c = seg === 0 ? SUNLIGHT : (path === P.trap && seg === 2 ? TRAPPED : HEAT);
          // la scia sfuma; vicino alla fine del percorso si spegne
          const f = (1 - j / TRAIL) * Math.min(1, (path.total - sj) / 0.8) * Math.min(1, sj / 0.5);
          phCol[o] = c[0] * f; phCol[o + 1] = c[1] * f; phCol[o + 2] = c[2] * f;
        }
      }
      phGeo.attributes.position.needsUpdate = true;
      phGeo.attributes.color.needsUpdate = true;
    }

    const speed = reduced ? 0.015 : 0.05;
    spin.rotation.y += dt * speed;
    clouds.rotation.y += dt * speed * 0.25;
    world.rotation.x += ((pointer.y * 0.2) - world.rotation.x) * k;
    world.rotation.y += ((pointer.x * 0.3) - world.rotation.y) * k;
    stars.rotation.y -= dt * 0.003;

    post.render(time);
  }
  requestAnimationFrame(frame);

  return {
    set(next) { Object.assign(state, next); },
  };
}
