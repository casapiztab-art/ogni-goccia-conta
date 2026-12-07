// La transizione: dallo spazio si scende tra le nuvole, comincia a piovere
// e una goccia ci accompagna fino alla grondaia della scuola.
// dive va da 0 (sopra le nuvole) a 1 (davanti al tetto).
// Tutto è generato in codice: cielo, nuvole, intonaco, coppi, erba, alberi.
import * as THREE from 'three';
import { createPost, isMobile, isLowPower } from './post.js';
import { mottledTex, noiseTex, brushedTex, woodTex, leafAlphaTex, cloudTex } from './textures.js';

function rand(i, s = 1) {
  const x = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453;
  return x - Math.floor(x);
}
const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// punto in cui la goccia entra nella grondaia
const GUTTER_Z = 3.25;
const EAVE_Y = 3;
const LANDING = new THREE.Vector3(2.5, EAVE_Y + 0.02, GUTTER_Z);
const DOOR_X = -1.425;

// ---------- cielo: sfumatura + cappa di nuvole vista da sotto + stelle ----------
const SKY_VERT = /* glsl */`
  varying vec3 vDir;
  void main() {
    vDir = position;
    vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_Position = p.xyww;
  }`;
const SKY_FRAG = /* glsl */`
  uniform vec3 uTop, uHor, uLow;
  uniform float uTime, uOver, uStars;
  varying vec3 vDir;
  float h3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vn(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(h2(i), h2(i + vec2(1, 0)), u.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float s = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { s += a * vn(p); p = p * 2.03 + 7.1; a *= 0.5; }
    return s;
  }
  void main() {
    vec3 d = normalize(vDir);
    float h = d.y;
    vec3 col = mix(uHor, uTop, smoothstep(0.0, 0.55, h));
    col = mix(col, uLow, smoothstep(0.0, -0.3, h));
    // cappa di nuvole: macchie più chiare e più scure, che scorrono lente
    if (uOver > 0.0 && h > 0.0) {
      vec2 uv = d.xz / (h + 0.12) * 0.9 + vec2(uTime * 0.012, uTime * 0.004);
      float n = fbm(uv);
      float m = fbm(uv * 2.7 + n);
      col *= mix(1.0, 0.62 + 0.75 * n * m + 0.2 * n, uOver * smoothstep(0.0, 0.25, h));
    }
    // stelle, solo nello spazio
    if (uStars > 0.0) {
      vec3 c = floor(d * 380.0);
      float s = step(0.9975, h3(c));
      col += vec3(s * uStars * (0.4 + h3(c + 3.0) * 0.6));
    }
    gl_FragColor = vec4(col, 1.0);
  }`;

