import { HalfFloatType, Vector2, WebGLRenderTarget, type Camera, type Scene, type WebGLRenderer } from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

/* Distorsi lensa antargalaksi: ruang terpuntir ke arah pusat dan warnanya terurai. */
const WARP = {
  uniforms: { tDiffuse: { value: null }, uWarp: { value: 0 }, uTime: { value: 0 }, uAspect: { value: 1 } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uWarp, uTime, uAspect;
    varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec3 col;
      if (uWarp < .004) {
        col = texture2D(tDiffuse, vUv).rgb;
      } else {
        vec2 p = (vUv - .5) * vec2(uAspect, 1.);
        float r = length(p);
        float ringAt = .1 + uWarp * .36;
        float lens = exp(-pow((r - ringAt) * 6.5, 2.)) * uWarp;
        float twist = uWarp * uWarp * 1.5 * exp(-r * 2.6);
        float cs = cos(twist), sn = sin(twist);
        p = mat2(cs, -sn, sn, cs) * p;
        p *= 1. - lens * .5;
        float jitter = hash(gl_FragCoord.xy + fract(uTime));
        vec3 sum = vec3(0.), weight = vec3(0.);
        for (int i = 0; i < 12; i++) {
          float f = (float(i) + jitter) / 12.;
          vec2 q = p * (1. - f * uWarp * .3);
          vec3 w = clamp(1.5 - abs(f * 3. - vec3(.5, 1.5, 2.5)), 0., 1.);
          sum += texture2D(tDiffuse, clamp(q / vec2(uAspect, 1.) + .5, .001, .999)).rgb * w;
          weight += w;
        }
        col = sum / weight;
        col *= 1. + lens * 1.3;
      }
      vec2 c = vUv - .5;
      col *= 1. - dot(c, c) * .55;
      gl_FragColor = vec4(col, 1.);
    }
  `,
};

/* Butiran halus setelah tone mapping menghapus garis gradasi pada langit gelap. */
const GRAIN = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 } },
  vertexShader: WARP.vertexShader,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      c += (hash(gl_FragCoord.xy + fract(uTime) * 61.) - .5) * .014;
      gl_FragColor = vec4(c, 1.);
    }
  `,
};

export function createPost(renderer: WebGLRenderer, scene: Scene, camera: Camera, samples: number) {
  const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples });
  const composer = new EffectComposer(renderer, target);
  const bloom = new UnrealBloomPass(new Vector2(256, 256), 0.32, 0.55, 0.9);
  const warp = new ShaderPass(WARP);
  const grain = new ShaderPass(GRAIN);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(bloom);
  composer.addPass(warp);
  composer.addPass(new OutputPass());
  composer.addPass(grain);

  return {
    setSize(w: number, h: number, ratio: number) {
      composer.setPixelRatio(ratio);
      composer.setSize(w, h);
      warp.uniforms.uAspect.value = w / h;
    },
    setBloom(on: boolean) {
      bloom.enabled = on;
    },
    render(strength: number, time: number) {
      warp.uniforms.uWarp.value = strength;
      warp.uniforms.uTime.value = time;
      grain.uniforms.uTime.value = time;
      composer.render();
    },
    dispose() {
      composer.dispose();
      bloom.dispose();
      warp.dispose();
      grain.dispose();
      target.dispose();
    },
  };
}
