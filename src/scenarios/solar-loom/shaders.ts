// The Solar Loom: GLSL ES 3.00 shaders for all 8 isolated visual groups (G1–G8).
// Compiled by Three.js 0.187.0 ShaderMaterial under WebGL 2. Zero per-frame allocations;
// 100% pure functions of uniforms, attributes, and trackTime (stateless).

export const IGN_GLSL = /* glsl */ `
float ign(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}
`;

export const SIMPLEX_3D_GLSL = /* glsl */ `
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(
      i.z + vec4(0.0, i1.z, i2.z, 1.0))
    + i.y + vec4(0.0, i1.y, i2.y, 1.0))
    + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}

float fbm3(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * snoise(p);
    p = p * 2.04 + vec3(13.7, -9.2, 5.4);
    a *= 0.5;
  }
  return v;
}
`;

// Continuous emotional star gradient (R5): Luminous Blue [0..0.35] -> Golden-Amber [0.35..0.65]
// -> Vivid Crimson Red Giant [0.65..0.88..1.0]. Linear RGB space.
export const SOLAR_PALETTE_GLSL = /* glsl */ `
vec3 starCorePalette(float heat) {
  vec3 blueCore = vec3(0.45, 0.84, 1.00);
  vec3 goldCore = vec3(1.00, 0.80, 0.34);
  vec3 redCore  = vec3(1.00, 0.14, 0.07);
  float t1 = smoothstep(0.18, 0.52, heat);
  float t2 = smoothstep(0.62, 0.88, heat);
  return mix(mix(blueCore, goldCore, t1), redCore, t2);
}

vec3 starRimPalette(float heat) {
  vec3 blueRim = vec3(0.14, 0.48, 1.00);
  vec3 goldRim = vec3(1.00, 0.44, 0.08);
  vec3 redRim  = vec3(0.88, 0.04, 0.03);
  float t1 = smoothstep(0.18, 0.52, heat);
  float t2 = smoothstep(0.62, 0.88, heat);
  return mix(mix(blueRim, goldRim, t1), redRim, t2);
}

vec3 nebulaPalette(float heat, float slopeBias) {
  float h = clamp(heat + slopeBias * 0.14, 0.0, 1.0);
  vec3 blueNeb = vec3(0.05, 0.11, 0.28);
  vec3 goldNeb = vec3(0.16, 0.11, 0.08);
  vec3 redNeb  = vec3(0.24, 0.04, 0.06);
  float t1 = smoothstep(0.20, 0.55, h);
  float t2 = smoothstep(0.64, 0.88, h);
  return mix(mix(blueNeb, goldNeb, t1), redNeb, t2);
}
`;

// ---------------------------------------------------------------------------
// G1 — Living Star Core (convective 3D Simplex photosphere + limb darkening)
// ---------------------------------------------------------------------------
export const STAR_CORE_VERT = /* glsl */ `
varying vec3 vObjPos;
varying vec3 vWorldNormal;
varying vec3 vViewDir;

void main() {
  vObjPos = position;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  vViewDir = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const STAR_CORE_FRAG = /* glsl */ `
precision highp float;
${SIMPLEX_3D_GLSL}
${SOLAR_PALETTE_GLSL}

uniform float uTime;
uniform float uStarHeat;
uniform float uCoronaPulse;
uniform float uSlopeBias;

varying vec3 vObjPos;
varying vec3 vWorldNormal;
varying vec3 vViewDir;

