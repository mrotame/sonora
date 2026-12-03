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

// Continuous 3-regime thermal palettes (linear RGB):
//   0.00..0.32 Cool Blue/Indigo (Refs 1, 3)
//   0.32..0.68 Golden Sun + Emerald-Teal / Amber Nebula (Refs 2, 6, 7)
//   0.68..1.00 Crimson Red Giant + Dark Burgundy / Ember Nebula (Refs 4, 5)
export const SOLAR_PALETTE_GLSL = /* glsl */ `
vec3 starCorePalette(float heat) {
  vec3 blueCore = vec3(0.55, 0.86, 1.00);
  vec3 goldCore = vec3(1.00, 0.72, 0.18);
  vec3 redCore  = vec3(0.95, 0.09, 0.12);
  float t1 = smoothstep(0.18, 0.48, heat);
  float t2 = smoothstep(0.62, 0.88, heat);
  return mix(mix(blueCore, goldCore, t1), redCore, t2);
}

vec3 starHotPalette(float heat) {
  vec3 blueHot = vec3(0.88, 0.96, 1.00);
  vec3 goldHot = vec3(1.00, 0.90, 0.52);
  vec3 redHot  = vec3(1.00, 0.46, 0.10);
  float t1 = smoothstep(0.18, 0.48, heat);
  float t2 = smoothstep(0.62, 0.88, heat);
  return mix(mix(blueHot, goldHot, t1), redHot, t2);
}

vec3 starPorePalette(float heat) {
  vec3 bluePore = vec3(0.16, 0.42, 0.88);
  vec3 goldPore = vec3(0.58, 0.18, 0.02);
  vec3 redPore  = vec3(0.28, 0.012, 0.038);
  float t1 = smoothstep(0.18, 0.48, heat);
  float t2 = smoothstep(0.62, 0.88, heat);
  return mix(mix(bluePore, goldPore, t1), redPore, t2);
}

vec3 starRimPalette(float heat) {
  vec3 blueRim = vec3(0.22, 0.62, 1.00);
  vec3 goldRim = vec3(1.00, 0.48, 0.08);
  vec3 redRim  = vec3(1.00, 0.22, 0.06);
  float t1 = smoothstep(0.18, 0.48, heat);
  float t2 = smoothstep(0.62, 0.88, heat);
  return mix(mix(blueRim, goldRim, t1), redRim, t2);
}

// Dual complementary nebula colors per thermal regime (Ref 1/3 indigo+violet, Ref 2/6/7 emerald+amber, Ref 4 crimson+ember).
void nebulaDualPalette(float heat, float slopeBias, out vec3 colA, out vec3 colB) {
  float h = clamp(heat + slopeBias * 0.12, 0.0, 1.0);
  float t1 = smoothstep(0.20, 0.48, h);
  float t2 = smoothstep(0.62, 0.88, h);
  vec3 aBlue = vec3(0.022, 0.062, 0.22);
  vec3 bBlue = vec3(0.125, 0.038, 0.22);
  vec3 aGold = vec3(0.015, 0.145, 0.135); // rich emerald-teal (Refs 2, 6)
  vec3 bGold = vec3(0.240, 0.110, 0.022); // warm golden-amber (Refs 2, 6, 7)
  vec3 aRed  = vec3(0.200, 0.018, 0.042); // dark burgundy crimson (Ref 4)
  vec3 bRed  = vec3(0.320, 0.072, 0.015); // fiery ember orange (Ref 4)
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

  // Localized oblique astronomical band leaving 65%–80% of the sky clean velvet-black void.
  float galBand = exp(-abs(dot(dir, normalize(uRiftAxis))) * 3.8);
  vec4 warp = texture(tNoise, p * 0.65);
  vec3 wp = p + (warp.rgb - 0.5) * 0.22;

  float ridgeA = ridgedFbm(wp);
  float ridgeB = ridgedFbm(wp * 1.85 + vec3(0.19, 0.43, -0.27));

  float rawCloud = (ridgeA * 0.62 + ridgeB * 0.38) * (0.34 + 0.86 * galBand);
  float mask = smoothstep(0.56, 0.92, rawCloud);

  // Dark sculpted molecular dust filaments (A) + directional star-lit ionization rims (G).
  vec3 sunStep = normalize(uStarDir) * 0.045;
  float ridgeSun = ridgedFbm(wp + sunStep);
  float rimGrad = clamp((ridgeA - ridgeSun) * 3.2, 0.0, 1.0);

  float dust = smoothstep(0.46, 0.86, texture(tNoise, wp * 1.45).a * 0.65 + ridgeB * 0.35) * mask;
  float diffuse = mask * (1.0 - dust * 0.55);
  float ionRim = smoothstep(0.14, 0.58, mask) * (0.35 + 0.65 * rimGrad) * (1.0 - dust * 0.80);
  float coreGas = smoothstep(0.42, 0.88, mask * ridgeB * 1.35) * (1.0 - dust * 0.65);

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

// Razor-sharp pole-seamless cube-projected starfield with natural stellar color temperature variety.
vec3 starLayer(vec3 dir, float scale, float density, float brightness, float salt, float clusterBoost) {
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
  float radius = mix(0.032, 0.095, mag * mag);
  float spot = exp(-d2 / max(radius * radius * 0.34, 1e-5));

  // Subtle 4-point diffraction cross only on the brightest 8% of stars.
  float glint = 0.0;
  if (mag > 0.90) {
    float ax = exp(-abs(delta.x) * 48.0) * exp(-abs(delta.y) * 9.0);
    float ay = exp(-abs(delta.y) * 48.0) * exp(-abs(delta.x) * 9.0);
    glint = (ax + ay) * (mag - 0.90) * 5.0;
  }

  float tempRnd = hash31(key + 4.9);
  vec3 tint = tempRnd < 0.62
    ? mix(vec3(0.68, 0.84, 1.00), vec3(0.96, 0.98, 1.00), tempRnd / 0.62)
    : mix(vec3(1.00, 0.94, 0.82), vec3(1.00, 0.68, 0.42), (tempRnd - 0.62) / 0.38);

  return tint * (spot + glint) * brightness * (0.28 + 0.92 * mag * mag);
}

void main() {
  vec3 dir = normalize(vWorldDir);
  // Ultra-slow autonomous galactic drift (1 rev / 25 min, R14).
  float galAng = uTime * (6.2831853 / 1500.0);
  float cg = cos(galAng), sg = sin(galAng);
  vec3 gDir = vec3(dir.x * cg - dir.z * sg, dir.y, dir.x * sg + dir.z * cg);

  // Deep velvet near-black cosmic void base (65%-80% of sky stays genuinely dark!).
  float t1 = smoothstep(0.20, 0.50, uStarHeat);
  float t2 = smoothstep(0.64, 0.88, uStarHeat);
  vec3 baseVoid = mix(
    mix(vec3(0.0010, 0.0020, 0.0062), vec3(0.0012, 0.0024, 0.0036), t1),
    vec3(0.0038, 0.0010, 0.0018),
    t2
  );

  // Single hardware cubemap lookup for fixed-structure astronomical dust pillars & ionization rims!
  vec4 neb = texture(tNebulaCube, gDir);
  float galBand = exp(-abs(dot(gDir, normalize(uRiftAxis))) * mix(3.8, 2.2, uRiftBoost));

  vec3 nebA, nebB;
  nebulaDualPalette(uStarHeat, uSlopeBias, nebA, nebB);
  vec3 rimTint = mix(nebB, starCorePalette(uStarHeat), 0.40);

  float valleyClear = mix(1.0, 0.72, uValleyClarity);
  float riftGain = 1.0 + 0.60 * uRiftBoost;

  // Starfield attenuated cleanly behind dark molecular dust optical depth (neb.a).
  float starGain = mix(1.0, 1.48, uValleyClarity);
  float dustOcclude = 1.0 - 0.88 * neb.a;
  vec3 stars = vec3(0.0);
  stars += starLayer(gDir, 44.0, 0.972, 1.55 * starGain, uSalt + 1.0, galBand * neb.r);
  stars += starLayer(gDir, 118.0, 0.960, 0.78 * starGain, uSalt + 2.0, galBand * neb.r);
  stars += starLayer(gDir, 235.0, 0.946, 0.36 * starGain * (0.55 + 0.65 * galBand), uSalt + 3.0, galBand);

  vec3 col = baseVoid;
  col += stars * dustOcclude;
  col += nebA * neb.r * (1.0 - 0.85 * neb.a) * (0.90 + uDomeLift) * valleyClear * riftGain;
  col += nebB * neb.b * (0.85 + uDomeLift) * valleyClear * riftGain;
  col += rimTint * neb.g * (0.42 + 0.32 * uRiftBoost + 0.18 * uDomeLift) * valleyClear;

  // Tight localized atmospheric glow right around the star bearing (zero full-screen milky wash!).
  float cosSun = max(dot(dir, normalize(uStarDir)), 0.0);
  float nearSunGlow = pow(cosSun, 26.0) * 0.16 + pow(cosSun, 90.0) * 0.32;
  col += mix(starRimPalette(uStarHeat), starCorePalette(uStarHeat), 0.45) * nearSunGlow * (0.55 + 0.60 * uStarHeat);

  // Alpha = 0.0 marks open sky so crepuscular god-rays pass unobstructed.
  gl_FragColor = vec4(col, 0.0);
}
`;

