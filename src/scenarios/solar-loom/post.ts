// The Solar Loom v2: 5-stage modest-GPU HDR post-processing pipeline (SolarPost) for Three.js 0.187.0.
// Stages:
//   1. Adaptive MSAA HDR sceneTarget (HalfFloatType with automatic fallback to UnsignedByteType; 4x desktop, 0x high-DPR mobile)
//      Convention: sky dome & star core write alpha = 0.0 (open sky/emitter); solid occluders write alpha = 1.0.
//   2. 1/4-res Real-Occlusion Crepuscular Sunbeams (24-step IGN radial march reading 1 - tScene.a — zero foreground bleed!)
//   3. 4-level Selective Dual-Stage Bloom mip chain (1/2 -> 1/4 -> 1/8 -> 1/16 -> 1/8 -> 1/4 -> 1/2)
//   4. Final Composite (viewport-safe Schwarzschild Kerr lens + occluded shafts + bloom + subtle anamorphic flare + ACES + vignette + IGN dither)
// Zero per-frame allocations; 100% stateless; full GPU resource disposal.
import * as THREE from 'three';
import { IGN_GLSL } from './shaders.ts';
import type { SolarPostAdapter } from './scene.ts';

const BLOOM_LEVELS = 4;

const FULLSCREEN_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

// 1/4-res Real-Occlusion Crepuscular Sunbeams (24-step IGN march sampling 1 - tScene.a).
// Eliminates alpha v1's unoccluded foreground pinwheel and global milky blue wash.
const SHAFT_FRAG = /* glsl */ `
precision highp float;
${IGN_GLSL}

uniform sampler2D tScene;
uniform vec2 uSunUv;
uniform float uSunInFront;
uniform float uAspect;
uniform vec3 uStarColor;
uniform float uStarHeat;
uniform float uCoronaPulse;
uniform float uBuildup;
uniform float uTime;

varying vec2 vUv;

void main() {
  if (uSunInFront <= 0.005) {
    gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
    return;
  }

  vec2 off = (vUv - uSunUv) * vec2(uAspect, 1.0);
  float rDist = length(off);
  // Early-out outside effective shaft radius to save fillrate on modest/mobile GPUs.
  if (rDist > 1.35) {
    gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
    return;
  }

  const int N = 24;
  vec2 delta = (uSunUv - vUv) / float(N) * 0.94;
  vec2 uv = vUv + delta * ign(gl_FragCoord.xy);
  float sum = 0.0;
  float weight = 1.0;
  float total = 0.0;
  for (int i = 0; i < N; i++) {
    vec2 suv = clamp(uv, vec2(0.001), vec2(0.999));
    // Open sky & star write alpha = 0.0; solid track rails, mega-rings, spires & asteroids write alpha = 1.0.
    // Use textureLod(..., 0.0) to avoid gradient-in-loop WebGL/HLSL X3595 warnings.
    float open = 1.0 - clamp(textureLod(tScene, suv, 0.0).a, 0.0, 1.0);
    sum += open * weight;
    total += weight;
    weight *= 0.955;
    uv += delta;
  }

  float rayVis = sum / max(total, 1e-4);
  // Keep foreground opaque silhouettes (asteroids, track rails, rings) cleanly dark rather than washed by rays.
  float selfOpen = 1.0 - clamp(textureLod(tScene, vUv, 0.0).a, 0.0, 1.0);
  float foregroundMask = mix(0.10, 1.0, selfOpen);

  // Subtle organic angular variation + tight radial falloff so outer velvet-black starry void stays crisp!
  float ang = atan(off.y, off.x);
  float organic = 0.84 + 0.16 * sin(ang * 9.0 + uTime * 0.12) * cos(ang * 5.0 - uTime * 0.08);
  float wideFalloff = exp(-rDist * rDist * mix(6.5, 4.2, uStarHeat));
  float tightHalo = exp(-rDist * mix(10.5, 6.2, uStarHeat)) * (0.38 + 0.28 * uStarHeat);

  float pulse = 1.0 + 0.06 * (uCoronaPulse - 0.5) * 2.0;
  float strength = (rayVis * wideFalloff * organic * (0.34 + 0.36 * uStarHeat + 0.22 * uBuildup) + tightHalo * rayVis)
    * foregroundMask * uSunInFront * pulse;

  vec3 col = uStarColor * min(strength, 2.2);
  gl_FragColor = vec4(col, 1.0);
}
`;

const BLOOM_DOWN_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tSource;
uniform vec2 uTexel;
uniform float uPrefilter;
varying vec2 vUv;