void main() {
  vec3 n = normalize(vWorldNormal);
  vec3 v = normalize(vViewDir);
  float ndotv = clamp(dot(n, v), 0.0, 1.0);

  // Autonomous continuous convective plasma granulation (R14) — never flickers with flux.
  vec3 p = normalize(vObjPos) * 3.4;
  float rot = uTime * 0.035;
  mat2 r2 = mat2(cos(rot), -sin(rot), sin(rot), cos(rot));
  p.xz = r2 * p.xz;
  float gran1 = fbm3(p + vec3(0.0, uTime * 0.06, -uTime * 0.04));
  float gran2 = snoise(p * 2.6 - vec3(uTime * 0.09, gran1 * 1.1, uTime * 0.05));
  float cells = clamp(0.5 + 0.35 * gran1 + 0.25 * gran2, 0.0, 1.0);
  float filament = smoothstep(0.52, 0.92, cells);
  float pore = smoothstep(0.28, 0.08, cells);

  float effHeat = clamp(uStarHeat + uSlopeBias * 0.08, 0.0, 1.0);
  vec3 coreCol = starCorePalette(effHeat);
  vec3 rimCol = starRimPalette(effHeat);
  vec3 whiteHot = mix(vec3(0.86, 0.95, 1.0), vec3(1.0, 0.92, 0.80), smoothstep(0.25, 0.70, effHeat));
  // Preserve vivid crimson identity on Red Giant peaks instead of washing out to pure white.
  whiteHot = mix(whiteHot, vec3(1.0, 0.36, 0.16), smoothstep(0.68, 0.92, effHeat));

  float limb = pow(ndotv, 0.65);
  vec3 surface = mix(rimCol * 0.75, coreCol, limb);
  surface = mix(surface, whiteHot, filament * (0.45 + 0.35 * limb));
  surface *= (1.0 - 0.32 * pore);

  // Subtle +/-3% outer corona limb elasticity from bass (R6); solid core stays calm.
  float outerRim = pow(1.0 - ndotv, 2.8);
  vec3 rimGlow = rimCol * outerRim * (1.25 + 0.22 * uCoronaPulse);

  float hdrGain = mix(2.2, 3.6, uStarHeat);
  vec3 col = surface * hdrGain + rimGlow * (1.4 + 0.8 * uStarHeat);
  gl_FragColor = vec4(col, 1.0);
}
`;

// ---------------------------------------------------------------------------
// G1 — Coronal Loom Arcs (arched plasma ribbons around stellar rim)
// ---------------------------------------------------------------------------
export const STAR_ARCS_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vWorldNormal;
varying vec3 vViewDir;

void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  vViewDir = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const STAR_ARCS_FRAG = /* glsl */ `
precision highp float;
${SOLAR_PALETTE_GLSL}

uniform float uTime;
uniform float uStarHeat;
uniform float uArcWave;
uniform float uBuildup;

varying vec2 vUv;
varying vec3 vWorldNormal;
varying vec3 vViewDir;

void main() {
  float across = 1.0 - abs(vUv.y * 2.0 - 1.0);
  float archFade = sin(vUv.x * 3.14159265);
  float wave = 0.55 + 0.45 * sin(vUv.x * 18.0 - uTime * 2.4 + uArcWave * 2.5);
  float strand = pow(max(across, 0.0), 2.2) * pow(max(archFade, 0.0), 0.7);
  float viewFade = 0.35 + 0.65 * abs(dot(normalize(vWorldNormal), normalize(vViewDir)));

  vec3 col = mix(starRimPalette(uStarHeat), starCorePalette(uStarHeat), 0.45 + 0.35 * wave);
  float intensity = (0.45 + 0.75 * uArcWave + 0.65 * uBuildup) * (0.7 + 0.6 * uStarHeat);
  float alpha = strand * wave * viewFade * clamp(0.30 + 0.45 * uBuildup + 0.35 * uStarHeat, 0.0, 0.95);
  gl_FragColor = vec4(col * intensity * 1.9, alpha);
}
`;

// ---------------------------------------------------------------------------
// G2 — Quantum Ribbon (5-facet conductive glass + chamfered titanium rails)
// ---------------------------------------------------------------------------
export const RIBBON_VERT = /* glsl */ `
attribute float aModeAlpha;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec2 vUv;
varying float vModeAlpha;

