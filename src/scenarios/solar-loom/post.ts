// The Solar Loom: 5-stage custom HDR post-processing pipeline (SolarPost) modeled on Three.js 0.187.0.
// Stages:
//   1. MSAA 4x sceneTarget (HalfFloatType with automatic EXT_color_buffer_float/_half_float fallback to UnsignedByteType)
//   2. 1/4-res Volumetric Corona & Scatter Pass (analytic Henyey-Greenstein g=0.76 + 6-step IGN radial shafts)
//   3. 3-level Dual-Stage Bloom mip chain (1/2 -> 1/4 -> 1/8 -> 1/4 -> 1/2)
//   4. Final Composite (conditional viewport-safe Schwarzschild Kerr lensing + corona + bloom + ACES + IGN dither)
// Zero per-frame object allocations; 100% stateless; full GPU resource disposal.
import * as THREE from 'three';
import { IGN_GLSL } from './shaders.ts';
import type { SolarPostAdapter } from './scene.ts';

const BLOOM_LEVELS = 3;

const FULLSCREEN_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

// 1/4-res Volumetric Corona & Radial Coronal Shafts (analytic HG g=0.76 + 6-step IGN shafts, 0 3D noise calls).
const CORONA_FRAG = /* glsl */ `
precision highp float;
${IGN_GLSL}

uniform mat4 uProjInv;
uniform mat4 uCamWorld;
uniform vec3 uStarDir;
uniform vec3 uStarColor;
uniform float uStarHeat;
uniform float uCoronaPulse;
uniform float uBuildup;
uniform float uTime;
uniform vec2 uSunUv;
uniform float uSunInFront;
uniform float uAspect;

varying vec2 vUv;

const float PI = 3.14159265;

vec3 worldDir(vec2 uv) {
  vec4 v = uProjInv * vec4(uv * 2.0 - 1.0, 1.0, 1.0);
  return normalize((uCamWorld * vec4(v.xyz / v.w, 0.0)).xyz);
}

float henyeyGreenstein(float cosTheta, float g) {
  float g2 = g * g;
  return (1.0 - g2) / (4.0 * PI * pow(max(1.0 + g2 - 2.0 * g * cosTheta, 0.0004), 1.5));
}

void main() {
  vec3 dir = worldDir(vUv);
  float cosA = clamp(dot(dir, normalize(uStarDir)), -1.0, 1.0);

  // Broad + tight dual-lobe analytic Henyey-Greenstein forward scattering around the star.
  float hgTight = henyeyGreenstein(cosA, 0.76) * 0.14;
  float hgWide = henyeyGreenstein(cosA, 0.42) * 0.12;
  float pulse = 1.0 + 0.06 * (uCoronaPulse - 0.5) * 2.0;
  float scatter = (hgTight + hgWide) * pulse * (0.75 + 0.65 * uStarHeat + 0.35 * uBuildup);

  // 6-step polar/radial coronal shafts jittered with stateless IGN (no 3D noise in loop).
  float shafts = 0.0;
  if (uSunInFront > 0.01) {
    vec2 off = (vUv - uSunUv) * vec2(uAspect, 1.0);
    float rDist = length(off);
    float ang = atan(off.y, off.x);
    float jitter = ign(gl_FragCoord.xy);
    float acc = 0.0;
    for (int i = 0; i < 6; i++) {
      float f = (float(i) + jitter) / 6.0;
      float sampleR = rDist * mix(0.25, 1.0, f);
      float rayPattern = 0.55 + 0.45 * sin(ang * 14.0 + uTime * 0.22 + sampleR * 5.0)
        * cos(ang * 7.0 - uTime * 0.15 - sampleR * 3.0);
      float falloff = exp(-sampleR * mix(3.4, 2.2, uStarHeat));
      acc += rayPattern * falloff;
    }
    shafts = (acc / 6.0) * uSunInFront * (0.38 + 0.45 * uStarHeat + 0.35 * uBuildup);
  }

  vec3 col = uStarColor * (scatter + shafts);
  gl_FragColor = vec4(min(col, vec3(6.0)), 1.0);
}
`;

const BLOOM_DOWN_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tSource;
uniform vec2 uTexel;
uniform float uPrefilter;
varying vec2 vUv;

vec3 prefilter(vec3 c) {
  c = min(c, vec3(24.0));
  float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
  return c * smoothstep(0.92, 2.1, lum);
}

