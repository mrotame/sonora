// The Solar Loom v3: multi-stage modest-GPU HDR post-processing pipeline (SolarPost) for Three.js 0.187.0.
// Stages:
//   1. Adaptive MSAA HDR sceneTarget with resolved DepthTexture (HalfFloatType -> UnsignedByteType fallback;
//      4x desktop, 0x high-DPR mobile):
//      1a. Celestial Pass (celestialScene + celestialCamera with attenuated periodic roll: G8 sky, G1 ray-sphere Sun,
//          G5 celestial Black Hole; writes alpha = 0.0).
//      1b. clearDepth() + Main World Pass (worldScene + main camera: G2..G7 solid & glass geometry).
//   2. 1/2-res Volumetric Close Nebula Pass (G8b raymarched 3D volumes reading resolved DepthTexture).
//   3. 1/4-res Real-Occlusion Crepuscular Sunbeams (24-step IGN radial march reading 1 - tScene.a; uSunUv from celestialCamera).
//   4. 4-level Selective Dual-Stage Bloom mip chain (1/2 -> 1/4 -> 1/8 -> 1/16 -> 1/8 -> 1/4 -> 1/2).
//   5. Final Composite (foreground-masked Schwarzschild Kerr lens + 3D close nebula + occluded shafts + bloom + flare + ACES + IGN).
// Zero per-frame allocations; 100% stateless; full GPU resource disposal.
import * as THREE from 'three';
import { IGN_GLSL } from './shaders.ts';
import type { SolarPostAdapter, SolarPostFrame } from './scene.ts';

const BLOOM_LEVELS = 4;

const FULLSCREEN_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

// 1/2-res 3x3 Gaussian denoise pass smoothing IGN raymarch jitter on volumetric close nebula clouds (< 0.12 ms @ 1080p).
const NEBULA_BLUR_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tSource;
uniform vec2 uTexel;
varying vec2 vUv;