// ---------------------------------------------------------------------------
// G8c — Enlarged Rhythm-Synced Progressing Background Spiral Galaxies (celestialScene)
// ---------------------------------------------------------------------------
export const GALAXY_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const GALAXY_FRAG = /* glsl */ `
precision highp float;
precision highp sampler3D;

uniform sampler3D tNoise;
uniform float uSpinAngle;
uniform float uTiltAspect;
uniform float uOrientation;
uniform float uArmCount;
uniform float uPaletteVariant;
uniform float uSeedPhase;
uniform float uVisibility;
uniform float uBhAtten;

varying vec2 vUv;

void main() {
  if (uVisibility < 0.005) discard;
  vec2 p = vUv * 2.0 - 1.0;

  // Orient galaxy ellipse on sky plane.
  float co = cos(uOrientation), so = sin(uOrientation);
  vec2 pr = vec2(p.x * co - p.y * so, p.x * so + p.y * co);
  vec2 diskP = vec2(pr.x, pr.y * uTiltAspect);
  float r = length(diskP);
  if (r > 1.0) discard;

  // Spin spiral arms smoothly forward in sync with musical rhythm!
  float ang = atan(diskP.y, diskP.x) + uSpinAngle;
  float logR = log(max(r, 0.035));
  float phase = ang * uArmCount - logR * 5.2 + uSeedPhase * 6.28318;
  float armWave = 0.5 + 0.5 * cos(phase);
  float arms = pow(armWave, 2.2);

  vec4 nTex = texture(tNoise, vec3(cos(ang) * r * 1.4, sin(ang) * r * 1.4, uSeedPhase + r * 0.6));
  float dustLane = smoothstep(0.35, 0.78, 0.5 + 0.5 * cos(phase + 0.85)) * (0.45 + 0.55 * nTex.a);
  float h2Knots = smoothstep(0.66, 0.90, nTex.g) * arms * smoothstep(0.14, 0.45, r) * smoothstep(0.95, 0.35, r);

  float bulge = exp(-r * r * 16.0);
  float diskEnv = exp(-r * 3.1) * smoothstep(1.0, 0.55, r);

  vec3 bulgeCol = vec3(1.00, 0.86, 0.64);
  vec3 armCool = vec3(0.42, 0.72, 1.00);
  vec3 armViolet = vec3(0.68, 0.52, 0.96);
  vec3 armAmber = vec3(0.96, 0.72, 0.45);
  vec3 armCol = uPaletteVariant < 0.5
    ? mix(armCool, armViolet, uPaletteVariant * 2.0)
    : mix(armViolet, armAmber, (uPaletteVariant - 0.5) * 2.0);
  vec3 knotCol = vec3(1.0, 0.45, 0.72);

  vec3 col = bulgeCol * bulge * 1.15
           + armCol * diskEnv * (0.28 + 0.95 * arms) * (1.0 - 0.48 * dustLane)
           + knotCol * h2Knots * 0.75;
  float alpha = clamp((bulge + diskEnv * (0.35 + 0.65 * arms)) * uVisibility * uBhAtten, 0.0, 0.92);
  gl_FragColor = vec4(col * uVisibility * uBhAtten, alpha);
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
    float pore = smoothstep(0.42, 0.12, cells);
    float activeFissure = smoothstep(0.60, 0.92, c2.b * 0.55 + cells * 0.45);
    float hotSpot = smoothstep(0.76, 0.96, c1.r * 0.5 + c2.g * 0.5);

    float limb = pow(ndotv, 0.65);
    vec3 surface = mix(poreCol * 0.85, coreCol, 0.25 + 0.75 * limb);
    surface = mix(surface, poreCol * 0.42, pore * 0.82);
    surface = mix(surface, hotCol, activeFissure * (0.42 + 0.35 * limb) + hotSpot * 0.36);

    float outerRim = pow(1.0 - ndotv, 4.2);
    vec3 rimGlow = mix(rimCol, hotCol, 0.25) * outerRim * (0.95 + 0.20 * uCoronaPulse);

    float baseGain = mix(0.88, 1.08, smoothstep(0.15, 0.75, effHeat));
    photosphere = surface * baseGain + hotCol * (hotSpot * 0.52 + activeFissure * 0.32) + rimGlow;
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

    float warmPhase = smoothstep(0.28, 0.72, uStarHeat);
    float archGroup = pow(0.5 + 0.5 * sin(ang * 3.0 + 0.7 + n1.r * 2.4) * cos(ang * 2.0 - 1.1), 1.35);
    float flareReach = mix(0.14, 0.36, warmPhase) * coronaElastic
      * (0.65 + 0.75 * archGroup) * (0.85 + 0.25 * uProminenceWave + 0.20 * uBuildup);
    float plumeShape = smoothstep(flareReach * (0.45 + 0.75 * n1.g), 0.0, edgeDist);
    float arches = smoothstep(0.48, 0.86, n1.g * 0.60 + n2.b * 0.40) * plumeShape * warmPhase;

    // Chromosphere edge sits strictly along the mathematical sphere boundary rNorm = 1.0 (never detached!).
    float softRim = exp(-edgeDist * mix(18.0, 12.0, uStarHeat)) * smoothstep(0.94, 1.015, rNorm);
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

varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec2 vUv;
varying float vSpineFactor;

void main() {
  vUv = uv;
  vSpineFactor = aSpineFactor;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const RIBBON_FRAG = /* glsl */ `
precision highp float;
precision highp sampler3D;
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
uniform float uFilamentWave;
uniform float uFluxGlow;
uniform float uRailSpark;
uniform vec2 uFadeRange;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec2 vUv;
varying float vSpineFactor;

float aaLine(float coord, float width) {
  float fw = max(fwidth(coord), 1e-4);
  float d = abs(fract(coord - 0.5) - 0.5) / fw;
  return 1.0 - smoothstep(width, width + 1.15, d);
}

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

// Symmetric/orthogonal etched micro-circuit pattern + subtle junction nodes (Refs 1, 3).
float circuitPattern(vec2 uv, float detailKeep) {
  vec2 symUv = vec2(abs(uv.x) * 4.5, uv.y * 0.9);
  vec2 cell = floor(symUv);
  vec2 f = fract(symUv);
  float h = hash21(cell);
  float traceL = aaLine(symUv.x, 0.55) * step(0.32, h);
  float traceC = aaLine(symUv.y, 0.55) * step(0.62, hash21(cell + 7.1));
  // Subtle 45-degree chamfer jogs inside selected cells.
  float diag = aaLine(symUv.x + symUv.y, 0.45) * step(0.76, hash21(cell + 13.7)) * detailKeep;
  // Crisp junction node dots at selected intersections.
  float node = smoothstep(0.11, 0.03, length(f - 0.5)) * step(0.84, hash21(cell + 29.3)) * detailKeep;
  return clamp(traceL * 0.72 + traceC * 0.52 + diag * 0.45 + node * 1.1, 0.0, 1.0);
}