vec3 prefilter(vec3 c) {
  c = min(c, vec3(20.0));
  float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
  // Crisp selective threshold: deep space and mid-tone nebula stay dark; rails, rings, arcs & star rim bloom.
  return c * smoothstep(1.05, 2.35, lum);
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
uniform sampler2D tShafts;
uniform sampler2D tBloom;
uniform vec4 uBHScreen; // (uv.x, uv.y, apparentRadiusUv, strength)
uniform vec2 uSunUv;
uniform vec3 uStarColor;
uniform float uSunInFront;
uniform float uFlareStrength;
uniform float uAspect;
uniform float uShaftStrength;
uniform float uBloomStrength;
uniform float uExposure;

varying vec2 vUv;

vec3 acesTonemap(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

void main() {
  vec2 sampleUv = vUv;

  // Conditional viewport-safe Schwarzschild gravitational lensing around G5 Relativistic Black Hole.
  if (uBHScreen.w > 0.001) {
    vec2 diff = (vUv - uBHScreen.xy) * vec2(uAspect, 1.0);
    float dist = length(diff);
    float r = max(uBHScreen.z, 0.015);
    float outerEnv = smoothstep(2.6 * r, 1.05 * r, dist);
    float innerEnv = smoothstep(0.45 * r, 1.05 * r, dist);
    float edgeSafe = smoothstep(0.0, 0.06, vUv.x) * smoothstep(1.0, 0.94, vUv.x)
                   * smoothstep(0.0, 0.06, vUv.y) * smoothstep(1.0, 0.94, vUv.y);
    float deflect = min(0.048, (r * r / max(dist, r * 0.5)) * 0.42) * outerEnv * innerEnv * edgeSafe * uBHScreen.w;
    if (dist > 1e-4 && deflect > 1e-5) {
      vec2 dirUv = (diff / dist) / vec2(uAspect, 1.0);
      sampleUv = clamp(vUv - dirUv * deflect, vec2(0.001), vec2(0.999));
    }
  }

  vec3 col = texture(tScene, sampleUv).rgb;
  col += texture(tShafts, sampleUv).rgb * uShaftStrength;
  col += texture(tBloom, sampleUv).rgb * uBloomStrength;

  // Subtle horizontal anamorphic solar flare in calm/canyon passages (Refs 3 & 6), occluded if star center is blocked.
  if (uSunInFront > 0.01 && uFlareStrength > 0.005) {
    vec2 sunClamped = clamp(uSunUv, vec2(0.002), vec2(0.998));
    float sunOpen = 1.0 - clamp(texture(tScene, sunClamped).a, 0.0, 1.0);
    vec2 fOff = vUv - uSunUv;
    float streak = exp(-abs(fOff.y) * 115.0) * exp(-abs(fOff.x) * 4.2);
    float ghost = exp(-length((vUv - (1.0 - uSunUv)) * vec2(uAspect, 1.0)) * 9.5) * 0.06;
    col += uStarColor * (streak * 0.30 + ghost) * uFlareStrength * uSunInFront * sunOpen;
  }

  // Fitted ACES filmic tonemap preserves pitch-black space, crisp backlit silhouettes & boiling solar granulation.
  col = acesTonemap(col * uExposure);

  // Subtle saturation lift & clean cinematic peripheral vignette.
  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = max(mix(vec3(lum), col, 1.10), 0.0);
  vec2 v = vUv - 0.5;
  col *= 1.0 - 0.30 * smoothstep(0.24, 0.92, dot(v, v) * 2.0);

  // Display gamma + stateless IGN dither eliminating dark-space gradient banding.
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
  private readonly shaftTarget: THREE.WebGLRenderTarget;
  private readonly down: THREE.WebGLRenderTarget[] = [];
  private readonly up: THREE.WebGLRenderTarget[] = [];

  private readonly shaftMat: THREE.ShaderMaterial;
  private readonly downMat: THREE.ShaderMaterial;
  private readonly upMat: THREE.ShaderMaterial;
  private readonly finalMat: THREE.ShaderMaterial;

  private readonly size = new THREE.Vector2();
  private readonly sunPoint = new THREE.Vector3();
  private readonly camFwd = new THREE.Vector3();
  private width = 0;
  private height = 0;
  private isLowPrecisionFallback = false;

  constructor() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.quad = new THREE.Mesh(geometry);
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);

    this.shaftTarget = makeTarget(this.type);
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

    this.shaftMat = pass(SHAFT_FRAG, {
      tScene: { value: null },
      uSunUv: { value: new THREE.Vector2(0.5, 0.5) },
      uSunInFront: { value: 1 },
      uAspect: { value: 1 },
      uStarColor: { value: new THREE.Color(1, 1, 1) },
      uStarHeat: { value: 0 },
      uCoronaPulse: { value: 0 },
      uBuildup: { value: 0 },
      uTime: { value: 0 },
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
      tShafts: { value: this.shaftTarget.texture },
      tBloom: { value: this.up[0]!.texture },
      uBHScreen: { value: new THREE.Vector4(0.5, 0.5, 0, 0) },
      uSunUv: { value: new THREE.Vector2(0.5, 0.5) },
      uStarColor: { value: new THREE.Color(1, 1, 1) },
      uSunInFront: { value: 1 },
      uFlareStrength: { value: 0.4 },
      uAspect: { value: 1 },
      uShaftStrength: { value: 0.44 },
      uBloomStrength: { value: 0.28 },
      uExposure: { value: 1.04 },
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
        this.isLowPrecisionFallback = true;
        for (const rt of [this.shaftTarget, ...this.down, ...this.up]) {
          rt.texture.type = this.type;
        }
        this.finalMat.uniforms.uExposure!.value = 1.18;
        this.finalMat.uniforms.uBloomStrength!.value = 0.22;
      }
      // Adaptive MSAA: 4x on standard-DPR desktop; 0x on high-DPR mobile to keep 60 FPS smooth.
      const samples = renderer.getPixelRatio() <= 1.25 ? 4 : 0;
      this.sceneTarget = makeTarget(this.type, { depthBuffer: true, samples });
    }

    this.sceneTarget.setSize(w, h);
    this.shaftTarget.setSize(Math.max(1, Math.ceil(w / 4)), Math.max(1, Math.ceil(h / 4)));
    for (let i = 0; i < BLOOM_LEVELS; i++) {
      const div = 2 ** (i + 1);
      const bw = Math.max(1, Math.ceil(w / div));
      const bh = Math.max(1, Math.ceil(h / div));
      this.down[i]!.setSize(bw, bh);
      this.up[i]!.setSize(bw, bh);
    }
    this.shaftMat.uniforms.tScene!.value = this.sceneTarget.texture;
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
      flareStrength: number;
      bhScreen: THREE.Vector4;
      time: number;
    },
  ): void {
    this.resize(renderer);
    const previous = renderer.getRenderTarget();

    // Stage 1: Celestial + Main World Pass into adaptive MSAA HDR sceneTarget.
    // Sky dome & star write alpha = 0.0; opaque geometry writes alpha = 1.0 for real shaft occlusion.
    renderer.setRenderTarget(this.sceneTarget);
    renderer.setClearAlpha(0.0);
    renderer.render(scene, camera);

    // Project living star onto screen UV for occluded crepuscular shafts & horizontal anamorphic flare.
    const aspect = this.width / Math.max(1, this.height);
    camera.getWorldDirection(this.camFwd);
    const facing = this.camFwd.dot(frame.starDir);
    this.sunPoint.copy(frame.starDir).multiplyScalar(1000).add(camera.position).project(camera);
    const onScreen =
      facing <= 0
        ? 0
        : THREE.MathUtils.smoothstep(facing, 0.0, 0.30) *
          (1 - THREE.MathUtils.smoothstep(Math.max(Math.abs(this.sunPoint.x), Math.abs(this.sunPoint.y)), 1.05, 1.85));
    const sunUvX = this.sunPoint.x * 0.5 + 0.5;
    const sunUvY = this.sunPoint.y * 0.5 + 0.5;

    // Stage 2: 1/4-res Real-Occlusion Crepuscular Sunbeams (24-step IGN radial march).
    const su = this.shaftMat.uniforms;
    (su.uSunUv!.value as THREE.Vector2).set(sunUvX, sunUvY);
    su.uSunInFront!.value = onScreen;
    su.uAspect!.value = aspect;
    (su.uStarColor!.value as THREE.Color).copy(frame.starColor);
    su.uStarHeat!.value = frame.starHeat;
    su.uCoronaPulse!.value = frame.coronaPulse;
    su.uBuildup!.value = frame.buildup;
    su.uTime!.value = frame.time;
    this.drawPass(renderer, this.shaftMat, this.shaftTarget);

    // Stage 3: 4-Level Selective Dual-Stage Bloom (1/2 -> 1/4 -> 1/8 -> 1/16 -> 1/8 -> 1/4 -> 1/2).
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

    // Stage 4: Final Composite (Conditional Kerr Lens + Occluded Shafts + Bloom + Flare + ACES + Vignette + IGN).
    const fu = this.finalMat.uniforms;
    (fu.uBHScreen!.value as THREE.Vector4).copy(frame.bhScreen);
    (fu.uSunUv!.value as THREE.Vector2).set(sunUvX, sunUvY);
    (fu.uStarColor!.value as THREE.Color).copy(frame.starColor);
    fu.uSunInFront!.value = onScreen;
    fu.uFlareStrength!.value = this.isLowPrecisionFallback ? frame.flareStrength * 0.65 : frame.flareStrength;
    fu.uAspect!.value = aspect;
    this.drawPass(renderer, this.finalMat, previous);
  }

  dispose(): void {
    this.sceneTarget?.dispose();
    this.shaftTarget.dispose();
    for (const rt of this.down) rt.dispose();
    for (const rt of this.up) rt.dispose();
    this.shaftMat.dispose();
    this.downMat.dispose();
    this.upMat.dispose();
    this.finalMat.dispose();
    this.quad.geometry.dispose();
  }
}