void main() {
  vec3 a = texture(tSource, vUv + uTexel * vec2(-1.0, -1.0)).rgb;
  vec3 b = texture(tSource, vUv + uTexel * vec2(1.0, -1.0)).rgb;
  vec3 c = texture(tSource, vUv + uTexel * vec2(-1.0, 1.0)).rgb;
  vec3 d = texture(tSource, vUv + uTexel * vec2(1.0, 1.0)).rgb;
  vec3 e = texture(tSource, vUv).rgb;
  if (uPrefilter > 0.5) {
    a = prefilter(a);
    b = prefilter(b);
    c = prefilter(c);
    d = prefilter(d);
    e = prefilter(e);
  }
  gl_FragColor = vec4((a + b + c + d) * 0.125 + e * 0.5, 1.0);
}
`;

const BLOOM_UP_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tSource;
uniform sampler2D tBase;
uniform vec2 uTexel;
varying vec2 vUv;

void main() {
  vec3 s = texture(tSource, vUv).rgb * 4.0;
  s += (texture(tSource, vUv + vec2(uTexel.x, 0.0)).rgb + texture(tSource, vUv - vec2(uTexel.x, 0.0)).rgb
      + texture(tSource, vUv + vec2(0.0, uTexel.y)).rgb + texture(tSource, vUv - vec2(0.0, uTexel.y)).rgb) * 2.0;
  s += texture(tSource, vUv + uTexel).rgb + texture(tSource, vUv - uTexel).rgb
     + texture(tSource, vUv + vec2(uTexel.x, -uTexel.y)).rgb + texture(tSource, vUv + vec2(-uTexel.x, uTexel.y)).rgb;
  gl_FragColor = vec4(texture(tBase, vUv).rgb + s / 16.0, 1.0);
}
`;

const FINAL_FRAG = /* glsl */ `
precision highp float;
${IGN_GLSL}

uniform sampler2D tScene;
uniform sampler2D tCorona;
uniform sampler2D tBloom;
uniform vec4 uBHScreen; // (uv.x, uv.y, apparentRadiusUv, strength)
uniform float uAspect;
uniform float uCoronaStrength;
uniform float uBloomStrength;
uniform float uExposure;

varying vec2 vUv;

vec3 acesTonemap(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

void main() {
  vec2 sampleUv = vUv;

  // Conditional viewport-safe Schwarzschild gravitational lensing around G5 Kerr Black Hole.
  if (uBHScreen.w > 0.001) {
    vec2 diff = (vUv - uBHScreen.xy) * vec2(uAspect, 1.0);
    float dist = length(diff);
    float r = max(uBHScreen.z, 0.015);
    float outerEnv = smoothstep(2.5 * r, 1.05 * r, dist);
    float innerEnv = smoothstep(0.45 * r, 1.05 * r, dist);
    float edgeSafe = smoothstep(0.0, 0.06, vUv.x) * smoothstep(1.0, 0.94, vUv.x)
                   * smoothstep(0.0, 0.06, vUv.y) * smoothstep(1.0, 0.94, vUv.y);
    float deflect = min(0.045, (r * r / max(dist, r * 0.5)) * 0.38) * outerEnv * innerEnv * edgeSafe * uBHScreen.w;
    if (dist > 1e-4 && deflect > 1e-5) {
      vec2 dirUv = (diff / dist) / vec2(uAspect, 1.0);
      sampleUv = clamp(vUv - dirUv * deflect, vec2(0.001), vec2(0.999));
    }
  }

  vec3 col = texture(tScene, sampleUv).rgb;
  col += texture(tCorona, sampleUv).rgb * uCoronaStrength;
  col += texture(tBloom, sampleUv).rgb * uBloomStrength;

  // Fitted ACES filmic tonemapping preserves dark titanium silhouettes & rich solar color.
  col = acesTonemap(col * uExposure);

  // Subtle saturation lift & gentle peripheral vignette.
  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = max(mix(vec3(lum), col, 1.08), 0.0);
  vec2 v = vUv - 0.5;
  col *= 1.0 - 0.24 * smoothstep(0.24, 0.92, dot(v, v) * 2.0);

  // Display gamma + stateless IGN dither eliminating dark-space banding.
  col = pow(col, vec3(1.0 / 2.2));
  col += (ign(gl_FragCoord.xy) - 0.5) / 255.0;
  gl_FragColor = vec4(col, 1.0);
}
`;

function makeTarget(type: THREE.TextureDataType, opts: THREE.RenderTargetOptions = {}): THREE.WebGLRenderTarget {
  return new THREE.WebGLRenderTarget(1, 1, {
    type,
    format: THREE.RGBAFormat,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: false,
    generateMipmaps: false,
    ...opts,
  });
}