export function createDiveScene(canvas) {
  const mobile = isLowPower();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, mobile ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = !mobile;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.05, 260);
  scene.add(camera);

  // colori del cielo lungo la discesa: spazio -> sopra le nuvole -> tempesta
  const SKY = [
    { p: 0.0,  top: '#020407', hor: '#081218', low: '#020407' },
    { p: 0.25, top: '#101c26', hor: '#2c3a45', low: '#141e26' },
    { p: 0.55, top: '#2b3944', hor: '#4b5a63', low: '#2a343a' },
    { p: 1.0,  top: '#34434c', hor: '#5d6a70', low: '#3a443f' },
  ].map((k) => ({ p: k.p, top: new THREE.Color(k.top), hor: new THREE.Color(k.hor), low: new THREE.Color(k.low) }));
  const skyAt = (p, key, out) => {
    for (let i = 0; i < SKY.length - 1; i++) {
      if (p <= SKY[i + 1].p) return out.copy(SKY[i][key]).lerp(SKY[i + 1][key], smoothstep(SKY[i].p, SKY[i + 1].p, p));
    }
    return out.copy(SKY[SKY.length - 1][key]);
  };

  const skyUniforms = {
    uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uLow: { value: new THREE.Color() },
    uTime: { value: 0 }, uOver: { value: 0 }, uStars: { value: 1 },
  };
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG,
    side: THREE.BackSide, depthWrite: false, fog: false,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(200, 48, 24), skyMat);
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  scene.add(sky);
  scene.fog = new THREE.Fog(0x000000, 10, 90);

  // riflessi: un ambiente fatto con lo stesso cielo nuvoloso (niente foto)
  {
    const envScene = new THREE.Scene();
    const envMat = skyMat.clone();
    skyAt(0.9, 'top', envMat.uniforms.uTop.value);
    skyAt(0.9, 'hor', envMat.uniforms.uHor.value);
    skyAt(0.9, 'low', envMat.uniforms.uLow.value);
    envMat.uniforms.uOver.value = 1;
    envMat.uniforms.uStars.value = 0;
    envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), envMat));
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(envScene, 0.02).texture;
    scene.environmentIntensity = 0.7;
    pmrem.dispose();
  }

  // luce da giornata nuvolosa: tanta luce diffusa, ombre morbide
  const hemi = new THREE.HemisphereLight(0xc4d2dc, 0x3b4232, 1.2);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xeef3f6, 1.3);
  sun.position.set(-8, 14, 10);
  sun.castShadow = !mobile;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 50 });
  sun.shadow.radius = 5;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);

  // ---------- materiali ----------
  const plaster = (w, h) => {
    const map = mottledTex({ base: '#d8ccb3', dark: '#b8a98c', light: '#e9e0cc', scale: 5, seed: 11 });
    map.repeat.set(w / 3, h / 3);
    const bump = noiseTex({ size: 256, scale: 32, octaves: 4, seed: 12 });
    bump.repeat.set(w / 1.5, h / 1.5);
    return new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 1.2, roughness: 0.92, side: THREE.DoubleSide });
  };
  const mat = {
    plinth: new THREE.MeshStandardMaterial({
      map: mottledTex({ base: '#8b867c', dark: '#6c675e', light: '#a39d92', scale: 8, seed: 21, speck: 0.04, repeat: 3 }),
      bumpMap: noiseTex({ scale: 48, seed: 22, repeat: 3 }), bumpScale: 2, roughness: 0.85,
    }),
    cornice: new THREE.MeshStandardMaterial({ color: 0xc9bea6, roughness: 0.85 }),
    frame: new THREE.MeshStandardMaterial({ color: 0xe8e6df, roughness: 0.45 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x141c22, roughness: 0.04, metalness: 0, ior: 1.5, specularIntensity: 1, envMapIntensity: 1.6 }),
    glassLit: new THREE.MeshStandardMaterial({ color: 0x2a2620, emissive: 0xffcf8f, emissiveIntensity: 0.55, roughness: 0.1 }),
    tile: new THREE.MeshStandardMaterial({
      map: mottledTex({ base: '#93604e', dark: '#6b4234', light: '#ab7a64', scale: 4, seed: 31, speck: 0.02 }),
      roughness: 0.55, // bagnati dalla pioggia
      side: THREE.DoubleSide,
    }),
    deck: new THREE.MeshStandardMaterial({ color: 0x3a2a22, roughness: 0.9 }),
    gutter: new THREE.MeshStandardMaterial({ color: 0xa3aaae, metalness: 0.85, roughness: 0.3, roughnessMap: brushedTex(), side: THREE.DoubleSide }),
    barrel: new THREE.MeshPhysicalMaterial({ color: 0x1f5a27, roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
    block: new THREE.MeshStandardMaterial({ map: mottledTex({ base: '#8a8780', dark: '#6a6760', light: '#a09d95', scale: 6, seed: 41, speck: 0.08 }), roughness: 0.9 }),
    wood: new THREE.MeshStandardMaterial({ map: woodTex(), roughness: 0.7 }),
    door: new THREE.MeshStandardMaterial({ map: woodTex({ repeat: 1 }), color: 0x9a8a7a, roughness: 0.5 }),
    soil: new THREE.MeshStandardMaterial({ map: mottledTex({ base: '#3b2b1e', dark: '#24190f', light: '#4e3a28', scale: 10, seed: 51, speck: 0.1 }), roughness: 0.75 }),
    grass: new THREE.MeshStandardMaterial({
      map: mottledTex({ base: '#3e5a2b', dark: '#26391a', light: '#5a7638', scale: 8, seed: 61, repeat: 40 }),
      bumpMap: noiseTex({ scale: 64, seed: 62, repeat: 40 }), bumpScale: 1.5, roughness: 0.8,
    }),
    path: new THREE.MeshStandardMaterial({
      map: mottledTex({ base: '#7d786d', dark: '#5c584f', light: '#958f83', scale: 10, seed: 71, speck: 0.12, repeat: 2 }),
      bumpMap: noiseTex({ scale: 64, seed: 72, repeat: 2 }), bumpScale: 2, roughness: 0.35, // pozzanghere lucide
    }),
    bark: new THREE.MeshStandardMaterial({ map: mottledTex({ base: '#4a3a2c', dark: '#2e241b', light: '#5d4a38', scale: 12, seed: 81 }), roughness: 0.95 }),
    leaf: new THREE.MeshStandardMaterial({ alphaMap: leafAlphaTex(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.65 }),
    crown: new THREE.MeshStandardMaterial({ color: 0x1f3a1a, roughness: 0.95 }),
    blade: new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.7 }),
  };
  const shadowy = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };

  // ---------- terreno ----------
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 240, 60, 60), mat.grass);
  ground.rotation.x = -Math.PI / 2;
  const gp = ground.geometry.attributes.position;
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i), y = gp.getY(i);
    const r = Math.hypot(x, y);
    if (r > 14) gp.setZ(i, (Math.sin(x * 0.11) * Math.cos(y * 0.09) * 1.4 + (rand(i, 3) - 0.5) * 0.5) * smoothstep(14, 30, r));
  }
  ground.geometry.computeVertexNormals();
  ground.receiveShadow = true;
  scene.add(ground);
  const pathMesh = new THREE.Mesh(new THREE.BoxGeometry(2, 0.04, 14), mat.path);
  pathMesh.position.set(DOOR_X, 0.02, 10);
  pathMesh.receiveShadow = true;
  scene.add(pathMesh);

  // ---------- la scuola ----------
  const school = new THREE.Group();
  const W = 9, D = 6;
  // muri: quattro pareti, ognuna con l'intonaco alla sua scala
  const wallDefs = [
    { w: W, pos: [0, EAVE_Y / 2, D / 2], ry: 0 },
    { w: W, pos: [0, EAVE_Y / 2, -D / 2], ry: Math.PI },
    { w: D, pos: [W / 2, EAVE_Y / 2, 0], ry: Math.PI / 2 },
    { w: D, pos: [-W / 2, EAVE_Y / 2, 0], ry: -Math.PI / 2 },
  ];
  for (const d of wallDefs) {
    const wall = shadowy(new THREE.Mesh(new THREE.PlaneGeometry(d.w, EAVE_Y), plaster(d.w, EAVE_Y)));
    wall.position.set(...d.pos);
    wall.rotation.y = d.ry;
    school.add(wall);
  }
  // zoccolo in pietra e cornice sotto la gronda
  const plinth = shadowy(new THREE.Mesh(new THREE.BoxGeometry(W + 0.08, 0.45, D + 0.08), mat.plinth));
  plinth.position.y = 0.225;
  school.add(plinth);
  const cornice = shadowy(new THREE.Mesh(new THREE.BoxGeometry(W + 0.14, 0.14, D + 0.14), mat.cornice));
  cornice.position.y = EAVE_Y - 0.07;
  school.add(cornice);
  const band = new THREE.Mesh(new THREE.BoxGeometry(W + 0.06, 0.08, D + 0.06), mat.cornice);
  band.position.y = 1.55;
  school.add(band);

  // finestre: telaio con montante, vetro che riflette il cielo, davanzale.
  // Qualcuna è accesa: dentro c'è lezione.
  const frameShape = new THREE.Shape();
  frameShape.moveTo(-0.45, -0.4); frameShape.lineTo(0.45, -0.4); frameShape.lineTo(0.45, 0.4); frameShape.lineTo(-0.45, 0.4); frameShape.closePath();
  const hole = new THREE.Path();
  hole.moveTo(-0.39, -0.34); hole.lineTo(-0.39, 0.34); hole.lineTo(0.39, 0.34); hole.lineTo(0.39, -0.34); hole.closePath();
  frameShape.holes.push(hole);
  const frameGeo = new THREE.ExtrudeGeometry(frameShape, { depth: 0.07, bevelEnabled: false });
  const mullionGeo = new THREE.BoxGeometry(0.045, 0.7, 0.05);
  const glassGeo = new THREE.PlaneGeometry(0.8, 0.7);
  const sillGeo = new THREE.BoxGeometry(1.0, 0.06, 0.16);
  const addWindow = (x, y, z, ry, lit) => {
    const g = new THREE.Group();
    const f = new THREE.Mesh(frameGeo, mat.frame); f.position.z = -0.02; f.castShadow = true;
    const m = new THREE.Mesh(mullionGeo, mat.frame); m.position.z = 0.01;
    const gl = new THREE.Mesh(glassGeo, lit ? mat.glassLit : mat.glass); gl.position.z = -0.01;
    const s = new THREE.Mesh(sillGeo, mat.cornice); s.position.set(0, -0.43, 0.05); s.castShadow = true;
    g.add(f, m, gl, s);
    g.position.set(x, y, z);
    g.rotation.y = ry;
    school.add(g);
  };
  for (let i = 0; i < 6; i++) {
    const x = -3.6 + i * 1.45;
    for (const y of [0.95, 2.2]) {
      if (y < 1.5 && (i === 1 || i === 2)) continue; // lì c'è la porta
      addWindow(x, y, D / 2 + 0.005, 0, rand(i * 3 + y, 91) > 0.62);
      addWindow(x, y, -D / 2 - 0.005, Math.PI, false);
    }
  }
  for (const z of [-1.6, 0, 1.6]) {
    for (const y of [0.95, 2.2]) {
      addWindow(W / 2 + 0.005, y, z, Math.PI / 2, rand(z * 7 + y, 92) > 0.7);
      addWindow(-W / 2 - 0.005, y, z, -Math.PI / 2, false);
    }
  }
  // porta d'ingresso con pensilina
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.75, 0.06), mat.door);
  door.position.set(DOOR_X, 0.45 + 0.875, D / 2 + 0.02);
  school.add(door);
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.26, 1.86, 0.04), mat.frame);
  doorFrame.position.set(DOOR_X, 0.45 + 0.93, D / 2 + 0.005);
  school.add(doorFrame);
  const canopy = shadowy(new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.07, 0.8), mat.gutter));
  canopy.position.set(DOOR_X, 2.45, D / 2 + 0.4);
  school.add(canopy);
  const step = shadowy(new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.16, 0.6), mat.plinth));
  step.position.set(DOOR_X, 0.08, D / 2 + 0.3);
  school.add(step);

  // tetto a due falde coperto di coppi: file di "canali" (concavi) e "coppi" (convessi) sopra
  const RISE = 1.6;
  const OVER = D / 2 + 0.3;
  const slopeLen = Math.hypot(OVER, RISE);
  const angle = Math.atan2(RISE, OVER);
  const TL = 0.46, ROW = 0.38, COL = 0.25;
  const coppoGeo = new THREE.CylinderGeometry(0.085, 0.105, TL, 12, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2);
  const canaleGeo = coppoGeo.clone().rotateZ(Math.PI);
  const cols = Math.ceil((W + 0.6) / COL);
  const rows = Math.ceil(slopeLen / ROW);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1);
  const tint = new THREE.Color();
  for (const side of [1, -1]) {
    const slope = new THREE.Group();
    const n = cols * rows;
    const coppi = new THREE.InstancedMesh(coppoGeo, mat.tile, n);
    const canali = new THREE.InstancedMesh(canaleGeo, mat.tile, n);
    let k = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const jit = (rand(r * 131 + c, side + 7) - 0.5);
        const x = -W / 2 - 0.3 + c * COL + COL / 2;
        const z = -r * ROW - TL / 2;
        e.set(0.05 + jit * 0.03, jit * 0.03, jit * 0.05);
        q.setFromEuler(e);
        m4.compose(v.set(x, 0.1, z), q, sc);
        coppi.setMatrixAt(k, m4);
        m4.compose(v.set(x + COL / 2, 0.11, z), q, sc);
        canali.setMatrixAt(k, m4);
        const t = 0.82 + rand(r * 37 + c, side + 9) * 0.3;
        coppi.setColorAt(k, tint.setRGB(t, t * (0.95 + jit * 0.1), t * 0.92));
        canali.setColorAt(k, tint.setRGB(t * 0.85, t * 0.8, t * 0.78));
        k++;
      }
    }
    coppi.castShadow = coppi.receiveShadow = true;
    canali.receiveShadow = true;
    slope.add(coppi, canali);
    const deck = shadowy(new THREE.Mesh(new THREE.BoxGeometry(W + 0.6, 0.06, slopeLen), mat.deck));
    deck.position.set(0, 0, -slopeLen / 2);
    slope.add(deck);
    slope.position.set(0, EAVE_Y, side * OVER);
    if (side < 0) slope.rotation.y = Math.PI;
    slope.rotateX(angle);
    school.add(slope);
  }
  // colmo: coppi messi di traverso lungo la cima
  const ridgeGeo = new THREE.CylinderGeometry(0.13, 0.13, W + 0.7, 16, 1, true, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI / 2);
  const ridge = shadowy(new THREE.Mesh(ridgeGeo, mat.tile));
  ridge.position.y = EAVE_Y + RISE + 0.12;
  school.add(ridge);
  // timpani
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-D / 2, 0); gableShape.lineTo(D / 2, 0); gableShape.lineTo(0, RISE * (D / 2) / OVER); gableShape.closePath();
  const gableGeo = new THREE.ShapeGeometry(gableShape);
  const gableMat = plaster(2, 2);
  for (const side of [1, -1]) {
    const gable = shadowy(new THREE.Mesh(gableGeo, gableMat));
    gable.rotation.y = Math.PI / 2;
    gable.position.set(side * W / 2, EAVE_Y, 0);
    school.add(gable);
  }
  // tavola di gronda e grondaia lungo il lato davanti
  const fascia = new THREE.Mesh(new THREE.BoxGeometry(W + 0.6, 0.16, 0.04), mat.deck);
  fascia.position.set(0, EAVE_Y - 0.02, OVER - 0.02);
  school.add(fascia);
  const gutter = shadowy(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, W + 0.6, 24, 1, true, Math.PI, Math.PI), mat.gutter));
  gutter.rotation.z = Math.PI / 2;
  gutter.position.set(0, EAVE_Y + 0.02, GUTTER_Z);
  school.add(gutter);
  for (const sx of [-1, 1]) {
    const cap = new THREE.Mesh(new THREE.CircleGeometry(0.09, 24, Math.PI, Math.PI), mat.gutter);
    cap.rotation.y = Math.PI / 2;
    cap.position.set(sx * (W / 2 + 0.3), EAVE_Y + 0.02, GUTTER_Z);
    school.add(cap);
  }
  // pluviale: scende lungo il muro e piega dentro il bidone
  const BX = 3.2, BZ = GUTTER_Z + 0.05, BR = 0.155, BH = 1.3, BBASE = 0.1;
  const pipeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(BX, EAVE_Y - 0.05, GUTTER_Z),
    new THREE.Vector3(BX, EAVE_Y - 0.4, GUTTER_Z - 0.2),
    new THREE.Vector3(BX, 2.0, D / 2 + 0.06),
    new THREE.Vector3(BX, BBASE + BH + 0.35, D / 2 + 0.06),
    new THREE.Vector3(BX, BBASE + BH + 0.12, BZ),
  ]);
  const pipe = shadowy(new THREE.Mesh(new THREE.TubeGeometry(pipeCurve, 48, 0.04, 12, false), mat.gutter));
  school.add(pipe);
  // il bidone (Ø 31 cm, alto 1,30 m) su due blocchetti di cemento
  const prof = [];
  for (let i = 0; i <= 60; i++) {
    const t = i / 60;
    let r = BR;
    for (const c of [0.02, 0.25, 0.5, 0.75, 0.98]) r += 0.008 * Math.exp(-((t - c) ** 2) / 0.0004);
    prof.push(new THREE.Vector2(r, t * BH));
  }
  prof.unshift(new THREE.Vector2(0, 0));
  prof.push(new THREE.Vector2(0, BH));
  const barrel = shadowy(new THREE.Mesh(new THREE.LatheGeometry(prof, 32), mat.barrel));
  barrel.position.set(BX, BBASE, BZ);
  school.add(barrel);
  for (const dx of [-0.09, 0.09]) {
    const b = shadowy(new THREE.Mesh(new THREE.BoxGeometry(0.16, BBASE, 0.36), mat.block));
    b.position.set(BX + dx, BBASE / 2, BZ);
    school.add(b);
  }
  // orto scolastico davanti all'edificio
  const bed = new THREE.Group();
  for (const [w, d, x, z] of [[2.6, 0.06, 0, 0.52], [2.6, 0.06, 0, -0.52], [0.06, 1.1, 1.27, 0], [0.06, 1.1, -1.27, 0]]) {
    const plank = shadowy(new THREE.Mesh(new THREE.BoxGeometry(w, 0.35, d), mat.wood));
    plank.position.set(x, 0.175, z);
    bed.add(plank);
  }
  const soil = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.05, 0.98), mat.soil);
  soil.position.y = 0.32;
  soil.receiveShadow = true;
  bed.add(soil);
  bed.position.set(0.8, 0, GUTTER_Z + 1.9);
  school.add(bed);
  scene.add(school);

  // ---------- foglie: un'unica nuvola di "carte" con la sagoma della foglia ----------
  const leaves = [];        // { pos, size, color }
  const leafCol = (i, s) => {
    const t = rand(i, s);
    return new THREE.Color().setHSL(0.24 + t * 0.07, 0.45 + t * 0.15, 0.17 + rand(i, s + 1) * 0.13);
  };
  // piantine dell'orto
  for (let i = 0; i < 14; i++) {
    const cx = 0.8 - 1.05 + (i % 7) * 0.35, cz = GUTTER_Z + 1.9 + (i < 7 ? -0.22 : 0.22);
    for (let j = 0; j < 14; j++) {
      const a = rand(i * 20 + j, 101) * Math.PI * 2, r = rand(i * 20 + j, 102) * 0.1;
      leaves.push({
        pos: new THREE.Vector3(cx + Math.cos(a) * r, 0.36 + rand(i * 20 + j, 103) * 0.16, cz + Math.sin(a) * r),
        size: 0.12 + rand(i * 20 + j, 104) * 0.06,
        color: new THREE.Color().setHSL(0.26, 0.55, 0.28 + rand(j, i) * 0.1),
      });
    }
  }
  // alberi: tronco, qualche ramo, un nucleo scuro e tante foglie attorno
  const TREES = mobile ? 30 : 52;
  const LEAVES_PER_TREE = mobile ? 110 : 220;
  const trunkGeo = new THREE.CylinderGeometry(0.09, 0.17, 2.2, 7).translate(0, 1.1, 0);
  const branchGeo = new THREE.CylinderGeometry(0.03, 0.07, 1.1, 5).translate(0, 0.55, 0);
  const coreGeo = new THREE.IcosahedronGeometry(1, 2);
  {
    const cp = coreGeo.attributes.position;
    for (let i = 0; i < cp.count; i++) {
      v.fromBufferAttribute(cp, i);
      v.multiplyScalar(0.8 + rand(Math.round(v.x * 50) + Math.round(v.y * 70) * 3 + Math.round(v.z * 90) * 7, 111) * 0.35);
      cp.setXYZ(i, v.x, v.y, v.z);
    }
    coreGeo.computeVertexNormals();
  }
  const trunks = new THREE.InstancedMesh(trunkGeo, mat.bark, TREES);
  const branches = new THREE.InstancedMesh(branchGeo, mat.bark, TREES * 3);
  const cores = new THREE.InstancedMesh(coreGeo, mat.crown, TREES * 3);
  let nt = 0, nb = 0, nc = 0;
  for (let i = 0; i < TREES * 3 && nt < TREES; i++) {
    const a = rand(i, 41) * Math.PI * 2;
    const r = 9 + rand(i, 42) * 42;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (z > 5 && Math.abs(x - DOOR_X) < 3) continue; // lascia libero il vialetto
    if (Math.abs(x) < 6.5 && z > -5 && z < 8) continue; // e la scuola
    const s = 0.8 + rand(i, 43) * 0.9;
    const base = new THREE.Vector3(x, 0, z);
    m4.compose(base, q.setFromEuler(e.set(0, rand(i, 44) * 6, 0)), sc.set(s, s, s));
    trunks.setMatrixAt(nt++, m4);
    const top = new THREE.Vector3(x, 2.1 * s, z);
    // la chioma è fatta di tre "nuvole" di foglie
    for (let b = 0; b < 3; b++) {
      const ba = rand(i * 3 + b, 45) * Math.PI * 2;
      e.set(0.7 * Math.cos(ba), 0, 0.7 * Math.sin(ba));
      m4.compose(v.set(x, 1.5 * s, z), q.setFromEuler(e), sc.set(s, s, s));
      branches.setMatrixAt(nb++, m4);
      const cc = top.clone().add(new THREE.Vector3(Math.cos(ba) * 0.55 * s, (0.2 + rand(i, 46 + b) * 0.6) * s, Math.sin(ba) * 0.55 * s));
      const cr = (0.75 + rand(i * 3 + b, 47) * 0.35) * s;
      m4.compose(cc, q.identity(), sc.set(cr * 0.85, cr * 0.75, cr * 0.85));
      cores.setMatrixAt(nc++, m4);
      const per = Math.floor(LEAVES_PER_TREE / 3);
      for (let l = 0; l < per; l++) {
        const id = i * 1000 + b * 300 + l;
        // punto sulla superficie della chioma, un po' dentro e un po' fuori
        const u = rand(id, 48) * 2 - 1, th = rand(id, 49) * Math.PI * 2;
        const rr = cr * (0.75 + rand(id, 50) * 0.35);
        const sx = Math.sqrt(1 - u * u);
        leaves.push({
          pos: new THREE.Vector3(cc.x + sx * Math.cos(th) * rr, cc.y + u * rr * 0.85, cc.z + sx * Math.sin(th) * rr),
          size: (0.34 + rand(id, 51) * 0.2) * s,
          color: leafCol(id, 52),
        });
      }
    }
  }
  trunks.count = nt; branches.count = nb; cores.count = nc;
  for (const im of [trunks, branches, cores]) { im.castShadow = true; im.receiveShadow = true; scene.add(im); }

  const leafGeo = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const leafMesh = new THREE.InstancedMesh(leafGeo, mat.leaf, leaves.length);
  leaves.forEach((L, i) => {
    e.set(rand(i, 121) * Math.PI * 2, rand(i, 122) * Math.PI * 2, rand(i, 123) * Math.PI * 2);
    m4.compose(L.pos, q.setFromEuler(e), sc.set(L.size * 0.6, L.size, L.size));
    leafMesh.setMatrixAt(i, m4);
    leafMesh.setColorAt(i, L.color);
  });
  leafMesh.castShadow = true;
  leafMesh.receiveShadow = true;
  scene.add(leafMesh);

  // ---------- fili d'erba davanti alla scuola ----------
  const bladeGeo = new THREE.PlaneGeometry(0.03, 0.16, 1, 4).translate(0, 0.08, 0);
  {
    const bp = bladeGeo.attributes.position;
    for (let i = 0; i < bp.count; i++) {
      const y = bp.getY(i) / 0.16;
      bp.setX(i, bp.getX(i) * (1 - y * 0.85));
      bp.setZ(i, y * y * 0.045); // si piega
    }
    bladeGeo.computeVertexNormals();
  }
  const BLADES = mobile ? 4000 : 14000;
  const blades = new THREE.InstancedMesh(bladeGeo, mat.blade, BLADES);
  let nbl = 0;
  for (let i = 0; i < BLADES * 2 && nbl < BLADES; i++) {
    const x = -10 + rand(i, 131) * 20;
    const z = D / 2 + 0.4 + rand(i, 132) * 11;
    if (Math.abs(x - DOOR_X) < 1.1) continue;                       // vialetto
    if (Math.abs(x - 0.8) < 1.4 && Math.abs(z - (GUTTER_Z + 1.9)) < 0.65) continue; // orto
    if (Math.abs(x - BX) < 0.35 && z < BZ + 0.3) continue;          // bidone
    const s = 0.5 + rand(i, 133) * 0.7;
    m4.compose(v.set(x, 0, z), q.setFromEuler(e.set((rand(i, 134) - 0.5) * 0.4, rand(i, 135) * Math.PI * 2, (rand(i, 136) - 0.5) * 0.4)), sc.set(s, s, s));
    blades.setMatrixAt(nbl, m4);
    blades.setColorAt(nbl, new THREE.Color().setHSL(0.22 + rand(i, 137) * 0.06, 0.38, 0.11 + rand(i, 138) * 0.09));
    nbl++;
  }
  blades.count = nbl;
  blades.receiveShadow = true;
  scene.add(blades);

  // ---------- nuvole: sbuffi con bordi irregolari che si attraversano ----------
  const CLOUDS = mobile ? 150 : 240;
  const cloudMats = [];
  const clouds = new THREE.Group();
  for (let i = 0; i < CLOUDS; i++) {
    const m = new THREE.SpriteMaterial({
      map: cloudTex(1 + (i % 4)), transparent: true, depthWrite: false, opacity: 0.5, fog: false,
      rotation: (rand(i, 56) - 0.5) * 0.5,
    });
    cloudMats.push(m);
    const s = new THREE.Sprite(m);
    const size = 11 + rand(i, 51) * 15;
    s.scale.set(size, size * 0.62, 1);
    s.position.set((rand(i, 52) - 0.5) * 64, 16 + rand(i, 53) * 14, (rand(i, 54) - 0.5) * 64 + 4);
    s.userData.tint = 0.78 + rand(i, 55) * 0.22;
    clouds.add(s);
  }
  scene.add(clouds);

  // ---------- pioggia: strisce attorno alla telecamera ----------
  const RAIN = mobile ? 1200 : 2400;
  const BOX = { x: 16, y: 18, z: 16 };
  const rainPos = new Float32Array(RAIN * 6);
  const rainSeed = new Float32Array(RAIN * 4);
  for (let i = 0; i < RAIN; i++) {
    rainSeed[i * 4] = (rand(i, 61) - 0.5) * BOX.x;
    rainSeed[i * 4 + 1] = rand(i, 62) * BOX.y;
    rainSeed[i * 4 + 2] = (rand(i, 63) - 0.5) * BOX.z;
    rainSeed[i * 4 + 3] = 0.8 + rand(i, 64) * 0.4;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.LineBasicMaterial({ color: 0xc2dcec, transparent: true, opacity: 0, fog: false, depthWrite: false });
  const rain = new THREE.LineSegments(rainGeo, rainMat);
  rain.frustumCulled = false;
  scene.add(rain);

  // ---------- la goccia protagonista: acqua vera (trasparente, rifrange) ----------
  const dropProfile = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;                        // 0 = fondo, 1 = punta
    const y = -0.5 + t * 1.3;
    const r = t < 0.38
      ? Math.sin((t / 0.38) * Math.PI / 2) * 0.5
      : 0.5 * Math.pow(1 - (t - 0.38) / 0.62, 1.6);
    dropProfile.push(new THREE.Vector2(Math.max(r, 0.0001), y));
  }
  const dropMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6f6ff, roughness: 0.02, metalness: 0,
    transmission: 1, thickness: 0.6, ior: 1.33,
    attenuationColor: new THREE.Color(0x3a9ad6), attenuationDistance: 0.5,
    clearcoat: 1, clearcoatRoughness: 0, envMapIntensity: 2.2,
    emissive: 0x0b3d66, emissiveIntensity: 0.35, specularIntensity: 1,
  });
  const drop = new THREE.Mesh(new THREE.LatheGeometry(dropProfile, 48), dropMat);
  drop.scale.setScalar(0.32);
  scene.add(drop);
  const splash = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 8, 40), new THREE.MeshBasicMaterial({ color: 0xbfe9ff, transparent: true, opacity: 0 }));
  splash.rotation.x = Math.PI / 2;
  splash.position.copy(LANDING);
  scene.add(splash);

  // ---------- effetti da cinema ----------
  const post = createPost(renderer, scene, camera, { bloom: 0.22, bloomThreshold: 0.88, ao: false });

  // ---------- percorso della telecamera ----------
  const camStart = new THREE.Vector3(0.5, 46, 9);
  const camEnd = new THREE.Vector3(-1.2, 5.4, 12.5);
  const lookStart = new THREE.Vector3(0.6, 0, 3);
  const lookEnd = new THREE.Vector3(0.2, 2.0, GUTTER_Z);
  const camPos = new THREE.Vector3(), look = new THREE.Vector3();
  const dropFollow = new THREE.Vector3();

  const state = { opacity: 0, dive: 0 };
  const shown = { ...state };
  const pointer = { x: 0, y: 0 };
  window.addEventListener('pointermove', (ev) => {
    pointer.x = ev.clientX / window.innerWidth - 0.5;
    pointer.y = ev.clientY / window.innerHeight - 0.5;
  });

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    post.setSize(w, h);
    camera.aspect = w / h;
    camera.fov = isMobile() ? 62 : 45;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  const clock = new THREE.Clock();
  function frame() {
    requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    const time = clock.elapsedTime;
    const k = 1 - Math.pow(0.003, dt);
    for (const key in state) shown[key] += (state[key] - shown[key]) * k;

    canvas.style.opacity = shown.opacity.toFixed(3);
    if (shown.opacity < 0.01) return;
    const p = shown.dive;

    // discesa: veloce all'inizio, rallenta vicino al tetto
    const fall = 1 - Math.pow(1 - p, 2.2);
    camPos.lerpVectors(camStart, camEnd, fall);
    camPos.x += pointer.x * 0.6 * p;
    camPos.y += -pointer.y * 0.3 * p;
    look.lerpVectors(lookStart, lookEnd, smoothstep(0.35, 1, p));
    camera.position.copy(camPos);
    camera.lookAt(look);
    sky.position.copy(camPos);

    // cielo: dal buio dello spazio al grigio della tempesta
    skyAt(p, 'top', skyUniforms.uTop.value);
    skyAt(p, 'hor', skyUniforms.uHor.value);
    skyAt(p, 'low', skyUniforms.uLow.value);
    skyUniforms.uTime.value = time;
    skyUniforms.uOver.value = smoothstep(0.45, 0.65, p);
    skyUniforms.uStars.value = 1 - smoothstep(0.03, 0.2, p);
    scene.fog.color.copy(skyUniforms.uHor.value);
    scene.fog.near = 4 + p * 8;
    scene.fog.far = 40 + p * 50;
    // la luce cresce man mano che si scende
    const lit = smoothstep(0.0, 0.5, p);
    hemi.intensity = 0.3 + lit * 0.9;
    sun.intensity = 0.3 + lit * 1.0;

    // nuvole: bianche sopra, grigie quando ci sei dentro
    const inClouds = smoothstep(0.08, 0.3, p) * (1 - smoothstep(0.45, 0.6, p));
    cloudMats.forEach((m, i) => {
      const t = clouds.children[i].userData.tint;
      const lum = 0.25 + smoothstep(0.02, 0.2, p) * 0.75;
      m.color.setRGB(t * lum * (0.98 - p * 0.45), t * lum * (0.99 - p * 0.42), t * lum * (1 - p * 0.38));
      m.opacity = (0.28 + inClouds * 0.62) * (1 - smoothstep(0.55, 0.7, p) * 0.65);
    });
    clouds.rotation.y = time * 0.004;

    // pioggia: comincia sotto le nuvole
    const rainAmt = smoothstep(0.38, 0.55, p);
    rainMat.opacity = rainAmt * 0.38;
    rain.visible = rainAmt > 0.01;
    if (rain.visible) {
      const speed = 22;
      for (let i = 0; i < RAIN; i++) {
        let y = rainSeed[i * 4 + 1] - time * speed * rainSeed[i * 4 + 3];
        y = ((y % BOX.y) + BOX.y) % BOX.y;
        const x = camPos.x + rainSeed[i * 4];
        const z = camPos.z - 3 + rainSeed[i * 4 + 2];
        const yy = camPos.y - BOX.y * 0.7 + y;
        const o = i * 6;
        rainPos[o] = x; rainPos[o + 1] = yy; rainPos[o + 2] = z;
        rainPos[o + 3] = x + 0.04; rainPos[o + 4] = yy + 0.5; rainPos[o + 5] = z;
      }
      rainGeo.attributes.position.needsUpdate = true;
    }

    // goccia: davanti alla telecamera mentre scendi, poi cade nella grondaia
    dropFollow.set(0.55, -0.45, -3.2).applyQuaternion(camera.quaternion).add(camPos);
    const land = smoothstep(0.82, 0.96, p);
    drop.position.lerpVectors(dropFollow, LANDING, land);
    drop.position.y += Math.sin(time * 2.2) * 0.04 * (1 - land);
    const wobble = 1 + Math.sin(time * 9) * 0.04 * (1 - land);
    const appear = smoothstep(0.12, 0.3, p);
    const size = 0.32 * appear * (1 - smoothstep(0.93, 0.98, p) * 0.9);
    drop.scale.set(size / wobble, size * wobble, size / wobble);
    drop.rotation.y = time * 0.6;
    drop.visible = size > 0.003;

    // schizzo quando arriva
    const sp = smoothstep(0.95, 1, p);
    splash.scale.setScalar(0.5 + sp * 3);
    splash.material.opacity = sp > 0.001 && sp < 0.999 ? (1 - sp) * 0.9 : 0;

    post.render(time);
  }
  requestAnimationFrame(frame);

  return {
    set(next) { Object.assign(state, next); },
  };
}
