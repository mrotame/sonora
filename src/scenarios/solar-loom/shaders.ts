// The Solar Loom v3: Modest-GPU GLSL ES 3.00 shaders for all isolated visual groups (G1–G8b).
// Uses precomputed 64^3 RGBA periodic Data3DTexture (`tNoise`) instead of heavy per-pixel 3D Simplex loops.
// v3 upgrades:
//   - G1 Unified analytic Ray-Sphere Living Star + 360° celestial-anchored prominences (zero off-axis detachment / facets)
//   - G2b & G3 Volumetric multi-zone chamfered rings with dual HDR neon strips + gleaming analytical solar barrel reflection
//   - G5 Celestial ray-space Relativistic Black Hole preserving dstAlpha = 0.0
//   - G8b 1/2-res 3D volumetric raymarched close nebula clouds reading resolved DepthTexture (zero flat PNG look)
// Occlusion alpha convention: celestial pass writes alpha = 0.0; opaque world geometry writes alpha = 1.0.

export const IGN_GLSL = /* glsl */ `
float ign(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}
`;

export const SAFE_MATH_GLSL = /* glsl */ `
vec3 safeNormalize(vec3 x, vec3 fb) {
  float l2 = dot(x, x);
  return l2 > 1e-6 ? x * inversesqrt(l2) : fb;
}

float bandCov(float u, float fw, float a, float b) {
  float halfPx = max(0.55 * fw, 1e-4);
  float lo = max(u - halfPx, a);
  float hi = min(u + halfPx, b);
  return clamp((hi - lo) / (2.0 * halfPx), 0.0, 1.0);
}
`;

// Continuous 4-regime thermal palettes (linear RGB):
//   0.00..0.13 Supernova Blue (calm / valleys / calm endings)
//   ~0.18      Brief Neutral White Crossover (narrow inflection, zero plateau)
//   0.24..0.56 Golden Yellow (moderate energy / medium speed)
//   0.68..0.80 Solar Orange (intense builds / choruses)
//   0.88..1.00 Red Giant Crimson (extreme climaxes)
export const SOLAR_PALETTE_GLSL = /* glsl */ `
vec3 starCorePalette(float heat) {
  vec3 blueCore   = vec3(0.42, 0.78, 1.00);
  vec3 whiteCore  = vec3(0.76, 0.76, 0.76);
  vec3 goldCore   = vec3(1.00, 0.79, 0.21);
  vec3 orangeCore = vec3(1.00, 0.46, 0.04);
  vec3 redCore    = vec3(0.98, 0.16, 0.015);
  float tW = clamp((heat - 0.13) / 0.05, 0.0, 1.0);
  float tG = clamp((heat - 0.18) / 0.06, 0.0, 1.0);
  float tO = smoothstep(0.56, 0.74, heat);
  float tR = smoothstep(0.74, 0.92, heat);
  vec3 c = mix(blueCore, whiteCore, tW);
  c = mix(c, goldCore, tG);
  c = mix(c, orangeCore, tO);
  return mix(c, redCore, tR);
}

vec3 starHotPalette(float heat) {
  vec3 blueHot   = vec3(0.80, 0.94, 1.00);
  vec3 whiteHot  = vec3(0.88, 0.88, 0.88);
  vec3 goldHot   = vec3(1.00, 0.91, 0.45);
  vec3 orangeHot = vec3(1.00, 0.74, 0.16);
  vec3 redHot    = vec3(1.00, 0.56, 0.10);
  float tW = clamp((heat - 0.13) / 0.05, 0.0, 1.0);
  float tG = clamp((heat - 0.18) / 0.06, 0.0, 1.0);
  float tO = smoothstep(0.56, 0.74, heat);
  float tR = smoothstep(0.74, 0.92, heat);
  vec3 c = mix(blueHot, whiteHot, tW);
  c = mix(c, goldHot, tG);
  c = mix(c, orangeHot, tO);
  return mix(c, redHot, tR);
}

vec3 starPorePalette(float heat) {
  vec3 bluePore   = vec3(0.14, 0.40, 0.86);
  vec3 whitePore  = vec3(0.54, 0.54, 0.54);
  vec3 goldPore   = vec3(0.66, 0.43, 0.06);
  vec3 orangePore = vec3(0.56, 0.17, 0.015);
  vec3 redPore    = vec3(0.22, 0.010, 0.003);
  float tW = clamp((heat - 0.13) / 0.05, 0.0, 1.0);
  float tG = clamp((heat - 0.18) / 0.06, 0.0, 1.0);
  float tO = smoothstep(0.56, 0.74, heat);
  float tR = smoothstep(0.74, 0.92, heat);
  vec3 c = mix(bluePore, whitePore, tW);
  c = mix(c, goldPore, tG);
  c = mix(c, orangePore, tO);
  return mix(c, redPore, tR);
}

vec3 starRimPalette(float heat) {
  vec3 blueRim   = vec3(0.22, 0.62, 1.00);
  vec3 whiteRim  = vec3(0.82, 0.82, 0.82);
  vec3 goldRim   = vec3(1.00, 0.73, 0.14);
  vec3 orangeRim = vec3(1.00, 0.42, 0.03);
  vec3 redRim    = vec3(0.96, 0.12, 0.010);
  float tW = clamp((heat - 0.13) / 0.05, 0.0, 1.0);
  float tG = clamp((heat - 0.18) / 0.06, 0.0, 1.0);
  float tO = smoothstep(0.56, 0.74, heat);
  float tR = smoothstep(0.74, 0.92, heat);
  vec3 c = mix(blueRim, whiteRim, tW);
  c = mix(c, goldRim, tG);
  c = mix(c, orangeRim, tO);
  return mix(c, redRim, tR);
}

// Foreground world-harmonized nebula/mist/reflection palette (B >= G >= R cool, brief neutral white at 0.18, R >= G >= B warm/hot).
void nebulaDualPalette(float heat, float slopeBias, out vec3 colA, out vec3 colB) {
  float h = clamp(heat + slopeBias * 0.10, 0.0, 1.0);
  float tW = clamp((h - 0.13) / 0.05, 0.0, 1.0);
  float tG = clamp((h - 0.18) / 0.06, 0.0, 1.0);
  float tO = smoothstep(0.56, 0.74, h);
  float tR = smoothstep(0.74, 0.92, h);
  vec3 aBlue   = vec3(0.024, 0.072, 0.220);
  vec3 bBlue   = vec3(0.065, 0.135, 0.280);
  vec3 aWhite  = vec3(0.140, 0.140, 0.140);
  vec3 bWhite  = vec3(0.185, 0.185, 0.185);
  vec3 aGold   = vec3(0.185, 0.128, 0.036);
  vec3 bGold   = vec3(0.255, 0.182, 0.052);
  vec3 aOrange = vec3(0.250, 0.095, 0.012);
  vec3 bOrange = vec3(0.310, 0.130, 0.018);
  vec3 aRed    = vec3(0.200, 0.028, 0.012);
  vec3 bRed    = vec3(0.320, 0.072, 0.015);
  colA = mix(aBlue, aWhite, tW);
  colA = mix(colA, aGold, tG);
  colA = mix(colA, aOrange, tO);
  colA = mix(colA, aRed, tR);
  colB = mix(bBlue, bWhite, tW);
  colB = mix(colB, bGold, tG);
  colB = mix(colB, bOrange, tO);
  colB = mix(colB, bRed, tR);
}

// Sky-dome-only deep backdrop nebula palette preserving rich cosmic violet & emerald-gold contrast against the velvet sky.
void skyNebulaDualPalette(float heat, float slopeBias, out vec3 colA, out vec3 colB) {
  float h = clamp(heat + slopeBias * 0.12, 0.0, 1.0);
  float t1 = smoothstep(0.16, 0.42, h);
  float t2 = smoothstep(0.58, 0.86, h);
  vec3 aBlue = vec3(0.022, 0.062, 0.22);
  vec3 bBlue = vec3(0.125, 0.038, 0.22);
  vec3 aGold = vec3(0.015, 0.145, 0.135);
  vec3 bGold = vec3(0.240, 0.110, 0.022);
  vec3 aRed  = vec3(0.200, 0.018, 0.042);
  vec3 bRed  = vec3(0.320, 0.072, 0.015);
  colA = mix(mix(aBlue, aGold, t1), aRed, t2);
  colB = mix(mix(bBlue, bGold, t1), bRed, t2);
}
`;

// ---------------------------------------------------------------------------
// G8 — Deep Velvet-Black 360° Cosmic Dome & Multi-Color Absorptive Nebula
// Writes alpha = 0.0 (open sky for real crepuscular god-ray occlusion).
// ---------------------------------------------------------------------------
export const SKY_DOME_VERT = /* glsl */ `
varying vec3 vWorldDir;

void main() {
  vWorldDir = position;
  vec4 wp = vec4(cameraPosition + position * 500.0, 1.0);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const NEBULA_BAKE_VERT = /* glsl */ `
