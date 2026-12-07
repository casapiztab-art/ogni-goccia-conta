// Effetti "da cinema" condivisi dalle scene 3D: occlusione ambientale (ombre nei punti
// di contatto), bagliore, vignetta e grana della pellicola.
// Sul telefono si usano solo gli effetti leggeri.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

// layout "a colonna" (telefono, iPad in verticale): la scena 3D sta sopra e il testo ci scorre davanti.
// Deve combaciare con la media query in css/style.css.
export const isMobile = () => window.innerWidth <= 820 || (window.innerWidth <= 1100 && window.innerHeight > window.innerWidth * 1.1);
// telefoni e tablet (touch): niente effetti pesanti, meno dettagli
export const isLowPower = () => isMobile() || window.matchMedia('(pointer: coarse)').matches;

const FilmShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uGrain: { value: 0.03 },
    uVignette: { value: 0.35 },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform float uTime, uGrain, uVignette;
    varying vec2 vUv;
    float rnd(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + uTime) * 43758.5453); }
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      vec2 d = vUv - 0.5;
      c.rgb *= 1.0 - dot(d, d) * uVignette * 2.2;
      c.rgb += (rnd(vUv * 1000.0) - 0.5) * uGrain;
      gl_FragColor = c;
    }`,
};

export function createPost(renderer, scene, camera, opts = {}) {
  const { bloom = 0.3, bloomThreshold = 0.85, ao = true } = opts;
  const mobile = isLowPower();
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));

  let gtao = null;
  if (ao && !mobile) {
    gtao = new GTAOPass(scene, camera, window.innerWidth, window.innerHeight);
    gtao.output = GTAOPass.OUTPUT.Default;
    gtao.blendIntensity = 0.9;
    gtao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.5, thickness: 1, scale: 1 });
    composer.addPass(gtao);
  }
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), bloom, 0.6, bloomThreshold);
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());
  const film = new ShaderPass(FilmShader);
  if (mobile) film.uniforms.uGrain.value = 0.03;
  composer.addPass(film);

  return {
    composer,
    bloomPass,
    gtao,
    setSize(w, h) {
      composer.setPixelRatio(renderer.getPixelRatio());
      composer.setSize(w, h);
    },
    render(time) {
      film.uniforms.uTime.value = time % 10;
      composer.render();
    },
  };
}