void main() {
  vUv = uv;
  vModeAlpha = aModeAlpha;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const RIBBON_FRAG = /* glsl */ `
precision highp float;
uniform float uTime;
uniform vec3 uCamPos;
uniform vec3 uStarDir;
uniform vec3 uStarColor;
uniform vec3 uAccentColor;
uniform float uFilamentWave;
uniform float uFluxGlow;
uniform float uGuideSpark;
uniform vec2 uFadeRange;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec2 vUv;
varying float vModeAlpha;

float aaLine(float coord, float width) {
  float fw = max(fwidth(coord), 1e-4);
  float d = abs(fract(coord - 0.5) - 0.5) / fw;
  return 1.0 - smoothstep(width, width + 1.15, d);
}

void main() {
  float dist = length(vWorldPos - uCamPos);
  float distFade = smoothstep(uFadeRange.y, uFadeRange.x, dist);
  float alphaVis = distFade * vModeAlpha;
  if (alphaVis < 0.008) discard;

  vec3 n = normalize(vWorldNormal);
  vec3 v = normalize(uCamPos - vWorldPos);
  vec3 l = normalize(uStarDir);
  float ndotv = abs(dot(n, v));
  float fresnel = pow(1.0 - ndotv, 3.0);
  float ndotl = max(dot(n, l), 0.0);
  vec3 h = normalize(l + v);
  float spec = pow(max(dot(n, h), 0.0), 48.0);

  float absU = abs(vUv.x);
  // Smooth masks distinguishing center conductive glass, titanium rails, and lower keel.
  float isRail = smoothstep(0.75, 0.81, absU) * (1.0 - smoothstep(1.01, 1.06, absU));
  float isKeel = smoothstep(1.01, 1.07, absU);
  float isGlass = 1.0 - smoothstep(0.74, 0.80, absU);

  // Anti-aliased warp-thread grid (fwidth prevents sub-pixel moire).
  float longThreads = aaLine(vUv.x * 6.0, 0.75);
  float crossRibs = aaLine(vUv.y * 1.5 - uTime * 0.35, 0.65);
  float fineTrace = aaLine(vUv.y * 6.0 - uTime * 1.1, 0.45);
  // Distance filter to blend fine lines smoothly into average glow far ahead.
  float detailKeep = 1.0 - smoothstep(160.0, 480.0, dist);
  float wave = 0.55 + 0.45 * sin(vUv.y * 2.2 - uTime * 3.8 + absU * 4.0);

  // Dark titanium/obsidian base mass (0.02..0.12 linear) for disciplined luminance hierarchy.
  vec3 glassBase = vec3(0.018, 0.026, 0.044) + uStarColor * (0.04 + 0.14 * fresnel + 0.20 * spec);
  vec3 titaniumBase = vec3(0.032, 0.040, 0.056) * (0.45 + 0.9 * ndotl) + uStarColor * (0.34 * spec + 0.18 * fresnel);
  vec3 keelBase = vec3(0.020, 0.025, 0.038) * (0.4 + 0.8 * ndotl) + uStarColor * 0.10 * fresnel;

  // Emissive magnetic warp threads (R9 mid wave) & rail edge guides (R8 flux).
  float warpSignal = (longThreads * 0.85 + crossRibs * 0.55 + fineTrace * 0.25 * detailKeep) * isGlass;
  vec3 warpGlow = uAccentColor * warpSignal * (0.30 + 1.15 * uFilamentWave * wave);

  // Luminous guide stripe right along the chamfered rail edge (|u| ~ 0.78..0.82).
  float edgeDist = abs(absU - 0.79);
  float edgeStrip = 1.0 - smoothstep(0.015, 0.045, edgeDist);
  float outerTrim = 1.0 - smoothstep(0.015, 0.040, abs(absU - 0.97));
  float guideIntensity = 0.45 + 1.35 * uFluxGlow + 0.45 * uGuideSpark;
  vec3 railGlow = mix(uAccentColor, uStarColor, 0.35) * (edgeStrip * 1.35 + outerTrim * 0.55) * guideIntensity;

  vec3 col = glassBase * isGlass + titaniumBase * isRail + keelBase * isKeel + warpGlow + railGlow;

  // Glass is semi-translucent; titanium rails & glowing filaments stay solid and crisp.
  float baseAlpha = mix(0.54 + 0.34 * fresnel, 0.96, max(isRail, isKeel));
  float finalAlpha = clamp(max(baseAlpha, clamp(warpSignal * 0.65 + edgeStrip * 0.9, 0.0, 1.0)), 0.0, 1.0) * alphaVis;
  gl_FragColor = vec4(col, finalAlpha);
}
`;

// ---------------------------------------------------------------------------
// G3 — Magnetic Induction Rings (InstancedMesh: titanium shell + HDR groove)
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
  mat3 instMat3 = mat3(instanceMatrix);
  vWorldNormal = normalize(mat3(modelMatrix) * (instMat3 * normal));
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const RING_FRAG = /* glsl */ `
precision highp float;
uniform float uTime;
uniform vec3 uCamPos;
uniform vec3 uStarDir;
uniform vec3 uStarColor;
uniform vec3 uAccentColor;
uniform float uFluxGlow;
uniform float uRingAccent;
uniform vec2 uFadeRange;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vLocalPos;
varying float vChannelMask;
varying vec2 vRingMeta;

void main() {
  float dist = length(vWorldPos - uCamPos);
  float distFade = smoothstep(uFadeRange.y, uFadeRange.x, dist);
  float vis = distFade * vRingMeta.x;
  if (vis < 0.01) discard;

  vec3 n = normalize(vWorldNormal);
  vec3 v = normalize(uCamPos - vWorldPos);
  vec3 l = normalize(uStarDir);
  float ndotl = max(dot(n, l), 0.0);
  float ndotv = max(dot(n, v), 0.0);
  float fresnel = pow(1.0 - ndotv, 3.0);

  // Brushed dark titanium shell with cylindrical anisotropic specular & recess AO.
  float ang = atan(vLocalPos.y, vLocalPos.x);
  float brush = 0.88 + 0.12 * sin(ang * 48.0 + vRingMeta.y * 6.28318);
  vec3 h = normalize(l + v);
  float aniso = pow(max(dot(n, h), 0.0), 36.0) * brush;
  float rNorm = clamp((length(vLocalPos.xy) - 7.0) / 1.5, 0.0, 1.0);
  float recessAo = 0.55 + 0.45 * rNorm;

  vec3 titanium = vec3(0.028, 0.036, 0.052) * recessAo * (0.40 + 1.05 * ndotl)
    + uStarColor * (0.48 * aniso + 0.24 * fresnel);

  // Recessed inner emissive groove driven by stateless M9 fluxEnvelope (R8).
  float pulsePhase = 0.72 + 0.28 * sin(ang * 4.0 - uTime * 2.2 + vRingMeta.y * 6.28318);
  float groovePower = (0.35 + 2.4 * uFluxGlow + 0.55 * uRingAccent) * pulsePhase;
  vec3 groove = mix(uAccentColor, uStarColor, 0.30) * groovePower * 1.45;

  float isGroove = step(0.5, vChannelMask);
  vec3 col = mix(titanium, groove, isGroove);
  gl_FragColor = vec4(col, vis);
}
`;

// ---------------------------------------------------------------------------
// G4 — Crystalline Obsidian & Ice Asteroid Belt (InstancedMesh, GPU tumble)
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
${SIMPLEX_3D_GLSL}

uniform vec3 uCamPos;
uniform vec3 uStarDir;
uniform vec3 uStarColor;
uniform vec3 uAccentColor;
uniform float uRimBoost;
uniform vec2 uFadeRange;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vObjPos;

void main() {
  float dist = length(vWorldPos - uCamPos);
  float fade = smoothstep(uFadeRange.y, uFadeRange.x, dist);
  if (fade < 0.01) discard;

  // Flat faceted normal from screen-space derivatives for crisp obsidian crystal facets.
  vec3 n = normalize(cross(dFdx(vWorldPos), dFdy(vWorldPos)));
  vec3 v = normalize(uCamPos - vWorldPos);
  if (dot(n, v) < 0.0) n = -n;
  vec3 l = normalize(uStarDir);

  float ndotl = max(dot(n, l), 0.0);
  float ndotv = max(dot(n, v), 0.0);
  float rim = pow(1.0 - ndotv, 2.6);
  vec3 h = normalize(l + v);
  float spec = pow(max(dot(n, h), 0.0), 64.0);

  // Procedural crystalline ice veins in object space.
  float veinNoise = abs(snoise(vObjPos * 3.8));
  float vein = smoothstep(0.14, 0.02, veinNoise);

  vec3 obsidian = vec3(0.018, 0.022, 0.036) * (0.35 + 1.15 * ndotl);
  vec3 rimCol = uStarColor * rim * (0.75 + 0.85 * uRimBoost);
  vec3 glint = mix(uStarColor, vec3(1.0), 0.5) * spec * (0.9 + 0.6 * uRimBoost);
  vec3 iceVeins = mix(uAccentColor, uStarColor, 0.4) * vein * (0.28 + 0.45 * ndotl + 0.35 * uRimBoost);

  vec3 col = obsidian + rimCol + glint + iceVeins;
  gl_FragColor = vec4(col * fade, fade);
}
`;

// ---------------------------------------------------------------------------
// G5 — Kerr Black Hole (Event Horizon + Relativistic Doppler Accretion Disk)
// ---------------------------------------------------------------------------
export const BH_HORIZON_VERT = /* glsl */ `
varying vec3 vWorldNormal;
varying vec3 vViewDir;

void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  vViewDir = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const BH_HORIZON_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uStarColor;
uniform vec3 uAccentColor;
uniform float uVisibility;

varying vec3 vWorldNormal;
varying vec3 vViewDir;

void main() {
  if (uVisibility < 0.01) discard;
  float ndotv = clamp(dot(normalize(vWorldNormal), normalize(vViewDir)), 0.0, 1.0);
  // Pitch-black shadow with razor-sharp Einstein photon ring.
  float photonRing = pow(1.0 - ndotv, 6.5);
  vec3 col = mix(uStarColor, uAccentColor, 0.35) * photonRing * 2.4;
  gl_FragColor = vec4(col, uVisibility);
}
`;

export const BH_DISK_VERT = /* glsl */ `
varying vec2 vLocal;
varying vec3 vWorldPos;
varying vec3 vWorldTangent;

void main() {
  vLocal = position.xy;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  // Orbital tangent around disk normal (+Z local) for relativistic Doppler beaming.
  vec3 localTan = normalize(vec3(-position.y, position.x, 0.0));
  vWorldTangent = normalize(mat3(modelMatrix) * localTan);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const BH_DISK_FRAG = /* glsl */ `
precision highp float;
${SIMPLEX_3D_GLSL}

uniform float uTime;
uniform vec3 uCamPos;
uniform vec3 uStarColor;
uniform vec3 uAccentColor;
uniform float uDiskEnergy;
uniform float uVisibility;

varying vec2 vLocal;
varying vec3 vWorldPos;
varying vec3 vWorldTangent;

void main() {
  if (uVisibility < 0.01) discard;
  float r = length(vLocal);
  float inner = smoothstep(1.05, 1.32, r);
  float outer = smoothstep(3.6, 1.55, r);
  float band = inner * outer;
  if (band < 0.005) discard;

  float ang = atan(vLocal.y, vLocal.x);
  // Swirling Keplerian differential spiral in uTime (R14).
  float spiral = ang + 3.4 / max(r, 0.8) - uTime * 1.1;
  float turb = 0.55 + 0.45 * snoise(vec3(cos(spiral) * r * 1.6, sin(spiral) * r * 1.6, uTime * 0.35));
  float rings = 0.65 + 0.35 * sin(r * 16.0 - uTime * 2.2 + turb * 2.5);

  // Relativistic Doppler beaming: approaching side hotter/brighter, receding side warmer/softer.
  vec3 toCam = normalize(uCamPos - vWorldPos);
  float doppler = dot(normalize(vWorldTangent), toCam);
  float beam = pow(clamp(1.0 + 0.55 * doppler, 0.35, 1.85), 1.8);

  vec3 recedeCol = vec3(0.95, 0.22, 0.06);
  vec3 approachCol = mix(vec3(0.85, 0.94, 1.0), uAccentColor, 0.35);
  vec3 baseCol = mix(recedeCol, approachCol, smoothstep(-0.7, 0.8, doppler));
  baseCol = mix(baseCol, uStarColor, 0.25);

  float intensity = band * turb * rings * beam * (1.25 + 0.55 * uDiskEnergy);
  gl_FragColor = vec4(baseCol * intensity * 1.6, clamp(band * turb * uVisibility, 0.0, 0.95));
}
`;

// ---------------------------------------------------------------------------
// G6 — Ionic Comet (Opaque Faceted Core + Twin Translucent Plasma Tails)
// ---------------------------------------------------------------------------
export const COMET_CORE_VERT = /* glsl */ `
varying vec3 vWorldPos;
varying vec3 vWorldNormal;

void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const COMET_CORE_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uCamPos;
uniform vec3 uStarDir;
uniform vec3 uStarColor;
uniform vec3 uAccentColor;
uniform float uVisibility;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;

void main() {
  if (uVisibility < 0.01) discard;
  vec3 n = normalize(vWorldNormal);
  vec3 v = normalize(uCamPos - vWorldPos);
  vec3 l = normalize(uStarDir);
  float ndotl = max(dot(n, l), 0.0);
  float rim = pow(1.0 - max(dot(n, v), 0.0), 2.4);
  vec3 col = vec3(0.08, 0.12, 0.18) * (0.4 + 0.8 * ndotl)
    + uStarColor * (0.9 * ndotl + 1.1 * rim)
    + uAccentColor * (0.7 + 0.8 * rim);
  gl_FragColor = vec4(col * uVisibility, 1.0);
}
`;

export const COMET_TAIL_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vWorldNormal;
varying vec3 vViewDir;

void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  vViewDir = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const COMET_TAIL_FRAG = /* glsl */ `
precision highp float;
uniform float uTime;
uniform vec3 uStarColor;
uniform vec3 uAccentColor;
uniform float uTailGlow;
uniform float uVisibility;

varying vec2 vUv;
varying vec3 vWorldNormal;
varying vec3 vViewDir;

void main() {
  if (uVisibility < 0.01) discard;
  // vUv.x = 0 at coma head -> 1 at distant tail tip; vUv.y = 0..1 across width.
  float along = pow(max(1.0 - vUv.x, 0.0), 1.65) * smoothstep(0.0, 0.04, vUv.x);
  float across = 1.0 - abs(vUv.y * 2.0 - 1.0);
  across = pow(max(across, 0.0), 1.8);

  // Fresnel edge fade hides intersecting ribbon planes from oblique view angles.
  float planeFade = pow(abs(dot(normalize(vWorldNormal), normalize(vViewDir))), 1.35);

  // Continuous solar-wind plasma ripples (R14).
  float wind = 0.65 + 0.35 * sin(vUv.x * 26.0 - uTime * 5.2 + vUv.y * 6.0);
  float streaks = 0.70 + 0.30 * sin(vUv.y * 18.0 + sin(vUv.x * 9.0 - uTime * 2.1));

  vec3 plasmaCol = mix(uAccentColor, uStarColor, smoothstep(0.1, 0.85, vUv.x) * 0.6);
  float glow = along * across * planeFade * wind * streaks * (0.8 + 0.9 * uTailGlow);
  gl_FragColor = vec4(plasmaCol * glow * 1.9, clamp(glow * uVisibility, 0.0, 0.95));
}
`;

// ---------------------------------------------------------------------------
// G7 — Foreground Star Dust & Ice Crystals (World-Space Modular Wrap 3D)
// ---------------------------------------------------------------------------
export const DUST_VERT = /* glsl */ `
attribute vec2 aSeed;

uniform float uTime;
uniform vec3 uCamPos;
uniform float uProjScale;
uniform float uDustSparkle;

varying float vAlpha;
varying float vSpark;
varying float vSeed;

void main() {
  // Autonomous slow 3D crystal drift purely from trackTime & seed (R14).
  vec3 drift = vec3(
    sin(uTime * (0.12 + 0.14 * aSeed.x) + aSeed.y * 6.28318) * 1.4,
    cos(uTime * (0.10 + 0.12 * aSeed.y) + aSeed.x * 6.28318) * 1.2 - uTime * (0.18 + 0.25 * aSeed.x),
    sin(uTime * 0.09 + (aSeed.x + aSeed.y) * 5.0) * 1.4
  );

  // World-space modular wrap inside 80 m cube centered on camera (true 3D parallax).
  vec3 rel = mod(position + drift - uCamPos + 40.0, 80.0) - 40.0;
  vec3 worldPos = uCamPos + rel;
  vec4 mvPosition = viewMatrix * vec4(worldPos, 1.0);
  float dist = length(rel);
  float depth = max(0.25, -mvPosition.z);

  float physSize = mix(0.08, 0.22, aSeed.y) * (0.9 + 0.35 * uDustSparkle);
  float ptSize = physSize * uProjScale / depth;
  gl_PointSize = clamp(ptSize, 1.0, 14.0);

  // Smooth fade near lens (< 3.5 m), outer cube edge (> 32 m), and sub-pixel.
  float nearFade = smoothstep(1.8, 4.2, dist);
  float farFade = smoothstep(38.0, 26.0, dist);
  float subPxFade = smoothstep(0.6, 1.8, ptSize);
  vAlpha = nearFade * farFade * subPxFade;
  vSpark = 0.5 + 0.5 * sin(uTime * (2.5 + 4.0 * aSeed.x) + aSeed.y * 37.0);
  vSeed = aSeed.x;

  gl_Position = projectionMatrix * mvPosition;
}
`;

export const DUST_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uStarColor;
uniform vec3 uAccentColor;
uniform float uDustSparkle;

varying float vAlpha;
varying float vSpark;
varying float vSeed;

void main() {
  if (vAlpha < 0.005) discard;
  vec2 c = gl_PointCoord - 0.5;
  float r2 = dot(c, c);
  if (r2 > 0.25) discard;

  // Soft diamond-crystal core + specular halo.
  float halo = exp(-r2 * 18.0);
  float core = smoothstep(0.07, 0.005, r2);
  vec3 tint = mix(vec3(0.86, 0.94, 1.0), mix(uStarColor, uAccentColor, vSeed), 0.55);
  float twinkle = 0.55 + 0.95 * vSpark * uDustSparkle;
  vec3 col = tint * (halo * 0.75 + core * 1.45) * twinkle;
  float a = clamp(halo * vAlpha * (0.42 + 0.45 * uDustSparkle), 0.0, 0.95);
  gl_FragColor = vec4(col, a);
}
`;

// ---------------------------------------------------------------------------
// G8 — Pole-Seamless 360° Cosmic Dome & Dense Nebula Rift (0 MB cubemap VRAM)
// ---------------------------------------------------------------------------
export const SKY_DOME_VERT = /* glsl */ `
varying vec3 vWorldDir;

void main() {
  vWorldDir = position;
  vec4 wp = vec4(cameraPosition + position * 500.0, 1.0);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const SKY_DOME_FRAG = /* glsl */ `
precision highp float;
${SIMPLEX_3D_GLSL}
${SOLAR_PALETTE_GLSL}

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

// Pole-seamless cube-projected spherical starfield layer.
vec3 starLayer(vec3 dir, float scale, float density, float brightness, float salt) {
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
  if (rnd < density) return vec3(0.0);

  vec2 center = vec2(hash31(key + 1.3), hash31(key + 2.7)) * 0.6 + 0.2;
  float d = length(f - center);
  float mag = (rnd - density) / (1.0 - density);
  float radius = mix(0.05, 0.16, mag);
  float spot = exp(-(d * d) / max(radius * radius * 0.28, 1e-4));
  // Subtle natural spectral star tints (blue-white, ivory, amber).
  vec3 tint = mix(vec3(0.72, 0.86, 1.0), vec3(1.0, 0.88, 0.72), hash31(key + 4.9));
  return tint * spot * brightness * (0.45 + 0.55 * mag);
}

void main() {
  vec3 dir = normalize(vWorldDir);
  // Ultra-slow autonomous galactic rotation (1 rev / 25 min, R14).
  float galAng = uTime * (6.2831853 / 1500.0);
  float cg = cos(galAng), sg = sin(galAng);
  vec3 gDir = vec3(dir.x * cg - dir.z * sg, dir.y, dir.x * sg + dir.z * cg);

  // Deep cosmic void base — never flat monochrome black in any octant.
  vec3 baseVoid = mix(vec3(0.008, 0.012, 0.028), vec3(0.022, 0.008, 0.014), smoothstep(0.55, 0.90, uStarHeat));

  // 3D Cartesian domain-warped FBM nebula (zero polar singularity across all 8 octants).
  vec3 p = gDir * 2.15 + vec3(uSalt * 7.3, uSalt * 3.1, -uSalt * 5.7);
  vec3 warp = vec3(fbm3(p), fbm3(p + vec3(4.2, -2.8, 3.1)), fbm3(p + vec3(-3.5, 5.1, -1.9)));
  float n1 = fbm3(p + warp * 0.85);
  float n2 = fbm3(p * 2.1 - warp * 0.65);

  // Oblique galactic plane band ensures rich depth across every octant.
  float galBand = exp(-abs(dot(gDir, normalize(uRiftAxis))) * (3.2 - 1.2 * uRiftBoost));
  float nebMask = clamp(smoothstep(-0.25, 0.75, n1) * (0.45 + 0.55 * galBand) + smoothstep(0.10, 0.85, n2) * 0.30, 0.0, 1.0);
  float filament = pow(clamp(1.0 - abs(n2), 0.0, 1.0), 3.2) * (0.4 + 0.6 * galBand);

  vec3 nebBase = nebulaPalette(uStarHeat, uSlopeBias);
  vec3 nebAccent = mix(starRimPalette(uStarHeat), starCorePalette(uStarHeat), 0.35);
  float riftGain = 1.0 + 1.15 * uRiftBoost;
  // Valleys subtly clear haze for crisp deep stars (R11).
  float hazeScale = mix(1.0, 0.78, uValleyClarity) * riftGain;

  vec3 col = baseVoid;
  col += nebBase * nebMask * (1.25 + uDomeLift) * hazeScale;
  col += nebAccent * filament * (0.14 + 0.24 * uRiftBoost + 0.30 * uDomeLift);

  // Soft wide stellar atmosphere halo in the sky dome around uStarDir.
  float cosSun = max(dot(dir, normalize(uStarDir)), 0.0);
  float wideHalo = pow(cosSun, 8.0) * 0.22 + pow(cosSun, 36.0) * 0.42;
  col += mix(starRimPalette(uStarHeat), starCorePalette(uStarHeat), 0.45) * wideHalo * (0.65 + 0.55 * uStarHeat);

  // 3-tier cube-projected spherical starfield across all 360° x 360° (boosted in valleys).
  float starGain = mix(0.85, 1.38, uValleyClarity);
  col += starLayer(gDir, 42.0, 0.965, 1.35 * starGain, uSalt + 1.0);
  col += starLayer(gDir, 110.0, 0.955, 0.75 * starGain, uSalt + 2.0);
  col += starLayer(gDir, 220.0, 0.940, 0.38 * starGain * (0.65 + 0.55 * galBand), uSalt + 3.0);

  gl_FragColor = vec4(col, 1.0);
}
`;