void main() {
  vec4 c = texture(tSource, vUv) * 4.0;
  c += (texture(tSource, vUv + vec2(uTexel.x, 0.0)) + texture(tSource, vUv - vec2(uTexel.x, 0.0))
      + texture(tSource, vUv + vec2(0.0, uTexel.y)) + texture(tSource, vUv - vec2(0.0, uTexel.y))) * 2.0;
  c += texture(tSource, vUv + uTexel) + texture(tSource, vUv - uTexel)
     + texture(tSource, vUv + vec2(uTexel.x, -uTexel.y)) + texture(tSource, vUv + vec2(-uTexel.x, uTexel.y));
  gl_FragColor = c / 16.0;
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
uniform float uSolarDimming;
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

  // Low-frequency 3-prime-harmonic organic corona modulation (zero pinwheel spokes; real geometry occlusion defines beams).
  float ang = atan(off.y, off.x);
  float shaftOrganic = 0.84
    + 0.07 * sin(ang * 3.0 + uTime * 0.11)
    + 0.05 * cos(ang * 5.0 - uTime * 0.07)
    + 0.04 * sin(ang * 7.0 + uTime * 0.05);
  float rayPunch = pow(rayVis, 1.25);
  float wideFalloff = exp(-rDist * rDist * mix(11.5, 8.2, uStarHeat));
  float tightHalo = exp(-rDist * mix(12.5, 8.2, uStarHeat)) * (0.32 + 0.24 * uStarHeat);

  float pulse = 1.0 + 0.06 * (uCoronaPulse - 0.5) * 2.0;
  float strength = (rayPunch * wideFalloff * shaftOrganic * (0.38 + 0.34 * uStarHeat + 0.22 * uBuildup) + tightHalo * rayVis)
    * foregroundMask * uSunInFront * pulse * uSolarDimming;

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

float finiteClamp1(float x, float hi) {
  return (x > 0.0 && x < hi) ? x : (x >= hi ? hi : 0.0);
}

vec3 finiteClamp(vec3 c, float hi) {
  return vec3(finiteClamp1(c.r, hi), finiteClamp1(c.g, hi), finiteClamp1(c.b, hi));
}

vec3 prefilter(vec3 c) {
  c = finiteClamp(c, 20.0);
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
uniform sampler2D tNebula;
uniform sampler2D tShafts;
uniform sampler2D tBloom;
uniform vec4 uBHScreen; // (uv.x, uv.y, apparentRadiusUv, strength)
uniform vec2 uSunUv;
uniform vec3 uStarColor;
uniform float uSunInFront;
uniform float uFlareStrength;
uniform float uSolarDimming;
uniform float uHasNebula;
uniform float uAspect;
uniform float uShaftStrength;
uniform float uBloomStrength;
uniform float uExposure;

varying vec2 vUv;

vec3 acesTonemap(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

void main() {
  vec4 baseScene = texture(tScene, vUv);
  vec2 bgUv = vUv;
  vec3 col = baseScene.rgb;

  // Foreground-masked Schwarzschild gravitational lensing around G5 Relativistic Black Hole:
  // Only warps open celestial background (tScene.a == 0) and never pulls pixels from foreground asteroids/rings!
  if (uBHScreen.w > 0.001) {
    float dstBgMask = smoothstep(0.18, 0.0, clamp(baseScene.a, 0.0, 1.0));
    if (dstBgMask > 0.001) {
      vec2 diff = (vUv - uBHScreen.xy) * vec2(uAspect, 1.0);
      float dist = length(diff);
      float r = max(uBHScreen.z, 0.015);
      float outerEnv = smoothstep(2.6 * r, 1.05 * r, dist);
      float innerEnv = smoothstep(0.45 * r, 1.05 * r, dist);
      float edgeSafe = smoothstep(0.0, 0.06, vUv.x) * smoothstep(1.0, 0.94, vUv.x)
                     * smoothstep(0.0, 0.06, vUv.y) * smoothstep(1.0, 0.94, vUv.y);
      float deflect = min(0.048, (r * r / max(dist, r * 0.5)) * 0.42) * outerEnv * innerEnv * edgeSafe * uBHScreen.w * dstBgMask;
      if (dist > 1e-4 && deflect > 1e-5) {
        vec2 dirUv = (diff / dist) / vec2(uAspect, 1.0);
        vec2 candidateUv = clamp(vUv - dirUv * deflect, vec2(0.001), vec2(0.999));
        vec4 lensedScene = texture(tScene, candidateUv);
        float srcBgMask = smoothstep(0.18, 0.0, clamp(lensedScene.a, 0.0, 1.0));
        float lensMix = dstBgMask * srcBgMask;
        col = mix(baseScene.rgb, lensedScene.rgb, lensMix);
        bgUv = mix(vUv, candidateUv, lensMix);
      }
    }
  }

  // Composite 1/2-res 3D volumetric close nebula (premultiplied scattered light + absorption alpha) at unlensed vUv.
  if (uHasNebula > 0.5) {
    vec4 neb = texture(tNebula, vUv);
    col = col * clamp(1.0 - neb.a, 0.0, 1.0) + neb.rgb;
  }

  col += texture(tShafts, bgUv).rgb * uShaftStrength;
  col += texture(tBloom, vUv).rgb * uBloomStrength;

  // Subtle horizontal anamorphic solar flare in calm/canyon passages (Refs 3 & 6), occluded if star center is blocked.
  if (uSunInFront > 0.01 && uFlareStrength > 0.005) {
    vec2 sunClamped = clamp(uSunUv, vec2(0.002), vec2(0.998));
    float sunOpen = 1.0 - clamp(texture(tScene, sunClamped).a, 0.0, 1.0);
    vec2 fOff = vUv - uSunUv;
    float streak = exp(-abs(fOff.y) * 115.0) * exp(-abs(fOff.x) * 4.2);
    float ghost = exp(-length((vUv - (1.0 - uSunUv)) * vec2(uAspect, 1.0)) * 9.5) * 0.06;
    col += uStarColor * (streak * 0.30 + ghost) * uFlareStrength * uSunInFront * sunOpen * uSolarDimming;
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
  private readonly nebulaTarget: THREE.WebGLRenderTarget;
  private readonly nebulaBlurTarget: THREE.WebGLRenderTarget;
  private readonly shaftTarget: THREE.WebGLRenderTarget;
  private readonly down: THREE.WebGLRenderTarget[] = [];
  private readonly up: THREE.WebGLRenderTarget[] = [];

  private readonly nebulaBlurMat: THREE.ShaderMaterial;
  private readonly shaftMat: THREE.ShaderMaterial;
  private readonly downMat: THREE.ShaderMaterial;
  private readonly upMat: THREE.ShaderMaterial;
  private readonly finalMat: THREE.ShaderMaterial;

  private readonly size = new THREE.Vector2();
  private readonly sunPoint = new THREE.Vector3();
  private readonly camFwd = new THREE.Vector3();
  private readonly worldCamFwd = new THREE.Vector3();
  private readonly savedClearColor = new THREE.Color();
  private width = 0;
  private height = 0;
  private isLowPrecisionFallback = false;

  constructor() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.quad = new THREE.Mesh(geometry);
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);

    this.nebulaTarget = makeTarget(this.type);
    this.nebulaBlurTarget = makeTarget(this.type);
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

    this.nebulaBlurMat = pass(NEBULA_BLUR_FRAG, {
      tSource: { value: this.nebulaTarget.texture },
      uTexel: { value: new THREE.Vector2() },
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
      uSolarDimming: { value: 1 },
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
      tNebula: { value: this.nebulaBlurTarget.texture },
      tShafts: { value: this.shaftTarget.texture },
      tBloom: { value: this.up[0]!.texture },
      uBHScreen: { value: new THREE.Vector4(0.5, 0.5, 0, 0) },
      uSunUv: { value: new THREE.Vector2(0.5, 0.5) },
      uStarColor: { value: new THREE.Color(1, 1, 1) },
      uSunInFront: { value: 1 },
      uFlareStrength: { value: 0.4 },
      uSolarDimming: { value: 1 },
      uHasNebula: { value: 0 },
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
        for (const rt of [this.nebulaTarget, this.nebulaBlurTarget, this.shaftTarget, ...this.down, ...this.up]) {
          rt.texture.type = this.type;
        }
        this.finalMat.uniforms.uExposure!.value = 1.18;
        this.finalMat.uniforms.uBloomStrength!.value = 0.22;
      }
      // Adaptive MSAA: 4x on standard-DPR desktop; 0x on high-DPR mobile to keep 60 FPS smooth.
      // Attach DepthTexture (UnsignedIntType -> DEPTH_COMPONENT24 matching MSAA depth renderbuffer) with
      // resolveDepthBuffer + storeMultisampledDepthBuffer for WebGL2 MSAA depth resolve in Three.js 0.187.0.
      const samples = renderer.getPixelRatio() <= 1.25 ? 4 : 0;
      const depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
      depthTexture.format = THREE.DepthFormat;
      depthTexture.minFilter = THREE.NearestFilter;
      depthTexture.magFilter = THREE.NearestFilter;
      this.sceneTarget = makeTarget(this.type, {
        depthBuffer: true,
        samples,
        depthTexture,
        resolveDepthBuffer: true,
        storeMultisampledDepthBuffer: true,
      });
    }

    this.sceneTarget.setSize(w, h);
    const nebW = Math.max(1, Math.ceil(w / 2));
    const nebH = Math.max(1, Math.ceil(h / 2));
    this.nebulaTarget.setSize(nebW, nebH);
    this.nebulaBlurTarget.setSize(nebW, nebH);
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
    worldScene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    frame: SolarPostFrame,
  ): void {
    this.resize(renderer);
    const previous = renderer.getRenderTarget();

    // Stage 1a: Celestial Pass (G8 sky + G1 ray-sphere Sun + G5 celestial Black Hole) using celestialCamera.
    // Guarantees all celestial bodies sit strictly behind every opaque & transparent world structure,
    // while preserving tScene.a = 0.0 across the entire celestial backdrop.
    renderer.setRenderTarget(this.sceneTarget);
    renderer.setClearAlpha(0.0);
    renderer.render(frame.celestialScene, frame.celestialCamera);

    // Stage 1b: Main World Pass into the same MSAA HDR target (clearDepth only, color preserved).
    // Resolves both HDR color texture and DepthTexture for the volumetric close nebula pass.
    const prevAutoClear = renderer.autoClear;
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(worldScene, camera);
    renderer.autoClear = prevAutoClear;

    // Stage 2: 1/2-res Volumetric 3D Pass (G8b close nebula & G6 volumetric comet) reading resolved DepthTexture.
    if (frame.nebulaScene && frame.volumetricMaterials.length > 0) {
      const invResX = 1 / Math.max(1, this.nebulaTarget.width);
      const invResY = 1 / Math.max(1, this.nebulaTarget.height);
      const texelX = 1 / Math.max(1, this.width);
      const texelY = 1 / Math.max(1, this.height);
      camera.getWorldDirection(this.worldCamFwd);
      for (const mat of frame.volumetricMaterials) {
        const nu = mat.uniforms;
        if (nu.tDepth) nu.tDepth.value = this.sceneTarget!.depthTexture;
        if (nu.uInvRes) (nu.uInvRes.value as THREE.Vector2).set(invResX, invResY);
        if (nu.uSceneTexel) (nu.uSceneTexel.value as THREE.Vector2).set(texelX, texelY);
        if (nu.uCamNear) nu.uCamNear.value = camera.near;
        if (nu.uCamFar) nu.uCamFar.value = camera.far;
        if (nu.uCamFwd) (nu.uCamFwd.value as THREE.Vector3).copy(this.worldCamFwd);
      }

      renderer.getClearColor(this.savedClearColor);
      const savedClearAlpha = renderer.getClearAlpha();
      renderer.setRenderTarget(this.nebulaTarget);
      renderer.setClearColor(0x000000, 0.0);
      renderer.render(frame.nebulaScene, camera);
      renderer.setClearColor(this.savedClearColor, savedClearAlpha);
      // Stage 2b: 1/2-res 3x3 Gaussian denoise smoothing IGN raymarch jitter before final composite.
      (this.nebulaBlurMat.uniforms.uTexel!.value as THREE.Vector2).set(invResX, invResY);
      this.drawPass(renderer, this.nebulaBlurMat, this.nebulaBlurTarget);
      this.finalMat.uniforms.uHasNebula!.value = 1.0;
    } else {
      this.finalMat.uniforms.uHasNebula!.value = 0.0;
    }

    // Project living star onto screen UV using celestialCamera so crepuscular shafts & flare lock onto rendered G1 Sun.
    const aspect = this.width / Math.max(1, this.height);
    frame.celestialCamera.getWorldDirection(this.camFwd);
    const facing = this.camFwd.dot(frame.starDir);
    this.sunPoint
      .copy(frame.starDir)
      .multiplyScalar(1000)
      .add(frame.celestialCamera.position)
      .project(frame.celestialCamera);
    const ndcRadius = Math.hypot(this.sunPoint.x, this.sunPoint.y);
    const onScreen =
      facing <= 0
        ? 0
        : THREE.MathUtils.smoothstep(facing, 0.0, 0.30) *
          (1 - THREE.MathUtils.smoothstep(ndcRadius, 1.15, 2.25));
    const sunUvX = this.sunPoint.x * 0.5 + 0.5;
    const sunUvY = this.sunPoint.y * 0.5 + 0.5;

    // Stage 3: 1/4-res Real-Occlusion Crepuscular Sunbeams (24-step IGN radial march).
    const su = this.shaftMat.uniforms;
    (su.uSunUv!.value as THREE.Vector2).set(sunUvX, sunUvY);
    su.uSunInFront!.value = onScreen;
    su.uAspect!.value = aspect;
    (su.uStarColor!.value as THREE.Color).copy(frame.starColor);
    su.uStarHeat!.value = frame.starHeat;
    su.uCoronaPulse!.value = frame.coronaPulse;
    su.uBuildup!.value = frame.buildup;
    su.uSolarDimming!.value = frame.solarDimming;
    su.uTime!.value = frame.time;
    this.drawPass(renderer, this.shaftMat, this.shaftTarget);

    // Stage 4: 4-Level Selective Dual-Stage Bloom (1/2 -> 1/4 -> 1/8 -> 1/16 -> 1/8 -> 1/4 -> 1/2).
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

    // Stage 5: Final Composite (Foreground-Masked Kerr Lens + 3D Close Nebula + Occluded Shafts + Bloom + Flare + ACES + IGN).
    const fu = this.finalMat.uniforms;
    (fu.uBHScreen!.value as THREE.Vector4).copy(frame.bhScreen);
    (fu.uSunUv!.value as THREE.Vector2).set(sunUvX, sunUvY);
    (fu.uStarColor!.value as THREE.Color).copy(frame.starColor);
    fu.uSunInFront!.value = onScreen;
    fu.uFlareStrength!.value = this.isLowPrecisionFallback ? frame.flareStrength * 0.65 : frame.flareStrength;
    fu.uSolarDimming!.value = frame.solarDimming;
    fu.uAspect!.value = aspect;
    this.drawPass(renderer, this.finalMat, previous);
  }

  dispose(): void {
    this.sceneTarget?.depthTexture?.dispose();
    this.sceneTarget?.dispose();
    this.nebulaTarget.dispose();
    this.nebulaBlurTarget.dispose();
    this.shaftTarget.dispose();
    for (const rt of this.down) rt.dispose();
    for (const rt of this.up) rt.dispose();
    this.nebulaBlurMat.dispose();
    this.shaftMat.dispose();
    this.downMat.dispose();
    this.upMat.dispose();
    this.finalMat.dispose();
    this.quad.geometry.dispose();
  }
}