void main() {
  float dist = length(vWorldPos - uCamPos);
  float distFade = smoothstep(uFadeRange.y, uFadeRange.x, dist);
  if (distFade < 0.008) discard;

  vec3 n = normalize(vWorldNormal);
  vec3 v = normalize(uCamPos - vWorldPos);
  vec3 l = normalize(uStarDir);
  float ndotv = max(abs(dot(n, v)), 0.001);
  float fresnel = 0.06 + 0.94 * pow(1.0 - ndotv, 4.0);
  float ndotl = max(dot(n, l), 0.0);
  vec3 hVec = normalize(l + v);
  float specTight = pow(max(dot(n, hVec), 0.0), 96.0);

  // Zero-pass analytical reflection of Living Star + dual-color Cosmic Nebula on the glass deck (Refs 1, 3, 6).
  vec3 reflDir = reflect(-v, n);
  float sunReflTight = pow(max(dot(reflDir, l), 0.0), 110.0);
  float sunReflBroad = pow(max(dot(reflDir, l), 0.0), 14.0);
  vec4 envSample = texture(tNoise, reflDir * 0.52 + vec3(uSalt * 0.37, 0.12, -uSalt * 0.29));
  vec3 nebA, nebB;
  nebulaDualPalette(uStarHeat, uSlopeBias, nebA, nebB);
  vec3 envNeb = mix(nebA, nebB, smoothstep(0.28, 0.72, envSample.g)) * (0.65 + 1.45 * envSample.r);

  float absU = abs(vUv.x);
  // Architectural profile zone masks matching 19-vertex cross-section in geometry.ts:
  float isGlass = 1.0 - smoothstep(0.71, 0.74, absU);
  float isNeonRail = smoothstep(0.73, 0.76, absU) * (1.0 - smoothstep(0.83, 0.86, absU));
  float isMetalGuard = smoothstep(0.85, 0.88, absU) * (1.0 - smoothstep(1.03, 1.08, absU));
  float isKeel = smoothstep(1.08, 1.14, absU);
  float detailKeep = 1.0 - smoothstep(140.0, 440.0, dist);

  // Regime-tailored shimmer-free deck surface artistry:
  float wBlue = 1.0 - smoothstep(0.22, 0.46, uStarHeat);
  float wGold = smoothstep(0.20, 0.44, uStarHeat) * (1.0 - smoothstep(0.64, 0.82, uStarHeat));
  float wRed  = smoothstep(0.64, 0.82, uStarHeat);

  // 1) Cool Blue (Refs 1, 3): etched micro-circuits + junction nodes.
  float circuits = circuitPattern(vUv, detailKeep);
  // 2) Golden/Canyon (Refs 2, 6): diagonal triangular glass-truss ribs + delicate longitudinal golden filaments.
  float trussDiagA = aaLine(vUv.x * 2.4 + vUv.y * 0.75, 0.55);
  float trussDiagB = aaLine(vUv.x * 2.4 - vUv.y * 0.75, 0.55);
  float trussCross = aaLine(vUv.y * 0.75, 0.65);
  float fineGoldThreads = aaLine(vUv.x * 7.5, 0.42) * (0.45 + 0.55 * sin(vUv.y * 1.8 - uTime * 3.2));
  float goldPattern = clamp((trussDiagA + trussDiagB) * 0.42 + trussCross * 0.35 + fineGoldThreads * 0.65 * detailKeep, 0.0, 1.0);
  // 3) Red Giant (Ref 4): sleek smoked glass with subtle longitudinal light lines.
  float redLines = aaLine(vUv.x * 3.5, 0.45) * 0.45 * detailKeep;

  float deckPattern = (circuits * wBlue + goldPattern * wGold + redLines * wRed) * isGlass;

  // Dark mirror glass base + crisp star streak reflection + vivid emerald/amber/indigo nebula reflection.
  vec3 glassBase = vec3(0.010, 0.014, 0.022)
    + envNeb * (0.45 + 1.35 * fresnel)
    + uStarColor * (sunReflBroad * (0.35 + 0.65 * fresnel) + sunReflTight * 2.4);
  vec3 patternGlow = mix(uAccentColor, uStarColor, 0.25) * deckPattern
    * (0.35 + 0.85 * uFilamentWave * (0.6 + 0.4 * sin(vUv.y * 2.0 - uTime * 3.0)));

  // Elevated glowing dual inner rails (rich HDR cyan / molten gold / fiery scarlet -> clean bloom!).
  float railCenter = 1.0 - smoothstep(0.0, 0.055, abs(absU - 0.79));
  float railPower = (1.35 + 1.35 * uFluxGlow + 0.45 * uRailSpark) * (0.85 + 0.15 * sin(vUv.y * 3.0 - uTime * 4.5));
  vec3 railCol = mix(uAccentColor, starHotPalette(uStarHeat), 0.42 * railCenter) * railPower * (0.75 + 0.85 * railCenter);

  // Taller brushed dark-metallic outer guardrails catching bright silvery/golden specular glints (Refs 1, 2, 6).
  float outerAccent = 1.0 - smoothstep(0.0, 0.022, abs(absU - 1.01));
  vec3 metalBase = vec3(0.020, 0.024, 0.032) * (0.35 + 0.95 * ndotl)
    + mix(vec3(0.85, 0.90, 1.0), uStarColor, 0.55) * (specTight * 1.45 + fresnel * 0.42)
    + envNeb * 0.35
    + uAccentColor * outerAccent * (0.65 + 0.80 * uFluxGlow);

  // Dark structural undercarriage keel (for looking down -30°).
  vec3 keelBase = vec3(0.012, 0.015, 0.022) * (0.35 + 0.75 * ndotl) + uStarColor * 0.12 * fresnel;

  // Climax central spine boost: subtly intensifies outer metallic contrast when narrowed into Ref 5 spine.
  vec3 col = (glassBase + patternGlow) * isGlass
           + railCol * isNeonRail
           + metalBase * isMetalGuard
           + keelBase * isKeel;
  col += uAccentColor * vSpineFactor * isNeonRail * 0.45;

  // Glass stays gracefully semi-translucent so stars & nebula peek through (Ref 2), while rails & guardrails are 100% solid.
  float glassAlpha = clamp(mix(0.46, 0.72, wBlue * 0.7 + wRed * 0.4) + 0.36 * fresnel + deckPattern * 0.40, 0.0, 0.94);
  float solidMask = clamp(isNeonRail + isMetalGuard + isKeel, 0.0, 1.0);
  float finalAlpha = mix(glassAlpha, 1.0, solidMask) * distFade;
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
precision highp sampler3D;
${SOLAR_PALETTE_GLSL}

uniform sampler3D tNoise;
uniform float uSalt;
uniform vec3 uCamPos;
uniform vec3 uStarDir;
uniform vec3 uStarColor;
uniform vec3 uAccentColor;
uniform float uStarHeat;
uniform float uSlopeBias;
uniform float uFluxGlow;
uniform vec2 uFadeRange;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vLocalPos;
varying float vChannelMask;
varying vec2 vHwMeta;

void main() {
  float dist = length(vWorldPos - uCamPos);
  float fade = smoothstep(uFadeRange.y, uFadeRange.x, dist);
  if (fade < 0.01) discard;

  vec3 n = normalize(vWorldNormal);
  vec3 v = normalize(uCamPos - vWorldPos);
  vec3 l = normalize(uStarDir);
  float ndotl = max(dot(n, l), 0.0);
  float ndotv = max(dot(n, v), 0.0);
  float fresnel = pow(1.0 - ndotv, 3.0);
  vec3 h = normalize(l + v);
  vec3 reflDir = reflect(-v, n);

  // Subtle cosmic nebula environment reflection so backlit dark gunmetal chamfers always read volumetrically.
  vec4 envTex = texture(tNoise, reflDir * 0.50 + vec3(uSalt * 0.37, 0.14, -uSalt * 0.29));
  vec3 nebA, nebB;
  nebulaDualPalette(uStarHeat, uSlopeBias, nebA, nebB);
  vec3 envNeb = mix(nebA, nebB, smoothstep(0.26, 0.74, envTex.g)) * (0.55 + 1.15 * envTex.r);

  float isNeon = smoothstep(0.75, 0.90, vChannelMask);
  float isInnerMetal = smoothstep(0.25, 0.45, vChannelMask) * (1.0 - isNeon);
  float isShell = clamp(1.0 - isNeon - isInnerMetal, 0.0, 1.0);

  // 1) Dark beveled metallic shell / edge brackets.
  float specShell = pow(max(dot(n, h), 0.0), 72.0);
  float sunReflShell = pow(max(dot(reflDir, l), 0.0), 18.0);
  vec3 shellCol = vec3(0.022, 0.026, 0.036) * (0.48 + 0.95 * ndotl)
    + envNeb * (0.28 + 0.55 * fresnel)
    + mix(vec3(1.0), uStarColor, 0.48) * (specShell * 1.45 + sunReflShell * 0.30)
    + mix(uStarColor, uAccentColor, 0.45) * fresnel * (0.42 + 0.28 * uFluxGlow);

  // 2) Polished curved inner barrel reflecting bright golden/thermal solar light + nebula sheen.
  float sunReflBroad = pow(max(dot(reflDir, l), 0.0), 8.0);
  float sunReflMed   = pow(max(dot(reflDir, l), 0.0), 32.0);
  float sunReflSharp = pow(max(dot(reflDir, l), 0.0), 110.0);
  float wrapSun = clamp(dot(n, l) * 0.65 + 0.35, 0.0, 1.0);
  vec3 hotSolar = mix(uStarColor, starHotPalette(uStarHeat), 0.52);
  vec3 innerMetalCol = vec3(0.032, 0.038, 0.050) * (0.55 + 0.85 * wrapSun)
    + envNeb * (0.48 + 0.85 * fresnel)
    + uStarColor * (sunReflBroad * 0.85 + wrapSun * 0.24)
    + hotSolar * (sunReflMed * 1.45 + sunReflSharp * 2.10)
    + uAccentColor * (0.18 + 0.22 * uFluxGlow);

  // 3) Crisp inner HDR neon accent band.
  vec3 neonCol = mix(uAccentColor, starHotPalette(uStarHeat), 0.38) * (1.35 + 1.15 * uFluxGlow);

  vec3 col = shellCol * isShell + innerMetalCol * isInnerMetal + neonCol * isNeon;
  gl_FragColor = vec4(col * fade, fade);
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

varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vLocalPos;
varying float vChannelMask;
varying vec2 vRingMeta;

void main() {
  vLocalPos = position;
  vChannelMask = aChannelMask;
  vRingMeta = aRingMeta;

  vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = normalize(mat3(modelMatrix) * (mat3(instanceMatrix) * normal));
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const RING_FRAG = /* glsl */ `
precision highp float;
precision highp sampler3D;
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
uniform vec2 uFadeRange;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vLocalPos;
varying float vChannelMask;
varying vec2 vRingMeta;

float hash11(float p) {
  p = fract(p * 0.1031);
  p *= p + 33.33;
  p *= p + p;
  return fract(p);
}

float noise1D(float x) {
  float i = floor(x);
  float f = fract(x);
  float u = f * f * (3.0 - 2.0 * f);
  return mix(hash11(i), hash11(i + 1.0), u);
}

void main() {
  float dist = length(vWorldPos - uCamPos);
  float distFade = smoothstep(uFadeRange.y, uFadeRange.x, dist);
  if (distFade < 0.01) discard;

  vec3 n = normalize(vWorldNormal);
  vec3 v = normalize(uCamPos - vWorldPos);
  vec3 l = normalize(uStarDir);
  float ndotl = max(dot(n, l), 0.0);
  float ndotv = max(dot(n, v), 0.0);
  float fresnel = pow(1.0 - ndotv, 3.0);
  vec3 h = normalize(l + v);
  vec3 reflDir = reflect(-v, n);
  float spec = pow(max(dot(n, h), 0.0), 48.0);

  // Analytical cosmic nebula reflection so both dark shell bevels and polished inner barrel stay alive in backlight.
  vec4 envTex = texture(tNoise, reflDir * 0.48 + vec3(uSalt * 0.37, 0.12, -uSalt * 0.29));
  vec3 nebA, nebB;
  nebulaDualPalette(uStarHeat, uSlopeBias, nebA, nebB);
  vec3 envNeb = mix(nebA, nebB, smoothstep(0.28, 0.72, envTex.g)) * (0.55 + 1.25 * envTex.r);

  // Heavy paneled dark industrial titanium shell with circumferential seams & subtle radial ribs.
  float ang = atan(vLocalPos.y, vLocalPos.x);
  float panelPhase = fract((ang / 6.2831853 + 0.5) * 16.0);
  float panelSeam = smoothstep(0.0, 0.04, panelPhase) * smoothstep(1.0, 0.96, panelPhase);
  float ribBand = 0.84 + 0.16 * sin(ang * 32.0 + vRingMeta.y * 6.28318);
  float rNorm = clamp((length(vLocalPos.xy) - 10.5) / 3.5, 0.0, 1.0);
  float recessAo = (0.48 + 0.52 * rNorm) * (0.74 + 0.26 * panelSeam);

  // Zone masks from multi-zone lathe geometry: 0.0 = outer shell, 0.5 = sunlit inner metallic barrel, 1.0 = dual neon strips.
  float isNeon = smoothstep(0.75, 0.90, vChannelMask);
  float isInnerBarrel = smoothstep(0.25, 0.45, vChannelMask) * (1.0 - isNeon);
  float isShell = clamp(1.0 - isNeon - isInnerBarrel, 0.0, 1.0);

  // 1) Dark beveled titanium shell: readable volumetric gunmetal with chamfer speculars, nebula sheen & warm inner neon bounce.
  float sunReflBevel = pow(max(dot(reflDir, l), 0.0), 16.0);
  float innerBounce = exp(-rNorm * 4.5) * (0.36 + 0.42 * uFluxGlow);
  float outerRimAccent = smoothstep(0.92, 0.99, rNorm) * (0.14 + 0.16 * uFluxGlow);
  vec3 shell = vec3(0.018, 0.022, 0.032) * recessAo * (0.45 + 0.85 * ndotl)
             + envNeb * (0.28 + 0.65 * fresnel) * recessAo
             + uStarColor * (0.52 * spec * ribBand + 0.34 * sunReflBevel * ribBand + 0.28 * fresnel)
             + uAccentColor * (innerBounce + outerRimAccent);

  // Procedural jagged high-voltage lightning arc dancing along inner circumference in climaxes.
  float climaxPlasma = clamp(vRingMeta.x, 0.0, 1.0);
  float zNorm = clamp(vLocalPos.z / 1.55, -1.0, 1.0);
  float arcCoord = ang * 8.5 + vRingMeta.y * 19.0;
  float jag1 = noise1D(arcCoord + uTime * 11.0) - 0.5;
  float jag2 = (noise1D(arcCoord * 2.9 - uTime * 18.0) - 0.5) * 0.52;
  float arcCenter = (jag1 + jag2) * 1.10;
  float boltA = exp(-abs(zNorm - arcCenter) * 16.0);
  float boltB = exp(-abs(zNorm + arcCenter * 0.78) * 20.0);
  float hotspots = pow(noise1D(ang * 5.0 + uTime * 7.5 + vRingMeta.y * 31.0), 3.4);
  float lightning = (boltA * 1.15 + boltB * 0.75 + hotspots * 1.7) * climaxPlasma;

  // 2) Wide polished curved inner metallic barrel catching sweeping solar reflection (key visual landmark!).
  float sunReflBroad = pow(max(dot(reflDir, l), 0.0), 6.5);
  float sunReflMed   = pow(max(dot(reflDir, l), 0.0), 26.0);
  float sunReflSharp = pow(max(dot(reflDir, l), 0.0), 96.0);
  float wrapSun = clamp(dot(n, l) * 0.65 + 0.35, 0.0, 1.0);
  float barrelBrush = 0.88 + 0.12 * sin(vLocalPos.z * 26.0 + ang * 16.0);
  float edgeSpill = smoothstep(0.45, 0.98, abs(vLocalPos.z) / 1.22);
  vec3 hotSolar = mix(uStarColor, starHotPalette(uStarHeat), 0.55);
  vec3 innerBarrel = vec3(0.024, 0.028, 0.038) * recessAo * (0.50 + 0.85 * wrapSun)
                   + envNeb * (0.52 + 0.95 * fresnel) * barrelBrush
                   + uStarColor * (sunReflBroad * 1.05 + wrapSun * 0.30) * barrelBrush
                   + hotSolar * (sunReflMed * 1.65 + sunReflSharp * 2.45) * barrelBrush
                   + mix(uAccentColor, hotSolar, 0.30) * edgeSpill * (0.45 + 0.55 * uFluxGlow)
                   + vec3(1.0, 0.94, 0.72) * lightning * (2.6 + 1.6 * uRingAccent);

  // 3) Dual HDR neon accent strips framing both sides of the inner barrel (readable near & far without washing bevels).
  float neonPower = 0.95 + 0.80 * uFluxGlow + 0.35 * uRingAccent;
  vec3 neonStrip = mix(uAccentColor, starHotPalette(uStarHeat), 0.42) * neonPower
                 + vec3(1.0, 0.95, 0.78) * lightning * (1.85 + 1.15 * uRingAccent);

  vec3 col = shell * isShell + innerBarrel * isInnerBarrel + neonStrip * isNeon;
  // Subtle plasma & neon spill onto adjacent front bevel during high-energy climaxes.
  col += vec3(1.0, 0.88, 0.55) * lightning * exp(-rNorm * 8.0) * isShell * 0.48;
  gl_FragColor = vec4(col * distFade, distFade);
}
`;

// ---------------------------------------------------------------------------
// G3b — Floating Smooth Glossy Dark Obsidian Tori (Ref 2)
// ---------------------------------------------------------------------------
export const TORUS_VERT = /* glsl */ `
attribute vec2 aTorusMeta;
uniform float uTime;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;

void main() {
  float a = uTime * aTorusMeta.x + aTorusMeta.y * 6.28318;
  float ca = cos(a), sa = sin(a);
  vec3 rp = vec3(position.x * ca - position.z * sa, position.y, position.x * sa + position.z * ca);
  vec3 rn = vec3(normal.x * ca - normal.z * sa, normal.y, normal.x * sa + normal.z * ca);
  vec4 wp = modelMatrix * instanceMatrix * vec4(rp, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = normalize(mat3(modelMatrix) * (mat3(instanceMatrix) * rn));
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const TORUS_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uCamPos;
uniform vec3 uStarDir;
uniform vec3 uStarColor;
uniform vec2 uFadeRange;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;

void main() {
  float dist = length(vWorldPos - uCamPos);
  float fade = smoothstep(uFadeRange.y, uFadeRange.x, dist);
  if (fade < 0.01) discard;

  vec3 n = normalize(vWorldNormal);
  vec3 v = normalize(uCamPos - vWorldPos);
  vec3 l = normalize(uStarDir);
  float ndotl = max(dot(n, l), 0.0);
  float ndotv = max(dot(n, v), 0.0);
  float fresnel = pow(1.0 - ndotv, 3.0);
  vec3 h = normalize(l + v);
  float specSharp = pow(max(dot(n, h), 0.0), 110.0);
  float specBroad = pow(max(dot(n, h), 0.0), 18.0);

  // Polished dark obsidian/chrome torus catching crisp golden solar specular bands (Ref 2).
  vec3 col = vec3(0.009, 0.011, 0.015) * (0.25 + 0.85 * ndotl)
           + uStarColor * (specBroad * 0.28 + fresnel * 0.52)
           + mix(vec3(1.0), uStarColor, 0.35) * specSharp * 1.9;
  gl_FragColor = vec4(col * fade, fade);
}
`;

// ---------------------------------------------------------------------------
// G3c — Towering Dark Vertical Megastructure Conduits & Monolith Spires (Refs 6, 7)
// Writes alpha = 1.0 so vertical columns slice dramatically through god-rays!
// ---------------------------------------------------------------------------
export const SPIRE_VERT = /* glsl */ `
attribute vec2 aSpireMeta;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vLocalPos;
varying vec2 vSpireMeta;

void main() {
  vLocalPos = position;
  vSpireMeta = aSpireMeta;
  vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  // Exact inverse-transpose normal matrix for non-uniformly scaled tall tapered conduits!
  mat3 normalMat = transpose(inverse(mat3(instanceMatrix)));
  vWorldNormal = normalize(mat3(modelMatrix) * (normalMat * normal));
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const SPIRE_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uCamPos;
uniform vec3 uStarDir;
uniform vec3 uStarColor;
uniform vec2 uFadeRange;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vLocalPos;
varying vec2 vSpireMeta;

void main() {
  float dist = length(vWorldPos - uCamPos);
  float fade = smoothstep(uFadeRange.y * 1.15, uFadeRange.x * 0.9, dist);
  if (fade < 0.01) discard;

  vec3 n = normalize(vWorldNormal);
  vec3 v = normalize(uCamPos - vWorldPos);
  vec3 l = normalize(uStarDir);
  float ndotl = max(dot(n, l), 0.0);
  float ndotv = max(dot(n, v), 0.0);
  float rim = pow(1.0 - ndotv, 4.2);
  vec3 h = normalize(l + v);
  float spec = pow(max(dot(n, h), 0.0), 64.0);

  // Dark obsidian/gunmetal industrial conduit silhouette with subtle recessed collars & sun-edge rim (Refs 6, 7).
  float collar = 0.78 + 0.22 * smoothstep(0.65, 0.95, abs(sin(vLocalPos.y * 28.0 + vSpireMeta.y * 6.28)));
  vec3 base = vec3(0.008, 0.011, 0.016) * collar * (0.25 + 0.80 * ndotl);
  vec3 rimLight = uStarColor * (rim * 0.58 * (0.25 + 0.75 * ndotl) + spec * 0.42);
  gl_FragColor = vec4((base + rimLight) * fade, fade);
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

varying vec3 vWorldPos;
varying vec3 vLocalPos;
varying vec3 vLocalCam;
varying vec4 vPillarMeta;

float linearViewZ(float d, float nearP, float farP) {
  float ndc = d * 2.0 - 1.0;
  return (2.0 * nearP * farP) / max(farP + nearP - ndc * (farP - nearP), 1e-4);
}

void main() {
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

  // Conservative 2x2 min depth lookup from full-res DepthTexture so spires/rings/track cleanly occlude mist behind them.
  vec2 screenUv = clamp(gl_FragCoord.xy * uInvRes, vec2(0.001), vec2(0.999));
  vec2 ho = uSceneTexel * 0.5;
  float d0 = textureLod(tDepth, clamp(screenUv + vec2(-ho.x, -ho.y), vec2(0.001), vec2(0.999)), 0.0).r;
  float d1 = textureLod(tDepth, clamp(screenUv + vec2( ho.x, -ho.y), vec2(0.001), vec2(0.999)), 0.0).r;
  float d2 = textureLod(tDepth, clamp(screenUv + vec2(-ho.x,  ho.y), vec2(0.001), vec2(0.999)), 0.0).r;
  float d3 = textureLod(tDepth, clamp(screenUv + vec2( ho.x,  ho.y), vec2(0.001), vec2(0.999)), 0.0).r;
  float rawDepth = min(min(d0, d1), min(d2, d3));

  float cosView = max(dot(worldRay, uCamFwd), 0.05);
  float sceneDist = rawDepth >= 0.99995 ? 1e5 : (linearViewZ(rawDepth, uCamNear, uCamFar) / cosView);
  float t1 = min(tExit, sceneDist);
  if (t1 <= t0 + 0.25) discard;

  // Rich cosmic mist palette harmonized with the 3 thermal regimes (emerald / violet / amber / ember).
  vec3 cEmerald = vec3(0.03, 0.34, 0.32);
  vec3 cViolet  = vec3(0.26, 0.06, 0.42);
  vec3 cAmber   = vec3(0.42, 0.18, 0.035);
  float cm = vPillarMeta.x;
  vec3 cloudHue = cm < 0.5 ? mix(cEmerald, cViolet, cm * 2.0) : mix(cViolet, cAmber, (cm - 0.5) * 2.0);
  float wBlue = 1.0 - smoothstep(0.18, 0.45, uStarHeat);
  float wRed  = smoothstep(0.64, 0.90, uStarHeat);
  cloudHue = mix(cloudHue, mix(vec3(0.04, 0.14, 0.38), vec3(0.24, 0.06, 0.40), cm), wBlue * 0.72);
  cloudHue = mix(cloudHue, mix(vec3(0.34, 0.035, 0.055), vec3(0.46, 0.12, 0.025), cm), wRed * 0.78);

  // Forward scattering toward the Living Star (Henyey-Greenstein-inspired backlit nebula glow).
  float cosSun = dot(worldRay, normalize(uStarDir));
  float forwardScatter = 0.45 + 0.85 * pow(max(cosSun * 0.5 + 0.5, 0.0), 3.0);

  const int STEPS = 8;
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

    // Soft organic 3D ellipsoid falloff (denser lower core, wispy feathered edges).
    float env = pow(1.0 - r2, 1.35) * mix(1.05, 0.82, clamp(lp.y * 0.5 + 0.5, 0.0, 1.0));
    float nearSoft = smoothstep(2.0, 14.0, t);
    float farFade = smoothstep(uFadeRange.y * 1.15, uFadeRange.x * 0.82, t);
    float mask = env * nearSoft * farFade;
    if (mask < 0.005) continue;

    // World-anchored 3D noise sampling guarantees genuine 3D parallax from every viewing angle!
    vec3 wp = uCamPos + worldRay * t;
    vec3 sampleP = wp * 0.0044 + seedShift;
    vec4 n0 = textureLod(tNoise, sampleP, 0.0);
    vec4 n1 = textureLod(tNoise, sampleP * 2.15 + (n0.rgb - 0.5) * 0.30, 0.0);
    float rawD = n0.r * 0.62 + n1.b * 0.38;
    float d = smoothstep(0.28, 0.80, rawD * (0.48 + 1.12 * env)) * mask * vPillarMeta.y;
    if (d < 0.003) continue;

    // 1 directional scattering tap toward the Sun for dark dust depth + glowing ionized mist edges.
    float dSun = textureLod(tNoise, sampleP + sunStep, 0.0).r;
    float selfShadow = exp(-max(dSun - 0.28, 0.0) * 2.2);
    float dustCore = smoothstep(0.38, 0.82, n0.a * 0.65 + n1.a * 0.35);

    vec3 darkDust = vec3(0.006, 0.009, 0.018) + cloudHue * 0.14;
    vec3 mistLit = cloudHue * (0.85 + 0.65 * selfShadow * forwardScatter)
                 + uStarColor * (0.28 * selfShadow * forwardScatter * (1.0 - 0.65 * dustCore));
    vec3 scatter = mix(mistLit, darkDust, dustCore * 0.62);

    float sigma = d * 0.0145;
    float stepT = exp(-sigma * stepLen);
    accum += T * scatter * (1.0 - stepT);
    T *= stepT;
    if (T < 0.05) break;
  }

  float rawAlpha = clamp(1.0 - T, 0.0, 1.0);
  if (rawAlpha < 0.004) discard;
  float alpha = min(rawAlpha, 0.78);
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
uniform float uTime;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vObjPos;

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

  vec4 wp = modelMatrix * instanceMatrix * vec4(rp, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = normalize(mat3(modelMatrix) * (mat3(instanceMatrix) * rn));
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const ASTEROID_FRAG = /* glsl */ `
precision highp float;
precision highp sampler3D;

uniform sampler3D tNoise;
uniform vec3 uCamPos;
uniform vec3 uStarDir;
uniform vec3 uStarColor;
uniform float uRimBoost;
uniform vec2 uFadeRange;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vObjPos;

void main() {
  float dist = length(vWorldPos - uCamPos);
  float fade = smoothstep(uFadeRange.y, uFadeRange.x, dist);
  if (fade < 0.01) discard;

  // Organic craggy volcanic rock normals via smooth surface normal + 3D procedural bump perturbation (zero flat-poly look!).
  vec4 nTex = texture(tNoise, vObjPos * 1.65);
  vec4 nFine = texture(tNoise, vObjPos * 3.80 + (nTex.rgb - 0.5) * 0.25);
  vec3 bump = (nTex.rgb - 0.5) * 0.65 + (nFine.rgb - 0.5) * 0.35;
  vec3 n = normalize(normalize(vWorldNormal) + bump);
  vec3 v = normalize(uCamPos - vWorldPos);
  if (dot(n, v) < 0.0) n = normalize(vWorldNormal);
  vec3 l = normalize(uStarDir);

  float rough = nTex.b * 0.65 + nFine.b * 0.35;
  float ndotl = max(dot(n, l), 0.0);
  float ndotv = max(dot(n, v), 0.0);
  // Crisp fiery backlit grazing rim silhouetted between camera and star (Ref 4).
  float backlit = clamp(0.32 + 0.68 * max(dot(-v, l), 0.0), 0.0, 1.0);
  float rim = pow(1.0 - ndotv, 3.8) * backlit * (0.65 + 0.55 * nFine.g);
  vec3 h = normalize(l + v);
  float spec = pow(max(dot(n, h), 0.0), 36.0) * rough;

  // Deep volcanic basalt silhouette (zero painted cyan veins!).
  vec3 rock = vec3(0.006, 0.006, 0.008) * (0.25 + 0.75 * rough) * (0.16 + 0.95 * ndotl);
  vec3 sunSide = uStarColor * (0.10 * ndotl * (0.4 + 0.6 * rough) + 0.16 * spec);
  vec3 rimFire = uStarColor * rim * (0.85 + 0.85 * uRimBoost);

  gl_FragColor = vec4((rock + sunSide + rimFire) * fade, fade);
}
`;

// ---------------------------------------------------------------------------
// G4b — Contrasting Sparkling Faceted Quartz/Ice Shards (Refs 2, 4 outer fringes)
// ---------------------------------------------------------------------------
export const CRYSTAL_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uCamPos;
uniform vec3 uStarDir;
uniform vec3 uStarColor;
uniform vec3 uAccentColor;
uniform float uStarHeat;
uniform float uRimBoost;
uniform vec2 uFadeRange;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vObjPos;

void main() {
  float coolFade = 1.0 - smoothstep(0.26, 0.42, uStarHeat);
  if (coolFade < 0.01) discard;

  float dist = length(vWorldPos - uCamPos);
  float fade = smoothstep(uFadeRange.y, uFadeRange.x, dist) * coolFade;
  if (fade < 0.01) discard;

  vec3 n = normalize(cross(dFdx(vWorldPos), dFdy(vWorldPos)));
  vec3 v = normalize(uCamPos - vWorldPos);
  if (dot(n, v) < 0.0) n = -n;
  vec3 l = normalize(uStarDir);

  float ndotl = max(dot(n, l), 0.0);
  float ndotv = max(dot(n, v), 0.0);
  float fresnel = pow(1.0 - ndotv, 2.2);
  vec3 h = normalize(l + v);
  float spec = pow(max(dot(n, h), 0.0), 72.0);

  // Crisp glacier-ice facets exclusive to cool/calm passages.
  vec3 ice = vec3(0.22, 0.34, 0.48) * (0.48 + 0.95 * ndotl);
  vec3 rim = mix(vec3(0.72, 0.92, 1.0), uStarColor, 0.25) * fresnel * (1.05 + 0.55 * uRimBoost);
  vec3 glint = mix(vec3(0.92, 0.98, 1.0), uAccentColor, 0.20) * spec * (2.3 + 0.8 * uRimBoost);
  gl_FragColor = vec4((ice + rim + glint) * fade, fade);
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

  // 3) Sweeping tilted equatorial accretion disk crossing IN FRONT of the shadow (pr.y < 0.20).
  vec2 eqP = vec2(pr.x, pr.y * 4.4);
  float eqR = length(eqP);
  float eqBand = smoothstep(0.82, 1.15, eqR) * smoothstep(3.70, 1.40, eqR);
  float eqAng = atan(eqP.y, eqP.x);
  float eqSpiral = eqAng + 3.4 / max(eqR, 0.7) - uTime * 0.95;
  vec4 eqNoise = texture(tNoise, vec3(cos(eqSpiral) * 0.35 * eqR, sin(eqSpiral) * 0.35 * eqR, eqR * 0.45 - uTime * 0.08));
  float eqStreaks = (0.52 + 0.48 * eqNoise.g) * (0.66 + 0.34 * sin(eqR * 13.0 - uTime * 2.2 + eqNoise.b * 3.0));
  float eqFrontMask = smoothstep(0.24, -0.08, pr.y);
  float eqIntensity = eqBand * eqStreaks * beam * (1.30 + 0.50 * uDiskEnergy);

  // 4) Upper & lower gravitationally lensed halo arches bending the far side of the disk OVER & UNDER the shadow!
  float archRad = smoothstep(0.95, 1.08, r) * smoothstep(2.55, 1.10, r);
  float archVert = 0.40 + 0.60 * abs(pr.y / max(r, 0.001));
  float archAng = atan(pr.y, pr.x);
  float archSpiral = archAng * 1.5 + 2.8 / max(r, 0.8) - uTime * 0.85;
  vec4 archNoise = texture(tNoise, vec3(cos(archSpiral) * 0.42 * r, sin(archSpiral) * 0.42 * r, r * 0.55 + uTime * 0.06));
  float archRings = (0.56 + 0.44 * archNoise.g) * (0.68 + 0.32 * sin(r * 16.0 - uTime * 2.4 + archNoise.b * 2.5));
  float archIntensity = archRad * archVert * archRings * beam * (1.18 + 0.45 * uDiskEnergy);

  // Combine: back arches + photon ring sit behind front equatorial crossing; black shadow occludes back side only.
  float diskTotal = max(archIntensity * (1.0 - shadow), eqIntensity * mix(1.0 - shadow, 1.0, eqFrontMask));
  vec3 plasmaCol = mix(dopplerCol, hotApproach, smoothstep(1.65, 1.02, r) * 0.52);
  vec3 ringCol = vec3(1.00, 0.82, 0.44) * photonRing;

  vec3 col = plasmaCol * diskTotal * 1.32 + ringCol * (1.0 - eqFrontMask * eqBand * 0.45);
  // Keep inner shadow pure pitch-black except where the glowing front equatorial band crosses it.
  float pureShadow = shadow * (1.0 - clamp(eqIntensity * eqFrontMask * 1.05, 0.0, 1.0));
  col *= (1.0 - pureShadow);

  float alpha = clamp(max(shadow, clamp(diskTotal * 0.92 + photonRing * 0.45, 0.0, 0.96)) * uVisibility, 0.0, 1.0);
  if (alpha < 0.008) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

// ---------------------------------------------------------------------------
// G6 — Natural 4-Part 3D Volumetric Ionic Comet (Sculpted Nucleus + Parabolic Coma + Ion & Dust Tails + Debris)
// ---------------------------------------------------------------------------
export const COMET_CORE_VERT = /* glsl */ `
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vObjPos;

void main() {
  vObjPos = position;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const COMET_CORE_FRAG = /* glsl */ `
precision highp float;
precision highp sampler3D;

uniform sampler3D tNoise;
uniform vec3 uCamPos;
uniform vec3 uStarDir;
uniform vec3 uStarColor;
uniform vec3 uAccentColor;
uniform float uVisibility;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vObjPos;

void main() {
  if (uVisibility < 0.01) discard;
  vec3 nBase = normalize(vWorldNormal);
  vec3 bumpTex = texture(tNoise, normalize(vObjPos) * 2.2).rgb - 0.5;
  vec3 n = normalize(nBase + bumpTex * 0.48);
  vec3 v = normalize(uCamPos - vWorldPos);
  vec3 l = normalize(uStarDir);
  float ndotl = max(dot(n, l), 0.0);
  float rim = pow(1.0 - max(dot(n, v), 0.0), 2.8);
  float crust = texture(tNoise, normalize(vObjPos) * 2.6).g;
  float ventMask = smoothstep(0.68, 0.90, crust) * (0.35 + 0.65 * ndotl);

  // Dark craggy rocky-icy nucleus with crisp day/night relief & capped <= 1.65 HDR sublimation vents.
  vec3 nightCrust = vec3(0.025, 0.032, 0.048);
  vec3 dayRock = mix(vec3(0.18, 0.22, 0.28), vec3(0.55, 0.72, 0.88), crust) * (uStarColor * 0.5 + vec3(0.5));
  vec3 ventGlow = vec3(0.45, 0.92, 1.0) * ventMask * 1.45;
  vec3 col = nightCrust + dayRock * ndotl * 0.95 + ventGlow + mix(uAccentColor, vec3(0.55, 0.90, 1.0), 0.6) * rim * 0.42;
  col = min(col, vec3(1.65));
  gl_FragColor = vec4(col * uVisibility, uVisibility);
}
`;

export const COMET_VOL_VERT = /* glsl */ `
varying vec3 vWorldPos;

void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const COMET_VOL_FRAG = /* glsl */ `
precision highp float;
precision highp sampler3D;
${IGN_GLSL}

uniform sampler3D tNoise;
uniform sampler2D tDepth;
uniform vec2 uInvRes;
uniform vec2 uSceneTexel;
uniform float uCamNear;
uniform float uCamFar;
uniform vec3 uCamPos;
uniform vec3 uCamFwd;
uniform vec3 uCometPos;
uniform vec3 uIonDir;
uniform vec3 uDustCurve;
uniform vec3 uBoxHalfExtents;
uniform float uTime;
uniform float uTailGlow;
uniform float uVisibility;

varying vec3 vWorldPos;

float linearViewZ(float depth, float n, float f) {
  float z = depth * 2.0 - 1.0;
  return (2.0 * n * f) / max(f + n - z * (f - n), 1e-4);
}

void main() {
  if (uVisibility < 0.01) discard;

  vec3 toBack = vWorldPos - uCamPos;
  float distToBack = length(toBack);
  if (distToBack < 1.0) discard;
  vec3 rayDir = toBack / distToBack;

  // Ray-box intersection in world axis-aligned bounding box around comet + dual tails.
  vec3 boxMin = uCometPos - uBoxHalfExtents;
  vec3 boxMax = uCometPos + uBoxHalfExtents;
  vec3 invDir = 1.0 / (rayDir + sign(rayDir) * 1e-6);
  vec3 tA = (boxMin - uCamPos) * invDir;
  vec3 tB = (boxMax - uCamPos) * invDir;
  vec3 tMinV = min(tA, tB);
  vec3 tMaxV = max(tA, tB);
  float tEnter = max(max(tMinV.x, tMinV.y), max(tMinV.z, 1.0));
  float tExit = min(min(tMaxV.x, tMaxV.y), tMaxV.z);
  if (tExit <= tEnter + 1.0) discard;

  // Clamp ray exit against opaque scene DepthTexture so comet cleanly passes behind rings/pillars/track.
  vec2 screenUv = clamp(gl_FragCoord.xy * uInvRes, vec2(0.001), vec2(0.999));
  vec2 ho = uSceneTexel * 0.5;
  float d0 = textureLod(tDepth, clamp(screenUv + vec2(-ho.x, -ho.y), vec2(0.001), vec2(0.999)), 0.0).r;
  float d1 = textureLod(tDepth, clamp(screenUv + vec2( ho.x, -ho.y), vec2(0.001), vec2(0.999)), 0.0).r;
  float d2 = textureLod(tDepth, clamp(screenUv + vec2(-ho.x,  ho.y), vec2(0.001), vec2(0.999)), 0.0).r;
  float d3 = textureLod(tDepth, clamp(screenUv + vec2( ho.x,  ho.y), vec2(0.001), vec2(0.999)), 0.0).r;
  float rawDepth = min(min(d0, d1), min(d2, d3));
  float cosView = max(dot(rayDir, uCamFwd), 0.05);
  float sceneDist = rawDepth >= 0.99995 ? 1e5 : (linearViewZ(rawDepth, uCamNear, uCamFar) / cosView);
  float tEnd = min(tExit, sceneDist);
  if (tEnd <= tEnter + 1.0) discard;

  vec3 ionDir = normalize(uIonDir);
  vec3 dustDir = normalize(uDustCurve);

  const int STEPS = 10;
  float marchLen = min(tEnd - tEnter, 1600.0);
  float stepLen = marchLen / float(STEPS);
  float jitter = ign(gl_FragCoord.xy);

  vec3 accum = vec3(0.0);
  float T = 1.0;

  for (int i = 0; i < STEPS; i++) {
    float t = tEnter + (float(i) + jitter) * stepLen;
    vec3 rel = (uCamPos + rayDir * t) - uCometPos;
    float s = dot(rel, ionDir);
    vec3 perp = rel - ionDir * s;
    float rPerp = length(perp);

    // 1) Parabolic solar-wind bow-shock coma around nucleus.
    float bowShift = s + 28.0 - 0.0045 * rPerp * rPerp;
    float comaR = length(vec3(perp, max(0.0, -s * 0.75)));
    float coma = exp(-comaR * 0.022) * smoothstep(-55.0, 12.0, bowShift);

    // 2) Straight filamentous cyan plasma ion tail (strictly anti-solar).
    float ionSpread = 16.0 + max(s, 0.0) * 0.042;
    float ionEnv = smoothstep(-8.0, 28.0, s) * exp(-max(s, 0.0) / 860.0)
                 * exp(-(rPerp * rPerp) / (ionSpread * ionSpread));
    vec4 nIon = textureLod(tNoise, vec3(s * 0.0018 - uTime * 0.08, perp.x * 0.006, perp.y * 0.006), 0.0);
    float ionFil = smoothstep(0.24, 0.82, nIon.g * 0.65 + nIon.b * 0.35);
    float ionDensity = ionEnv * (0.42 + 0.85 * ionFil);

    // 3) Gently curved translucent silver-violet dust tail sweeping orthogonally.
    float dustS = clamp(s / 980.0, 0.0, 1.4);
    vec3 dustCenter = dustDir * (dustS * dustS * 210.0);
    float dustRad = length(perp - dustCenter);
    float dustSpread = 24.0 + max(s, 0.0) * 0.085;
    float dustEnv = smoothstep(-5.0, 45.0, s) * exp(-max(s, 0.0) / 680.0)
                  * exp(-(dustRad * dustRad) / (dustSpread * dustSpread));
    vec4 nDust = textureLod(tNoise, vec3(s * 0.0014 - uTime * 0.04, dustRad * 0.004, 0.37), 0.0);
    float dustDensity = dustEnv * (0.35 + 0.65 * nDust.r);

    float totalD = (coma * 0.95 + ionDensity * 0.62 + dustDensity * 0.38) * (0.85 + 0.55 * uTailGlow) * uVisibility;
    if (totalD < 0.003) continue;

    vec3 cComa = vec3(0.75, 0.96, 1.00);
    vec3 cIon = vec3(0.18, 0.85, 1.00);
    vec3 cDust = vec3(0.72, 0.64, 0.92);
    vec3 emit = (cComa * coma * 1.15 + cIon * ionDensity * 0.92 + cDust * dustDensity * 0.52)
              * (0.85 + 0.55 * uTailGlow) * uVisibility;

    float stepAlpha = 1.0 - exp(-totalD * stepLen * 0.0042);
    accum += T * emit * stepAlpha * 1.35;
    // Keep transmittance >= 0.45 so background stars stay visible through the tail!
    T *= mix(1.0, 1.0 - stepAlpha * 0.55, 0.65);
    if (T < 0.25) break;
  }

  float alpha = clamp(1.0 - T, 0.0, 0.72) * uVisibility;
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(accum, alpha);
}
`;

export const COMET_DEBRIS_VERT = /* glsl */ `
attribute vec2 aSeed;
uniform float uTime;
uniform float uProjScale;
uniform float uVisibility;

varying float vAlpha;
varying float vTwinkle;

void main() {
  vec3 drift = position + vec3(
    sin(uTime * 0.6 + aSeed.x * 6.2831) * 4.5,
    cos(uTime * 0.5 + aSeed.y * 6.2831) * 4.5,
    sin(uTime * 0.4 + aSeed.x * 12.0) * 4.5
  );
  vec4 mv = modelViewMatrix * vec4(drift, 1.0);
  float dist = max(-mv.z, 10.0);
  gl_PointSize = clamp((2.6 + 2.8 * aSeed.y) * uProjScale / dist, 1.5, 6.0);
  vTwinkle = 0.55 + 0.45 * sin(uTime * (2.5 + aSeed.x * 3.0) + aSeed.y * 19.0);
  vAlpha = uVisibility * vTwinkle;
  gl_Position = projectionMatrix * mv;
}
`;

export const COMET_DEBRIS_FRAG = /* glsl */ `
precision highp float;
varying float vAlpha;
varying float vTwinkle;

void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0) discard;
  float core = exp(-r * r * 5.0);
  vec3 col = mix(vec3(0.45, 0.88, 1.0), vec3(0.95, 0.98, 1.0), vTwinkle);
  gl_FragColor = vec4(col * core * vAlpha * 1.1, core * vAlpha * 0.85);
}
`;

// ---------------------------------------------------------------------------
// G7 — Foreground Stardust & Crisp Faceted Crystal Flecks (Refs 1, 2, 6, 7)
// Top 15% of particles render rotated polygon/crystal SDF inside gl_PointCoord (0 extra draws!).
// ---------------------------------------------------------------------------
export const DUST_VERT = /* glsl */ `
attribute vec2 aSeed;

uniform float uTime;
uniform vec3 uCamPos;
uniform float uProjScale;
uniform float uDustSparkle;
uniform float uStarHeat;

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

  vec3 rel = mod(position + drift - uCamPos + 40.0, 80.0) - 40.0;
  vec3 worldPos = uCamPos + rel;
  vec4 mvPosition = viewMatrix * vec4(worldPos, 1.0);
  float dist = length(rel);
  float depth = max(0.25, -mvPosition.z);

  float coolFactor = 1.0 - smoothstep(0.28, 0.48, uStarHeat);
  float crystalThresh = mix(0.99, 0.72, coolFactor);
  bool isCrystal = aSeed.x > crystalThresh;
  float physSize = (isCrystal ? mix(0.18, 0.36, aSeed.y) : mix(0.06, 0.16, aSeed.y)) * (0.9 + 0.30 * uDustSparkle);
  float ptSize = physSize * uProjScale / depth;
  gl_PointSize = clamp(ptSize, 1.0, isCrystal ? 18.0 : 10.0);

  float nearFade = smoothstep(2.0, 4.5, dist);
  float farFade = smoothstep(38.0, 26.0, dist);
  float subPxFade = smoothstep(0.6, 1.8, ptSize);
  vAlpha = nearFade * farFade * subPxFade;
  vSpark = 0.5 + 0.5 * sin(uTime * (2.2 + 4.0 * aSeed.x) + aSeed.y * 37.0);
  vSeed = aSeed.x;
  vRot = aSeed.y * 6.28318 + uTime * (0.4 + 0.6 * aSeed.y);

  gl_Position = projectionMatrix * mvPosition;
}
`;

export const DUST_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uStarColor;
uniform vec3 uAccentColor;
uniform float uDustSparkle;
uniform float uStarHeat;

varying float vAlpha;
varying float vSpark;
varying float vSeed;
varying float vRot;

void main() {
  if (vAlpha < 0.005) discard;
  vec2 c = gl_PointCoord - 0.5;
  float coolFactor = 1.0 - smoothstep(0.28, 0.48, uStarHeat);
  float crystalThresh = mix(0.99, 0.72, coolFactor);

  if (vSeed > crystalThresh && coolFactor > 0.05) {
    // Crisp rotated faceted ice diamond/crystal shard SDF exclusive to cool/calm passages.
    float cr = cos(vRot), sr = sin(vRot);
    vec2 p = vec2(c.x * cr - c.y * sr, c.x * sr + c.y * cr);
    float d = abs(p.x) * 1.45 + abs(p.y) * 1.10;
    if (d > 0.46) discard;
    float edge = smoothstep(0.46, 0.32, d);
    float facet = 0.55 + 0.45 * step(0.0, p.x * 0.7 + p.y * 0.5);
    float glint = smoothstep(0.24, 0.04, d) * (0.7 + 0.8 * vSpark * uDustSparkle);
    vec3 col = mix(vec3(0.72, 0.90, 1.0), vec3(1.0), 0.45 * facet) * (0.85 + glint)
             + uStarColor * 0.28 * facet;
    gl_FragColor = vec4(col, clamp(edge * vAlpha * coolFactor * (0.65 + 0.30 * uDustSparkle), 0.0, 0.95));
    return;
  }

  float r2 = dot(c, c);
  if (r2 > 0.25) discard;
  float halo = exp(-r2 * 20.0);
  float core = smoothstep(0.06, 0.005, r2);
  vec3 baseCool = vec3(0.76, 0.90, 1.0);
  vec3 baseWarm = vec3(1.0, 0.80, 0.44);
  vec3 tint = mix(mix(baseWarm, baseCool, coolFactor), mix(uStarColor, uAccentColor, vSeed), 0.48);
  float twinkle = 0.55 + 0.95 * vSpark * uDustSparkle;
  vec3 col = tint * (halo * 0.70 + core * 1.50) * twinkle;
  float a = clamp(halo * vAlpha * (0.45 + 0.45 * uDustSparkle), 0.0, 0.95);
  gl_FragColor = vec4(col, a);
}
`;

// ---------------------------------------------------------------------------
// G7b — Peripheral Kinetic Climax Speed Streaks (> 170 km/h, Ref 5 — 1 LineSegments draw!)
// ---------------------------------------------------------------------------
export const STREAK_VERT = /* glsl */ `
attribute vec3 aStreakMeta; // (angleRad, radialDist, zPhase0..1)
attribute float aEnd;       // 0 = head, 1 = tail

uniform float uTime;
uniform float uWarpIntensity;
uniform vec3 uCamPos;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform vec3 uCamFwd;

varying float vEnd;
varying float vAlpha;

void main() {
  vEnd = aEnd;
  if (uWarpIntensity < 0.01) {
    vAlpha = 0.0;
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }

  float ang = aStreakMeta.x;
  float rad = aStreakMeta.y;
  // Continuous modular forward rush purely from trackTime (stateless!).
  float zNorm = fract(aStreakMeta.z - uTime * (1.6 + 1.8 * uWarpIntensity));
  float zDist = 8.0 + zNorm * 78.0;
  float streakLen = (2.5 + 15.0 * uWarpIntensity) * aEnd;

  vec3 radial = uCamRight * cos(ang) + uCamUp * sin(ang);
  // Expand radial shell proportionally with forward depth so speed streaks stay strictly PERIPHERAL (never over road/sun!).
  float coneRad = rad * (0.55 + zDist * 0.030);
  vec3 wp = uCamPos + radial * coneRad + uCamFwd * (zDist + streakLen);

  vec4 clipPos = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  vec2 ndc = clipPos.xy / max(abs(clipPos.w), 0.001);
  // Clean central view-cone exclusion (NDC radius < 0.48 fades completely to zero!).
  float edgeOnly = smoothstep(0.46, 0.82, length(ndc));
  float zFade = smoothstep(0.0, 0.14, zNorm) * smoothstep(1.0, 0.72, zNorm);
  vAlpha = zFade * edgeOnly * uWarpIntensity * (1.0 - 0.65 * aEnd);
  gl_Position = clipPos;
}
`;

export const STREAK_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uStarColor;
varying float vEnd;
varying float vAlpha;

void main() {
  if (vAlpha < 0.005) discard;
  vec3 col = mix(vec3(0.95, 0.97, 1.0), uStarColor, 0.45 * vEnd);
  gl_FragColor = vec4(col * 1.45, vAlpha * 0.75);
}
`;