varying vec3 vWorldDir;
void main() {
  vWorldDir = position;
  vec4 wp = vec4(cameraPosition + position, 1.0);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const NEBULA_BAKE_FRAG = /* glsl */ `
precision highp float;
precision highp sampler3D;

uniform sampler3D tNoise;
uniform float uSalt;
uniform vec3 uStarDir;
uniform vec3 uRiftAxis;

varying vec3 vWorldDir;

float softFbm(vec3 p) {
  float sum = 0.0;
  float amp = 0.54;
  vec3 q = p;
  for (int i = 0; i < 4; i++) {
    vec4 n = texture(tNoise, q);
    sum += (n.g * 0.65 + n.r * 0.35) * amp;
    q = q * 2.02 + vec3(0.27, -0.39, 0.19);
    amp *= 0.50;
  }
  return sum;
}

float ridgedFbm(vec3 p) {
  float sum = 0.0;
  float amp = 0.55;
  vec3 q = p;
  for (int i = 0; i < 4; i++) {
    vec4 n = texture(tNoise, q);
    float r = 1.0 - abs(n.r * 2.0 - 1.0);
    sum += r * r * amp;
    q = q * 2.08 + vec3(0.31, -0.47, 0.23);
    amp *= 0.52;
  }
  return sum;
}

void main() {
  vec3 dir = normalize(vWorldDir);
  vec3 saltOff = vec3(uSalt * 0.73, uSalt * 0.41, -uSalt * 0.57);
  vec3 p = dir * 0.52 + saltOff;

  // Localized oblique astronomical band leaving 65%–70% of the sky clean velvet-black void (FR-009 v11).
  float galBand = exp(-abs(dot(dir, normalize(uRiftAxis))) * 3.8);
  vec4 warp = texture(tNoise, p * 0.55);
  vec3 wp = p + (warp.rgb - 0.5) * 0.18;

  // Silky multi-scale astronomical gas veils (0.78 weight) + subtle soft wisps (0.22 weight) replacing hard curl ridges.
  float veilA = softFbm(wp * 0.92);
  float veilB = softFbm(wp * 1.72 + vec3(0.19, 0.43, -0.27));
  float softWisp = ridgedFbm(wp * 1.15);

  float rawCloud = ((veilA * 0.62 + veilB * 0.38) * 0.78 + softWisp * 0.22) * (0.32 + 0.88 * galBand);
  float mask = smoothstep(0.32, 0.92, rawCloud);

  // Dark sculpted molecular dust filaments (A) + soft directional star-lit ionization rims (G).
  vec3 sunStep = normalize(uStarDir) * 0.045;
  float veilSun = softFbm((wp + sunStep) * 0.92);
  float rimGrad = clamp((veilA - veilSun) * 2.4, 0.0, 1.0);

  float dust = smoothstep(0.46, 0.88, texture(tNoise, wp * 1.35).a * 0.68 + veilB * 0.32) * mask;
  // Cohesive diffuse galactic gas underlayer along galBand preserving 65%-70% velvet-black deep space.
  float broadGas = texture(tNoise, p * 0.42).g * 0.58 + texture(tNoise, p * 0.92 + vec3(0.11, -0.17, 0.29)).r * 0.42;
  float gasLayer = smoothstep(0.32, 0.78, broadGas) * galBand * 0.22;
  float diffuse = clamp(mask * (1.0 - dust * 0.52) + gasLayer * (1.0 - dust * 0.52), 0.0, 1.0);
  float ionRim = smoothstep(0.18, 0.68, mask) * (0.28 + 0.72 * rimGrad) * (1.0 - dust * 0.80);
  float coreGas = smoothstep(0.40, 0.90, mask * veilB * 1.28) * (1.0 - dust * 0.65);

  gl_FragColor = vec4(
    clamp(diffuse, 0.0, 1.0),
    clamp(ionRim, 0.0, 1.0),
    clamp(coreGas, 0.0, 1.0),
    clamp(dust, 0.0, 1.0)
  );
}
`;

export const SKY_DOME_FRAG = /* glsl */ `
precision highp float;
${SOLAR_PALETTE_GLSL}

uniform samplerCube tNebulaCube;
uniform float uTime;
uniform float uSalt;
uniform vec3 uStarDir;
uniform float uStarHeat;
uniform float uValleyClarity;
uniform float uSlopeBias;
uniform float uRiftBoost;
uniform float uDomeLift;
uniform vec3 uRiftAxis;

varying vec3 vWorldDir;

float hash31(vec3 p) {
  p = fract(p * vec3(443.897, 441.423, 437.195));
  p += dot(p, p.yzx + 19.19);
  return fract((p.x + p.y) * p.z);
}

// Aliasing-free cube-projected starfield with pixel-footprint Gaussian filtering & gentle slow organic pulse.
vec3 starLayer(vec3 dir, float fwDir, float scale, float density, float brightness, float salt, float clusterBoost) {
  vec3 ad = abs(dir);
  vec2 faceUv;
  float faceId;
  if (ad.x >= ad.y && ad.x >= ad.z) {
    faceUv = dir.yz / ad.x;
    faceId = dir.x > 0.0 ? 1.0 : 2.0;
  } else if (ad.y >= ad.x && ad.y >= ad.z) {
    faceUv = dir.xz / ad.y;
    faceId = dir.y > 0.0 ? 3.0 : 4.0;
  } else {
    faceUv = dir.xy / ad.z;
    faceId = dir.z > 0.0 ? 5.0 : 6.0;
  }
  vec2 g = faceUv * scale;
  vec2 cell = floor(g);
  vec2 f = fract(g);
  vec3 key = vec3(cell, faceId * 17.3 + salt * 41.1);
  float rnd = hash31(key);
  float effDensity = clamp(density - clusterBoost * 0.018, 0.85, 0.995);
  if (rnd < effDensity) return vec3(0.0);

  vec2 center = vec2(hash31(key + 1.3), hash31(key + 2.7)) * 0.68 + 0.16;
  vec2 delta = f - center;
  float d2 = dot(delta, delta);
  float mag = (rnd - effDensity) / (1.0 - effDensity);

  // Energy-conserving pixel-footprint Gaussian filtering (eliminates single-pixel popping across FOV & roll).
  float pxCell = fwDir * scale;
  float baseSigma = mix(0.020, 0.058, mag * mag);
  float effSigma = max(baseSigma, pxCell * 0.78);
  float areaAtten = (baseSigma / effSigma) * (baseSigma / effSigma);
  float subCellFade = 1.0 - smoothstep(0.32, 0.74, pxCell);
  float spot = exp(-d2 / max(2.0 * effSigma * effSigma, 1e-5)) * areaAtten * subCellFade;

  // Subtle 4-point diffraction cross on the brightest stars with matched pixel-footprint filtering.
  float glint = 0.0;
  if (mag > 0.90 && subCellFade > 0.01) {
    float glintW = max(0.021, pxCell * 0.78);
    float glintAtten = 0.021 / glintW;
    float ax = exp(-abs(delta.x) / glintW) * exp(-abs(delta.y) * 9.0) * glintAtten;
    float ay = exp(-abs(delta.y) / glintW) * exp(-abs(delta.x) * 9.0) * glintAtten;
    glint = (ax + ay) * (mag - 0.90) * 5.0 * subCellFade;
  }

  // Slow, calm, per-star phase-varied organic pulse (~11-28 s period, decoupled from audio transients).
  float pulsePhase = hash31(key + 9.1) * 6.2831853;
  float pulseOmega = mix(0.22, 0.55, hash31(key + 13.7));
  float starPulse = 0.86 + 0.14 * sin(uTime * pulseOmega + pulsePhase);

  float tempRnd = hash31(key + 4.9);
  vec3 tint = tempRnd < 0.62
    ? mix(vec3(0.68, 0.84, 1.00), vec3(0.96, 0.98, 1.00), tempRnd / 0.62)
    : mix(vec3(1.00, 0.94, 0.82), vec3(1.00, 0.68, 0.42), (tempRnd - 0.62) / 0.38);

  return tint * (spot + glint) * brightness * starPulse * (0.28 + 0.92 * mag * mag);
}

void main() {
  vec3 dir = normalize(vWorldDir);
  // Ultra-slow autonomous galactic drift (1 rev / 25 min, R14).
  float galAng = uTime * (6.2831853 / 1500.0);
  float cg = cos(galAng), sg = sin(galAng);
  vec3 gDir = vec3(dir.x * cg - dir.z * sg, dir.y, dir.x * sg + dir.z * cg);
  // Evaluate screen-space derivative unconditionally before any branch so 2x2 helper lanes stay valid.
  float fwDir = max(length(fwidth(gDir)), 1e-4);

  // Deep velvet near-black cosmic void base (65%-80% of sky stays genuinely dark!).
  float t1 = smoothstep(0.16, 0.42, uStarHeat);
  float t2 = smoothstep(0.58, 0.86, uStarHeat);
  vec3 baseVoid = mix(
    mix(vec3(0.0010, 0.0020, 0.0062), vec3(0.0012, 0.0024, 0.0036), t1),
    vec3(0.0038, 0.0010, 0.0018),
    t2
  );

  // Single hardware cubemap lookup for fixed-structure astronomical dust pillars & ionization rims!
  vec4 neb = texture(tNebulaCube, gDir);
  float galBand = exp(-abs(dot(gDir, normalize(uRiftAxis))) * mix(3.8, 2.2, uRiftBoost));

  vec3 nebA, nebB;
  skyNebulaDualPalette(uStarHeat, uSlopeBias, nebA, nebB);
  vec3 rimTint = mix(nebB, starCorePalette(uStarHeat), 0.40);

  float valleyClear = mix(1.0, 0.72, uValleyClarity);
  float riftGain = 1.0 + 0.60 * uRiftBoost;

  // Starfield attenuated cleanly behind dark molecular dust optical depth (neb.a).
  float starGain = mix(1.0, 1.48, uValleyClarity);
  float dustOcclude = 1.0 - 0.88 * neb.a;
  vec3 stars = vec3(0.0);
  stars += starLayer(gDir, fwDir, 44.0, 0.972, 1.55 * starGain, uSalt + 1.0, galBand * neb.r);
  stars += starLayer(gDir, fwDir, 118.0, 0.960, 0.78 * starGain, uSalt + 2.0, galBand * neb.r);
  stars += starLayer(gDir, fwDir, 235.0, 0.946, 0.36 * starGain * (0.55 + 0.65 * galBand), uSalt + 3.0, galBand);

  vec3 col = baseVoid;
  col += stars * dustOcclude;
  col += nebA * neb.r * (1.0 - 0.85 * neb.a) * (0.90 + uDomeLift) * valleyClear * riftGain;
  col += nebB * neb.b * (0.85 + uDomeLift) * valleyClear * riftGain;
  float rimSoft = mix(0.28, 0.42, smoothstep(0.18, 0.40, uStarHeat));
  col += rimTint * neb.g * (rimSoft + 0.28 * uRiftBoost + 0.16 * uDomeLift) * valleyClear;

  // Tight localized atmospheric glow right around the star bearing (zero full-screen milky wash!).
  float cosSun = max(dot(dir, normalize(uStarDir)), 0.0);
  float nearSunGlow = pow(cosSun, 26.0) * 0.16 + pow(cosSun, 90.0) * 0.32;
  col += mix(starRimPalette(uStarHeat), starCorePalette(uStarHeat), 0.45) * nearSunGlow * (0.55 + 0.60 * uStarHeat);

  // Alpha = 0.0 marks open sky so crepuscular god-rays pass unobstructed.
  gl_FragColor = vec4(col, 0.0);
}
`;

// ---------------------------------------------------------------------------
// G8c — Stationary Volumetric 3D Deep-Space Spiral Galaxies (celestialScene)
// Fixed 3D world-space disk frame (uDiskU, uDiskV, uDiskN) + 5 front-to-back height slabs
// + analytic 3D oblate spheroidal bulge + equatorial absorbing dust transmittance.
// Uses PREMULTIPLIED_PRESERVE_ALPHA (dstAlpha stays 0.0 for god-rays & Black Hole lensing).
// ---------------------------------------------------------------------------
export const GALAXY_VERT = /* glsl */ `
varying vec3 vWorldDir;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldDir = wp.xyz - cameraPosition;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const GALAXY_FRAG = /* glsl */ `
precision highp float;
precision highp sampler3D;

uniform sampler3D tNoise;
uniform vec3 uDiskU;
uniform vec3 uDiskV;
uniform vec3 uDiskN;
uniform vec3 uGalCamRel;
uniform float uGalRadiusRad;
uniform float uSpinAngle;
uniform float uArmCount;
uniform float uPaletteVariant;
uniform float uSeedPhase;
uniform float uVisibility;
uniform float uBhAtten;
uniform float uMorphology;

varying vec3 vWorldDir;

void main() {
  if (uVisibility < 0.005) discard;

  vec3 rdW = normalize(vWorldDir);
  // Transform camera origin & view ray into fixed 3D galaxy-local space (units of physicalRadiusM).
  vec3 roL = vec3(dot(uGalCamRel, uDiskU), dot(uGalCamRel, uDiskV), dot(uGalCamRel, uDiskN));
  vec3 rdL = normalize(vec3(dot(rdW, uDiskU), dot(rdW, uDiskV), dot(rdW, uDiskN)));

  // Fast early bounding-sphere rejection (radius = 1.15) saves >55% of quad fragments.
  float tClosest = -dot(roL, rdL);
  if (tClosest <= 0.0) discard;
  vec3 closestPt = roL + rdL * tClosest;
  if (dot(closestPt, closestPt) > 1.3225) discard;

  float isBarred = step(0.5, uMorphology) * (1.0 - step(1.5, uMorphology));
  float isFlocc  = step(1.5, uMorphology);

  float sizeFactor = smoothstep(0.030, 0.155, uGalRadiusRad);
  float granFade   = smoothstep(0.028, 0.095, uGalRadiusRad);

  // Palette colors (Population II warm bulge, crisper spiral arm hues, H-II pink knots, stellar grain).
  vec3 armCool   = vec3(0.34, 0.70, 1.00);
  vec3 armViolet = vec3(0.64, 0.50, 0.98);
  vec3 armAmber  = vec3(0.98, 0.72, 0.42);
  vec3 armCol = uPaletteVariant < 0.5
    ? mix(armCool, armViolet, uPaletteVariant * 2.0)
    : mix(armViolet, armAmber, (uPaletteVariant - 0.5) * 2.0);
  vec3 knotCol = vec3(1.0, 0.42, 0.68);
  float pitch = mix(2.35, 3.05, fract(uSeedPhase * 3.17));
  float barAng = uSeedPhase * 3.14159;
  float cb = cos(barAng), sb = sin(barAng);

  // Safe mid-plane ray denominator & front-to-back slab ordering along viewing ray.
  float absRdz = max(abs(rdL.z), 0.14);
  float denom = rdL.z >= 0.0 ? absRdz : -absRdz;
  float zSign = rdL.z >= 0.0 ? -1.0 : 1.0;
  float tMid = -roL.z / denom;
  float obliqueFactor = clamp(1.0 - absRdz, 0.0, 1.0);

  // Analytic 3D oblate spheroidal central bulge (c/a = 0.36) split cleanly into front & rear halves across z = 0.
  vec3 roS = vec3(roL.x, roL.y, roL.z * 2.78);
  vec3 rdS = vec3(rdL.x, rdL.y, rdL.z * 2.78);
  float rdS2 = max(dot(rdS, rdS), 1e-5);
  float tBulge = -dot(roS, rdS) / rdS2;
  vec3 pBulgeS = roS + rdS * tBulge;
  float bulgeR = length(pBulgeS);
  float bulgeCore = (exp(-bulgeR * bulgeR * mix(28.0, 18.0, sizeFactor)) * 0.92
                  + exp(-bulgeR * 6.8) * 0.36) * smoothstep(0.72, 0.22, bulgeR);
  float sigmaB = 0.20 / sqrt(rdS2);
  float frontBulgeFrac = smoothstep(-sigmaB, sigmaB, tMid - tBulge);
  vec3 bulgeCol = mix(vec3(1.00, 0.88, 0.66), vec3(0.96, 0.68, 0.40), clamp(bulgeR * 2.2, 0.0, 1.0));
  float coreGain = mix(0.58, 1.00, sizeFactor);
  float diskGain = mix(0.76, 1.08, sizeFactor);

  // 5 front-to-back height slabs across z in [-0.072, +0.072]: front halo, front arms, equatorial dust mid-plane, rear arms, rear halo.
  float slabZ[5];
  slabZ[0] =  0.072 * zSign;
  slabZ[1] =  0.030 * zSign;
  slabZ[2] =  0.000;
  slabZ[3] = -0.030 * zSign;
  slabZ[4] = -0.072 * zSign;

  float slabW[5];
  slabW[0] = 0.18;
  slabW[1] = 0.30;
  slabW[2] = 0.42;
  slabW[3] = 0.30;
  slabW[4] = 0.18;

  vec3 accum = vec3(0.0);
  float T = 1.0;

  for (int k = 0; k < 5; k++) {
    // Emit front half of 3D oblate bulge before the equatorial mid-plane dust slab (k == 2).
    if (k == 2 && bulgeCore > 0.002) {
      float bFront = bulgeCore * frontBulgeFrac;
      accum += T * bulgeCol * bFront * coreGain;
      T *= clamp(1.0 - bFront * mix(0.55, 0.72, sizeFactor), 0.08, 1.0);
    }

    float zOff = slabZ[k];
    float dtSlab = clamp((zOff - roL.z) / denom - tMid, -0.34, 0.34);
    vec3 pSlab = roL + rdL * (tMid + dtSlab);
    vec2 diskP = pSlab.xy;
    float r = length(diskP);

    if (r < 1.08) {
      float ang = atan(diskP.y, diskP.x) + uSpinAngle;
      vec2 rotD = vec2(cos(ang), sin(ang)) * r;
      float zSample = zOff * 1.85;

      vec4 nBroad = texture(tNoise, vec3(rotD * 0.72 + vec2(uSeedPhase * 0.61), uSeedPhase * 0.83 + zSample));
      vec4 nMid   = texture(tNoise, vec3(rotD * 1.65 + (nBroad.rg - 0.5) * 0.36, uSeedPhase * 1.17 + 0.25 + zSample));

      float diskEnv = exp(-r * 2.35) * smoothstep(1.06, 0.46, r);
      float armOnset = mix(smoothstep(0.08, 0.26, r), smoothstep(0.22, 0.40, r), isBarred);
      float warpAng = (nBroad.r - 0.5) * 0.92 + (nMid.g - 0.5) * 0.42;
      float logR = log(max(r, 0.04));
      float phase = (ang + warpAng) * uArmCount - logR * pitch + uSeedPhase * 6.28318;

      float primaryArm = pow(0.5 + 0.5 * cos(phase), 2.35) * (0.70 + 0.58 * nMid.r);
      float spurArm = pow(0.5 + 0.5 * cos(phase * 2.0 + 1.4), 2.8) * 0.34 * nMid.b;
      float armsGrand = primaryArm + spurArm;
      float armsFlocc = smoothstep(0.24, 0.78, nBroad.g * 0.50 + nMid.r * 0.50)
                      * (0.45 + 0.65 * pow(0.5 + 0.5 * cos(phase + (nBroad.b - 0.5) * 2.3), 1.35));
      float arms = clamp(mix(armsGrand, armsFlocc, isFlocc) * armOnset, 0.0, 1.35);

      vec2 barP = vec2(rotD.x * cb - rotD.y * sb, rotD.x * sb + rotD.y * cb);
      float barDist = length(vec2(barP.x * 1.35, barP.y * 4.5));
      float barEnv = exp(-barDist * barDist * 5.0) * smoothstep(0.46, 0.20, r) * isBarred;

      float h2Knots = 0.0;
      float starSpec = 0.0;
      vec3 starGrainCol = vec3(0.92, 0.95, 1.0);
      float dustFine = nBroad.a;

      // High-frequency H-II star-forming knots & resolved stellar granulation anchored strictly on the mid-plane.
      if (k == 2) {
        vec4 nFine = texture(tNoise, vec3(rotD * 4.20 + (nMid.gb - 0.5) * 0.24, uSeedPhase * 1.49 + 0.60));
        vec4 nStar = texture(tNoise, vec3(rotD * 8.60 + vec2(0.19, -0.37), uSeedPhase * 1.93));
        float armRidge = smoothstep(0.32, 0.72, arms);
        float h2Mask = diskEnv * armRidge * smoothstep(0.14, 0.34, r) * smoothstep(0.92, 0.42, r);
        h2Knots = smoothstep(0.68, 0.90, nFine.g) * h2Mask;
        starSpec = pow(clamp(nStar.g * 0.60 + nFine.r * 0.40, 0.0, 1.0), 3.2) * granFade * diskEnv * (0.42 + 0.58 * arms);
        starGrainCol = mix(vec3(0.84, 0.92, 1.0), vec3(1.0, 0.88, 0.70), nStar.b);
        dustFine = nBroad.a * 0.55 + nFine.a * 0.45;
      }

      // Concave spiral molecular dust lanes concentrated heavily at the equatorial mid-plane (k == 2).
      float dustScale = k == 2 ? 1.55 : (k == 1 || k == 3) ? 0.52 : 0.14;
      float dustSpiral = smoothstep(0.28, 0.80, 0.5 + 0.5 * cos(phase + 0.72 + (nMid.b - 0.5) * 0.65))
                       * (0.42 + 0.58 * nMid.a) * armOnset;
      float dustPatch = smoothstep(0.42, 0.84, dustFine);
      float dustDensity = clamp((dustSpiral * 0.82 + dustPatch * 0.44) * diskEnv * dustScale * (1.0 + 0.55 * obliqueFactor), 0.0, 1.55);
      float dustOcc = exp(-dustDensity * (k == 2 ? 1.55 : 0.48));

      vec3 slabEmit = (armCol * diskEnv * (0.10 + 1.05 * arms) * diskGain
                    + bulgeCol * barEnv * 0.78 * coreGain
                    + knotCol * h2Knots * (0.55 + 0.28 * sizeFactor)
                    + starGrainCol * starSpec * 0.72) * slabW[k];

      accum += T * (slabEmit * dustOcc + vec3(0.012, 0.009, 0.007) * (1.0 - dustOcc) * 0.20);
      float emitAlpha = clamp(diskEnv * (0.24 + 0.56 * arms) * slabW[k] * diskGain, 0.0, 0.65);
      T *= clamp(dustOcc * (1.0 - emitAlpha * 0.65), 0.04, 1.0);
    }

    // Emit rear half of 3D oblate bulge AFTER the mid-plane dust slab so equatorial dust genuinely occludes it!
    if (k == 2 && bulgeCore > 0.002) {
      float bBack = bulgeCore * (1.0 - frontBulgeFrac);
      accum += T * bulgeCol * bBack * coreGain;
      T *= clamp(1.0 - bBack * mix(0.55, 0.72, sizeFactor), 0.08, 1.0);
    }
  }

  float vis = uVisibility * uBhAtten;
  float totalAlpha = clamp((1.0 - T) * vis, 0.0, 0.96);
  if (totalAlpha < 0.004 && dot(accum, accum) < 1e-6) discard;
  gl_FragColor = vec4(accum * vis, totalAlpha);
}
`;

// ---------------------------------------------------------------------------
// G1 — Unified Analytic Ray-Sphere Living Star + 360° Celestial Prominences (2 tris!)
// Evaluates exact 3D ray-sphere intersection & prominences in the same celestial angular cone
// around uStarDir (mathematically immune to off-axis perspective detachment at any FOV up to 120°+).
// Rendered with premultiplied-over RGB (One / OneMinusSrcAlpha) and Zero/One alpha (preserves dstAlpha = 0.0):
//   - Inside disc (discMask = 1): opaque photosphere replaces sky dome behind star
//   - Outside disc (discMask = 0): pure additive prominences & corona over sky dome
// ---------------------------------------------------------------------------
export const STAR_UNIFIED_VERT = /* glsl */ `
varying vec3 vWorldDir;

void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldDir = wp.xyz - cameraPosition;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const STAR_UNIFIED_FRAG = /* glsl */ `
precision highp float;
precision highp sampler3D;
${SOLAR_PALETTE_GLSL}

uniform sampler3D tNoise;
uniform float uTime;
uniform vec3 uStarDir;
uniform vec3 uStarRight;
uniform vec3 uStarUp;
uniform float uStarRadiusRad;
uniform float uStarHeat;
uniform float uCoronaPulse;
uniform float uProminenceWave;
uniform float uBuildup;
uniform float uSlopeBias;

varying vec3 vWorldDir;

void main() {
  vec3 dir = normalize(vWorldDir);
  float cosA = dot(dir, uStarDir);
  if (cosA <= 0.0) discard;

  // Exact 3D celestial tangent coordinates anchored to uStarDir (never tied to screen/camera roll!).
  float px = dot(dir, uStarRight);
  float py = dot(dir, uStarUp);
  float sinA = length(vec2(px, py));
  float angle = atan(sinA, cosA);

  float theta = max(uStarRadiusRad, 1e-4);
  float rNorm = angle / theta;
  if (rNorm > 2.28) discard;

  float effHeat = clamp(uStarHeat + uSlopeBias * 0.06, 0.0, 1.0);
  vec3 poreCol = starPorePalette(effHeat);
  vec3 coreCol = starCorePalette(effHeat);
  vec3 hotCol  = starHotPalette(effHeat);
  vec3 rimCol  = starRimPalette(effHeat);

  // Sub-pixel anti-aliased limb mask aligned identically to the analytic ray-sphere silhouette (rNorm == 1.0).
  float aa = max(fwidth(rNorm), 0.004);
  float discMask = smoothstep(1.0 + aa, 1.0 - aa, rNorm);

  // 1) Analytic 3D ray-sphere photosphere with boiling convective granulation (zero polygon facets!).
  vec3 photosphere = vec3(0.0);
  if (discMask > 0.001) {
    float sinTheta = sin(theta);
    float sinClamped = min(sinA, sinTheta);
    float disc = max(sinTheta * sinTheta - sinClamped * sinClamped, 0.0);
    float ndotv = sqrt(disc) / max(sinTheta, 1e-5);
    float u = cosA - sqrt(disc);
    vec3 sphereN = normalize((u * dir - uStarDir) / max(sinTheta, 1e-5));

    // Express sphere surface point in star's celestial local frame and rotate slowly (R14).
    vec3 p = vec3(dot(sphereN, uStarRight), dot(sphereN, uStarUp), dot(sphereN, uStarDir));
    float rot = uTime * 0.028;
    float cr = cos(rot), sr = sin(rot);
    p.xz = mat2(cr, -sr, sr, cr) * p.xz;

    vec4 c1 = textureLod(tNoise, p * 0.85 + vec3(0.0, uTime * 0.011, -uTime * 0.007), 0.0);
    vec4 c2 = textureLod(tNoise, p * 2.05 + (c1.rgb - 0.5) * 0.30 - vec3(uTime * 0.016, 0.0, uTime * 0.010), 0.0);
    vec4 c3 = textureLod(tNoise, p * 4.10 - (c2.rgb - 0.5) * 0.18 + vec3(uTime * 0.009, -uTime * 0.012, 0.0), 0.0);

    float cells = c1.g * 0.45 + c2.g * 0.35 + c3.b * 0.20;
    float pore = smoothstep(0.48, 0.16, cells);
    float activeFissure = smoothstep(0.60, 0.92, c2.b * 0.55 + cells * 0.45);
    float hotSpot = smoothstep(0.76, 0.96, c1.r * 0.5 + c2.g * 0.5);

    float limb = pow(clamp(ndotv, 0.0, 1.0), 1.08);
    vec3 surface = mix(poreCol * 0.55, coreCol, 0.18 + 0.82 * limb);
    surface = mix(surface, poreCol * 0.22, pore * 0.90);
    surface = mix(surface, hotCol, (activeFissure * (0.48 + 0.42 * limb) + hotSpot * 0.42) * (0.35 + 0.65 * limb));

    float outerRim = pow(max(1.0 - clamp(ndotv, 0.0, 1.0), 0.0), 4.6);
    vec3 rimGlow = mix(rimCol, hotCol, 0.18) * outerRim * (0.42 + 0.14 * uCoronaPulse);

    float baseGain = mix(0.68, 0.86, smoothstep(0.15, 0.75, effHeat));
    float crossoverCalm = 1.0 - 0.14 * exp(-pow((effHeat - 0.18) / 0.08, 2.0));
    photosphere = (surface * baseGain + hotCol * (hotSpot * 0.62 + activeFissure * 0.38) * (0.35 + 0.65 * limb) + rimGlow) * crossoverCalm;
  }

  // 2) 360° Celestial-Anchored Solar Prominences & Corona Plumes locked strictly to rNorm = 1.0!
  vec3 promRgb = vec3(0.0);
  if (rNorm > 0.92) {
    vec2 dir2 = sinA > 1e-5 ? (vec2(px, py) / sinA) : vec2(1.0, 0.0);
    float ang = atan(dir2.y, dir2.x);
    float rMapped = rNorm * 0.455; // maps limb rNorm=1.0 -> 0.455, outer 2.20 -> 1.0
    float edgeDist = max(0.0, rNorm - 1.0) * 0.455;
    float coronaElastic = 1.0 + 0.08 * (uCoronaPulse - 0.5) * 2.0;

    vec3 q1 = vec3(dir2 * 0.55, rMapped * 0.75 - uTime * 0.036);
    vec3 q2 = vec3(dir2 * 1.25, rMapped * 1.35 - uTime * 0.062);
    vec4 n1 = textureLod(tNoise, q1, 0.0);
    vec4 n2 = textureLod(tNoise, q2 + (n1.rgb - 0.5) * 0.22, 0.0);

    float warmPhase = smoothstep(0.18, 0.54, uStarHeat);
    float archGroup = pow(0.5 + 0.5 * sin(ang * 3.0 + 0.7 + n1.r * 2.4) * cos(ang * 2.0 - 1.1), 1.35);
    float flareReach = mix(0.14, 0.36, warmPhase) * coronaElastic
      * (0.65 + 0.75 * archGroup) * (0.85 + 0.25 * uProminenceWave + 0.20 * uBuildup);
    float plumeShape = smoothstep(flareReach * (0.45 + 0.75 * n1.g), 0.0, edgeDist);
    float arches = smoothstep(0.48, 0.86, n1.g * 0.60 + n2.b * 0.40) * plumeShape * warmPhase;

    // Chromosphere edge blends smoothly across rNorm = 1.0 without a detached double-shell rim.
    float softRim = exp(-edgeDist * mix(15.0, 10.5, uStarHeat)) * smoothstep(0.96, 1.04, rNorm);
    float outerHalo = exp(-edgeDist * 5.6 / coronaElastic) * (0.18 + 0.35 * n1.r) * smoothstep(2.26, 1.45, rNorm);
    float blueCorona = (1.0 - warmPhase) * exp(-edgeDist * 7.2) * (0.28 + 0.38 * n1.r);

    vec3 promTint = mix(rimCol, hotCol, clamp(softRim * 0.55 + arches * 0.45, 0.0, 1.0));
    float intensity = (softRim * (0.46 + 0.34 * warmPhase)
                    + arches * (0.75 + 0.95 * uStarHeat) * (0.70 + 0.45 * uProminenceWave)
                    + outerHalo * (0.26 + 0.35 * uBuildup)
                    + blueCorona * 0.45) * smoothstep(2.28, 1.78, rNorm);
    promRgb = promTint * intensity * 0.95;
  }

  // Premultiplied-over composite: RGB = photosphere * discMask + promRgb, Alpha = discMask (dstAlpha preserved as 0.0!).
  gl_FragColor = vec4(photosphere * discMask + promRgb, discMask);
}
`;

// ---------------------------------------------------------------------------
// G2 — Always-Continuous Reflective Glass Track (Analytical Reflections + Regime Artistry)
// Solid rails & keel write alpha = 1.0; translucent glass deck writes partial occlusion.
// ---------------------------------------------------------------------------
export const RIBBON_VERT = /* glsl */ `
attribute float aSpineFactor;
attribute vec3 aTangent;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vWorldTangent;
varying vec2 vUv;
varying float vSpineFactor;

void main() {
  vUv = uv;
  vSpineFactor = aSpineFactor;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  vWorldTangent = normalize(mat3(modelMatrix) * aTangent);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const SPECTRUM_STRIP_GLSL = /* glsl */ `
uniform float uSpectrum[16];
uniform float uTrackSpeedMs;

// Evaluates a single road-anchored octave bar layout (64, 32, or 24 bars per 64 m bank)
// so low speeds render 2 dedicated bars per audio channel while high speeds maintain >240 km/h Nyquist safety.
void evalSpectrumOctave(
  float bankPhase,
  float bankPeriodV,
  float fwV,
  float barsPerBank,
  float kernelW,
  float gapExtra,
  out float outAmp,
  out float outLonMask
) {
  float barPos = bankPhase * barsPerBank;
  float barIdx = floor(barPos);
  float barF = fract(barPos);
  float symIdx = min(barIdx, (barsPerBank - 1.0) - barIdx);
  float maxSym = max(1.0, barsPerBank * 0.5 - 1.0);
  float bandCoord = barsPerBank > 48.0
    ? floor(symIdx * 0.5)
    : (barsPerBank > 28.0 ? symIdx : ((symIdx + 0.5) / (maxSym + 1.0)) * 15.0);

  float amp = 0.0;
  float wSum = 0.0;
  float ampPeak = 0.0;
  for (int i = 0; i < 16; i++) {
    float sVal = clamp(uSpectrum[i], 0.0, 1.0);
    float w = max(0.0, 1.0 - abs(bandCoord - float(i)) / kernelW);
    amp += sVal * w;
    wSum += w;
    ampPeak = max(ampPeak, sVal * smoothstep(0.0, 0.45, w));
  }
  float ampMean = amp / max(wSum, 1e-4);
  float peakBias = clamp((32.0 - barsPerBank) / 8.0, 0.0, 1.0);
  outAmp = mix(ampMean, ampPeak, 0.25 * peakBias);

  float barPitchV = bankPeriodV / barsPerBank;
  float nyquistV = fwV / barPitchV;
  float barDetail = 1.0 - smoothstep(0.18, 0.56, nyquistV);
  float gapV = clamp(clamp(0.24 + 0.30 * nyquistV, 0.24, 0.46) + gapExtra, 0.24, 0.48);
  float barMaskV = smoothstep(0.0, gapV, barF) * (1.0 - smoothstep(1.0 - gapV, 1.0, barF));
  outLonMask = mix(0.84, barMaskV, barDetail);
}

// Embedded smoked-glass center spectrum analyzer: crisp white spine + mirrored solid horizontal bars
// (64 m bank cycle: 2 bars/channel at low speed, speed-adaptive octave merging & +20% high-speed dynamic expansion).
vec3 evalHighwaySpectrum(
  vec2 uv,
  float fwU,
  float fwV,
  float dist,
  float starHeat,
  vec3 starColor,
  vec3 accentColor
) {
  float absU = abs(uv.x);

  // Crisp luminous white center spine with subtle palette-tinted edge glow extending cleanly to the horizon.
  float spineW = max(0.011, fwU * 1.15);
  float spineCore = (1.0 - smoothstep(0.0, spineW, absU)) * pow(max(0.011 / spineW, 1e-4), 0.62);
  float haloW = max(0.024, fwU * 1.9);
  float spineHalo = exp(-pow(absU / haloW, 2.0)) * pow(max(0.024 / haloW, 1e-4), 0.68);
  float specDistFade = mix(1.0, 0.72, smoothstep(300.0, 680.0, dist)) * (1.0 - smoothstep(580.0, 940.0, dist));
  vec3 spineCol = (vec3(0.96, 0.98, 1.00) * spineCore * 1.35 + mix(accentColor, starColor, 0.35) * spineHalo * 0.42) * specDistFade;

  float spd = max(uTrackSpeedMs, 0.0);
  float highSpd = smoothstep(34.0, 52.0, spd);
  float maxChanW = mix(0.576, 0.691, highSpd);

  // Mirrored solid horizontal bars expanding +20% laterally at high speed (up to |u| = 0.715 inside glass deck).
  float inChan = bandCov(absU, fwU, 0.024, 0.024 + maxChanW);
  if (inChan <= 0.001) return spineCol;

  float avgAmp = 0.0;
  float maxAmp = 0.0;
  for (int i = 0; i < 16; i++) {
    float sVal = clamp(uSpectrum[i], 0.0, 1.0);
    avgAmp += sVal;
    maxAmp = max(maxAmp, sVal);
  }
  avgAmp *= 0.0625;

  float bankPeriodV = 8.0; // 64 m road-anchored bank period (vUv.y = s / 8.0)
  float bankPhase = fract(uv.y / bankPeriodV);
  float wOct1 = smoothstep(21.0, 26.5, spd);
  float wOct2 = smoothstep(42.0, 50.0, spd);
  float gapExtra = 0.08 * smoothstep(42.0, 66.7, spd);

  float amp = 0.0;
  float lonMask = 0.0;
  if (wOct1 < 0.001) {
    evalSpectrumOctave(bankPhase, bankPeriodV, fwV, 64.0, 0.85, gapExtra, amp, lonMask);
  } else if (wOct1 <= 0.999) {
    float a0, l0, a1, l1;
    evalSpectrumOctave(bankPhase, bankPeriodV, fwV, 64.0, 0.85, gapExtra, a0, l0);
    evalSpectrumOctave(bankPhase, bankPeriodV, fwV, 32.0, 0.85, gapExtra, a1, l1);
    amp = mix(a0, a1, wOct1);
    lonMask = mix(l0, l1, wOct1);
  } else if (wOct2 < 0.001) {
    evalSpectrumOctave(bankPhase, bankPeriodV, fwV, 32.0, 0.85, gapExtra, amp, lonMask);
  } else if (wOct2 <= 0.999) {
    float a1, l1, a2, l2;
    evalSpectrumOctave(bankPhase, bankPeriodV, fwV, 32.0, 0.85, gapExtra, a1, l1);
    evalSpectrumOctave(bankPhase, bankPeriodV, fwV, 24.0, 1.65, gapExtra, a2, l2);
    amp = mix(a1, a2, wOct2);
    lonMask = mix(l1, l2, wOct2);
  } else {
    evalSpectrumOctave(bankPhase, bankPeriodV, fwV, 24.0, 1.65, gapExtra, amp, lonMask);
  }

  // Preserve the 64 m macro wave silhouette beyond individual-bar Nyquist, then settle to peak-retaining farAmp.
  float nyquistBankV = fwV / bankPeriodV;
  float bankDetail = 1.0 - smoothstep(0.22, 0.62, nyquistBankV);
  float farAmp = mix(avgAmp, maxAmp, 0.52);
  float effAmp = clamp(mix(farAmp, amp, bankDetail), 0.0, 1.0);
  float activeBar = smoothstep(0.012, 0.045, effAmp);

  // Speed-adaptive contrast: keeps calm/mid natural while repressing weak channels & boosting peaks at high speed.
  float floorWeight = mix(0.82, 1.06, highSpd);
  float baseFloor = avgAmp * 0.62;
  float dynRange = max(maxAmp - baseFloor * floorWeight, 0.20);
  float relAmp = clamp((effAmp - baseFloor * floorWeight) / dynRange, 0.0, 1.0);
  float drive = mix(effAmp, relAmp, mix(0.55, 0.78, highSpd));
  float expCurve = mix(1.55, 2.15, highSpd);
  float barExtent = clamp(pow(drive, expCurve) * (0.55 + 0.55 * maxAmp), 0.0, 1.0);
  float chanW = maxChanW;
  float uNorm = clamp((absU - 0.024) / chanW, 0.0, 1.0);
  float barMaxU = 0.024 + chanW * barExtent;
  float litMask = bandCov(uv.x, fwU, 0.024, barMaxU) + bandCov(uv.x, fwU, -barMaxU, -0.024);

  vec3 barBase = mix(accentColor, starColor, 0.25);
  vec3 barHot = mix(accentColor, starHotPalette(starHeat), 0.55);
  float colorU = mix(uNorm, 0.45 * barExtent, smoothstep(0.08, 0.35, fwU));
  vec3 barCol = mix(barBase, barHot, smoothstep(0.22, 0.90, colorU));
  float barIntensity = (mix(0.95, 0.72, highSpd) + mix(0.80, 1.35, highSpd) * barExtent) * specDistFade;

  return spineCol + barCol * (lonMask * litMask * activeBar * barIntensity);
}
`;

export const RIBBON_FRAG = /* glsl */ `
precision highp float;
${IGN_GLSL}
${SAFE_MATH_GLSL}
${SOLAR_PALETTE_GLSL}
${SPECTRUM_STRIP_GLSL}

uniform samplerCube tNebulaCube;
uniform float uTime;
uniform vec3 uCamPos;
uniform float uCamDist;
uniform vec3 uStarDir;
uniform vec3 uStarColor;
uniform vec3 uAccentColor;
uniform float uStarHeat;
uniform float uSlopeBias;
uniform float uFilamentWave;
uniform float uFluxGlow;
uniform float uRailSpark;
uniform vec2 uHandoverRange;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vWorldTangent;
varying vec2 vUv;
varying float vSpineFactor;

void main() {
  // Evaluate all screen-space derivatives strictly BEFORE any discard so 2x2 helper lanes stay valid.
  float fwU = max(fwidth(vUv.x), 1e-4);
  float fwV = max(fwidth(vUv.y), 1e-4);

  float dist = length(vWorldPos - uCamPos);
  if (dist >= uHandoverRange.x) discard;

  vec3 n = safeNormalize(vWorldNormal, vec3(0.0, 1.0, 0.0));
  vec3 v = safeNormalize(uCamPos - vWorldPos, vec3(0.0, 0.0, 1.0));
  vec3 l = safeNormalize(uStarDir, vec3(0.0, 0.0, -1.0));
  float ndotv = clamp(abs(dot(n, v)), 0.001, 1.0);
  float fresnel = 0.06 + 0.94 * pow(max(1.0 - ndotv, 0.0), 4.0);
  float ndotl = clamp(dot(n, l), 0.0, 1.0);
  vec3 hVec = safeNormalize(l + v, n);
  float specTight = pow(clamp(dot(n, hVec), 0.0, 1.0), 96.0);

  // Baked analytical spline tangent & lateral frame (zero dFdx/dFdy derivative noise).
  vec3 tFwd = safeNormalize(vWorldTangent - n * dot(vWorldTangent, n), vec3(0.0, 0.0, -1.0));
  vec3 tRight = safeNormalize(cross(tFwd, n), vec3(1.0, 0.0, 0.0));
  float hR = dot(hVec, tRight) * 2.20;
  float hF = dot(hVec, tFwd) * 0.72;
  float hN = max(dot(hVec, n), 0.0);
  float anisoAlign = hN * inversesqrt(max(hR * hR + hF * hF + hN * hN, 1e-5));
  vec3 reflDir = reflect(-v, n);
  float sunReflTight = pow(clamp(dot(reflDir, l), 0.0, 1.0), 110.0);
  float sunReflBroad = pow(clamp(anisoAlign, 0.0, 1.0), 44.0);
  float galAng = uTime * (6.2831853 / 1500.0);
  float cg = cos(galAng), sg = sin(galAng);
  vec3 reflGDir = vec3(reflDir.x * cg - reflDir.z * sg, reflDir.y, reflDir.x * sg + reflDir.z * cg);
  vec4 envNebSample = texture(tNebulaCube, reflGDir);
  vec3 nebA, nebB;
  nebulaDualPalette(uStarHeat, uSlopeBias, nebA, nebB);
  vec3 rimTint = mix(nebB, starCorePalette(uStarHeat), 0.40);
  vec3 envNeb = nebA * envNebSample.r * (1.0 - 0.85 * envNebSample.a)
              + nebB * envNebSample.b
              + rimTint * envNebSample.g * 0.42;

  float absU = abs(vUv.x);
  float edgeW = max(0.015, fwU * 1.15);
  // Architectural profile zone masks matching 19-vertex cross-section in geometry.ts with pre-discard fwidth AA:
  float isGlass = 1.0 - smoothstep(0.725 - edgeW, 0.725 + edgeW, absU);
  float isNeonRail = bandCov(absU, fwU, 0.745, 0.845);
  float isMetalGuard = bandCov(absU, fwU, 0.875, 1.055);
  float isKeel = smoothstep(1.045, 1.12, absU);

  float wBlue = 1.0 - smoothstep(0.12, 0.24, uStarHeat);
  float wRed  = smoothstep(0.64, 0.84, uStarHeat);

  // Dark smoked-mirror glass base + restrained true-sky reflection + shoulder-compressed solar highlight.
  float rawSunSpec = sunReflBroad * (0.28 + 0.52 * fresnel) + sunReflTight * 1.95;
  float compressedSunSpec = rawSunSpec / (1.0 + 0.68 * rawSunSpec);
  vec3 glassBase = vec3(0.007, 0.010, 0.016)
    + envNeb * (0.14 + 0.36 * fresnel)
    + uStarColor * compressedSunSpec;

  // Embedded mirrored center spectrum strip layered cleanly beneath the smoked-glass reflections.
  vec3 spectrumCol = evalHighwaySpectrum(vUv, fwU, fwV, dist, uStarHeat, uStarColor, uAccentColor);
  float specPresence = clamp(max(spectrumCol.r, max(spectrumCol.g, spectrumCol.b)), 0.0, 1.0);
  vec3 glassDeckCol = glassBase + spectrumCol * (0.78 + 0.22 * ndotv);

  // Elevated glowing dual inner rails matched smoothly with FAR_RIBBON_FRAG railFade (260-680 m) to prevent handover seams.
  float railFade = pow(1.0 - smoothstep(260.0, 680.0, dist), 1.8);
  float railW = max(0.055, fwU * 1.4);
  float railCenter = (1.0 - smoothstep(0.0, railW, abs(absU - 0.79))) * (0.055 / railW);
  float railPower = (1.35 + 1.35 * uFluxGlow + 0.45 * uRailSpark) * (0.85 + 0.15 * sin(vUv.y * 3.0 - uTime * 4.5));
  vec3 railCol = mix(uAccentColor, starHotPalette(uStarHeat), 0.42 * railCenter) * railPower * (0.75 + 0.85 * railCenter) * railFade;

  // Taller brushed dark-metallic outer guardrails catching bright silvery/golden specular glints (Refs 1, 2, 6).
  float outerW = max(0.022, fwU * 1.4);
  float outerAccent = (1.0 - smoothstep(0.0, outerW, abs(absU - 1.01))) * (0.022 / outerW);
  vec3 metalBase = vec3(0.020, 0.024, 0.032) * (0.35 + 0.95 * ndotl)
    + mix(vec3(0.85, 0.90, 1.0), uStarColor, 0.55 + 0.30 * (1.0 - wBlue)) * (specTight * 1.45 + fresnel * 0.42)
    + envNeb * 0.35
    + uAccentColor * outerAccent * (0.65 + 0.80 * uFluxGlow);

  // Dark structural undercarriage keel (for looking down -30°).
  vec3 keelBase = vec3(0.012, 0.015, 0.022) * (0.35 + 0.75 * ndotl) + uStarColor * 0.12 * fresnel;

  // Climax central spine boost: subtly intensifies outer metallic contrast when narrowed into Ref 5 spine.
  vec3 col = glassDeckCol * isGlass
           + railCol * isNeonRail
           + metalBase * isMetalGuard
           + keelBase * isKeel;
  col += uAccentColor * vSpineFactor * isNeonRail * 0.45;

  // Elevated smoked-glass opacity subtly restrains lower mega-ring arcs while keeping embedded spectrum crisp.
  float centerSmoke = 0.08 * (1.0 - smoothstep(0.0, 0.70, absU));
  float glassAlpha = clamp(mix(0.68, 0.80, wBlue * 0.5 + wRed * 0.4) + 0.24 * fresnel + centerSmoke + specPresence * 0.18, 0.0, 0.95);
  float solidMask = clamp(isNeonRail + isMetalGuard + isKeel, 0.0, 1.0);
  float finalAlpha = mix(glassAlpha, 1.0, solidMask);
  gl_FragColor = vec4(col, finalAlpha);
}
`;

// ---------------------------------------------------------------------------
// G2b — Spaced Curved Structural Edge Brackets & Volumetric Chamfered Collar Rings
// Multi-zone aChannelMask: 0.0 = beveled dark gunmetal shell, 0.5 = sunlit inner metallic barrel,
// 1.0 = crisp inner HDR neon strip (matches G3 mega-ring aesthetic on sleeker G2b scale).
// ---------------------------------------------------------------------------
export const HARDWARE_VERT = /* glsl */ `
attribute float aChannelMask;
attribute vec2 aHwMeta;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vLocalPos;
varying float vChannelMask;
varying vec2 vHwMeta;

void main() {
  vLocalPos = position;
  vChannelMask = aChannelMask;
  vHwMeta = aHwMeta;
  vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = normalize(mat3(modelMatrix) * (mat3(instanceMatrix) * normal));
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const HARDWARE_FRAG = /* glsl */ `
precision highp float;
${IGN_GLSL}
${SAFE_MATH_GLSL}
${SOLAR_PALETTE_GLSL}

uniform samplerCube tNebulaCube;
uniform float uTime;
uniform vec3 uCamPos;
uniform vec3 uStarDir;
uniform vec3 uStarColor;
uniform vec3 uAccentColor;
uniform float uStarHeat;
uniform float uSlopeBias;
uniform float uFluxGlow;
uniform vec2 uNearOnlyFade;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vLocalPos;
varying float vChannelMask;
varying vec2 vHwMeta;

void main() {
  float dist = length(vWorldPos - uCamPos);
  float fadeCut = smoothstep(uNearOnlyFade.x, uNearOnlyFade.y, dist);
  float fadeAlpha = 1.0 - fadeCut;
  if (fadeAlpha <= 0.002) discard;

  vec3 n = safeNormalize(vWorldNormal, vec3(0.0, 1.0, 0.0));
  vec3 v = safeNormalize(uCamPos - vWorldPos, vec3(0.0, 0.0, 1.0));
  vec3 l = safeNormalize(uStarDir, vec3(0.0, 0.0, -1.0));
  float ndotl = clamp(dot(n, l), 0.0, 1.0);
  float ndotv = clamp(dot(n, v), 0.0, 1.0);
  float fresnel = pow(max(1.0 - ndotv, 0.0), 3.4);
  vec3 h = safeNormalize(l + v, n);
  vec3 reflDir = reflect(-v, n);

  // True-sky tNebulaCube reflection matching outer glass guardrails (eliminates lilac/violet noise glare).
  float galAng = uTime * (6.2831853 / 1500.0);
  float cg = cos(galAng), sg = sin(galAng);
  vec3 reflGDir = vec3(reflDir.x * cg - reflDir.z * sg, reflDir.y, reflDir.x * sg + reflDir.z * cg);
  vec4 envNebSample = texture(tNebulaCube, reflGDir);
  vec3 nebA, nebB;
  nebulaDualPalette(uStarHeat, uSlopeBias, nebA, nebB);
  vec3 envNeb = nebA * envNebSample.r * (1.0 - 0.85 * envNebSample.a)
              + nebB * envNebSample.b * 0.55;

  float isNeon = smoothstep(0.75, 0.90, vChannelMask);
  float isInnerMetal = smoothstep(0.25, 0.45, vChannelMask) * (1.0 - isNeon);
  float isShell = clamp(1.0 - isNeon - isInnerMetal, 0.0, 1.0);

  // Calm reactive glow & neon intensity smoothly with distance so distant fins stay sleek.
  float distPulse = mix(1.0, 0.20, smoothstep(110.0, 420.0, dist));
  float distGlow = mix(1.0, 0.38, smoothstep(140.0, 520.0, dist));
  float fluxLocal = uFluxGlow * distPulse;

  // 1) Sleek brushed dark titanium-graphite aerodynamic fins integrated with outer highway rails (FR-009 v11).
  float specShell = pow(clamp(dot(n, h), 0.0, 1.0), 72.0);
  float sunReflShell = pow(clamp(dot(reflDir, l), 0.0, 1.0), 22.0);
  vec3 shellCol = vec3(0.015, 0.018, 0.024) * (0.45 + 0.92 * ndotl)
    + envNeb * (0.18 + 0.30 * fresnel)
    + mix(vec3(0.92, 0.95, 1.0), uStarColor, 0.45) * (specShell * 0.50 + sunReflShell * 0.14)
    + mix(uStarColor, uAccentColor, 0.35) * fresnel * (0.16 * distGlow + 0.12 * fluxLocal);

  // 2) Polished curved inner barrel reflecting bright golden/thermal solar light + nebula sheen.
  float sunReflBroad = pow(clamp(dot(reflDir, l), 0.0, 1.0), 8.0);
  float sunReflMed   = pow(clamp(dot(reflDir, l), 0.0, 1.0), 32.0);
  float sunReflSharp = pow(clamp(dot(reflDir, l), 0.0, 1.0), 110.0);
  float wrapSun = clamp(dot(n, l) * 0.65 + 0.35, 0.0, 1.0);
  vec3 hotSolar = mix(uStarColor, starHotPalette(uStarHeat), 0.52);
  vec3 innerMetalCol = vec3(0.032, 0.038, 0.050) * (0.55 + 0.85 * wrapSun)
    + envNeb * (0.48 + 0.85 * fresnel)
    + uStarColor * (sunReflBroad * 0.85 + wrapSun * 0.24)
    + hotSolar * (sunReflMed * 1.45 + sunReflSharp * 2.10)
    + uAccentColor * (0.18 * distGlow + 0.22 * fluxLocal);

  // 3) Crisp inner HDR neon accent band.
  vec3 neonCol = mix(uAccentColor, starHotPalette(uStarHeat), 0.38) * (1.35 * distGlow + 1.15 * fluxLocal);

  vec3 col = shellCol * isShell + innerMetalCol * isInnerMetal + neonCol * isNeon;
  gl_FragColor = vec4(col, fadeAlpha);
}
`;

// ---------------------------------------------------------------------------
// G3 — Heavy 48-Segment Volumetric Mega-Ring Portals + Dual Neon Strips + Solar Inner Reflection
// Multi-zone aChannelMask:
//   0.0 = dark stepped titanium shell & beveled front face (with subtle nebula + bounce fill)
//   0.5 = wide polished curved inner metallic barrel reflecting intense sunlight
//   1.0 = dual HDR neon strips framing inner front & rear chamfers (+ climax plasma lightning)
// Writes alpha = 1.0 so mega-rings slice crepuscular god-rays cleanly!
// ---------------------------------------------------------------------------
export const RING_VERT = /* glsl */ `
attribute float aChannelMask;
attribute vec2 aRingMeta;
uniform vec3 uCamPos;
uniform float uIntroReveal;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vLocalPos;
varying float vChannelMask;
varying vec2 vRingMeta;
varying vec3 vRingAxis;
varying float vTubeScale;

void main() {
  vLocalPos = position;
  vChannelMask = aChannelMask;
  vRingMeta = aRingMeta;

  vec3 centerWorld = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz;
  vec3 toCam = uCamPos - centerWorld;
  float centerDist = length(toCam);
  vec3 viewDir = centerDist > 1e-4 ? toCam / centerDist : vec3(0.0, 0.0, 1.0);
  vec3 ringAxis = normalize(mat3(modelMatrix) * (mat3(instanceMatrix) * vec3(0.0, 0.0, 1.0)));
  float faceAlign = abs(dot(ringAxis, viewDir));
  float profileVis = mix(1.0, smoothstep(0.30, 0.76, faceAlign), smoothstep(260.0, 540.0, centerDist));
  vTubeScale = profileVis * clamp(uIntroReveal, 0.0, 1.0);

  float rXY = length(position.xy);
  vec2 radDir = rXY > 1e-4 ? position.xy / rXY : vec2(1.0, 0.0);
  vec3 ringCenter = vec3(radDir * 11.18, 0.0);
  vec3 pScaled = ringCenter + (position - ringCenter) * vTubeScale;

  vec4 wp = modelMatrix * instanceMatrix * vec4(pScaled, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = normalize(mat3(modelMatrix) * (mat3(instanceMatrix) * normal));
  vRingAxis = ringAxis;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const RING_FRAG = /* glsl */ `
precision highp float;
precision highp sampler3D;
${IGN_GLSL}
${SAFE_MATH_GLSL}
${SOLAR_PALETTE_GLSL}

uniform sampler3D tNoise;
uniform float uTime;
uniform float uSalt;
uniform vec3 uCamPos;
uniform vec3 uStarDir;
uniform vec3 uStarColor;
uniform vec3 uAccentColor;
uniform float uStarHeat;
uniform float uSlopeBias;
uniform float uFluxGlow;
uniform float uRingAccent;
uniform vec2 uHandoverRange;
uniform float uIntroReveal;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vLocalPos;
varying float vChannelMask;
varying vec2 vRingMeta;
varying vec3 vRingAxis;
varying float vTubeScale;

void main() {
  if (uIntroReveal <= 0.001) discard;
  if (vTubeScale <= 0.004) discard;
  float dist = length(vWorldPos - uCamPos);
  if (dist >= 480.0) discard;

  vec3 n = safeNormalize(vWorldNormal, vec3(0.0, 1.0, 0.0));
  vec3 v = safeNormalize(uCamPos - vWorldPos, vec3(0.0, 0.0, 1.0));
  vec3 l = safeNormalize(uStarDir, vec3(0.0, 0.0, -1.0));
  float ndotl = clamp(dot(n, l), 0.0, 1.0);
  float ndotv = clamp(dot(n, v), 0.0, 1.0);
  float fresnel = pow(max(1.0 - ndotv, 0.0), 3.0);
  vec3 h = safeNormalize(l + v, n);
  vec3 reflDir = reflect(-v, n);
  float spec = pow(clamp(dot(n, h), 0.0, 1.0), 48.0);

  // Analytical cosmic nebula reflection so both dark shell bevels and polished inner barrel stay alive in backlight.
  vec4 envTex = texture(tNoise, reflDir * 0.48 + vec3(uSalt * 0.37, 0.12, -uSalt * 0.29));
  vec3 nebA, nebB;
  nebulaDualPalette(uStarHeat, uSlopeBias, nebA, nebB);
  vec3 envNeb = mix(nebA, nebB, smoothstep(0.28, 0.72, envTex.g)) * (0.55 + 1.25 * envTex.r);

  // Sleek paneled dark industrial titanium shell with circumferential seams & subtle radial ribs.
  float ang = atan(vLocalPos.y, vLocalPos.x);
  float panelPhase = fract((ang / 6.2831853 + 0.5) * 16.0);
  float panelSeam = smoothstep(0.0, 0.04, panelPhase) * smoothstep(1.0, 0.96, panelPhase);
  float ribBand = 0.84 + 0.16 * sin(ang * 32.0 + vRingMeta.y * 6.28318);
  float rNorm = clamp((length(vLocalPos.xy) - 10.5) / 1.35, 0.0, 1.0);
  float recessAo = (0.48 + 0.52 * rNorm) * (0.74 + 0.26 * panelSeam);

  // Zone masks from multi-zone lathe geometry: 0.0 = outer shell, 0.5 = sunlit inner metallic barrel, 1.0 = dual neon strips.
  float isNeon = smoothstep(0.75, 0.90, vChannelMask);
  float isInnerBarrel = smoothstep(0.25, 0.45, vChannelMask) * (1.0 - isNeon);
  float isShell = clamp(1.0 - isNeon - isInnerBarrel, 0.0, 1.0);

  // Attenuate brightness calmly with distance so corridor discs stay steadily lit without beat strobing.
  float distPulse = mix(1.0, 0.18, smoothstep(120.0, 480.0, dist));
  float distGlow = mix(1.0, 0.36, smoothstep(150.0, 620.0, dist));
  float steadyFill = 0.08 * clamp(uFluxGlow, 0.0, 1.0) * distPulse + 0.02 * clamp(uRingAccent, 0.0, 1.0) * distPulse;

  // 1) Sleek dark beveled titanium shell: crisp metallic gunmetal with sharp titanium-vs-trim separation.
  float sunReflBevel = pow(clamp(dot(reflDir, l), 0.0, 1.0), 18.0);
  float innerBounce = exp(-rNorm * 5.8) * (0.24 * distGlow + 0.04 * distPulse);
  float outerRimAccent = smoothstep(0.95, 1.0, rNorm) * (0.08 * distGlow);
  vec3 shell = vec3(0.013, 0.016, 0.024) * recessAo * (0.40 + 0.85 * ndotl)
             + envNeb * (0.14 + 0.34 * fresnel) * recessAo
             + uStarColor * (0.48 * spec * ribBand + 0.28 * sunReflBevel * ribBand + 0.14 * fresnel)
             + uAccentColor * (innerBounce + outerRimAccent);

  // Seamless 360°-periodic organic plasma arcs via unit-circle (cos(ang), sin(ang)) sampling in tNoise (zero 9-o'clock seam).
  float climaxPlasma = clamp(vRingMeta.x, 0.0, 1.0);
  float zNorm = clamp(vLocalPos.z / 0.62, -1.0, 1.0);
  vec2 ringUnit = vec2(cos(ang), sin(ang));
  vec4 pN1 = texture(tNoise, vec3(ringUnit * 1.35 + vec2(vRingMeta.y * 3.1, -vRingMeta.y * 2.3), uTime * 0.42));
  vec4 pN2 = texture(tNoise, vec3(ringUnit * 3.20 + vec2(-vRingMeta.y * 1.7, vRingMeta.y * 4.1), -uTime * 0.68 + vRingMeta.y * 5.7));
  float arcCenter = (pN1.r - 0.5) * 0.95 + (pN2.g - 0.5) * 0.45;
  float burstMask = smoothstep(0.32, 0.78, pN1.g * 0.65 + pN2.b * 0.35);
  float boltA = exp(-abs(zNorm - arcCenter) * 24.0) * (0.45 + 0.55 * burstMask);
  float boltB = exp(-abs(zNorm + arcCenter * 0.72) * 28.0) * smoothstep(0.40, 0.85, pN2.r);
  float hotspots = pow(clamp(pN1.b * 0.55 + pN2.a * 0.45, 0.0, 1.0), 3.4);
  float lightning = (boltA * 1.10 + boltB * 0.70 + hotspots * 0.55) * climaxPlasma * distPulse;

  // 2) Polished curved inner metallic barrel with restrained cool nebula reflection and shoulder-compressed climax radiance.
  float sunReflBroad = pow(clamp(dot(reflDir, l), 0.0, 1.0), 6.5);
  float sunReflMed   = pow(clamp(dot(reflDir, l), 0.0, 1.0), 26.0);
  float sunReflSharp = pow(clamp(dot(reflDir, l), 0.0, 1.0), 96.0);
  float wrapSun = clamp(dot(n, l) * 0.65 + 0.35, 0.0, 1.0);
  float barrelBrush = 0.88 + 0.12 * sin(vLocalPos.z * 26.0 + ang * 16.0);
  float edgeSpill = smoothstep(0.72, 0.98, abs(vLocalPos.z) / 0.48);
  vec3 hotSolar = mix(uStarColor, starHotPalette(uStarHeat), 0.55);
  vec3 barrelBase = vec3(0.020, 0.024, 0.034) * recessAo * (0.48 + 0.85 * wrapSun)
                  + envNeb * (0.16 + 0.35 * fresnel) * barrelBrush;
  vec3 barrelHi = uStarColor * (sunReflBroad * 0.95 + wrapSun * 0.28) * barrelBrush
                + hotSolar * (sunReflMed * 1.50 + sunReflSharp * 2.25) * barrelBrush
                + mix(uAccentColor, hotSolar, 0.30) * edgeSpill * (0.32 * distGlow + steadyFill)
                + vec3(1.0, 0.94, 0.72) * lightning * 2.1;
  vec3 innerBarrel = barrelBase + barrelHi / (1.0 + 0.55 * barrelHi);

  // 3) Dual steady always-lit HDR neon accent strips with smooth highlight shoulder compression.
  float neonPower = 0.86 * distGlow + steadyFill;
  vec3 neonRaw = mix(uAccentColor, starHotPalette(uStarHeat), 0.42) * neonPower
               + vec3(1.0, 0.95, 0.78) * lightning * 1.65;
  vec3 neonStrip = neonRaw / (1.0 + 0.55 * neonRaw);

  vec3 col = shell * isShell + innerBarrel * isInnerBarrel + neonStrip * isNeon;
  // Subtle plasma & neon spill onto adjacent front bevel during high-energy climaxes.
  col += vec3(1.0, 0.88, 0.55) * lightning * exp(-rNorm * 8.0) * isShell * 0.48;
  col *= smoothstep(0.004, 0.32, vTubeScale);
  gl_FragColor = vec4(col, 1.0);
}
`;

// ---------------------------------------------------------------------------
// G3b — Floating Beat-Synchronized Glossy Dark Obsidian Tori (Unison Radial Pulse + Rim Resonance)
// ---------------------------------------------------------------------------
export const TORUS_VERT = /* glsl */ `
attribute vec2 aTorusMeta;
uniform float uTime;
uniform vec3 uCamPos;
uniform vec2 uNearOnlyFade;
uniform vec3 uStarDir;
uniform float uStarRadiusRad;
uniform float uIntroReveal;
uniform float uRingBeatPulse;
uniform float uRingBeatAge;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying float vPhi;
varying float vSeedPhase;
varying float vLocalZ;

void main() {
  float phase = aTorusMeta.y * 6.28318;
  float phi = atan(position.y, position.x);
  vPhi = phi;
  vSeedPhase = aTorusMeta.y;
  vLocalZ = position.z;

  vec3 centerWorld = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz;
  float centerDist = length(centerWorld - uCamPos);
  float farScale = 1.0 - smoothstep(uNearOnlyFade.x + 40.0, uNearOnlyFade.y, centerDist);
  float torusScale = farScale * clamp(uIntroReveal, 0.0, 1.0);

  // Unison outward radial expansion (+12% major radius, constant slender tube thickness) + rim standing-wave vibration (< 1.18).
  float xyLen = length(position.xy);
  vec2 radDir = xyLen > 1e-4 ? position.xy / xyLen : vec2(1.0, 0.0);
  float vibHarm = sin(uRingBeatAge * 44.0) * cos(phi * 3.0 + phase)
                + 0.55 * sin(uRingBeatAge * 68.0 + 1.1) * sin(phi * 5.0 - phase * 0.5);
  float vibRadial = 0.038 * uRingBeatPulse * vibHarm;
  float vibAxial = 0.035 * uRingBeatPulse * sin(uRingBeatAge * 52.0 + phi * 2.0 + phase);
  float radialExpand = 0.12 * uRingBeatPulse + vibRadial;

  vec3 pDef = vec3(
    position.xy + radDir * radialExpand,
    position.z + vibAxial
  ) * torusScale;
  vec3 nDef = normalize(normal + vec3(radDir * (vibRadial * 1.4), vibAxial * 1.8));

  float a = uTime * aTorusMeta.x + phase;
  float ca = cos(a), sa = sin(a);
  vec3 rp = vec3(pDef.x * ca - pDef.z * sa, pDef.y, pDef.x * sa + pDef.z * ca);
  vec3 rn = vec3(nDef.x * ca - nDef.z * sa, nDef.y, nDef.x * sa + nDef.z * ca);
  vec4 wp = modelMatrix * instanceMatrix * vec4(rp, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = normalize(mat3(modelMatrix) * (mat3(instanceMatrix) * rn));
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const TORUS_FRAG = /* glsl */ `
precision highp float;
${IGN_GLSL}
${SAFE_MATH_GLSL}
uniform vec3 uCamPos;
uniform vec3 uStarDir;
uniform vec3 uStarColor;
uniform vec3 uAccentColor;
uniform float uStarRadiusRad;
uniform vec2 uNearOnlyFade;
uniform float uRingBeatPulse;
uniform float uRingBeatAge;
uniform float uIntroReveal;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying float vPhi;
varying float vSeedPhase;
varying float vLocalZ;

void main() {
  // Pre-discard derivatives so 2x2 helper pixels stay valid across all edge/outline filters.
  vec3 n = safeNormalize(vWorldNormal, vec3(0.0, 1.0, 0.0));
  vec3 v = safeNormalize(uCamPos - vWorldPos, vec3(0.0, 0.0, 1.0));
  float ndotv = clamp(dot(n, v), 0.0, 1.0);
  float fwZ = fwidth(vLocalZ);
  float fwN = length(fwidth(n)) + fwidth(ndotv);

  if (uIntroReveal <= 0.001) discard;
  float dist = length(vWorldPos - uCamPos);
  float fadeAlpha = 1.0 - smoothstep(uNearOnlyFade.x, uNearOnlyFade.y, dist);
  if (fadeAlpha <= 0.004) discard;

  float alpha = fadeAlpha * clamp(uIntroReveal, 0.0, 1.0);
  if (alpha < 0.04) discard;
  vec3 l = safeNormalize(uStarDir, vec3(0.0, 0.0, -1.0));
  float ndotl = clamp(dot(n, l), 0.0, 1.0);
  float rimFilter = 1.0 / (1.0 + fwN * fwN * 1.25);
  float fresnel = pow(max(1.0 - ndotv, 0.0), 3.8) * rimFilter;
  vec3 h = safeNormalize(l + v, n);
  float specSharp = pow(clamp(dot(n, h), 0.0, 1.0), 110.0) * rimFilter;
  float specBroad = pow(clamp(dot(n, h), 0.0, 1.0), 18.0);

  // Smoothly reduce glow and beat-blinking intensity at distance so distant rings stay calm and non-distracting.
  float distPulse = mix(1.0, 0.14, smoothstep(95.0, 360.0, dist));
  float distGlow = mix(1.0, 0.34, smoothstep(130.0, 480.0, dist));

  // Glossy dark obsidian core preserving deep black interior on beats; illumination concentrates on rim & equatorial line.
  float eqW = max(0.022, fwZ * 1.10);
  float eqLine = exp(-pow(vLocalZ / eqW, 2.0)) * (0.022 / eqW);
  vec3 base = vec3(0.009, 0.012, 0.018) * (0.24 + 0.80 * ndotl)
            + uStarColor * (specBroad * 0.22 + fresnel * 0.34) * mix(1.0, 0.55, smoothstep(160.0, 520.0, dist))
            + mix(vec3(1.0), uStarColor, 0.35) * specSharp * 1.55 * mix(1.0, 0.45, smoothstep(140.0, 480.0, dist))
            + uAccentColor * (0.02 + 0.24 * fresnel + 0.22 * eqLine) * distGlow;

  // Unison beat-synchronized sharp outer Fresnel rim + slender equatorial line crossing Bloom 1.05 without flat wash.
  float shimmer = 0.88 + 0.12 * cos(vPhi * 3.0 + vSeedPhase * 6.28318 + uRingBeatAge * 26.0);
  vec3 glowTint = mix(uAccentColor, mix(vec3(1.0), uStarColor, 0.40), 0.32);
  vec3 beatGlow = glowTint * (uRingBeatPulse * distPulse) * shimmer * (0.04 + 1.95 * fresnel + 1.75 * eqLine + 0.35 * specBroad);

  gl_FragColor = vec4(base + beatGlow, alpha);
}
`;

// ---------------------------------------------------------------------------
// G8b — 1/2-Res 3D Volumetric Raymarched Close Nebula Clouds (Closed BackSide Ellipsoids)
// Intersects camera ray against each local unit ellipsoid [max(0.25, tNear), min(tFar, sceneDepth)]
// reading the resolved DepthTexture, and marches 8 IGN-jittered Beer-Lambert steps in world-anchored tNoise 64³.
// Never looks paper-thin from any angle and never vanishes when approaching or flying through the mist!
// ---------------------------------------------------------------------------
export const CANYON_PILLAR_VERT = /* glsl */ `
attribute vec4 aPillarMeta;

uniform vec3 uCamPos;

varying vec3 vWorldPos;
varying vec3 vLocalPos;
varying vec3 vLocalCam;
varying vec4 vPillarMeta;

void main() {
  vLocalPos = position;
  vPillarMeta = aPillarMeta;

  // Analytically invert strictly orthogonal scaled instanceMatrix columns [sx*e0, sy*e1, sz*e2, center].
  vec3 c0 = instanceMatrix[0].xyz;
  vec3 c1 = instanceMatrix[1].xyz;
  vec3 c2 = instanceMatrix[2].xyz;
  vec3 center = instanceMatrix[3].xyz;
  vec3 camRel = uCamPos - center;
  vLocalCam = vec3(
    dot(camRel, c0) / max(dot(c0, c0), 1e-4),
    dot(camRel, c1) / max(dot(c1, c1), 1e-4),
    dot(camRel, c2) / max(dot(c2, c2), 1e-4)
  );

  vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const CANYON_PILLAR_FRAG = /* glsl */ `
precision highp float;
precision highp sampler3D;
${IGN_GLSL}
${SOLAR_PALETTE_GLSL}

uniform sampler3D tNoise;
uniform sampler2D tDepth;
uniform float uTime;
uniform vec3 uCamPos;
uniform vec3 uCamFwd;
uniform float uCamNear;
uniform float uCamFar;
uniform vec2 uInvRes;
uniform vec2 uSceneTexel;
uniform vec3 uStarDir;
uniform vec3 uStarColor;
uniform float uStarHeat;
uniform vec2 uFadeRange;
uniform float uIntroReveal;

varying vec3 vWorldPos;
varying vec3 vLocalPos;
varying vec3 vLocalCam;
varying vec4 vPillarMeta;

float linearViewZ(float d, float nearP, float farP) {
  float ndc = d * 2.0 - 1.0;
  return (2.0 * nearP * farP) / max(farP + nearP - ndc * (farP - nearP), 1e-4);
}

void main() {
  if (uIntroReveal <= 0.001) discard;
  vec3 toBack = vWorldPos - uCamPos;
  float distToBack = length(toBack);
  if (distToBack < 0.2) discard;
  vec3 worldRay = toBack / distToBack;

  // Ray in local ellipsoid coordinates parameterized directly by world-space distance t (meters).
  vec3 ro = vLocalCam;
  vec3 rd = (vLocalPos - vLocalCam) / distToBack;

  // Analytic ray vs. unit sphere (exact 3D ellipsoid in world space, zero box-corner artifacts).
  float a = dot(rd, rd);
  float b = dot(ro, rd);
  float c = dot(ro, ro) - 1.0;
  float disc = b * b - a * c;
  if (disc <= 0.0) discard;

  float sqrtD = sqrt(disc);
  float tEnter = (-b - sqrtD) / max(a, 1e-8);
  float tExit  = (-b + sqrtD) / max(a, 1e-8);
  if (tExit <= 0.25) discard;

  // Clamp entry to near lens so approaching or flying INSIDE the nebula stays completely continuous!
  float t0 = max(tEnter, 0.25);

  // Center-texel depth lookup (eliminates 2x2 dilation stair-steps along reflective glass highway edge).
  vec2 screenUv = clamp(gl_FragCoord.xy * uInvRes, vec2(0.001), vec2(0.999));
  float rawDepth = textureLod(tDepth, screenUv, 0.0).r;

  float cosView = max(dot(worldRay, uCamFwd), 0.05);
  float sceneDist = rawDepth >= 0.99995 ? 1e5 : (linearViewZ(rawDepth, uCamNear, uCamFar) / cosView);
  float t1 = min(tExit, sceneDist);
  if (t1 <= t0 + 0.25) discard;

  // Harmonize close volumetric mist palette cleanly with the solar palette (zero violet/pink/emerald leakage).
  float cm = vPillarMeta.x;
  vec3 nebA, nebB;
  nebulaDualPalette(uStarHeat, 0.0, nebA, nebB);
  vec3 cloudHue = mix(nebA * 1.75, nebB * 1.55, cm);

  // Forward scattering toward the Living Star (Henyey-Greenstein-inspired backlit nebula glow).
  float cosSun = dot(worldRay, normalize(uStarDir));
  float forwardScatter = 0.45 + 0.85 * pow(max(cosSun * 0.5 + 0.5, 0.0), 3.0);

  const int STEPS = 12;
  float marchLen = min(t1 - t0, 320.0);
  float stepLen = marchLen / float(STEPS);
  float jitter = ign(gl_FragCoord.xy);
  vec3 seedShift = vec3(vPillarMeta.z * 3.7, -uTime * 0.008, vPillarMeta.z * 5.3);
  vec3 sunStep = normalize(uStarDir) * 0.095;

  float T = 1.0;
  vec3 accum = vec3(0.0);

  for (int i = 0; i < STEPS; i++) {
    float t = t0 + (float(i) + jitter) * stepLen;
    vec3 lp = ro + rd * t;
    float r2 = dot(lp, lp);
    if (r2 >= 1.0) continue;

    float nearSoft = smoothstep(2.0, 14.0, t);
    float farFade = smoothstep(uFadeRange.y * 1.15, uFadeRange.x * 0.82, t);
    float depthSoft = smoothstep(0.0, 22.0, sceneDist - t);
    if (nearSoft * farFade * depthSoft < 0.005) continue;

    // World-anchored 3D noise sampling with organic noise-warped radial boundary (eliminates oval ellipsoid outlines).
    vec3 wp = uCamPos + worldRay * t;
    vec3 sampleP = wp * 0.0044 + seedShift;
    vec4 n0 = textureLod(tNoise, sampleP, 0.0);
    vec4 n1 = textureLod(tNoise, sampleP * 2.15 + (n0.rgb - 0.5) * 0.30, 0.0);
    float radialWarp = clamp(r2 + (n0.r - 0.5) * 0.42 + (n1.g - 0.5) * 0.18, 0.0, 1.0);
    float env = pow(max(1.0 - radialWarp, 0.0), 1.85) * mix(1.05, 0.82, clamp(lp.y * 0.5 + 0.5, 0.0, 1.0));
    float mask = env * nearSoft * farFade * depthSoft;
    if (mask < 0.005) continue;

    float rawD = n0.r * 0.62 + n1.b * 0.38;
    float d = smoothstep(0.28, 0.80, rawD * (0.48 + 1.12 * env)) * mask * vPillarMeta.y;
    if (d < 0.003) continue;

    // 1 directional scattering tap toward the Sun for deeper absorbing dark dust cores + sunlit ionized rims.
    float dSun = textureLod(tNoise, sampleP + sunStep, 0.0).r;
    float selfShadow = exp(-max(dSun - 0.26, 0.0) * 2.5);
    float dustCore = smoothstep(0.34, 0.78, n0.a * 0.65 + n1.a * 0.35);

    vec3 darkDust = vec3(0.003, 0.005, 0.011) + cloudHue * 0.08;
    vec3 mistLit = cloudHue * (0.85 + 0.72 * selfShadow * forwardScatter)
                 + uStarColor * (0.36 * selfShadow * forwardScatter * (1.0 - 0.72 * dustCore));
    vec3 scatter = mix(mistLit, darkDust, dustCore * 0.78);

    float sigma = d * 0.0145;
    float stepT = exp(-sigma * stepLen);
    accum += T * scatter * (1.0 - stepT);
    T *= stepT;
    if (T < 0.05) break;
  }

  float rawAlpha = clamp(1.0 - T, 0.0, 1.0);
  if (rawAlpha < 0.004) discard;
  float alpha = min(rawAlpha, 0.78) * clamp(uIntroReveal, 0.0, 1.0);
  if (alpha < 0.003) discard;
  accum *= alpha / rawAlpha;
  gl_FragColor = vec4(accum, alpha);
}
`;

// ---------------------------------------------------------------------------
// G4a — Backlit Craggy Rocky Asteroid Silhouettes (Ref 4 — ZERO cartoon cyan veins!)
// Writes alpha = 1.0 so boulders cast dramatic crepuscular god-ray shadows!
// ---------------------------------------------------------------------------
export const ASTEROID_VERT = /* glsl */ `
attribute vec4 aSpin;
attribute vec4 aAstMeta;
uniform float uTime;
uniform vec3 uCamPos;
uniform vec2 uNearOnlyFade;
uniform float uFarMinDiam;
uniform float uIntroReveal;
uniform vec3 uStarDir;
uniform float uStarRadiusRad;
uniform float uAsteroidZoneBlend;
uniform vec3 uBhDir;
uniform float uBhClearStrength;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vObjPos;
varying vec4 vAstMeta;
varying float vApproxDiam;
varying mat3 vObjToWorldN;

vec3 rotateAxis(vec3 p, vec3 axis, float angle) {
  float c = cos(angle);
  float s = sin(angle);
  return p * c + cross(axis, p) * s + axis * dot(axis, p) * (1.0 - c);
}

void main() {
  float angle = aSpin.w * uTime;
  vec3 axis = normalize(aSpin.xyz);
  vec3 rp = rotateAxis(position, axis, angle);
  vec3 rn = rotateAxis(normal, axis, angle);
  vObjPos = position;
  vAstMeta = aAstMeta;

  float sx = length(instanceMatrix[0].xyz);
  float sy = length(instanceMatrix[1].xyz);
  float sz = length(instanceMatrix[2].xyz);
  vApproxDiam = 2.0 * max(sx, max(sy, sz));

  // Smooth vertex-level scale attenuation (small, intro reveal, Black Hole pocket, upcoming solar-suppressed) with zero IGN stipple.
  vec3 centerWorld = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz;
  float centerDist = length(centerWorld - uCamPos);
  vec3 cView = centerDist > 1e-4 ? (centerWorld - uCamPos) / centerDist : vec3(0.0, 0.0, -1.0);
  float introScale = clamp(uIntroReveal, 0.0, 1.0);
  float smallScale = 1.0;
  if (uFarMinDiam > 0.5 && vApproxDiam < uFarMinDiam) {
    smallScale = 1.0 - smoothstep(uNearOnlyFade.x, uNearOnlyFade.y, centerDist);
  }
  float solarScale = 1.0;
  if (uAsteroidZoneBlend < 0.99 && centerDist > 240.0) {
    float cStarAng = acos(clamp(dot(cView, normalize(uStarDir)), -1.0, 1.0));
    float farUpcoming = smoothstep(240.0, 340.0, centerDist) * (1.0 - clamp(uAsteroidZoneBlend, 0.0, 1.0));
    float starMask = 1.0 - smoothstep(uStarRadiusRad * 1.10, uStarRadiusRad * 1.45, cStarAng);
    solarScale = clamp(1.0 - farUpcoming * starMask, 0.0, 1.0);
  }
  float bhScale = 1.0;
  if (uBhClearStrength > 0.01) {
    float bhCos = dot(cView, normalize(uBhDir));
    float bhMask = smoothstep(0.925, 0.9510565, bhCos) * clamp(uBhClearStrength, 0.0, 1.0);
    bhScale = clamp(1.0 - bhMask, 0.0, 1.0);
  }
  float spawnScale = introScale * smallScale * solarScale * bhScale;

  vec4 wp = modelMatrix * instanceMatrix * vec4(rp * spawnScale, 1.0);
  vWorldPos = wp.xyz;
  mat3 normalMat = transpose(inverse(mat3(instanceMatrix)));
  mat3 spinMat = mat3(
    rotateAxis(vec3(1.0, 0.0, 0.0), axis, angle),
    rotateAxis(vec3(0.0, 1.0, 0.0), axis, angle),
    rotateAxis(vec3(0.0, 0.0, 1.0), axis, angle)
  );
  mat3 objToWorld = mat3(modelMatrix) * (normalMat * spinMat);
  float meanColLen = max((length(objToWorld[0]) + length(objToWorld[1]) + length(objToWorld[2])) / 3.0, 1e-4);
  vObjToWorldN = objToWorld / meanColLen;
  vWorldNormal = normalize(mat3(modelMatrix) * (normalMat * rn));
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const ASTEROID_FRAG = /* glsl */ `
precision highp float;
precision highp sampler3D;
${IGN_GLSL}
${SAFE_MATH_GLSL}
${SOLAR_PALETTE_GLSL}

uniform sampler3D tNoise;
uniform vec3 uCamPos;
uniform vec3 uStarDir;
uniform vec3 uStarColor;
uniform float uStarHeat;
uniform float uRimBoost;
uniform vec2 uHandoverRange;
uniform vec2 uNearOnlyFade;
uniform float uFarMinDiam;
uniform float uIntroReveal;
uniform float uStarRadiusRad;
uniform float uAsteroidZoneBlend;
uniform vec3 uBhDir;
uniform float uBhClearStrength;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vObjPos;
varying vec4 vAstMeta;
varying float vApproxDiam;
varying mat3 vObjToWorldN;

// 10 deterministic spherical impact craters per asteroid (C¹-smooth analytical gradients + pixel-chord AA).
// Returns vec3(heightOffset, bowlMask [0..1], rimMask [0..1]) and outputs anti-aliased object-space surface height gradient.
vec3 evalCratersAnalytical(vec3 dir, float seedOff, float pxChord, out vec3 outGradObj) {
  float hSum = 0.0;
  float bowlMax = 0.0;
  float rimMax = 0.0;
  outGradObj = vec3(0.0);
  for (int i = 0; i < 10; i++) {
    float fi = float(i);
    float s0 = fract(sin(fi * 127.1 + seedOff * 311.7) * 43758.5453);
    float s1 = fract(sin(fi * 269.5 + seedOff * 183.3) * 43758.5453);
    float s2 = fract(sin(fi * 419.2 + seedOff * 521.9) * 43758.5453);
    float cz = s0 * 2.0 - 1.0;
    float phi = s1 * 6.2831853;
    float sr = sqrt(max(0.0, 1.0 - cz * cz));
    vec3 cDir = vec3(sr * cos(phi), cz, sr * sin(phi));
    float rad = i < 4 ? mix(0.22, 0.36, s2) : mix(0.10, 0.19, s2);
    vec3 diff = dir - cDir;
    float chord = length(diff);
    float u = chord / rad;
    if (u < 1.32) {
      float depthW = i < 4 ? 1.0 : 0.72;
      float q = clamp(u / 0.86, 0.0, 1.0);
      float s = 1.0 - q * q;
      float bowl = s * s;
      float dBowlDu = (-4.0 / 0.86) * q * s;

      float rimArg = (u - 0.88) / 0.17;
      float g = exp(-rimArg * rimArg);
      float tWin = clamp((1.32 - u) / 0.28, 0.0, 1.0);
      float win = tWin * tWin * (3.0 - 2.0 * tWin);
      float dWinDu = (u > 1.04 && u < 1.32) ? (-6.0 * tWin * (1.0 - tWin) / 0.28) : 0.0;
      float dGDu = g * (-2.0 * (u - 0.88) / (0.17 * 0.17));
      float rim = g * win;
      float dRimDu = dGDu * win + g * dWinDu;

      hSum += (rim * 0.28 - bowl * 0.82) * depthW;
      bowlMax = max(bowlMax, bowl * depthW);
      rimMax = max(rimMax, rim * depthW);

      if (chord > 1e-4) {
        float dHdu = (dRimDu * 0.28 - dBowlDu * 0.82) * depthW;
        vec3 dChordDir = (diff - dir * dot(diff, dir)) / chord;
        float ratio = pxChord / max(rad * 0.18, 1e-4);
        float aaFade = 1.0 / (1.0 + ratio * ratio);
        outGradObj += dChordDir * ((dHdu / rad) * aaFade);
      }
    }
  }
  return vec3(clamp(hSum, -1.1, 0.5), clamp(bowlMax, 0.0, 1.0), clamp(rimMax, 0.0, 1.0));
}

void main() {
  vec3 baseN = safeNormalize(vWorldNormal, vec3(0.0, 1.0, 0.0));
  // Evaluate screen-space facet & normal derivatives strictly BEFORE any discard so 2x2 helper lanes stay valid.
  vec3 rawFacet = cross(dFdx(vWorldPos), dFdy(vWorldPos));
  vec3 facetN = dot(rawFacet, rawFacet) > 1e-10 ? normalize(rawFacet) : baseN;
  if (dot(facetN, baseN) < 0.0) facetN = -facetN;
  vec3 v = safeNormalize(uCamPos - vWorldPos, vec3(0.0, 0.0, 1.0));
  float baseNdotv = clamp(dot(baseN, v), 0.0, 1.0);
  float fwN = length(fwidth(baseN)) + fwidth(baseNdotv);

  if (uIntroReveal <= 0.001) discard;

  float dist = length(vWorldPos - uCamPos);
  bool isSmall = vApproxDiam < uFarMinDiam;
  if (!isSmall && dist >= 580.0) discard;
  vec2 fadeBounds = isSmall ? uNearOnlyFade : uHandoverRange;
  float fadeCut = smoothstep(fadeBounds.x, fadeBounds.y, dist);
  if (isSmall && fadeCut >= 0.995) discard;
  float smallSpawnDim = isSmall ? mix(0.28, 1.0, smoothstep(uNearOnlyFade.y, uNearOnlyFade.x, dist)) : 1.0;

  float seedOff = vAstMeta.x;
  float variantRoll = vAstMeta.y;
  float mineralTint = vAstMeta.z;
  float crackFreq = vAstMeta.w;

  float fireMix = smoothstep(0.54, 0.72, uStarHeat);
  float iceMix = 1.0 - smoothstep(0.16, 0.25, uStarHeat);
  float isLava = step(0.52, variantRoll) * fireMix;
  float isIce = (1.0 - step(0.48, variantRoll)) * iceMix;

  vec3 l = safeNormalize(uStarDir, vec3(0.0, 0.0, -1.0));
  // FR-008 (v11): Suppress far upcoming asteroids (> 240 m) across the Living Star disc outside Asteroid Stretches.
  if (uAsteroidZoneBlend < 0.99 && dist > 240.0) {
    float starAng = acos(clamp(dot(-v, l), -1.0, 1.0));
    float outOfBelt = 1.0 - clamp(uAsteroidZoneBlend, 0.0, 1.0);
    float farUpcoming = smoothstep(240.0, 340.0, dist) * outOfBelt;
    float starMask = 1.0 - smoothstep(uStarRadiusRad * 1.10, uStarRadiusRad * 1.45, starAng);
    float keepProb = 1.0 - farUpcoming * starMask;
    if (keepProb < 0.02) discard;
  }
  // FR-010 (v11): Preserve an uncluttered >= 18° pocket around the Black Hole event horizon during peak framing.
  if (uBhClearStrength > 0.01) {
    float bhCos = dot(-v, safeNormalize(uBhDir, vec3(0.0, 0.0, -1.0)));
    float bhMask = smoothstep(0.925, 0.9510565, bhCos) * clamp(uBhClearStrength, 0.0, 1.0);
    if (bhMask > 0.96) discard;
  }
  vec3 seedVec = vec3(seedOff * 7.31, seedOff * 13.7, seedOff * 5.13);
  float geoSunGate = smoothstep(-0.10, 0.22, dot(baseN, l));
  float sunRimWeight = smoothstep(-0.25, 0.45, dot(baseN, l));
  float silDamp = smoothstep(0.05, 0.35, clamp(dot(baseN, v), 0.0, 1.0));
  vec3 nebA, nebB;
  nebulaDualPalette(uStarHeat, 0.0, nebA, nebB);
  vec3 ambNebBase = mix(nebA, nebB, 0.45) * 0.012;

  float rimFilter = 1.0 / (1.0 + fwN * fwN * 1.35);
  float farSilSmooth = mix(1.0, smoothstep(0.02, 0.10, baseNdotv), smoothstep(180.0, 420.0, dist));

  // Distance shader LOD: >= 380 m uses 1 mip-friendly lookup; crater gradients already fade to 0 by 340 m for zero LOD pop.
  if (dist >= 380.0) {
    vec4 nCoarse = textureLod(tNoise, vObjPos * 1.45 + seedVec, 0.0);
    vec3 coarseBumpW = vObjToWorldN * ((nCoarse.rgb - 0.5) * 0.34);
    vec3 tangCoarse = (coarseBumpW - baseN * dot(coarseBumpW, baseN)) * silDamp;
    vec3 n = safeNormalize(baseN + tangCoarse, baseN);
    float nv = dot(n, v);
    if (nv < 0.06) n = safeNormalize(n + v * (0.06 - nv), baseN);
    float ndotl = clamp(dot(n, l), 0.0, 1.0);
    float ndotv = clamp(dot(n, v), 0.0, 1.0);
    float backlit = clamp(0.32 + 0.68 * clamp(dot(-v, l), 0.0, 1.0), 0.0, 1.0);
    float rim = pow(max(1.0 - ndotv, 0.0), 3.6) * backlit * rimFilter * farSilSmooth;
    float eclipseRim = pow(max(1.0 - ndotv, 0.0), 5.2) * pow(clamp(dot(-v, l), 0.0, 1.0), 2.5) * 0.42 * rimFilter * farSilSmooth;

    vec3 basaltBase = mix(vec3(0.007, 0.007, 0.009), vec3(0.022, 0.016, 0.014), mineralTint);
    vec3 mineralCol = basaltBase * (0.25 + 0.75 * nCoarse.b) * (0.18 + 0.92 * ndotl)
                    + ambNebBase
                    + uStarColor * (0.10 * ndotl + rim * (0.75 + 0.75 * uRimBoost) * sunRimWeight + eclipseRim);

    if (isLava > 0.01) {
      float sunMaskFire = smoothstep(-0.10, 0.40, dot(n, l)) * geoSunGate;
      vec3 charred = vec3(0.004, 0.004, 0.005) * (0.45 + 0.55 * nCoarse.b) * (0.20 + 0.75 * ndotl)
                   + uStarColor * (0.032 * ndotl + rim * (0.18 + 0.14 * uRimBoost) * sunMaskFire);
      float sparseVein = smoothstep(0.78, 0.95, 1.0 - nCoarse.g) * smoothstep(0.35, 0.68, nCoarse.r);
      vec3 fireCol = charred + vec3(4.2, 1.15, 0.08) * sparseVein * (1.15 + 0.35 * uRimBoost);
      mineralCol = mix(mineralCol, fireCol, isLava);
    }

    if (isIce > 0.01) {
      vec3 iceBase = safeNormalize(mix(baseN, facetN, 0.14), baseN);
      vec3 iceTang = (coarseBumpW - iceBase * dot(coarseBumpW, iceBase)) * silDamp;
      vec3 nIce = safeNormalize(iceBase + iceTang * 0.55, iceBase);
      float nvIce = dot(nIce, v);
      if (nvIce < 0.06) nIce = safeNormalize(nIce + v * (0.06 - nvIce), iceBase);
      float ndotlIce = clamp(dot(nIce, l), 0.0, 1.0);
      float ndotvIce = clamp(dot(nIce, v), 0.0, 1.0);
      vec3 hIce = safeNormalize(l + v, nIce);
      float sunRimMask = smoothstep(-0.08, 0.35, dot(nIce, l)) * geoSunGate;
      float specGate = smoothstep(0.0, 0.16, ndotlIce) * geoSunGate;
      float iceSpec = pow(clamp(dot(nIce, hIce), 0.0, 1.0), 22.0) * specGate;
      float iceFresnel = pow(max(1.0 - ndotvIce, 0.0), 3.2) * sunRimMask;
      vec3 starTint = mix(vec3(0.78, 0.91, 1.0), uStarColor, 0.65);
      vec3 iceAlbedo = mix(vec3(0.24, 0.46, 0.68), vec3(0.72, 0.84, 0.93), nCoarse.b);
      vec3 iceCol = iceAlbedo * vec3(0.014, 0.030, 0.056)
                  + iceAlbedo * starTint * (0.72 * ndotlIce)
                  + starTint * (iceSpec * 0.80 + iceFresnel * 0.24);
      mineralCol = mix(mineralCol, iceCol, isIce);
    }

    gl_FragColor = vec4(mineralCol * smallSpawnDim, 1.0);
    return;
  }

  // Unwarped 2-octave mipmapped noise (eliminates 8-bit 64³ domain-warp quantization shimmer).
  vec3 pObj = vObjPos * crackFreq * 4.2 + seedVec;
  vec4 nTex = texture(tNoise, pObj);
  vec4 nFine = texture(tNoise, pObj * 2.1 + vec3(0.37, 0.71, 0.19));

  // Analytical pixel-chord AA & smooth 180..340 m LOD fade on C¹ spherical impact craters.
  float pxChord = clamp((dist * 0.0018) / max(vApproxDiam * 0.5, 0.5), 0.0, 0.35);
  float craterLodFade = 1.0 - smoothstep(180.0, 340.0, dist);
  vec3 objDir = safeNormalize(vObjPos, vec3(0.0, 1.0, 0.0));
  vec3 gradObj;
  vec3 crat = evalCratersAnalytical(objDir, seedOff, pxChord, gradObj);
  float craterBowl = crat.y * craterLodFade;
  float craterRim = crat.z * craterLodFade;
  float craterAo = 1.0 - 0.52 * craterBowl;

  vec3 craterGradW = vObjToWorldN * (gradObj * 0.11 * craterLodFade);
  vec3 rawTangCraterW = (craterGradW - baseN * dot(craterGradW, baseN)) * silDamp;
  vec3 tangCraterW = rawTangCraterW / (1.0 + length(rawTangCraterW) * 0.65);

  float fineDistWeight = smoothstep(160.0, 30.0, dist);
  vec3 rawBumpW = vObjToWorldN * ((nTex.rgb - 0.5) * 0.42 + (nFine.rgb - 0.5) * 0.18 * fineDistWeight);
  vec3 tangBump = (rawBumpW - baseN * dot(rawBumpW, baseN)) * silDamp;

  vec3 n = safeNormalize(baseN - tangCraterW + tangBump, baseN);
  float nv = dot(n, v);
  if (nv < 0.06) n = safeNormalize(n + v * (0.06 - nv), baseN);

  float rough = mix(nTex.b, nTex.b * 0.65 + nFine.b * 0.35, fineDistWeight);
  float ndotl = clamp(dot(n, l), 0.0, 1.0);
  float ndotv = clamp(dot(n, v), 0.0, 1.0);
  float backlit = clamp(0.32 + 0.68 * clamp(dot(-v, l), 0.0, 1.0), 0.0, 1.0);
  float rim = pow(max(1.0 - ndotv, 0.0), 3.8) * backlit * (0.65 + 0.45 * mix(0.5, nFine.g, fineDistWeight)) * rimFilter * farSilSmooth;
  vec3 h = safeNormalize(l + v, n);
  float specExp = mix(36.0, 14.0, clamp(smoothstep(28.0, 260.0, dist) + 0.30 * length(tangCraterW), 0.0, 1.0));
  float spec = pow(clamp(dot(n, h), 0.0, 1.0), specExp) * rough * geoSunGate;

  // 1) Varied mineral basalt (charcoal, iron-oxide, slate, obsidian) with crater cavity AO & dusty sunlit rims.
  vec3 tintA = vec3(0.006, 0.006, 0.008);
  vec3 tintB = vec3(0.022, 0.014, 0.012);
  vec3 tintC = vec3(0.012, 0.016, 0.024);
  vec3 baseAlbedo = mineralTint < 0.5
    ? mix(tintA, tintB, mineralTint * 2.0)
    : mix(tintB, tintC, (mineralTint - 0.5) * 2.0);
  vec3 rock = baseAlbedo * (0.28 + 0.72 * rough) * craterAo * (0.18 + 0.95 * ndotl) + ambNebBase * craterAo;
  vec3 sunSide = uStarColor * (0.10 * ndotl * (0.4 + 0.6 * rough + 0.25 * craterRim) + 0.16 * spec);
  float eclipseRim = pow(max(1.0 - ndotv, 0.0), 5.2) * pow(clamp(dot(-v, l), 0.0, 1.0), 2.5) * 0.42 * rimFilter * farSilSmooth;
  vec3 rimFire = uStarColor * (rim * (0.85 + 0.85 * uRimBoost) * sunRimWeight + eclipseRim);
  vec3 mineralCol = rock + sunSide + rimFire;

  // 2) Hot-regime dark matte volcanic crust + narrow dual-ridge two-stage tectonic magma fissures (< 120 m, FR-009 v11).
  if (isLava > 0.01) {
    vec3 pLava = vObjPos * crackFreq * 2.65 + seedVec;
    vec4 nLava = texture(tNoise, pLava);
    vec4 warpA = texture(tNoise, pLava * 1.35 + (nLava.gbr - 0.5) * 0.24);
    vec4 warpB = texture(tNoise, pLava * 2.45 + (warpA.rgb - 0.5) * 0.18 + vec3(0.41, -0.29, 0.17));
    float ridgeA = 1.0 - abs(warpA.r * 2.0 - 1.0);
    float ridgeB = 1.0 - abs(warpB.g * 2.0 - 1.0);
    float closeLava = 1.0 - smoothstep(32.0, 120.0, dist);
    float ridge = max(ridgeA, ridgeB * (0.72 + 0.22 * closeLava));
    float veinCluster = smoothstep(0.32, 0.72, nLava.b * 0.60 + warpA.b * 0.40);
    // Cleanly separated two-stage fissures: crimson outer walls framing razor-narrow amber-white incandescent cores.
    float crimsonRim = smoothstep(0.84, 0.93, ridge) * veinCluster;
    float magmaCore = smoothstep(0.945, 0.988, ridge) * veinCluster;
    float bevel = smoothstep(0.76, 0.85, ridge) * (1.0 - smoothstep(0.88, 0.95, ridge)) * 0.28 * veinCluster;

    float sunMaskFire = smoothstep(-0.10, 0.40, dot(n, l)) * geoSunGate;
    vec3 charredAlbedo = vec3(0.004, 0.004, 0.005) * (0.45 + 0.55 * rough) * craterAo;
    vec3 charredRock = charredAlbedo * (0.20 + 0.75 * ndotl) * (0.82 + bevel * 0.4)
                     + uStarColor * (0.032 * ndotl * (0.45 + 0.55 * rough + 0.18 * craterRim) + 0.03 * spec + rim * (0.18 + 0.14 * uRimBoost) * sunMaskFire);

    vec3 fissureGlow = vec3(1.85, 0.11, 0.015) * crimsonRim * (1.0 - magmaCore * 0.65)
                     + vec3(4.2, 2.35, 0.72) * magmaCore;
    vec3 fireCol = charredRock + fissureGlow * (1.05 + 0.30 * uRimBoost);
    mineralCol = mix(mineralCol, fireCol, isLava);
  }

  // 3) Cool-regime physically sunlit cratered glacial ice with analytical AA & bounded NaN-free Fresnel/specular.
  if (isIce > 0.01) {
    vec3 iceBaseN = safeNormalize(mix(baseN, facetN, 0.14), baseN);
    vec3 rawIceGrad = (craterGradW * 1.15 - iceBaseN * dot(craterGradW * 1.15, iceBaseN)) * silDamp;
    vec3 iceCraterGrad = rawIceGrad / (1.0 + length(rawIceGrad) * 0.65);
    vec3 iceBump = (rawBumpW - iceBaseN * dot(rawBumpW, iceBaseN)) * silDamp * 0.45;
    vec3 nIce = safeNormalize(iceBaseN - iceCraterGrad + iceBump, iceBaseN);
    float nvIce = dot(nIce, v);
    if (nvIce < 0.06) nIce = safeNormalize(nIce + v * (0.06 - nvIce), iceBaseN);

    float ndotlIce = clamp(dot(nIce, l), 0.0, 1.0);
    float ndotvIce = clamp(dot(nIce, v), 0.0, 1.0);
    vec3 hIce = safeNormalize(l + v, nIce);
    float sunRimMask = smoothstep(-0.08, 0.35, dot(nIce, l)) * geoSunGate;
    float specGate = smoothstep(0.0, 0.16, ndotlIce) * geoSunGate;

    float frostVar = smoothstep(0.28, 0.78, nTex.g * 0.62 + mix(nTex.b, nFine.b, fineDistWeight) * 0.38);
    vec3 deepCrater = vec3(0.05, 0.13, 0.24);
    vec3 frostSurface = mix(vec3(0.32, 0.56, 0.77), vec3(0.76, 0.87, 0.94), rough);
    vec3 iceAlbedo = mix(frostSurface * (0.72 + 0.28 * frostVar), deepCrater, clamp(craterBowl * 0.88, 0.0, 1.0));
    iceAlbedo = mix(iceAlbedo, vec3(0.84, 0.93, 0.99), craterRim * 0.42);

    vec3 starTint = mix(vec3(0.78, 0.91, 1.0), uStarColor, 0.65);
    float iceSpecExp = mix(64.0, 18.0, clamp(smoothstep(24.0, 260.0, dist) + 0.35 * length(iceCraterGrad), 0.0, 1.0));
    float iceSpec = pow(clamp(dot(nIce, hIce), 0.0, 1.0), iceSpecExp) * (0.78 + 0.42 * rough) * specGate;
    float iceBroad = pow(clamp(dot(nIce, hIce), 0.0, 1.0), 16.0) * specGate;
    float iceFresnel = pow(max(1.0 - ndotvIce, 0.0), 3.2) * sunRimMask;

    vec3 iceCol = iceAlbedo * vec3(0.014, 0.030, 0.056) * craterAo
                + iceAlbedo * starTint * (0.72 * ndotlIce + 0.16 * craterRim * ndotlIce)
                + starTint * (iceSpec * 0.85 + iceBroad * 0.18 + iceFresnel * 0.26);
    mineralCol = mix(mineralCol, iceCol, isIce);
  }

  gl_FragColor = vec4(mineralCol * smallSpawnDim, 1.0);
}
`;

// ---------------------------------------------------------------------------
// G4b — Translucent Elongated Glacial Sapphire Prismatic Ice Crystals (FR-009 v11)
// ---------------------------------------------------------------------------
export const CRYSTAL_FRAG = /* glsl */ `
precision highp float;
${IGN_GLSL}
${SAFE_MATH_GLSL}
${SOLAR_PALETTE_GLSL}
uniform samplerCube tNebulaCube;
uniform float uTime;
uniform vec3 uCamPos;
uniform vec3 uStarDir;
uniform vec3 uStarColor;
uniform vec3 uAccentColor;
uniform float uStarHeat;
uniform float uRimBoost;
uniform vec2 uNearOnlyFade;
uniform float uIntroReveal;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vObjPos;

void main() {
  vec3 rawFacet = cross(dFdx(vWorldPos), dFdy(vWorldPos));
  if (uIntroReveal <= 0.001) discard;
  float coolFade = 1.0 - smoothstep(0.16, 0.25, uStarHeat);
  if (coolFade < 0.01) discard;

  float dist = length(vWorldPos - uCamPos);
  float fadeAlpha = 1.0 - smoothstep(uNearOnlyFade.x, uNearOnlyFade.y, dist);
  if (fadeAlpha <= 0.004) discard;

  vec3 n = safeNormalize(rawFacet, safeNormalize(vWorldNormal, vec3(0.0, 1.0, 0.0)));
  vec3 v = safeNormalize(uCamPos - vWorldPos, vec3(0.0, 0.0, 1.0));
  if (dot(n, v) < 0.0) n = -n;
  vec3 l = safeNormalize(uStarDir, vec3(0.0, 0.0, -1.0));

  float ndotl = clamp(dot(n, l), 0.0, 1.0);
  float ndotv = clamp(dot(n, v), 0.0, 1.0);
  float fresnel = pow(max(1.0 - ndotv, 0.0), 3.8);
  vec3 h = safeNormalize(l + v, n);
  float spec = pow(clamp(dot(n, h), 0.0, 1.0), 110.0);
  float subSurf = pow(clamp(dot(-v, l) * 0.5 + 0.5, 0.0, 1.0), 3.0) * (1.0 - ndotv * 0.55);

  // Refracted cosmic nebula through translucent deep glacial sapphire prism.
  vec3 refrDir = safeNormalize(refract(-v, n, 1.0 / 1.31), -v);
  float galAng = uTime * (6.2831853 / 1500.0);
  float cg = cos(galAng), sg = sin(galAng);
  vec3 refrGDir = vec3(refrDir.x * cg - refrDir.z * sg, refrDir.y, refrDir.x * sg + refrDir.z * cg);
  vec4 envS = texture(tNebulaCube, refrGDir);
  vec3 nebA, nebB;
  nebulaDualPalette(uStarHeat, 0.0, nebA, nebB);
  vec3 refrCol = nebA * envS.r * 1.2 + nebB * envS.b * 0.8;

  vec3 interior = vec3(0.015, 0.045, 0.11) * (0.45 + 0.85 * ndotl) + refrCol * 0.55;
  vec3 subsurface = vec3(0.14, 0.48, 0.88) * subSurf * 0.45;
  vec3 rim = mix(vec3(0.45, 0.88, 1.0), uStarColor, 0.25) * fresnel * (1.45 + 0.55 * uRimBoost);
  vec3 glint = mix(vec3(0.92, 0.98, 1.0), uAccentColor, 0.20) * spec * (3.0 + 0.9 * uRimBoost);
  float revealAlpha = coolFade * fadeAlpha * clamp(uIntroReveal, 0.0, 1.0);
  float alpha = clamp((0.30 + 0.58 * fresnel + 0.35 * spec) * revealAlpha, 0.0, 0.92);
  gl_FragColor = vec4((interior + subsurface + rim + glint) * revealAlpha, alpha);
}
`;

// ---------------------------------------------------------------------------
// Far-Field LOD Shaders (660..2100 m): Complementary IGN dissolve, low-poly geometry, alpha = 1.0
// ---------------------------------------------------------------------------
export const FAR_RIBBON_VERT = /* glsl */ `
attribute float aSpineFactor;
attribute vec3 aTangent;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vWorldTangent;
varying vec2 vUv;
varying float vSpineFactor;

void main() {
  vUv = uv;
  vSpineFactor = aSpineFactor;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  vWorldTangent = normalize(mat3(modelMatrix) * aTangent);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const FAR_RIBBON_FRAG = /* glsl */ `
precision highp float;
${IGN_GLSL}
${SAFE_MATH_GLSL}
${SOLAR_PALETTE_GLSL}
${SPECTRUM_STRIP_GLSL}

uniform samplerCube tNebulaCube;
uniform float uTime;
uniform float uStarHeat;
uniform float uSlopeBias;
uniform vec3 uCamPos;
uniform float uCamDist;
uniform vec3 uStarDir;
uniform vec3 uStarColor;
uniform vec3 uAccentColor;
uniform vec2 uHandoverRange;
uniform vec2 uFarFadeRange;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vWorldTangent;
varying vec2 vUv;
varying float vSpineFactor;

void main() {
  float absU = abs(vUv.x);
  float fwU = max(fwidth(vUv.x), 1e-4);
  float fwV = max(fwidth(vUv.y), 1e-4);
  float dist = length(vWorldPos - uCamPos);
  if (dist < uHandoverRange.x) discard;

  vec3 n = safeNormalize(vWorldNormal, vec3(0.0, 1.0, 0.0));
  vec3 v = safeNormalize(uCamPos - vWorldPos, vec3(0.0, 0.0, 1.0));
  vec3 l = safeNormalize(uStarDir, vec3(0.0, 0.0, -1.0));
  vec3 tFwd = safeNormalize(vWorldTangent - n * dot(vWorldTangent, n), vec3(0.0, 0.0, -1.0));
  vec3 tRight = safeNormalize(cross(tFwd, n), vec3(1.0, 0.0, 0.0));

  // Monotonic arc-length + side-curve horizon dissolve eliminates S-bend hooks/sickles and sharp straight spear tips.
  float arcAhead = max(0.0, vUv.y * 8.0 - uCamDist);
  float sideView = 1.0 - abs(dot(tFwd, v));
  float distDissolve = smoothstep(mix(1080.0, 760.0, sideView), mix(520.0, 380.0, sideView), dist);
  float arcDissolve = smoothstep(1120.0, 560.0, arcAhead);
  float horizonAlpha = min(distDissolve, arcDissolve);
  if (horizonAlpha < 0.04) discard;

  float ndotv = clamp(abs(dot(n, v)), 0.001, 1.0);
  float fresnel = 0.06 + 0.94 * pow(max(1.0 - ndotv, 0.0), 4.0);
  float specFarAtten = horizonAlpha * smoothstep(980.0, 420.0, dist);

  // Luminance-matched dark smoked-mirror deck with distance-attenuated grazing Fresnel/specular.
  vec3 hVec = safeNormalize(l + v, n);
  float hR = dot(hVec, tRight) * 2.20;
  float hF = dot(hVec, tFwd) * 0.72;
  float hN = max(dot(hVec, n), 0.0);
  float anisoAlign = hN * inversesqrt(max(hR * hR + hF * hF + hN * hN, 1e-5));
  vec3 reflDir = reflect(-v, n);
  float sunReflTight = pow(clamp(dot(reflDir, l), 0.0, 1.0), 110.0);
  float sunReflBroad = pow(clamp(anisoAlign, 0.0, 1.0), 44.0);
  float galAng = uTime * (6.2831853 / 1500.0);
  float cg = cos(galAng), sg = sin(galAng);
  vec3 reflGDir = vec3(reflDir.x * cg - reflDir.z * sg, reflDir.y, reflDir.x * sg + reflDir.z * cg);
  vec4 envNebSample = texture(tNebulaCube, reflGDir);
  vec3 viewRay = -v;
  vec3 bgGDir = vec3(viewRay.x * cg - viewRay.z * sg, viewRay.y, viewRay.x * sg + viewRay.z * cg);
  vec4 envBgSample = texture(tNebulaCube, bgGDir);
  vec3 nebA, nebB;
  nebulaDualPalette(uStarHeat, uSlopeBias, nebA, nebB);
  vec3 rimTint = mix(nebB, starCorePalette(uStarHeat), 0.40);
  vec3 envNeb = nebA * envNebSample.r * (1.0 - 0.85 * envNebSample.a)
              + nebB * envNebSample.b
              + rimTint * envNebSample.g * 0.42;
  vec3 atmCol = nebA * envBgSample.r * 0.85 + nebB * envBgSample.b * 0.80 + mix(nebB, uStarColor, 0.35) * envBgSample.g * 0.30;

  float edgeW = max(0.015, fwU * 1.15);
  float isGlass = 1.0 - smoothstep(0.725 - edgeW, 0.725 + edgeW, absU);
  vec3 spectrumCol = evalHighwaySpectrum(vUv, fwU, fwV, dist, uStarHeat, uStarColor, uAccentColor);
  float specPresence = clamp(max(spectrumCol.r, max(spectrumCol.g, spectrumCol.b)), 0.0, 1.0);

  float rawSunSpec = sunReflBroad * (0.24 + 0.44 * fresnel) + sunReflTight * 1.45;
  float compressedSunSpec = rawSunSpec / (1.0 + 0.68 * rawSunSpec);
  vec3 deckCol = vec3(0.007, 0.010, 0.016)
               + envNeb * (0.14 + 0.36 * fresnel) * specFarAtten
               + uStarColor * compressedSunSpec * 0.72 * specFarAtten
               + spectrumCol * (0.78 + 0.22 * ndotv) * isGlass;

  float railFade = pow(1.0 - smoothstep(260.0, 680.0, dist), 1.8);
  float isNeonRail = bandCov(absU, fwU, 0.745, 0.845);
  float railW = max(0.055, fwU * 1.4);
  float railCenter = (1.0 - smoothstep(0.0, railW, abs(absU - 0.79))) * (0.055 / railW);
  float isMetalGuard = bandCov(absU, fwU, 0.875, 1.055);
  float outerW = max(0.022, fwU * 1.4);
  float outerAccent = (1.0 - smoothstep(0.0, outerW, abs(absU - 1.01))) * (0.022 / outerW);
  vec3 railCol = mix(uAccentColor, starHotPalette(uStarHeat), 0.35 + 0.20 * railCenter) * (0.92 + 0.32 * vSpineFactor) * (0.80 + 0.50 * railCenter) * railFade;
  vec3 guardCol = deckCol + uAccentColor * outerAccent * 0.45 * railFade;
  vec3 col = mix(mix(deckCol, guardCol, isMetalGuard), railCol, isNeonRail);
  col = mix(col, atmCol, (1.0 - horizonAlpha) * 0.88);
  float solidCov = clamp(isNeonRail + isMetalGuard, 0.0, 1.0);
  float baseAlpha = mix(clamp(0.68 + 0.24 * fresnel + specPresence * 0.14, 0.0, 0.95), 1.0, solidCov);
  gl_FragColor = vec4(col, baseAlpha * horizonAlpha);
}
`;

export const FAR_RING_VERT = /* glsl */ `
attribute vec2 aRingMeta;
uniform vec3 uCamPos;
uniform float uIntroReveal;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec2 vRingMeta;
varying vec3 vRingAxis;
varying float vTubeScale;

void main() {
  vRingMeta = aRingMeta;
  vec3 centerWorld = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz;
  vec3 toCam = uCamPos - centerWorld;
  float centerDist = length(toCam);
  vec3 viewDir = centerDist > 1e-4 ? toCam / centerDist : vec3(0.0, 0.0, 1.0);
  vec3 ringAxis = normalize(mat3(modelMatrix) * (mat3(instanceMatrix) * vec3(0.0, 0.0, 1.0)));
  float faceAlign = abs(dot(ringAxis, viewDir));
  float profileVis = mix(1.0, smoothstep(0.30, 0.76, faceAlign), smoothstep(260.0, 540.0, centerDist));
  float farFade = smoothstep(900.0, 560.0, centerDist);
  vTubeScale = profileVis * farFade * clamp(uIntroReveal, 0.0, 1.0);

  float rXY = length(position.xy);
  vec2 radDir = rXY > 1e-4 ? position.xy / rXY : vec2(1.0, 0.0);
  vec3 ringCenter = vec3(radDir * 11.18, 0.0);
  vec3 pScaled = ringCenter + (position - ringCenter) * vTubeScale;

  vec4 wp = modelMatrix * instanceMatrix * vec4(pScaled, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = normalize(mat3(modelMatrix) * (mat3(instanceMatrix) * normal));
  vRingAxis = ringAxis;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const FAR_RING_FRAG = /* glsl */ `
precision highp float;
${IGN_GLSL}
${SAFE_MATH_GLSL}

uniform vec3 uCamPos;
uniform vec3 uStarDir;
uniform vec3 uStarColor;
uniform vec3 uAccentColor;
uniform vec2 uHandoverRange;
uniform vec2 uFarFadeRange;
uniform float uIntroReveal;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec2 vRingMeta;
varying vec3 vRingAxis;
varying float vTubeScale;

void main() {
  if (uIntroReveal <= 0.001) discard;
  if (vTubeScale <= 0.004) discard;
  float dist = length(vWorldPos - uCamPos);
  if (dist < uHandoverRange.x || dist >= 900.0) discard;

  vec3 n = safeNormalize(vWorldNormal, vec3(0.0, 1.0, 0.0));
  vec3 v = safeNormalize(uCamPos - vWorldPos, vec3(0.0, 0.0, 1.0));
  vec3 l = safeNormalize(uStarDir, vec3(0.0, 0.0, -1.0));

  float ndotl = clamp(dot(n, l), 0.0, 1.0);
  float fresnel = pow(max(1.0 - clamp(dot(n, v), 0.0, 1.0), 0.0), 2.8);
  float farGlow = mix(0.32, 0.10, smoothstep(420.0, 900.0, dist));
  float farRim = mix(0.60, 0.28, smoothstep(420.0, 900.0, dist));
  vec3 col = vec3(0.018, 0.022, 0.032) * (0.42 + 0.75 * ndotl)
           + uStarColor * (fresnel * 0.30 + ndotl * 0.16) * farRim
           + uAccentColor * (0.20 + 0.38 * vRingMeta.x) * farGlow;
  col *= smoothstep(0.004, 0.35, vTubeScale);
  gl_FragColor = vec4(col, 1.0);
}
`;


export const FAR_ASTEROID_VERT = /* glsl */ `
attribute vec4 aSpin;
attribute vec4 aAstMeta;
uniform float uTime;
uniform vec3 uCamPos;
uniform vec2 uAstFarRange;
uniform float uIntroReveal;
uniform vec3 uStarDir;
uniform float uStarRadiusRad;
uniform float uAsteroidZoneBlend;
uniform vec3 uBhDir;
uniform float uBhClearStrength;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec4 vAstMeta;

vec3 rotateAxis(vec3 p, vec3 axis, float angle) {
  float c = cos(angle);
  float s = sin(angle);
  return p * c + cross(axis, p) * s + axis * dot(axis, p) * (1.0 - c);
}

void main() {
  float angle = aSpin.w * uTime;
  vec3 axis = normalize(aSpin.xyz);
  vec3 rp = rotateAxis(position, axis, angle);
  vec3 rn = rotateAxis(normal, axis, angle);
  vAstMeta = aAstMeta;

  // Smooth vertex-level scale emergence [1040 -> 780 m] + intro, solar-disc, and BH-pocket scaling (zero alpha/stipple).
  vec3 centerWorld = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz;
  float centerDist = length(centerWorld - uCamPos);
  vec3 cView = centerDist > 1e-4 ? (centerWorld - uCamPos) / centerDist : vec3(0.0, 0.0, -1.0);
  float introScale = clamp(uIntroReveal, 0.0, 1.0);
  float farScale = smoothstep(uAstFarRange.y, 780.0, centerDist);
  float solarScale = 1.0;
  if (uAsteroidZoneBlend < 0.99 && centerDist > 240.0) {
    float cStarAng = acos(clamp(dot(cView, normalize(uStarDir)), -1.0, 1.0));
    float farUpcoming = smoothstep(240.0, 340.0, centerDist) * (1.0 - clamp(uAsteroidZoneBlend, 0.0, 1.0));
    float starMask = 1.0 - smoothstep(uStarRadiusRad * 1.10, uStarRadiusRad * 1.45, cStarAng);
    solarScale = clamp(1.0 - farUpcoming * starMask, 0.0, 1.0);
  }
  float bhScale = 1.0;
  if (uBhClearStrength > 0.01) {
    float bhCos = dot(cView, normalize(uBhDir));
    float bhMask = smoothstep(0.925, 0.9510565, bhCos) * clamp(uBhClearStrength, 0.0, 1.0);
    bhScale = clamp(1.0 - bhMask, 0.0, 1.0);
  }
  float spawnScale = introScale * farScale * solarScale * bhScale;

  vec4 wp = modelMatrix * instanceMatrix * vec4(rp * spawnScale, 1.0);
  vWorldPos = wp.xyz;
  mat3 normalMat = transpose(inverse(mat3(instanceMatrix)));
  vWorldNormal = normalize(mat3(modelMatrix) * (normalMat * rn));
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const FAR_ASTEROID_FRAG = /* glsl */ `
precision highp float;
${IGN_GLSL}
${SAFE_MATH_GLSL}
${SOLAR_PALETTE_GLSL}

uniform samplerCube tNebulaCube;
uniform float uTime;
uniform vec3 uCamPos;
uniform vec3 uStarDir;
uniform vec3 uStarColor;
uniform float uStarHeat;
uniform float uSlopeBias;
uniform vec2 uHandoverRange;
uniform vec2 uAstFarRange;
uniform float uIntroReveal;
uniform float uStarRadiusRad;
uniform float uAsteroidZoneBlend;
uniform vec3 uBhDir;
uniform float uBhClearStrength;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec4 vAstMeta;

void main() {
  vec3 baseN = safeNormalize(vWorldNormal, vec3(0.0, 1.0, 0.0));
  // Evaluate facet & normal derivatives BEFORE any discard branch to keep 2x2 helper pixels valid.
  vec3 rawFacet = cross(dFdx(vWorldPos), dFdy(vWorldPos));
  vec3 facetN = dot(rawFacet, rawFacet) > 1e-10 ? normalize(rawFacet) : baseN;
  if (dot(facetN, baseN) < 0.0) facetN = -facetN;
  vec3 v = safeNormalize(uCamPos - vWorldPos, vec3(0.0, 0.0, 1.0));
  float baseNdotv = clamp(dot(baseN, v), 0.0, 1.0);
  float fwN = length(fwidth(baseN)) + fwidth(baseNdotv);

  if (uIntroReveal <= 0.001) discard;

  float dist = length(vWorldPos - uCamPos);
  if (dist < uHandoverRange.x || dist >= uAstFarRange.y) discard;

  float spawnAlpha = smoothstep(uAstFarRange.y, uAstFarRange.x, dist);
  if (spawnAlpha < 0.004) discard;

  vec3 l = safeNormalize(uStarDir, vec3(0.0, 0.0, -1.0));
  // FR-008 (v11): Suppress far upcoming asteroids (> 240 m) across the Living Star disc outside Asteroid Stretches.
  if (uAsteroidZoneBlend < 0.99 && dist > 240.0) {
    float starAng = acos(clamp(dot(-v, l), -1.0, 1.0));
    float outOfBelt = 1.0 - clamp(uAsteroidZoneBlend, 0.0, 1.0);
    float farUpcoming = smoothstep(240.0, 340.0, dist) * outOfBelt;
    float starMask = 1.0 - smoothstep(uStarRadiusRad * 1.10, uStarRadiusRad * 1.45, starAng);
    if (1.0 - farUpcoming * starMask < 0.02) discard;
  }
  // FR-010 (v11): Preserve an uncluttered >= 18° pocket around the Black Hole event horizon during peak framing.
  if (uBhClearStrength > 0.01) {
    float bhCos = dot(-v, safeNormalize(uBhDir, vec3(0.0, 0.0, -1.0)));
    float bhMask = smoothstep(0.925, 0.9510565, bhCos) * clamp(uBhClearStrength, 0.0, 1.0);
    if (bhMask > 0.96) discard;
  }
  float ndotl = clamp(dot(baseN, l), 0.0, 1.0);
  float rimFilter = 1.0 / (1.0 + fwN * fwN * 1.35) * smoothstep(0.02, 0.10, baseNdotv);
  float rim = pow(max(1.0 - baseNdotv, 0.0), 3.4) * rimFilter;
  float geoSunGate = smoothstep(-0.10, 0.22, dot(baseN, l));
  float sunRimWeight = smoothstep(-0.25, 0.45, dot(baseN, l));

  float fireMix = smoothstep(0.54, 0.72, uStarHeat);
  float iceMix = 1.0 - smoothstep(0.16, 0.25, uStarHeat);
  float isLava = step(0.52, vAstMeta.y) * fireMix;
  float isIce = (1.0 - step(0.48, vAstMeta.y)) * iceMix;

  vec3 mineral = vec3(0.012, 0.012, 0.015) * (0.25 + 0.85 * ndotl) + uStarColor * (0.12 * ndotl + rim * 0.65 * sunRimWeight);

  // Far-field dark matte charred fire rock + sparse bright fissures matching near/LOD tones.
  float sunRimFire = smoothstep(-0.10, 0.40, dot(baseN, l)) * geoSunGate;
  vec3 charredFar = vec3(0.004, 0.004, 0.005) * (0.20 + 0.75 * ndotl)
                  + uStarColor * (0.032 * ndotl + rim * 0.18 * sunRimFire);
  vec3 lavaFar = charredFar + vec3(2.8, 0.72, 0.06) * smoothstep(0.55, 0.95, vAstMeta.x);
  vec3 col = mix(mineral, lavaFar, isLava);

  // Far-field sunlit ice with smooth shading, dark shadows & geometrically gated specular/rim.
  vec3 nIce = safeNormalize(mix(baseN, facetN, 0.14), baseN);
  float ndotlIce = clamp(dot(nIce, l), 0.0, 1.0);
  float ndotvIce = clamp(dot(nIce, v), 0.0, 1.0);
  float sunRimMask = smoothstep(-0.08, 0.35, dot(nIce, l)) * geoSunGate;
  vec3 hIce = safeNormalize(l + v, nIce);
  float iceSpec = pow(clamp(dot(nIce, hIce), 0.0, 1.0), 22.0) * smoothstep(0.0, 0.16, ndotlIce) * geoSunGate;
  float iceFresnel = pow(max(1.0 - ndotvIce, 0.0), 3.2) * sunRimMask * rimFilter;
  vec3 starTint = mix(vec3(0.78, 0.91, 1.0), uStarColor, 0.65);
  vec3 iceAlbedo = vec3(0.46, 0.68, 0.84);
  vec3 iceCol = iceAlbedo * vec3(0.014, 0.030, 0.056)
              + iceAlbedo * starTint * (0.72 * ndotlIce)
              + starTint * (iceSpec * 0.72 + iceFresnel * 0.24);
  col = mix(col, iceCol, isIce);

  // Blend distant rock smoothly into cosmic nebula mist across [780, 1040] m while writing opaque alpha = 1.0.
  float galAng = uTime * (6.2831853 / 1500.0);
  float cg = cos(galAng), sg = sin(galAng);
  vec3 viewRay = -v;
  vec3 gDir = vec3(viewRay.x * cg - viewRay.z * sg, viewRay.y, viewRay.x * sg + viewRay.z * cg);
  vec4 nebS = texture(tNebulaCube, gDir);
  vec3 nebA, nebB;
  nebulaDualPalette(uStarHeat, uSlopeBias, nebA, nebB);
  vec3 atmCol = nebA * nebS.r * 0.85 + nebB * nebS.b * 0.80 + mix(nebB, uStarColor, 0.35) * nebS.g * 0.30;
  float farMist = smoothstep(780.0, uAstFarRange.y, dist);
  col = mix(col, atmCol, farMist * 0.86);
  gl_FragColor = vec4(col, 1.0);
}
`;

// ---------------------------------------------------------------------------
// G5 — Celestial Ray-Space Analytical Double-Arch Relativistic Black Hole (2 tris!)
// Evaluates exact 3D angular tangent coordinates around uBhDir in celestial space (immune to FOV warp
// and camera lens roll!). Uses CustomBlending (Normal RGB, Zero/One Alpha) so tScene.a stays 0.0.
// ---------------------------------------------------------------------------
export const BH_QUAD_VERT = /* glsl */ `
varying vec3 vWorldDir;

void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldDir = wp.xyz - cameraPosition;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const BH_QUAD_FRAG = /* glsl */ `
precision highp float;
precision highp sampler3D;

uniform sampler3D tNoise;
uniform float uTime;
uniform vec3 uBhDir;
uniform vec3 uBhRight;
uniform vec3 uBhUp;
uniform float uBhShadowRad;
uniform vec3 uStarColor;
uniform vec3 uAccentColor;
uniform float uDiskEnergy;
uniform float uVisibility;

varying vec3 vWorldDir;

void main() {
  if (uVisibility < 0.01) discard;

  vec3 dir = normalize(vWorldDir);
  float cosA = dot(dir, uBhDir);
  if (cosA <= 0.0) discard;

  // Exact 3D celestial angular coordinates anchored to uBhDir (length(p) == 1.0 at event horizon).
  float px = dot(dir, uBhRight);
  float py = dot(dir, uBhUp);
  float sinA = length(vec2(px, py));
  float angle = atan(sinA, cosA);
  float rNorm = angle / max(uBhShadowRad, 1e-4);
  if (rNorm > 3.75) discard;

  vec2 p = (sinA > 1e-5 ? (vec2(px, py) / sinA) : vec2(0.0)) * rNorm;
  // Artistic celestial tilt (-19 deg) fixed in deep space, never spinning with camera lens roll.
  float tilt = -0.34;
  float ct = cos(tilt), st = sin(tilt);
  vec2 pr = vec2(p.x * ct - p.y * st, p.x * st + p.y * ct);

  float r = length(pr);
  if (r > 3.75) discard;

  // 1) Pitch-black Event Horizon shadow (r < 1.0) + soft incandescent Einstein photon ring.
  float shadow = smoothstep(1.02, 0.96, r);
  float photonRing = exp(-pow((r - 1.03) / 0.055, 2.0)) * (1.45 + 0.45 * uDiskEnergy);

  // 2) Balanced relativistic Doppler beaming (both left & right wings read dramatically in golden-amber plasma!).
  float doppler = clamp(-pr.x / max(r, 0.5), -1.0, 1.0);
  float beam = pow(clamp(1.0 + 0.24 * doppler, 0.72, 1.32), 1.35);
  vec3 hotApproach = vec3(1.00, 0.86, 0.52);
  vec3 warmMid = vec3(1.00, 0.54, 0.14);
  vec3 coolRecede = vec3(0.84, 0.24, 0.05);
  vec3 dopplerCol = doppler > 0.0
    ? mix(warmMid, hotApproach, doppler)
    : mix(warmMid, coolRecede, -doppler);

  // 3) Sweeping tilted equatorial accretion disk crossing IN FRONT of the shadow (single crisp front band, FR-015).
  float outerFade = smoothstep(3.55, 2.85, r);
  vec2 eqP = vec2(pr.x, pr.y * 4.4);
  float eqR = length(eqP);
  float eqBand = smoothstep(0.82, 1.15, eqR) * smoothstep(3.52, 1.38, eqR);
  float eqAng = atan(eqP.y, eqP.x);
  float eqSpiral = eqAng + 3.4 / max(eqR, 0.7) - uTime * 0.95;
  vec4 eqNoise = texture(tNoise, vec3(cos(eqSpiral) * 0.35 * eqR, sin(eqSpiral) * 0.35 * eqR, eqR * 0.45 - uTime * 0.08));
  float eqStreaks = (0.52 + 0.48 * eqNoise.g) * (0.66 + 0.34 * sin(eqR * 13.0 - uTime * 2.2 + eqNoise.b * 3.0));
  float eqFrontMask = smoothstep(0.08, -0.16, pr.y);
  float eqIntensity = eqBand * eqStreaks * beam * (1.30 + 0.50 * uDiskEnergy);

  // 4) Upper & lower gravitationally lensed halo arches bending the far side of the disk OVER & UNDER the shadow!
  float archRad = smoothstep(0.95, 1.08, r) * smoothstep(2.55, 1.10, r);
  float archVert = 0.40 + 0.60 * abs(pr.y / max(r, 0.001));
  float archAng = atan(pr.y, pr.x);
  float archSpiral = archAng * 1.5 + 2.8 / max(r, 0.8) - uTime * 0.85;
  vec4 archNoise = texture(tNoise, vec3(cos(archSpiral) * 0.42 * r, sin(archSpiral) * 0.42 * r, r * 0.55 + uTime * 0.06));
  float archRings = (0.56 + 0.44 * archNoise.g) * (0.68 + 0.32 * sin(r * 16.0 - uTime * 2.4 + archNoise.b * 2.5));
  float archIntensity = archRad * archVert * archRings * beam * (1.18 + 0.45 * uDiskEnergy);

  // Combine: back arches + photon ring sit behind front equatorial crossing; smooth outerFade decays to zero by r = 3.55.
  float diskTotal = max(archIntensity * (1.0 - shadow), eqIntensity * mix(1.0 - shadow, 1.0, eqFrontMask)) * outerFade;
  vec3 plasmaCol = mix(dopplerCol, hotApproach, smoothstep(1.65, 1.02, r) * 0.52);
  vec3 ringCol = vec3(1.00, 0.82, 0.44) * photonRing;

  vec3 col = (plasmaCol * diskTotal * 1.32 + ringCol * (1.0 - eqFrontMask * eqBand * 0.45)) * outerFade;
  // Keep inner shadow pure pitch-black except where the glowing front equatorial band crosses it.
  float pureShadow = shadow * (1.0 - clamp(eqIntensity * eqFrontMask * 1.05, 0.0, 1.0));
  col *= (1.0 - pureShadow);

  float alpha = clamp(max(shadow, clamp(diskTotal * 0.92 + photonRing * 0.45, 0.0, 0.96)) * outerFade * uVisibility, 0.0, 1.0);
  if (alpha < 0.008) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

// ---------------------------------------------------------------------------
// G7 — Unified World-Space Stardust, Cool Faceted Crystals & Physical Motion-Blur Streaks
// Single InstancedBufferGeometry mesh (2,048 world-space quads, depth-tested, 1 draw call).
// At calm/cruise speeds particles render as crisp stardust motes & cool faceted ice crystals;
// at high speeds (> 135 km/h) each 3D particle elongates smoothly along true camera velocity
// via an analytical screen-space capsule SDF with photographic energy conservation.
// ---------------------------------------------------------------------------
export const DUST_VERT = /* glsl */ `
attribute vec3 aBasePos;
attribute vec2 aSeed;

uniform float uTime;
uniform vec3 uCamPos;
uniform vec3 uCamVel;
uniform float uShutterS;
uniform vec3 uStarDir;
uniform float uProjScale;
uniform vec2 uResolution;
uniform float uDustSparkle;
uniform float uStarHeat;

varying vec2 vLocalPx;
varying float vHalfLenPx;
varying float vCoreRadPx;
varying float vBaseRadPx;
varying float vAlpha;
varying float vSpark;
varying float vSeed;
varying float vRot;

void main() {
  vec3 drift = vec3(
    sin(uTime * (0.12 + 0.14 * aSeed.x) + aSeed.y * 6.28318) * 1.4,
    cos(uTime * (0.10 + 0.12 * aSeed.y) + aSeed.x * 6.28318) * 1.2 - uTime * (0.18 + 0.25 * aSeed.x),
    sin(uTime * 0.09 + (aSeed.x + aSeed.y) * 5.0) * 1.4
  );

  // Modular 80 m world-space wrap centered on camera (stateless & free-look invariant).
  vec3 rel = mod(aBasePos + drift - uCamPos + 40.0, 80.0) - 40.0;
  float dist = length(rel);
  if (dist > 38.5 || dist < 1.5) {
    vAlpha = 0.0;
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }

  // Head = particle position now (t); Tail = apparent position shutterS seconds earlier.
  // Because the camera advances by +uCamVel * dt, the particle was at headWorld + uCamVel * shutterS relative to camera.
  vec3 headWorld = uCamPos + rel;
  float shutterEff = uShutterS * mix(0.72, 1.22, aSeed.y);
  vec3 tailWorld = headWorld + uCamVel * shutterEff;

  vec4 viewHead = viewMatrix * vec4(headWorld, 1.0);
  vec4 viewTail = viewMatrix * vec4(tailWorld, 1.0);
  if (-viewHead.z < 0.7 || -viewTail.z < 0.7) {
    vAlpha = 0.0;
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }

  vec4 clipH = projectionMatrix * viewHead;
  vec4 clipT = projectionMatrix * viewTail;
  vec4 clipM = projectionMatrix * (0.5 * (viewHead + viewTail));

  vec2 ndcH = clipH.xy / clipH.w;
  vec2 ndcT = clipT.xy / clipT.w;
  vec2 halfRes = 0.5 * max(uResolution, vec2(1.0));

  vec2 deltaPx = (ndcH - ndcT) * halfRes;
  float rawStretchPx = length(deltaPx);
  float maxStretchPx = max(24.0, 0.068 * uResolution.y);
  float stretchPx = min(rawStretchPx, maxStretchPx);

  vec2 dirPx = rawStretchPx > 1e-4 ? (deltaPx / rawStretchPx) : vec2(1.0, 0.0);
  vec2 perpPx = vec2(-dirPx.y, dirPx.x);
  vec2 centerPx = ndcH * halfRes - dirPx * (0.5 * stretchPx);
  vec2 centerNdc = centerPx / halfRes;
  if (abs(centerNdc.x) > 1.35 || abs(centerNdc.y) > 1.35) {
    vAlpha = 0.0;
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }

  float depth = max(0.7, -viewHead.z);
  float coolFactor = 1.0 - smoothstep(0.16, 0.28, uStarHeat);
  float crystalThresh = mix(0.99, 0.72, coolFactor);
  bool isCrystal = aSeed.x > crystalThresh;
  float physSize = (isCrystal ? mix(0.09, 0.19, aSeed.y) : mix(0.06, 0.16, aSeed.y)) * (0.9 + 0.30 * uDustSparkle);
  float ptDiam = physSize * uProjScale / depth;

  float stretchMix = smoothstep(0.6, 5.0, stretchPx);
  float minRadPx = max(0.85, 0.0009 * uResolution.y);
  float baseRadPx = clamp(0.5 * ptDiam, minRadPx, isCrystal ? 4.5 : 5.0);
  // Gently slenderize cross-section while stretching so fast trails stay delicate & anti-aliased.
  float coreRadPx = max(minRadPx, baseRadPx * mix(1.0, 0.68, smoothstep(2.0, 22.0, stretchPx)));
  float padPx = max(max(coreRadPx * 1.85, baseRadPx * 1.15), 2.4);
  float halfLenPx = 0.5 * stretchPx;

  // Soft distance fades (slightly wider near clearance when stretched) + energy-conserving sub-pixel attenuation.
  float nearFade = smoothstep(mix(2.0, 3.6, stretchMix), mix(4.5, 7.2, stretchMix), dist);
  float farFade = smoothstep(38.0, 25.5, dist);
  float rawSubPx = smoothstep(0.65, 2.2, ptDiam + stretchPx * 0.25);
  float subPxArea = clamp((ptDiam + stretchPx * 0.25) / max(2.0 * minRadPx, 1e-4), 0.25, 1.0);
  float subPxFade = rawSubPx * subPxArea;
  vec3 pDir = rel / max(dist, 0.001);
  float sunCos = dot(pDir, normalize(uStarDir));
  float sunMask = mix(1.0, 1.0 - 0.72 * smoothstep(0.90, 0.985, sunCos), stretchMix);

  float alpha = nearFade * farFade * subPxFade * sunMask;
  if (alpha < 0.004) {
    vAlpha = 0.0;
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }

  vec2 localPx = vec2(
    position.x * (halfLenPx + padPx),
    position.y * padPx
  );
  vec2 screenPx = centerPx + dirPx * localPx.x + perpPx * localPx.y;
  vec2 cornerNdc = screenPx / halfRes;

  vLocalPx = localPx;
  vHalfLenPx = halfLenPx;
  vCoreRadPx = coreRadPx;
  vBaseRadPx = baseRadPx;
  vAlpha = alpha;
  vSpark = 0.5 + 0.5 * sin(uTime * (0.35 + 0.55 * aSeed.x) + aSeed.y * 37.0);
  vSeed = aSeed.x;
  vRot = aSeed.y * 6.28318 + uTime * (0.4 + 0.6 * aSeed.y);

  // Constant clipM.w across all 4 quad corners ensures linear pixel-exact varying interpolation for capsule SDF.
  gl_Position = vec4(cornerNdc * clipM.w, clipM.z, clipM.w);
}
`;

export const DUST_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uStarColor;
uniform vec3 uAccentColor;
uniform float uDustSparkle;
uniform float uStarHeat;

varying vec2 vLocalPx;
varying float vHalfLenPx;
varying float vCoreRadPx;
varying float vBaseRadPx;
varying float vAlpha;
varying float vSpark;
varying float vSeed;
varying float vRot;

void main() {
  if (vAlpha < 0.004) discard;
  float coolFactor = 1.0 - smoothstep(0.16, 0.28, uStarHeat);
  float crystalThresh = mix(0.99, 0.72, coolFactor);
  float stretchPx = 2.0 * vHalfLenPx;
  float stretchMix = smoothstep(0.6, 5.0, stretchPx);

  // Crisp rotated faceted ice diamond/crystal shard SDF in cool calm/cruise passages,
  // smoothly handing off into its motion-blurred streak at high speed without any center cutout.
  bool isCrystal = vSeed > crystalThresh && coolFactor > 0.05;
  vec3 crystalRgb = vec3(0.0);
  float crystalA = 0.0;
  if (isCrystal && stretchMix < 0.98) {
    vec2 c = (vLocalPx - vec2(vHalfLenPx, 0.0)) / max(2.0 * vBaseRadPx, 1.0);
    float cr = cos(vRot), sr = sin(vRot);
    vec2 p = vec2(c.x * cr - c.y * sr, c.x * sr + c.y * cr);
    float d = abs(p.x) * 1.45 + abs(p.y) * 1.10;
    if (d <= 0.46) {
      float edge = smoothstep(0.46, 0.14, d);
      float pinpoint = exp(-d * d * 24.0);
      float facet = 0.62 + 0.38 * step(0.0, p.x * 0.7 + p.y * 0.5);
      float glint = (pinpoint * 1.15 + smoothstep(0.22, 0.02, d) * 0.55) * (0.76 + 0.26 * vSpark * uDustSparkle);
      crystalRgb = mix(vec3(0.68, 0.88, 1.0), vec3(1.0), 0.40 * facet + 0.45 * pinpoint) * (0.55 + glint)
                 + uStarColor * 0.24 * facet;
      crystalA = clamp(edge * vAlpha * (1.0 - stretchMix) * coolFactor * (0.52 + 0.30 * uDustSparkle), 0.0, 0.90);
    }
    if (stretchMix <= 0.001) {
      if (crystalA < 0.003) discard;
      gl_FragColor = vec4(crystalRgb, crystalA);
      return;
    }
  }

  // Analytical capsule SDF along [-vHalfLenPx, +vHalfLenPx] (+X = moving head, -X = trailing wake).
  float clampedX = clamp(vLocalPx.x, -vHalfLenPx, vHalfLenPx);
  float along = vHalfLenPx > 0.15 ? clamp((clampedX + vHalfLenPx) / max(stretchPx, 0.001), 0.0, 1.0) : 1.0;
  float localRadPx = vCoreRadPx * mix(1.0, mix(0.58, 1.0, along), stretchMix);
  vec2 diff = vec2(vLocalPx.x - clampedX, vLocalPx.y);
  float normR = length(diff) / max(localRadPx, 0.75);

  float streakA = 0.0;
  vec3 streakCol = vec3(0.0);
  if (normR <= 1.85) {
    float halo = exp(-normR * normR * mix(5.0, 3.5, stretchMix));
    float core = smoothstep(0.24, 0.02, normR * normR) * mix(1.0, 0.42, stretchMix);

    // Photographic energy conservation & smooth wake taper (bright leading grain -> wispy translucent tail).
    float energyConserv = 1.0 / pow(1.0 + stretchPx / max(vCoreRadPx * 2.4, 2.0), 0.56);
    float wakeTaper = mix(1.0, 0.12 + 0.88 * smoothstep(0.0, 0.88, along), stretchMix);

    vec3 baseCool = vec3(0.76, 0.90, 1.0);
    vec3 baseWarm = vec3(1.0, 0.80, 0.44);
    vec3 tint = mix(mix(baseWarm, baseCool, coolFactor), mix(uStarColor, uAccentColor, vSeed), 0.48);
    // Subtle thermal warming/cooling along motion wake so trails blend organically into star/nebula atmosphere.
    vec3 wakeTint = mix(mix(uStarColor, tint, 0.55), tint, along);
    vec3 finalTint = mix(tint, wakeTint, stretchMix);

    float twinkle = 0.78 + 0.28 * vSpark * uDustSparkle;
    streakCol = finalTint * (halo * 0.70 + core * 1.50) * twinkle * mix(1.0, 0.82, stretchMix);
    float streakWeight = isCrystal ? stretchMix : 1.0;
    streakA = clamp(halo * vAlpha * wakeTaper * energyConserv * streakWeight * (0.45 + 0.45 * uDustSparkle), 0.0, 0.95);
  }

  float outA = clamp(crystalA + streakA, 0.0, 0.95);
  if (outA < 0.003) discard;
  vec3 outCol = (crystalRgb * crystalA + streakCol * streakA) / max(outA, 1e-4);
  gl_FragColor = vec4(outCol, outA);
}
`;
