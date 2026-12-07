// Il sistema di raccolta dell'acqua piovana in 3D, con materiali realistici generati in codice.
// Misure reali in metri: contenitore alto 1,30 m, diametro 31 cm (100 L).
// Lo stato (explode, zoom, fill, ...) arriva dallo scroll tramite set().
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createPost, isMobile, isLowPower } from './post.js';
import { noiseTex, mottledTex, brushedTex, meshNetTex } from './textures.js';

const R = 0.155;          // raggio del contenitore
const H = 1.3;            // altezza del contenitore
const BASE = 0.1;         // altezza dei blocchi di appoggio
const TOP = BASE + H;     // quota del bordo superiore
const BG = 0x05080a;

function rand(i, s = 1) {
  const x = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function createBarrelScene(canvas, labels = {}) {
  const mobile = isLowPower();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, mobile ? 1.5 : 2));
  renderer.setClearColor(BG, 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BG);
  scene.fog = new THREE.Fog(BG, 5.5, 13);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 50);

  // ---------- luci da studio fotografico ----------
  const key = new THREE.DirectionalLight(0xfff1e0, 3.2);
  key.position.set(-2.2, 4, 2.6);
  key.castShadow = true;
  key.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
  key.shadow.camera.left = -1.6; key.shadow.camera.right = 1.6;
  key.shadow.camera.top = 3.4; key.shadow.camera.bottom = -0.5;
  key.shadow.camera.near = 0.5; key.shadow.camera.far = 10;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 6;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x8fd6ff, 4);
  rim.position.set(2.5, 2.2, -2.8);
  scene.add(rim);
  const fill = new THREE.DirectionalLight(0xffffff, 0.5);
  fill.position.set(3, 1, 3);
  scene.add(fill);

  // ---------- materiali ----------
  const fineNoise = noiseTex({ scale: 24, octaves: 4, seed: 11, repeat: 3 });
  const mat = {
    plastic: new THREE.MeshPhysicalMaterial({
      color: 0x1f5a27, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.35,
      bumpMap: fineNoise, bumpScale: 0.35, roughnessMap: noiseTex({ scale: 6, lo: 0.75, hi: 1, seed: 4, repeat: 2 }),
      transparent: true,
    }),
    galv: new THREE.MeshPhysicalMaterial({
      color: 0xb9c0c4, metalness: 1, roughness: 0.38, roughnessMap: brushedTex({ repeat: 2 }),
      side: THREE.DoubleSide,
    }),
    steel: new THREE.MeshStandardMaterial({ color: 0xd9dee1, metalness: 1, roughness: 0.2 }),
    brass: new THREE.MeshPhysicalMaterial({ color: 0xc8a24f, metalness: 1, roughness: 0.22, clearcoat: 0.5 }),
    concrete: new THREE.MeshStandardMaterial({
      map: mottledTex({ base: '#8d8f8a', dark: '#6b6d68', light: '#a6a8a2', scale: 5, seed: 8, speck: 0.03 }),
      bumpMap: noiseTex({ scale: 30, octaves: 3, seed: 9 }), bumpScale: 1.2, roughness: 0.95,
    }),
    net: new THREE.MeshStandardMaterial({
      color: 0xcfd6da, metalness: 0.9, roughness: 0.3, alphaMap: meshNetTex({ cells: 22, repeat: 1 }),
      alphaTest: 0.5, side: THREE.DoubleSide,
    }),
    water: new THREE.MeshPhysicalMaterial({
      color: 0xbfe6f5, roughness: 0.04, transmission: 0.92, thickness: 0.3, ior: 1.33,
      attenuationColor: new THREE.Color(0x1f7fb2), attenuationDistance: 0.35,
    }),
    drop: new THREE.MeshPhysicalMaterial({
      color: 0xd5f1ff, roughness: 0, transmission: 0.95, thickness: 0.02, ior: 1.33,
      emissive: 0x0b4f7a, emissiveIntensity: 0.25,
    }),
    leafA: new THREE.MeshStandardMaterial({ color: 0x5d8a2f, roughness: 0.7, side: THREE.DoubleSide }),
    leafB: new THREE.MeshStandardMaterial({ color: 0xa8642a, roughness: 0.8, side: THREE.DoubleSide }),
    dirt: new THREE.MeshStandardMaterial({ color: 0x3d2c1e, roughness: 1 }),
    sprout: new THREE.MeshPhysicalMaterial({ color: 0x6cae45, roughness: 0.55, sheen: 0.6, sheenColor: new THREE.Color(0xc9f59a), side: THREE.DoubleSide }),
    soil: new THREE.MeshStandardMaterial({
      map: mottledTex({ base: '#3b2a1c', dark: '#24180f', light: '#5a4330', scale: 10, seed: 12, speck: 0.08 }),
      bumpMap: noiseTex({ scale: 40, octaves: 3, seed: 13 }), bumpScale: 2, roughness: 1,
    }),
    floor: new THREE.MeshStandardMaterial({ color: 0x0a0e10, roughness: 0.55, metalness: 0.2 }),
  };
  mat.plastic.map = null;

  const root = new THREE.Group();
  scene.add(root);
  const shadowed = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };

  // ---------- pavimento da studio (si perde nel buio con la nebbia) ----------
  const floor = new THREE.Mesh(new THREE.CircleGeometry(12, 64), mat.floor);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // ---------- blocchi di cemento ----------
  const base = new THREE.Group();
  for (const x of [-0.105, 0.105]) {
    const b = shadowed(new THREE.Mesh(new RoundedBoxGeometry(0.14, BASE, 0.38, 3, 0.012), mat.concrete));
    b.position.set(x, BASE / 2, 0);
    base.add(b);
  }
  root.add(base);

  // ---------- contenitore: 4 moduli da 25 L con nervature vere ----------
  const container = new THREE.Group();
  const profile = [new THREE.Vector2(0, 0), new THREE.Vector2(R - 0.02, 0), new THREE.Vector2(R - 0.004, 0.006)];
  const STEPS = 260;
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS;
    const y = 0.012 + t * (H - 0.03);
    let r = R + Math.sin(Math.PI * t) * 0.006;
    // nervatura in rilievo ogni 25 L + due righe sottili per modulo
    for (const c of [0, 0.25, 0.5, 0.75, 1]) {
      const d = Math.abs(t - c) * H;
      r += Math.exp(-(d * d) / 0.00008) * 0.013;
    }
    for (const c of [0.085, 0.165, 0.335, 0.415, 0.585, 0.665, 0.835, 0.915]) {
      const d = Math.abs(t - c) * H;
      r -= Math.exp(-(d * d) / 0.000012) * 0.003;
    }
    profile.push(new THREE.Vector2(r, y));
  }
  profile.push(new THREE.Vector2(R - 0.012, H), new THREE.Vector2(0, H));
  const body = shadowed(new THREE.Mesh(new THREE.LatheGeometry(profile, 96), mat.plastic));
  container.add(body);
  // targhetta "WATER"
  const plate = (() => {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 160;
    const g = c.getContext('2d');
    g.fillStyle = '#e6ecdf'; g.fillRect(0, 0, 512, 160);
    g.strokeStyle = '#2f6b34'; g.lineWidth = 8; g.strokeRect(8, 8, 496, 144);
    g.fillStyle = '#2f6b34';
    g.beginPath(); g.ellipse(100, 80, 40, 22, -0.6, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#e6ecdf'; g.lineWidth = 4; g.beginPath(); g.moveTo(70, 105); g.lineTo(130, 55); g.stroke();
    g.font = '600 70px Inter, Arial, sans-serif'; g.fillStyle = '#2f6b34'; g.fillText('WATER', 170, 105);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.0075, R + 0.0075, 0.07, 48, 1, true, -0.38, 0.76),
      new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.35, clearcoat: 0.6, transparent: true }));
    m.position.y = H * 0.62;
    return m;
  })();
  container.add(plate);
  // acqua all'interno
  const water = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.01, R - 0.01, 1, 64), mat.water);
  water.visible = false;
  container.add(water);
  container.position.y = BASE;
  root.add(container);

  // ---------- coperchio a imbuto in lamiera zincata, con viti ----------
  const lid = new THREE.Group();
  const funnel = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.1, R + 0.014, 0.11, 64, 1, true), mat.galv));
  funnel.position.y = 0.055;
  lid.add(funnel);
  const lidRim = shadowed(new THREE.Mesh(new THREE.TorusGeometry(R + 0.014, 0.011, 16, 96), mat.galv));
  lidRim.rotation.x = Math.PI / 2;
  lid.add(lidRim);
  const topRim = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.007, 12, 64), mat.galv);
  topRim.rotation.x = Math.PI / 2;
  topRim.position.y = 0.11;
  lid.add(topRim);
  const screwGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.004, 12);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const s = new THREE.Mesh(screwGeo, mat.steel);
    s.position.set(Math.cos(a) * (R + 0.004), 0.01, Math.sin(a) * (R + 0.004));
    s.lookAt(0, 0.01, 0);
    s.rotateX(Math.PI / 2);
    lid.add(s);
  }
  lid.position.y = TOP;
  root.add(lid);

  // ---------- filtro: cestello in rete metallica con foglie e sporco ----------
  const filter = new THREE.Group();
  const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.065, 0.09, 48, 1, true), mat.net);
  filter.add(basket);
  const basketBottom = new THREE.Mesh(new THREE.CircleGeometry(0.065, 48), mat.net);
  basketBottom.rotation.x = -Math.PI / 2;
  basketBottom.position.y = -0.045;
  filter.add(basketBottom);
  const basketRim = new THREE.Mesh(new THREE.TorusGeometry(0.096, 0.005, 10, 64), mat.steel);
  basketRim.rotation.x = Math.PI / 2;
  basketRim.position.y = 0.045;
  filter.add(basketRim);
  // foglie vere: forma con nervatura centrale, leggermente piegate
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, -0.025);
  leafShape.bezierCurveTo(0.02, -0.012, 0.018, 0.012, 0, 0.026);
  leafShape.bezierCurveTo(-0.018, 0.012, -0.02, -0.012, 0, -0.025);
  const leafGeo = new THREE.ShapeGeometry(leafShape, 10);
  const lp = leafGeo.attributes.position;
  for (let i = 0; i < lp.count; i++) lp.setZ(i, Math.abs(lp.getX(i)) * 0.35); // piega a V
  leafGeo.computeVertexNormals();
  const leaves = [];
  for (let i = 0; i < 8; i++) {
    const leaf = new THREE.Mesh(leafGeo, i % 3 === 0 ? mat.leafB : mat.leafA);
    const a = rand(i, 2) * Math.PI * 2, r = rand(i, 3) * 0.045;
    leaf.position.set(Math.cos(a) * r, -0.036 + rand(i, 4) * 0.018, Math.sin(a) * r);
    leaf.rotation.set(-Math.PI / 2 + (rand(i, 5) - 0.5) * 0.5, 0, rand(i, 6) * Math.PI * 2);
    leaf.userData.base = leaf.rotation.z;
    filter.add(leaf);
    leaves.push(leaf);
  }
  const speck = new THREE.DodecahedronGeometry(0.0035, 0);
  for (let i = 0; i < 40; i++) {
    const d = new THREE.Mesh(speck, mat.dirt);
    const a = rand(i, 7) * Math.PI * 2, r = rand(i, 8) * 0.058;
    d.position.set(Math.cos(a) * r, -0.042 + rand(i, 9) * 0.008, Math.sin(a) * r);
    d.scale.setScalar(0.6 + rand(i, 10) * 1.2);
    filter.add(d);
  }
  filter.position.y = TOP + 0.1;
  root.add(filter);

  // ---------- grondaia + tubo pluviale in lamiera zincata ----------
  const gutterGroup = new THREE.Group();
  const gutter = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 1.8, 48, 1, true, Math.PI, Math.PI), mat.galv));
  gutter.rotation.z = Math.PI / 2;
  gutter.position.set(0.75, TOP + 0.95, -0.02);
  gutterGroup.add(gutter);
  const gutterLip = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 1.8, 12), mat.galv);
  gutterLip.rotation.z = Math.PI / 2;
  gutterLip.position.set(0.75, TOP + 0.95, 0.055);
  gutterGroup.add(gutterLip);
  const endCap = new THREE.Mesh(new THREE.CircleGeometry(0.075, 32, Math.PI, Math.PI), mat.galv);
  endCap.rotation.y = Math.PI / 2;
  endCap.position.set(-0.15, TOP + 0.95, -0.02);
  gutterGroup.add(endCap);
  const pipePath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.4, TOP + 0.93, -0.02),
    new THREE.Vector3(0.4, TOP + 0.74, -0.02),
    new THREE.Vector3(0.33, TOP + 0.64, -0.01),
    new THREE.Vector3(0.07, TOP + 0.5, 0),
    new THREE.Vector3(0, TOP + 0.4, 0),
    new THREE.Vector3(0, TOP + 0.2, 0),
  ], false, 'centripetal');
  const pipe = shadowed(new THREE.Mesh(new THREE.TubeGeometry(pipePath, 160, 0.038, 32), mat.galv));
  gutterGroup.add(pipe);
  for (const t of [0.1, 0.5, 0.9]) {
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.006, 10, 48), mat.galv);
    collar.position.copy(pipePath.getPointAt(t));
    collar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), pipePath.getTangentAt(t));
    gutterGroup.add(collar);
  }
  root.add(gutterGroup);
  const PIPE_END_Y = TOP + 0.2;

  // ---------- rubinetto in ottone con leva ----------
  const tap = new THREE.Group();
  const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.008, 32), mat.brass);
  flange.rotation.x = Math.PI / 2;
  tap.add(flange);
  const bodyT = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.07, 24), mat.brass);
  bodyT.rotation.x = Math.PI / 2;
  bodyT.position.z = 0.035;
  tap.add(bodyT);
  const hex = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.014, 6), mat.brass);
  hex.rotation.x = Math.PI / 2;
  hex.position.z = 0.015;
  tap.add(hex);
  const bend = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.012, 16, 24, Math.PI / 2), mat.brass);
  bend.rotation.y = Math.PI / 2;
  bend.position.set(0, -0.018, 0.07);
  tap.add(bend);
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.015, 0.025, 24), mat.brass);
  nozzle.position.set(0, -0.03, 0.088);
  tap.add(nozzle);
  const lever = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.025, 12), mat.steel);
  stem.position.y = 0.012;
  lever.add(stem);
  const handle = new THREE.Mesh(new RoundedBoxGeometry(0.075, 0.01, 0.016, 2, 0.004), new THREE.MeshPhysicalMaterial({ color: 0xb3261e, roughness: 0.35, clearcoat: 0.8 }));
  handle.position.set(0.02, 0.026, 0);
  lever.add(handle);
  lever.position.set(0, 0.012, 0.04);
  tap.add(lever);
  tap.traverse((m) => { if (m.isMesh) m.castShadow = true; });
  tap.position.set(0, BASE + 0.22, R);
  root.add(tap);
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.009, 1, 16), mat.drop);
  stream.visible = false;
  root.add(stream);

  // ---------- piccolo orto davanti al bidone ----------
  const garden = new THREE.Group();
  const soil = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.05, 48), mat.soil));
  soil.scale.z = 0.55;
  soil.position.y = 0.025;
  garden.add(soil);
  const sprouts = [];
  const sproutLeaf = leafGeo.clone();
  sproutLeaf.scale(1.25, 1.25, 1.25);
  sproutLeaf.translate(0, 0.03, 0);
  for (let i = 0; i < 6; i++) {
    const sp = new THREE.Group();
    const stemC = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.004, 0.035, 0), new THREE.Vector3(-0.003, 0.08, 0.004),
    ]);
    sp.add(new THREE.Mesh(new THREE.TubeGeometry(stemC, 12, 0.0028, 6), mat.sprout));
    for (const side of [-1, 1]) {
      const l = new THREE.Mesh(sproutLeaf, mat.sprout);
      l.position.set(0, 0.075, 0);
      l.rotation.set(-0.5, 0, side * 1.15);
      sp.add(l);
    }
    sp.position.set(-0.17 + i * 0.068, 0.05, (rand(i, 11) - 0.5) * 0.1);
    sp.rotation.y = rand(i, 12) * Math.PI;
    sp.scale.setScalar(0.001);
    sp.traverse((m) => { if (m.isMesh) m.castShadow = true; });
    garden.add(sp);
    sprouts.push(sp);
  }
  garden.position.set(0, 0, R + 0.3);
  root.add(garden);

  // ---------- gocce (dal tubo al filtro, poi nel contenitore) ----------
  const DROPS = 70;
  const dropGeo = new THREE.SphereGeometry(0.0055, 12, 8);
  dropGeo.scale(1, 2.4, 1);
  const drops = new THREE.InstancedMesh(dropGeo, mat.drop, DROPS);
  drops.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  drops.frustumCulled = false;
  const dropT = Float32Array.from({ length: DROPS }, (_, i) => rand(i, 20));
  root.add(drops);

  const post = createPost(renderer, scene, camera, { bloom: 0.18, bloomThreshold: 0.9, ao: true });

  // ---------- stato ----------
  const state = { opacity: 0, x: 0, turn: -0.5, explode: 0, zoom: 0, rain: 0, glass: 0, fill: 0, tap: 0 };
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
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3();
  const camPos = new THREE.Vector3(), camTarget = new THREE.Vector3(), filterPos = new THREE.Vector3();
  const zoomOffset = new THREE.Vector3(0.18, 0.55, 1.0);
  const anchors = {
    gutter: { obj: gutterGroup, local: new THREE.Vector3(0.45, TOP + 1.04, 0) },
    filter: { obj: filter, local: new THREE.Vector3(0.11, 0, 0) },
    container: { obj: container, local: new THREE.Vector3(R + 0.03, H * 0.42, 0) },
    tap: { obj: tap, local: new THREE.Vector3(0.03, -0.02, 0.09) },
  };
  const clock = new THREE.Clock();
  const isMob = isMobile;

  function frame() {
    requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    const time = clock.elapsedTime;
    const k = 1 - Math.pow(0.002, dt);
    for (const key in state) shown[key] += (state[key] - shown[key]) * k;
    const s = shown;

    canvas.style.opacity = s.opacity.toFixed(3);
    if (s.opacity < 0.01) {
      for (const id in labels) labels[id].style.opacity = '0';
      return;
    }

    // vista esplosa: i pezzi si separano in verticale
    const e = s.explode;
    gutterGroup.position.y = e * 0.5;
    filter.position.y = TOP + 0.1 + e * 0.36;
    lid.position.y = TOP + e * 0.16;
    container.position.y = BASE + e * 0.04;
    tap.position.z = R + e * 0.14;
    tap.position.y = BASE + 0.22 + e * 0.04;
    lever.rotation.y = -s.tap * 1.2; // la leva si gira quando si apre il rubinetto

    // contenitore che diventa trasparente per mostrare l'acqua
    const op = 1 - s.glass * 0.75;
    mat.plastic.opacity = op;
    mat.plastic.depthWrite = op > 0.98;
    body.castShadow = op > 0.5;
    plate.material.opacity = op;
    water.visible = s.fill > 0.005;
    const level = Math.max(0.001, s.fill * (H - 0.03));
    water.scale.y = level;
    water.position.y = level / 2 + 0.012;

    // filtro: le foglie tremano un po' quando piove
    leaves.forEach((l, i) => { l.rotation.z = l.userData.base + Math.sin(time * 3 + i) * 0.08 * s.rain; });

    // gocce: dal fondo del tubo cadono nel filtro e proseguono fino all'acqua
    const startY = PIPE_END_Y + gutterGroup.position.y - 0.02;
    const endY = container.position.y + 0.02 + (s.fill > 0.02 ? level : 0);
    drops.visible = s.rain > 0.02;
    for (let i = 0; i < DROPS; i++) {
      dropT[i] = (dropT[i] + dt * (0.55 + rand(i, 21) * 0.35)) % 1;
      const t = dropT[i];
      const spread = (0.012 + t * 0.05) * rand(i, 23);
      const a = rand(i, 22) * Math.PI * 2;
      tmpP.set(Math.cos(a) * spread, startY + (endY - startY) * t * t, Math.sin(a) * spread);
      tmpS.setScalar(i / DROPS < s.rain ? 1 : 0);
      tmpM.compose(tmpP, tmpQ, tmpS);
      drops.setMatrixAt(i, tmpM);
    }
    drops.instanceMatrix.needsUpdate = true;

    // rubinetto aperto: getto d'acqua e piantine che crescono
    stream.visible = s.tap > 0.02;
    const nozzleY = tap.position.y - 0.045;
    stream.scale.set(1, Math.max(0.001, nozzleY * Math.min(1, s.tap * 1.5)), 1);
    stream.position.set(0, nozzleY - stream.scale.y / 2, tap.position.z + 0.088);
    sprouts.forEach((sp, i) => sp.scale.setScalar(THREE.MathUtils.clamp(s.tap * 1.6 - i * 0.1, 0.001, 1)));
    garden.visible = s.tap > 0.01;

    // rotazione legata allo scroll + leggero movimento col mouse
    root.rotation.y = s.turn + Math.sin(time * 0.4) * 0.04 + pointer.x * 0.25 * (1 - s.zoom);

    // camera: inquadratura generale o primo piano sul filtro
    // schermi meno larghi (iPad in orizzontale, 4:3): camera un po' più indietro
    const narrow = isMob() ? 1 : 1 + Math.max(0, 1.5 - camera.aspect) * 0.6;
    const dist = ((isMob() ? 6.6 : 5.0) + e * 1.6) * narrow;
    camTarget.set(0, 1.12 + e * 0.38, 0);
    camPos.set(0, camTarget.y + 0.25 - pointer.y * 0.3, dist);
    if (s.zoom > 0.001) {
      filter.getWorldPosition(filterPos);
      camPos.lerp(tmpP.copy(filterPos).add(zoomOffset), s.zoom);
      filterPos.y -= 0.02;
      camTarget.lerp(filterPos, s.zoom);
    }
    camera.position.copy(camPos);
    camera.lookAt(camTarget);
    // spostamento laterale dell'inquadratura (per lasciare spazio al testo)
    camera.filmOffset = isMob() ? 0 : -s.x * 12 * Math.min(1, camera.aspect / 1.6);
    camera.updateProjectionMatrix();

    post.render(time);

    // etichette HTML agganciate ai pezzi durante la vista esplosa
    const labelAlpha = THREE.MathUtils.clamp(e * 1.4 - 0.4, 0, 1) * (1 - s.zoom) * s.opacity;
    const w = window.innerWidth, h = window.innerHeight;
    for (const id in labels) {
      const a = anchors[id];
      if (!a || labelAlpha < 0.01) { labels[id].style.opacity = '0'; continue; }
      const p = a.obj.localToWorld(a.local.clone()).project(camera);
      labels[id].style.transform = `translate(${(p.x * 0.5 + 0.5) * w}px, ${(-p.y * 0.5 + 0.5) * h}px)`;
      labels[id].style.opacity = labelAlpha.toFixed(3);
    }
  }
  requestAnimationFrame(frame);

  return {
    set(next) { Object.assign(state, next); },
  };
}