export class SolarPost implements SolarPostAdapter {
  private readonly quad: THREE.Mesh;
  private readonly quadScene = new THREE.Scene();
  private readonly quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  private type: THREE.TextureDataType = THREE.HalfFloatType;
  private sceneTarget: THREE.WebGLRenderTarget | null = null;
  private readonly coronaTarget: THREE.WebGLRenderTarget;
  private readonly down: THREE.WebGLRenderTarget[] = [];
  private readonly up: THREE.WebGLRenderTarget[] = [];

  private readonly coronaMat: THREE.ShaderMaterial;
  private readonly downMat: THREE.ShaderMaterial;
  private readonly upMat: THREE.ShaderMaterial;
  private readonly finalMat: THREE.ShaderMaterial;

  private readonly size = new THREE.Vector2();
  private readonly sunPoint = new THREE.Vector3();
  private readonly camFwd = new THREE.Vector3();
  private width = 0;
  private height = 0;

  constructor() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.quad = new THREE.Mesh(geometry);
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);

    this.coronaTarget = makeTarget(this.type);
    for (let i = 0; i < BLOOM_LEVELS; i++) {
      this.down.push(makeTarget(this.type));
      this.up.push(makeTarget(this.type));
    }

    const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) =>
      new THREE.ShaderMaterial({
        vertexShader: FULLSCREEN_VERT,
        fragmentShader,
        uniforms,
        depthTest: false,
        depthWrite: false,
      });

    this.coronaMat = pass(CORONA_FRAG, {
      uProjInv: { value: new THREE.Matrix4() },
      uCamWorld: { value: new THREE.Matrix4() },
      uStarDir: { value: new THREE.Vector3(0, 0, -1) },
      uStarColor: { value: new THREE.Color(1, 1, 1) },
      uStarHeat: { value: 0 },
      uCoronaPulse: { value: 0 },
      uBuildup: { value: 0 },
      uTime: { value: 0 },
      uSunUv: { value: new THREE.Vector2(0.5, 0.5) },
      uSunInFront: { value: 1 },
      uAspect: { value: 1 },
    });

    this.downMat = pass(BLOOM_DOWN_FRAG, {
      tSource: { value: null },
      uTexel: { value: new THREE.Vector2() },
      uPrefilter: { value: 0 },
    });

    this.upMat = pass(BLOOM_UP_FRAG, {
      tSource: { value: null },
      tBase: { value: null },
      uTexel: { value: new THREE.Vector2() },
    });

    this.finalMat = pass(FINAL_FRAG, {
      tScene: { value: null },
      tCorona: { value: this.coronaTarget.texture },
      tBloom: { value: this.up[0]!.texture },
      uBHScreen: { value: new THREE.Vector4(0.5, 0.5, 0, 0) },
      uAspect: { value: 1 },
      uCoronaStrength: { value: 0.72 },
      uBloomStrength: { value: 0.24 },
      uExposure: { value: 1.05 },
    });
  }

  private resize(renderer: THREE.WebGLRenderer): void {
    renderer.getDrawingBufferSize(this.size);
    const w = Math.max(1, Math.floor(this.size.x));
    const h = Math.max(1, Math.floor(this.size.y));
    if (w === this.width && h === this.height && this.sceneTarget) return;
    this.width = w;
    this.height = h;

    if (!this.sceneTarget) {
      // Automatic WebGL 2 HDR buffer fallback when EXT_color_buffer_float/_half_float is absent.
      const ext = renderer.extensions;
      if (!ext.has('EXT_color_buffer_float') && !ext.has('EXT_color_buffer_half_float')) {
        this.type = THREE.UnsignedByteType;
        for (const rt of [this.coronaTarget, ...this.down, ...this.up]) {
          rt.texture.type = this.type;
        }
      }
      this.sceneTarget = makeTarget(this.type, { depthBuffer: true, samples: 4 });
    }

    this.sceneTarget.setSize(w, h);
    this.coronaTarget.setSize(Math.max(1, Math.ceil(w / 4)), Math.max(1, Math.ceil(h / 4)));
    for (let i = 0; i < BLOOM_LEVELS; i++) {
      const div = 2 ** (i + 1);
      const bw = Math.max(1, Math.ceil(w / div));
      const bh = Math.max(1, Math.ceil(h / div));
      this.down[i]!.setSize(bw, bh);
      this.up[i]!.setSize(bw, bh);
    }
    this.finalMat.uniforms.tScene!.value = this.sceneTarget.texture;
  }

  private drawPass(
    renderer: THREE.WebGLRenderer,
    material: THREE.ShaderMaterial,
    out: THREE.WebGLRenderTarget | null,
  ): void {
    this.quad.material = material;
    renderer.setRenderTarget(out);
    renderer.render(this.quadScene, this.quadCamera);
  }

  render(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    frame: {
      starDir: THREE.Vector3;
      starColor: THREE.Color;
      starHeat: number;
      coronaPulse: number;
      buildup: number;
      bhScreen: THREE.Vector4;
      time: number;
    },
  ): void {
    this.resize(renderer);
    const previous = renderer.getRenderTarget();

    // Stage 1: Celestial + Main World Pass into MSAA 4x HDR target.
    renderer.setRenderTarget(this.sceneTarget);
    renderer.render(scene, camera);

    // Stage 2: 1/4-res Volumetric Corona & Radial Shafts.
    const aspect = this.width / Math.max(1, this.height);
    camera.getWorldDirection(this.camFwd);
    const facing = this.camFwd.dot(frame.starDir);
    this.sunPoint.copy(frame.starDir).multiplyScalar(1000).add(camera.position).project(camera);
    const onScreen =
      facing <= 0
        ? 0
        : THREE.MathUtils.smoothstep(facing, 0.0, 0.35) *
          (1 - THREE.MathUtils.smoothstep(Math.max(Math.abs(this.sunPoint.x), Math.abs(this.sunPoint.y)), 1.0, 1.8));

    const cu = this.coronaMat.uniforms;
    (cu.uProjInv!.value as THREE.Matrix4).copy(camera.projectionMatrixInverse);
    (cu.uCamWorld!.value as THREE.Matrix4).copy(camera.matrixWorld);
    (cu.uStarDir!.value as THREE.Vector3).copy(frame.starDir);
    (cu.uStarColor!.value as THREE.Color).copy(frame.starColor);
    cu.uStarHeat!.value = frame.starHeat;
    cu.uCoronaPulse!.value = frame.coronaPulse;
    cu.uBuildup!.value = frame.buildup;
    cu.uTime!.value = frame.time;
    (cu.uSunUv!.value as THREE.Vector2).set(this.sunPoint.x * 0.5 + 0.5, this.sunPoint.y * 0.5 + 0.5);
    cu.uSunInFront!.value = onScreen;
    cu.uAspect!.value = aspect;
    this.drawPass(renderer, this.coronaMat, this.coronaTarget);

    // Stage 3: 3-Level Dual-Stage Bloom (1/2 -> 1/4 -> 1/8 -> 1/4 -> 1/2).
    const du = this.downMat.uniforms;
    const uu = this.upMat.uniforms;
    let src: THREE.WebGLRenderTarget = this.sceneTarget!;
    for (let i = 0; i < BLOOM_LEVELS; i++) {
      du.tSource!.value = src.texture;
      (du.uTexel!.value as THREE.Vector2).set(1 / Math.max(1, src.width), 1 / Math.max(1, src.height));
      du.uPrefilter!.value = i === 0 ? 1 : 0;
      this.drawPass(renderer, this.downMat, this.down[i]!);
      src = this.down[i]!;
    }
    let acc = this.down[BLOOM_LEVELS - 1]!;
    for (let i = BLOOM_LEVELS - 2; i >= 0; i--) {
      uu.tSource!.value = acc.texture;
      uu.tBase!.value = this.down[i]!.texture;
      (uu.uTexel!.value as THREE.Vector2).set(1 / Math.max(1, acc.width), 1 / Math.max(1, acc.height));
      this.drawPass(renderer, this.upMat, this.up[i]!);
      acc = this.up[i]!;
    }

    // Stage 4: Final Composite (Conditional Kerr Lens + Corona + Bloom + ACES + IGN Dither).
    const fu = this.finalMat.uniforms;
    (fu.uBHScreen!.value as THREE.Vector4).copy(frame.bhScreen);
    fu.uAspect!.value = aspect;
    this.drawPass(renderer, this.finalMat, previous);
  }

  dispose(): void {
    this.sceneTarget?.dispose();
    this.coronaTarget.dispose();
    for (const rt of this.down) rt.dispose();
    for (const rt of this.up) rt.dispose();
    this.coronaMat.dispose();
    this.downMat.dispose();
    this.upMat.dispose();
    this.finalMat.dispose();
    this.quad.geometry.dispose();
  }
}
