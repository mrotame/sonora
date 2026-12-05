// The Solar Loom v3: Three.js main-thread ScenarioScene managing all isolated visual groups (G1–G8b).
// Separates celestial backdrop (`celestialScene` + periodic roll-attenuated `celestialCamera`: G8 sky,
// G1 unified ray-sphere Sun, G5 celestial Black Hole), main 3D world (`scene`: G2..G7), and 1/2-res
// volumetric close nebula (`nebulaScene`: G8b raymarched 3D volumes reading resolved DepthTexture).
// Zero per-frame allocations; 100% stateless; full GPU resource disposal.
import * as THREE from 'three';
import type { ScenarioScene, ScenarioSceneContext, TrackPath } from '../types.ts';
import { sigmoidResponse, smoothstep } from '../dynamics.ts';
import { createRng, deriveSeed, rand, type Seed } from '../../world/identity/seed.ts';
import {
  analyzeSolarLoom,
  buildGalaxyScheduleForPath,
  computeBlackHoleFlyby,
  evaluateCometFlyby,
  introRevealAt,
  resolveGalaxyState,
  sampleCurve,
  type BackgroundGalaxySpec,
  type BlackHoleFlybySpec,
  type MacroEventPlacement,
  type SolarLoomAnalysis,
} from './analysis.ts';
import { evaluateFloatingRingBeat } from './beats.ts';
import {
  computeFovCompensatedStarRadiusRad,
  STAR_FOV_REF_DEG,
  STAR_QUAD_MAX_HALF_ANGLE_DEG,
  starDirectionAt,
} from './path.ts';
import { buildCosmicNoiseVolume, NOISE_VOLUME_SIZE } from './noiseVolume.ts';
import {
  COLLAR_INNER_RADIUS,
  FAR_ASTEROID_MIN_DIAMETER,
  MEGA_RING_INNER_RADIUS,
  type SolarLoomFarSegment,
  type SolarLoomSegment,
} from './geometry.ts';
import type { SolarLoomParams } from './logic.ts';
import {
  ASTEROID_FRAG,
  ASTEROID_VERT,
  BH_QUAD_FRAG,
  BH_QUAD_VERT,
  CANYON_PILLAR_FRAG,
  CANYON_PILLAR_VERT,
  COMET_CORE_FRAG,
  COMET_CORE_VERT,
  COMET_DEBRIS_FRAG,
  COMET_DEBRIS_VERT,
  COMET_HALO_FRAG,
  COMET_HALO_VERT,
  COMET_TAIL_FRAG,
  COMET_TAIL_VERT,
  CRYSTAL_FRAG,
  DUST_FRAG,
  DUST_VERT,
  FAR_ASTEROID_FRAG,
  FAR_ASTEROID_VERT,
  FAR_RIBBON_FRAG,
  FAR_RIBBON_VERT,
  FAR_RING_FRAG,
  FAR_RING_VERT,
  FAR_SPIRE_FRAG,
  FAR_SPIRE_VERT,
  HARDWARE_FRAG,
  HARDWARE_VERT,
  GALAXY_FRAG,
  GALAXY_VERT,
  NEBULA_BAKE_FRAG,
  NEBULA_BAKE_VERT,
  RIBBON_FRAG,
  RIBBON_VERT,
  RING_FRAG,
  RING_VERT,
  SKY_DOME_FRAG,
  SKY_DOME_VERT,
  SPIRE_FRAG,
  SPIRE_VERT,
  STAR_UNIFIED_FRAG,
  STAR_UNIFIED_VERT,
  TORUS_FRAG,
  TORUS_VERT,
} from './shaders.ts';
import { SolarPost } from './post.ts';

const BRACKET_CAPACITY = 192;
const COLLAR_CAPACITY = 160;
const RING_CAPACITY = 192;
const TORUS_CAPACITY = 128;
const SPIRE_CAPACITY = 64;
const PILLAR_CAPACITY = 64;
const ASTEROID_CAPACITY = 768;
const CRYSTAL_CAPACITY = 256;
const FAR_RING_CAPACITY = 320;
const FAR_SPIRE_CAPACITY = 128;
const FAR_ASTEROID_CAPACITY = 768;
const DUST_COUNT = 2048;
const COMET_DEBRIS_COUNT = 256;
const GALAXY_POOL_SIZE = 16;

const STAR_DISTANCE = 1000;
const FADE_NEAR = 580;
const FADE_FAR = 760;
const HANDOVER_NEAR = 660;
const HANDOVER_FAR = 780;
const FAR_DISSOLVE_NEAR = 1760;
const FAR_DISSOLVE_FAR = 2100;
export const AST_NEAR_FADE_IN = 380;
export const AST_NEAR_FADE_OUT = 540;
export const AST_HANDOVER_NEAR = 560;
export const AST_HANDOVER_FAR = 660;
export const AST_FAR_FADE_IN = 720;
export const AST_FAR_FADE_OUT = 1040;
const DEG = Math.PI / 180;
/** Exact 1:1 physical celestial rotation coupling with the camera frame across banked turns and 360° corkscrews. */
export const CELESTIAL_ROLL_COUPLING = 1.0;

/** Additive RGB blend that leaves destination alpha untouched (never pollutes god-ray occlusion buffer). */
const ADDITIVE_PRESERVE_ALPHA: Partial<THREE.ShaderMaterialParameters> = {
  transparent: true,
  blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation,
  blendSrc: THREE.SrcAlphaFactor,
  blendDst: THREE.OneFactor,
  blendEquationAlpha: THREE.AddEquation,
  blendSrcAlpha: THREE.ZeroFactor,
  blendDstAlpha: THREE.OneFactor,
};

/** Normal RGB blend that leaves destination alpha untouched (G5 Black Hole in celestialScene keeps tScene.a = 0.0). */
const NORMAL_PRESERVE_ALPHA: Partial<THREE.ShaderMaterialParameters> = {
  transparent: true,
  blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation,
  blendSrc: THREE.SrcAlphaFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
  blendEquationAlpha: THREE.AddEquation,
  blendSrcAlpha: THREE.ZeroFactor,
  blendDstAlpha: THREE.OneFactor,
};

/** Premultiplied-over RGB blend preserving destination alpha (G1 opaque disc + additive prominences in 1 draw). */
const PREMULTIPLIED_PRESERVE_ALPHA: Partial<THREE.ShaderMaterialParameters> = {
  transparent: true,
  blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
  blendEquationAlpha: THREE.AddEquation,
  blendSrcAlpha: THREE.ZeroFactor,
  blendDstAlpha: THREE.OneFactor,
};

/** Premultiplied-over RGB + transmittance alpha accumulation for 1/2-res volumetric close nebula volumes. */
const VOLUMETRIC_NEBULA_BLEND: Partial<THREE.ShaderMaterialParameters> = {
  transparent: true,
  blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
  blendEquationAlpha: THREE.AddEquation,
  blendSrcAlpha: THREE.OneFactor,
  blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
};

/** Builds a right-handed orthonormal celestial tangent basis [right, up, -dir] anchored to a fixed sky bearing. */
function buildCelestialBasis(
  dir: THREE.Vector3,
  outRight: THREE.Vector3,
  outUp: THREE.Vector3,
  outQuat: THREE.Quaternion,
  scratchMat: THREE.Matrix4,
  scratchBack: THREE.Vector3,
): void {
  const refX = Math.abs(dir.y) < 0.9 ? 0 : 1;
  const refY = Math.abs(dir.y) < 0.9 ? 1 : 0;
  // right = normalize(dir x refUp) so dir=(0,0,-1), refUp=(0,1,0) -> right=(+1,0,0), up=(0,+1,0)
  outRight.set(dir.y * 0 - dir.z * refY, dir.z * refX - dir.x * 0, dir.x * refY - dir.y * refX).normalize();
  outUp.crossVectors(outRight, dir).normalize();
  scratchBack.copy(dir).negate();
  scratchMat.makeBasis(outRight, outUp, scratchBack);
  outQuat.setFromRotationMatrix(scratchMat);
}

/** Evaluates continuous Cool Blue -> Aqua-Turquoise -> Champagne-Amber -> Golden Sun -> Thermonuclear Red Giant linear RGB on CPU. */
export function evalStarColors(heat: number, outCore: THREE.Color, outAccent: THREE.Color): void {
  const tA = smoothstep(0.16, 0.30, heat);
  const tB = smoothstep(0.28, 0.42, heat);
  const tC = smoothstep(0.40, 0.54, heat);
  const t2 = smoothstep(0.62, 0.88, heat);
  const mix3 = (
    a0: number, a1: number, a2: number,
    b0: number, b1: number, b2: number,
    c0: number, c1: number, c2: number,
    d0: number, d1: number, d2: number,
    e0: number, e1: number, e2: number,
    out: THREE.Color,
  ): void => {
    let r = a0 + (b0 - a0) * tA;
    let g = a1 + (b1 - a1) * tA;
    let b = a2 + (b2 - a2) * tA;
    r += (c0 - r) * tB;
    g += (c1 - g) * tB;
    b += (c2 - b) * tB;
    r += (d0 - r) * tC;
    g += (d1 - g) * tC;
    b += (d2 - b) * tC;
    out.setRGB(r + (e0 - r) * t2, g + (e1 - g) * t2, b + (e2 - b) * t2);
  };
  // Starlight: Cool Blue -> Luminous Aqua -> Bright Champagne-Amber -> Golden Sun -> Thermonuclear Red Giant (R > G > B)
  mix3(
    0.52, 0.86, 1.00,
    0.20, 0.98, 0.82,
    1.00, 0.84, 0.24,
    1.00, 0.72, 0.18,
    0.98, 0.22, 0.02,
    outCore,
  );
  // Track/Ring Accent: Electric Cyan -> Vivid Turquoise -> Champagne-Gold -> Molten Gold -> Fiery Scarlet (R > G > B)
  mix3(
    0.12, 0.90, 1.00,
    0.04, 1.00, 0.74,
    1.00, 0.84, 0.14,
    1.00, 0.66, 0.10,
    1.00, 0.22, 0.03,
    outAccent,
  );
}

/**
 * Builds sleek 48-segment chamfered monumental Mega-Ring geometry (innerR = 10.5 m, outerR = 11.85 m, depth = 1.60 m).
 * Winding convention: pushLathe triangle (a, c, b) yields geometric normal (+dz)*rHat + (-dr)*zHat,
 * so outer shell steps -Z -> outer -> +Z (front-facing outward) and inner strips step +Z -> -Z (front-facing inward!).
 * Multi-zone aChannelMask: 0.0 = beveled titanium shell, 0.5 = sunlit reflective inner barrel, 1.0 = dual HDR neon strips.
 */
export function buildMegaRingGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const masks: number[] = [];
  const indices: number[] = [];

  const pushLathe = (
    segments: number,
    profile: readonly (readonly [number, number, number, number])[],
    channelMask: number,
  ): void => {
    const base = positions.length / 3;
    const pv = profile.length;
    for (let s = 0; s <= segments; s++) {
      const a = (s / segments) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      for (let k = 0; k < pv; k++) {
        const [r, z, nr, nz] = profile[k]!;
        const nLen = Math.hypot(nr, nz) || 1;
        positions.push(ca * r, sa * r, z);
        normals.push(ca * (nr / nLen), sa * (nr / nLen), nz / nLen);
        masks.push(channelMask);
      }
    }
    for (let s = 0; s < segments; s++) {
      const r0 = base + s * pv;
      const r1 = base + (s + 1) * pv;
      for (let k = 0; k < pv - 1; k++) {
        const a = r0 + k;
        const b = r0 + k + 1;
        const c = r1 + k;
        const d = r1 + k + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
  };

  const ir = MEGA_RING_INNER_RADIUS; // 10.5 m clear inner radius (>> 6.0 m safety cylinder)
  // 1. Sleek stepped beveled titanium shell (10.72..11.85 m radius, 1.60 m axial depth, -Z -> outer -> +Z).
  pushLathe(
    48,
    [
      [ir + 0.22, -0.66, -0.707, -0.707],
      [ir + 0.44, -0.80, -0.28, -0.96],
      [ir + 1.12, -0.80, 0.25, -0.97],
      [ir + 1.35, -0.54, 0.94, -0.34],
      [ir + 1.35, 0.54, 0.94, 0.34],
      [ir + 1.12, 0.80, 0.25, 0.97],
      [ir + 0.44, 0.80, -0.28, 0.96],
      [ir + 0.22, 0.66, -0.707, 0.707],
    ],
    0.0,
  );

  // 2. Front inner HDR neon chamfer strip (+Z -> inward, dz < 0 -> front-facing inward + forward!).
  pushLathe(
    48,
    [
      [ir + 0.22, 0.66, -0.64, 0.77],
      [ir + 0.06, 0.52, -0.74, 0.67],
      [ir, 0.46, -1.0, 0.0],
    ],
    1.0,
  );

  // 3. Polished curved metallic inner barrel (+0.46 -> -0.46, dz < 0 -> normal strictly -rHat inward!).
  pushLathe(
    48,
    [
      [ir, 0.46, -1.0, 0.0],
      [ir, 0.16, -1.0, 0.0],
      [ir, -0.16, -1.0, 0.0],
      [ir, -0.46, -1.0, 0.0],
    ],
    0.5,
  );

  // 4. Rear inner HDR neon chamfer strip (-0.46 -> -0.66, dz < 0 -> front-facing inward + backward!).
  pushLathe(
    48,
    [
      [ir, -0.46, -1.0, 0.0],
      [ir + 0.06, -0.52, -0.74, -0.67],
      [ir + 0.22, -0.66, -0.64, -0.77],
    ],
    1.0,
  );

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('aChannelMask', new THREE.Float32BufferAttribute(masks, 1));
  geo.setIndex(indices);
  return geo;
}

/**
 * Builds sleek 14-station swept curved chamfered aerodynamic edge brackets per side (v9 FR-020).
 * Strictly outside |x| >= 4.02 m with 6-vertex beveled hexagonal cross-section, smooth normals,
 * outward-facing front winding, and aChannelMask = 0.0 (zero BoxGeometry calls).
 */
export function buildBracketGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const masks: number[] = [];
  const indices: number[] = [];

  const stations = 14;
  // 6-vertex beveled hexagonal cross-section [uOut, uZ] around the swept fin spine.
  const hexProfile: readonly (readonly [number, number])[] = [
    [1.0, 0.0],
    [0.46, 1.0],
    [-0.46, 1.0],
    [-1.0, 0.0],
    [-0.46, -1.0],
    [0.46, -1.0],
  ];
  const ringVerts = hexProfile.length;

  const evalSpine = (side: number, s: number): [number, number] => {
    const cx = side * (4.24 + 0.40 * Math.sin(s * Math.PI * 0.85) - 0.12 * s * s);
    const cy = 0.12 + 0.96 * Math.pow(s, 0.92);
    return [cx, cy];
  };

  for (const side of [-1, 1]) {
    const baseVert = positions.length / 3;
    const zSign = side; // ensures (out, tangent, zSign * +Z) is always right-handed for outward winding

    for (let k = 0; k < stations; k++) {
      const s = k / (stations - 1);
      const sPrev = Math.max(0, s - 0.01);
      const sNext = Math.min(1, s + 0.01);
      const [cx, cy] = evalSpine(side, s);
      const [px, py] = evalSpine(side, sPrev);
      const [nx, ny] = evalSpine(side, sNext);
      let tx = nx - px;
      let ty = ny - py;
      const tLen = Math.hypot(tx, ty) || 1;
      tx /= tLen;
      ty /= tLen;

      // Outward lateral normal perpendicular to fin spine in XY plane.
      const outX = side > 0 ? ty : -ty;
      const outY = side > 0 ? -tx : tx;
      const taper = 1.0 - 0.56 * s * s;
      const halfW = 0.135 * taper;
      const halfZ = 0.19 * taper;

      for (let p = 0; p < ringVerts; p++) {
        const [uOut, uZ] = hexProfile[p]!;
        positions.push(
          cx + outX * (uOut * halfW),
          cy + outY * (uOut * halfW),
          uZ * halfZ * zSign,
        );
        masks.push(0.0);
      }
    }

    // Swept tube quads with outward-facing winding.
    for (let k = 0; k < stations - 1; k++) {
      const r0 = baseVert + k * ringVerts;
      const r1 = baseVert + (k + 1) * ringVerts;
      for (let p = 0; p < ringVerts; p++) {
        const pNext = (p + 1) % ringVerts;
        const a = r0 + p;
        const b = r0 + pNext;
        const c = r1 + p;
        const d = r1 + pNext;
        indices.push(a, c, b, b, c, d);
      }
    }

    // Root cap (s = 0, outward along -tangent).
    const [rootX, rootY] = evalSpine(side, 0);
    const rootCenter = positions.length / 3;
    positions.push(rootX, rootY, 0);
    masks.push(0.0);
    for (let p = 0; p < ringVerts; p++) {
      const pNext = (p + 1) % ringVerts;
      indices.push(rootCenter, baseVert + p, baseVert + pNext);
    }

    // Tip cap (s = 1, outward along +tangent).
    const [tipX, tipY] = evalSpine(side, 1);
    const tipCenter = positions.length / 3;
    positions.push(tipX, tipY, 0);
    masks.push(0.0);
    const tipRing = baseVert + (stations - 1) * ringVerts;
    for (let p = 0; p < ringVerts; p++) {
      const pNext = (p + 1) % ringVerts;
      indices.push(tipCenter, tipRing + pNext, tipRing + p);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('aChannelMask', new THREE.Float32BufferAttribute(masks, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds sleek volumetric 40-segment chamfered track collar ring centered on eye at innerR = 6.5 m (>= 6.0 m clearance).
 * Slim 0.48 m radial x 0.76 m axial beveled 3D ring featuring a sunlit inner metallic barrel (aChannelMask = 0.5)
 * and crisp central HDR neon strip (aChannelMask = 1.0).
 */
export function buildCollarHoopGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const masks: number[] = [];
  const indices: number[] = [];

  const pushLathe = (
    segments: number,
    profile: readonly (readonly [number, number, number, number])[],
    channelMask: number,
  ): void => {
    const base = positions.length / 3;
    const pv = profile.length;
    for (let s = 0; s <= segments; s++) {
      const a = (s / segments) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      for (let k = 0; k < pv; k++) {
        const [r, z, nr, nz] = profile[k]!;
        const nLen = Math.hypot(nr, nz) || 1;
        positions.push(ca * r, sa * r, z);
        normals.push(ca * (nr / nLen), sa * (nr / nLen), nz / nLen);
        masks.push(channelMask);
      }
    }
    for (let s = 0; s < segments; s++) {
      const r0 = base + s * pv;
      const r1 = base + (s + 1) * pv;
      for (let k = 0; k < pv - 1; k++) {
        const a = r0 + k;
        const b = r0 + k + 1;
        const c = r1 + k;
        const d = r1 + k + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
  };

  const ir = COLLAR_INNER_RADIUS; // 6.5 m strict >= 6.0 m eye clearance
  // 1. Sleek beveled dark metallic outer shell (6.62..6.98 m radius, 0.76 m axial depth, -Z -> outer -> +Z).
  pushLathe(
    40,
    [
      [ir + 0.12, -0.30, -0.707, -0.707],
      [ir + 0.22, -0.38, -0.25, -0.97],
      [ir + 0.38, -0.38, 0.25, -0.97],
      [ir + 0.48, -0.26, 0.94, -0.34],
      [ir + 0.48, 0.26, 0.94, 0.34],
      [ir + 0.38, 0.38, 0.25, 0.97],
      [ir + 0.22, 0.38, -0.25, 0.97],
      [ir + 0.12, 0.30, -0.707, 0.707],
    ],
    0.0,
  );

  // 2. Front sunlit inner chamfer & metallic barrel (+0.30 -> +0.09, dz < 0 -> front-facing inward!).
  pushLathe(
    40,
    [
      [ir + 0.12, 0.30, -0.707, 0.707],
      [ir, 0.22, -1.0, 0.0],
      [ir, 0.09, -1.0, 0.0],
    ],
    0.5,
  );

  // 3. Central glowing HDR inner neon band (+0.09 -> -0.09, dz < 0 -> front-facing inward!).
  pushLathe(
    40,
    [
      [ir, 0.09, -1.0, 0.0],
      [ir, -0.09, -1.0, 0.0],
    ],
    1.0,
  );

  // 4. Rear sunlit inner metallic barrel & chamfer (-0.09 -> -0.30, dz < 0 -> front-facing inward!).
  pushLathe(
    40,
    [
      [ir, -0.09, -1.0, 0.0],
      [ir, -0.22, -1.0, 0.0],
      [ir + 0.12, -0.30, -0.707, -0.707],
    ],
    0.5,
  );

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('aChannelMask', new THREE.Float32BufferAttribute(masks, 1));
  geo.setIndex(indices);
  return geo;
}

/** Builds sleek glossy floating obsidian torus geometry (tube ratio 0.11 for slender ring silhouette). */
export function buildObsidianTorusGeometry(): THREE.BufferGeometry {
  return new THREE.TorusGeometry(1.0, 0.11, 12, 32);
}

/** Builds monumental open-ended vertical dark megastructure conduit column with beveled collar rings (zero flat end caps). */
export function buildSpireGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];

  const pushCyl = (rTop: number, rBot: number, h: number, yCenter: number, segs: number): void => {
    const cyl = new THREE.CylinderGeometry(rTop, rBot, h, segs, 1, true);
    const p = cyl.getAttribute('position') as THREE.BufferAttribute;
    const n = cyl.getAttribute('normal') as THREE.BufferAttribute;
    const idx = cyl.getIndex()!;
    const base = positions.length / 3;
    for (let i = 0; i < p.count; i++) {
      positions.push(p.getX(i), p.getY(i) + yCenter, p.getZ(i));
      normals.push(n.getX(i), n.getY(i), n.getZ(i));
    }
    for (let i = 0; i < idx.count; i++) indices.push(base + idx.getX(i));
    cyl.dispose();
  };

  // Open-ended main shaft height 1.0 (scaled 650..1,200 m by instance matrix) + 4 raised industrial structural collars.
  pushCyl(0.76, 1.0, 1.0, 0.0, 12);
  pushCyl(1.16, 1.16, 0.045, -0.24, 12);
  pushCyl(1.10, 1.10, 0.045, -0.06, 12);
  pushCyl(1.04, 1.04, 0.042, 0.12, 12);
  pushCyl(0.94, 0.94, 0.040, 0.28, 12);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setIndex(indices);
  return geo;
}

/** Welds duplicate vertices of a non-indexed PolyhedronGeometry into a compact indexed mesh for smooth normals. */
function weldToIndexed(src: THREE.BufferGeometry): THREE.BufferGeometry {
  const pos = src.getAttribute('position') as THREE.BufferAttribute;
  const vertMap = new Map<string, number>();
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const key = `${Math.round(x * 1e4)},${Math.round(y * 1e4)},${Math.round(z * 1e4)}`;
    let idx = vertMap.get(key);
    if (idx === undefined) {
      idx = positions.length / 3;
      vertMap.set(key, idx);
      positions.push(x, y, z);
    }
    indices.push(idx);
  }
  src.dispose();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  return geo;
}

/** Builds sculpted multi-crater craggy asteroid geometry strictly bounded inside unit sphere (radius <= 1.0).
 *  Uses welded smooth-normal IcosahedronGeometry(1.0, 3) (320 tris, 162 indexed verts) paired with fragment craters. */
export function buildCraggyAsteroidGeometry(): THREE.BufferGeometry {
  const geo = weldToIndexed(new THREE.IcosahedronGeometry(1.0, 3));
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const craters: readonly (readonly [number, number, number, number, number])[] = [
    [0.58, 0.48, 0.66, 0.50, 0.16],
    [-0.64, 0.36, -0.68, 0.44, 0.14],
    [0.22, -0.78, -0.58, 0.46, 0.15],
    [-0.44, -0.40, 0.80, 0.38, 0.12],
  ];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // Multi-frequency deterministic craggy ridges + 4 sculpted geometric impact basins strictly inside [0.54, 0.99].
    const n1 = Math.sin(x * 3.7 + y * 2.9 - z * 3.1) * Math.cos(z * 4.1 - x * 2.3);
    const n2 = Math.abs(Math.sin(x * 7.3 - y * 6.1 + z * 5.7));
    const n3 = Math.sin(x * 11.1 + z * 9.7 - y * 8.3) * 0.035;
    let craterDisp = 0;
    for (let c = 0; c < craters.length; c++) {
      const [cx, cy, cz, cRad, cDepth] = craters[c]!;
      const d = Math.hypot(x - cx, y - cy, z - cz);
      const u = d / cRad;
      if (u < 1.25) {
        const bowl = Math.max(0, 1 - (u / 0.82) * (u / 0.82));
        const rim = Math.exp(-Math.pow((u - 0.88) / 0.18, 2)) * (u < 1.2 ? 1 : 0);
        craterDisp += rim * (cDepth * 0.26) - bowl * cDepth;
      }
    }
    const r = Math.max(0.54, Math.min(0.99, 0.80 + 0.13 * n1 + 0.08 * (n2 - 0.5) + n3 + craterDisp));
    pos.setXYZ(i, x * r, y * r, z * r);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Builds sharp faceted elongated crystal/quartz shard geometry strictly bounded inside unit sphere (radius <= 1.0). */
function buildCrystalShardGeometry(): THREE.BufferGeometry {
  const base = new THREE.OctahedronGeometry(0.96, 1);
  const geo = base.index ? base.toNonIndexed() : base;
  if (base.index) base.dispose();
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const sharp = 0.76 + 0.20 * Math.abs(Math.sin(x * 6.5 + y * 4.3 - z * 5.1));
    pos.setXYZ(i, x * sharp, y * Math.min(0.99, sharp * 1.05), z * sharp);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Builds sculpted craggy rocky-icy comet nucleus geometry (radius ~20 m). */
function buildCometCoreGeometry(): THREE.BufferGeometry {
  const base = new THREE.IcosahedronGeometry(20, 3);
  const pos = base.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const len = Math.hypot(x, y, z) || 1;
    const nx = x / len;
    const ny = y / len;
    const nz = z / len;
    const d = 0.80 + 0.24 * Math.sin(nx * 5.2 + ny * 3.8) * Math.cos(nz * 4.7 - nx * 2.9);
    pos.setXYZ(i, x * d, y * d * 0.84, z * d * 1.18);
  }
  base.computeVertexNormals();
  return base;
}

/** Builds merged 3-shell coaxial astrophysical meteor tail geometry (slim straighter ion core + curved outer dust tail). */
export function buildCometTailGeometry(): THREE.BufferGeometry {
  const shells = [
    { layer: 0.0, baseR: 5.8, spread: 18.0, len: 520.0, curveY: 18.0 },
    { layer: 0.5, baseR: 13.0, spread: 46.0, len: 560.0, curveY: 64.0 },
    { layer: 1.0, baseR: 22.0, spread: 86.0, len: 600.0, curveY: 115.0 },
  ];
  const radialSegs = 14;
  const axialSegs = 18;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const shellLayers: number[] = [];
  const indices: number[] = [];

  for (const sh of shells) {
    const baseVert = positions.length / 3;
    for (let j = 0; j <= axialSegs; j++) {
      const v = j / axialSegs;
      const z = v * sh.len;
      const cy = v * v * sh.curveY;
      const r = sh.baseR + sh.spread * Math.pow(v, 0.68);
      for (let i = 0; i <= radialSegs; i++) {
        const u = i / radialSegs;
        const th = u * Math.PI * 2;
        const nx = Math.cos(th);
        const ny = Math.sin(th);
        positions.push(nx * r, cy + ny * r, z);
        normals.push(nx, ny, 0);
        uvs.push(u, v);
        shellLayers.push(sh.layer);
      }
    }
    const stride = radialSegs + 1;
    for (let j = 0; j < axialSegs; j++) {
      for (let i = 0; i < radialSegs; i++) {
        const a = baseVert + j * stride + i;
        const b = a + 1;
        const c = a + stride;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aShellLayer', new THREE.Float32BufferAttribute(shellLayers, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildFarMegaRingGeometry(): THREE.BufferGeometry {
  const geo = new THREE.TorusGeometry(MEGA_RING_INNER_RADIUS + 0.68, 0.66, 6, 20);
  return geo;
}

export function buildFarSpireGeometry(): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(0.76, 1.0, 1.0, 6, 1, true);
}

export function buildFarAsteroidGeometry(): THREE.BufferGeometry {
  const geo = weldToIndexed(new THREE.IcosahedronGeometry(1.0, 1));
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n1 = Math.sin(x * 3.7 + y * 2.9 - z * 3.1) * Math.cos(z * 4.1 - x * 2.3);
    const n2 = Math.abs(Math.sin(x * 7.3 - y * 6.1 + z * 5.7));
    const r = Math.max(0.56, Math.min(0.96, 0.80 + 0.13 * n1 + 0.08 * (n2 - 0.5)));
    pos.setXYZ(i, x * r, y * r, z * r);
  }
  geo.computeVertexNormals();
  return geo;
}

interface RibbonEntry {
  mesh: THREE.Mesh;
  geometry: THREE.BufferGeometry;
}

interface PoolSegmentData {
  matrices: Float32Array;
  extra: Float32Array;
  extra2?: Float32Array;
  count: number;
}

export interface SolarPostFrame {
  celestialScene: THREE.Scene;
  celestialCamera: THREE.PerspectiveCamera;
  nebulaScene: THREE.Scene | null;
  volumetricMaterials: readonly THREE.ShaderMaterial[];
  starDir: THREE.Vector3;
  starColor: THREE.Color;
  starHeat: number;
  coronaPulse: number;
  buildup: number;
  flareStrength: number;
  solarDimming: number;
  bhScreen: THREE.Vector4;
  time: number;
}

export interface SolarPostAdapter {
  render(
    renderer: THREE.WebGLRenderer,
    worldScene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    frame: SolarPostFrame,
  ): void;
  dispose(): void;
}

export class SolarLoomScene implements ScenarioScene {
  /** Main 3D world scene (G2..G7). */
  readonly scene = new THREE.Scene();
  /** Dedicated celestial backdrop scene (G8 sky + G1 unified ray-sphere Sun + G5 Black Hole). */
  private readonly celestialScene = new THREE.Scene();
  /** Dedicated 1/2-res volumetric close-nebula scene (G8b raymarched 3D volumes). */
  private readonly nebulaScene = new THREE.Scene();
  /** Pre-allocated roll-attenuated celestial camera (zero per-frame allocations). */
  private readonly celestialCamera = new THREE.PerspectiveCamera();
  readonly background = new THREE.Color(0x010206);

  // Track-wide read-only context attached once before the first frame.
  private analysis: SolarLoomAnalysis | null = null;
  private path: TrackPath | undefined;
  private galaxySchedule: readonly BackgroundGalaxySpec[] = [];
  private bhEvent: MacroEventPlacement | undefined;
  private cometEvent: MacroEventPlacement | undefined;
  private riftEvent: MacroEventPlacement | undefined;
  private post: SolarPostAdapter | null = null;
  private currentNearIndex = 0;
  private currentFarIndex = 0;

  // Shared 64^3 RGBA periodic 3D noise texture (1.0 MiB, built once deterministically).
  private readonly noiseTex: THREE.Data3DTexture;

  // Shared uniforms updated statelessly per frame (zero allocations).
  private readonly uTime = { value: 0 };
  private readonly uSalt = { value: 0.37 };
  private readonly uCamPos = { value: new THREE.Vector3() };
  /** Fixed deep-space celestial star direction (used in celestialScene & uSunUv projection). */
  private readonly uStarDirCelestial = { value: new THREE.Vector3(0.14, 0.12, -0.982).normalize() };
  /** Roll-synchronized star direction in worldScene so speculars & shadows track the rendered Sun pixel-perfectly. */
  private readonly uStarDirWorld = { value: new THREE.Vector3(0.14, 0.12, -0.982).normalize() };
  private readonly uStarRight = { value: new THREE.Vector3(1, 0, 0) };
  private readonly uStarUp = { value: new THREE.Vector3(0, 1, 0) };
  private readonly uStarColor = { value: new THREE.Color(0.55, 0.86, 1.0) };
  private readonly uAccentColor = { value: new THREE.Color(0.12, 0.90, 1.0) };
  private readonly uStarHeat = { value: 0 };
  private readonly uSlopeBias = { value: 0 };
  private readonly uValleyClarity = { value: 0.5 };
  private readonly uBuildup = { value: 0 };
  private readonly uFluxGlow = { value: 0.1 };
  private readonly uFadeRange = { value: new THREE.Vector2(FADE_NEAR, FADE_FAR) };
  private readonly uHandoverRange = { value: new THREE.Vector2(HANDOVER_NEAR, HANDOVER_FAR) };
  private readonly uNearOnlyFade = { value: new THREE.Vector2(FADE_NEAR, FADE_FAR) };
  private readonly uFarFadeRange = { value: new THREE.Vector2(FAR_DISSOLVE_NEAR, FAR_DISSOLVE_FAR) };
  private readonly uAstNearFade = { value: new THREE.Vector2(AST_NEAR_FADE_IN, AST_NEAR_FADE_OUT) };
  private readonly uAstHandoverRange = { value: new THREE.Vector2(AST_HANDOVER_NEAR, AST_HANDOVER_FAR) };
  private readonly uAstFarRange = { value: new THREE.Vector2(AST_FAR_FADE_IN, AST_FAR_FADE_OUT) };
  private readonly uIntroReveal = { value: 0 };
  private readonly uStarRadiusRad = { value: 4.2 * DEG };

  // G8 Deep Velvet Cosmic Dome + One-Time Baked Physical-Channel Nebula Cubemap + G8c Dynamic Galaxies
  private readonly skyGeo: THREE.SphereGeometry;
  private readonly skyMat: THREE.ShaderMaterial;
  private readonly skyMesh: THREE.Mesh;
  private readonly nebulaCubeTarget: THREE.WebGLCubeRenderTarget;
  private nebulaBaked = false;
  private readonly galaxyGeo: THREE.PlaneGeometry;
  private readonly galaxyMats: THREE.ShaderMaterial[] = [];
  private readonly galaxyMeshes: THREE.Mesh[] = [];

  // G1 Unified Analytic Ray-Sphere Living Star + 360° Celestial Prominences (celestialScene, 1 draw, 2 tris!)
  private readonly starGeo: THREE.PlaneGeometry;
  private readonly starMat: THREE.ShaderMaterial;
  private readonly starMesh: THREE.Mesh;

  // G2 Always-Continuous Reflective Glass Track segments
  private readonly ribbonMat: THREE.ShaderMaterial;
  private readonly ribbons = new Map<number, RibbonEntry>();

  // G2b Spaced Structural Edge Brackets & Volumetric Chamfered Track Collar Rings
  private readonly bracketGeo: THREE.BufferGeometry;
  private readonly collarGeo: THREE.BufferGeometry;
  private readonly hwMat: THREE.ShaderMaterial;
  private readonly bracketMesh: THREE.InstancedMesh;
  private readonly bracketMetaArr = new Float32Array(BRACKET_CAPACITY * 2);
  private readonly bracketMetaAttr: THREE.InstancedBufferAttribute;
  private readonly collarMesh: THREE.InstancedMesh;
  private readonly collarMetaArr = new Float32Array(COLLAR_CAPACITY * 2);
  private readonly collarMetaAttr: THREE.InstancedBufferAttribute;
  private readonly hwSegments = new Map<number, PoolSegmentData>();

  // G3 Spaced Monumental Heavy Mega-Ring Portals
  private readonly ringGeo: THREE.BufferGeometry;
  private readonly ringMat: THREE.ShaderMaterial;
  private readonly ringMesh: THREE.InstancedMesh;
  private readonly ringMetaArr = new Float32Array(RING_CAPACITY * 2);
  private readonly ringMetaAttr: THREE.InstancedBufferAttribute;
  private readonly ringSegments = new Map<number, PoolSegmentData>();

  // G3b Floating Glossy Dark Obsidian Tori
  private readonly torusGeo: THREE.BufferGeometry;
  private readonly torusMat: THREE.ShaderMaterial;
  private readonly torusMesh: THREE.InstancedMesh;
  private readonly torusMetaArr = new Float32Array(TORUS_CAPACITY * 2);
  private readonly torusMetaAttr: THREE.InstancedBufferAttribute;
  private readonly torusSegments = new Map<number, PoolSegmentData>();

  // G3c Towering Vertical Dark Megastructure Conduits & Spires
  private readonly spireGeo: THREE.BufferGeometry;
  private readonly spireMat: THREE.ShaderMaterial;
  private readonly spireMesh: THREE.InstancedMesh;
  private readonly spireMetaArr = new Float32Array(SPIRE_CAPACITY * 2);
  private readonly spireMetaAttr: THREE.InstancedBufferAttribute;
  private readonly spireSegments = new Map<number, PoolSegmentData>();

  // G8b 1/2-Res 3D Volumetric Raymarched Close Nebula Clouds (nebulaScene, BackSide BoxGeometry)
  private readonly pillarGeo: THREE.BoxGeometry;
  private readonly pillarMat: THREE.ShaderMaterial;
  private readonly pillarMesh: THREE.InstancedMesh;
  private readonly pillarMetaArr = new Float32Array(PILLAR_CAPACITY * 4);
  private readonly pillarMetaAttr: THREE.InstancedBufferAttribute;
  private readonly pillarSegments = new Map<number, PoolSegmentData>();

  // G4a Backlit Craggy Rocky Asteroids + G4b Contrasting Quartz/Ice Shards
  private readonly astGeo: THREE.BufferGeometry;
  private readonly astMat: THREE.ShaderMaterial;
  private readonly astMesh: THREE.InstancedMesh;
  private readonly astSpinArr = new Float32Array(ASTEROID_CAPACITY * 4);
  private readonly astSpinAttr: THREE.InstancedBufferAttribute;
  private readonly astMetaArr = new Float32Array(ASTEROID_CAPACITY * 4);
  private readonly astMetaAttr: THREE.InstancedBufferAttribute;
  private readonly astSegments = new Map<number, PoolSegmentData>();

  // Far-Field LOD Layer (360 m segments covering 660..2100 m)
  private readonly farRibbonMat: THREE.ShaderMaterial;
  private readonly farRibbons = new Map<number, RibbonEntry>();
  private readonly farRingGeo: THREE.BufferGeometry;
  private readonly farRingMat: THREE.ShaderMaterial;
  private readonly farRingMesh: THREE.InstancedMesh;
  private readonly farRingMetaArr = new Float32Array(FAR_RING_CAPACITY * 2);
  private readonly farRingMetaAttr: THREE.InstancedBufferAttribute;
  private readonly farRingSegments = new Map<number, PoolSegmentData>();

  private readonly farSpireGeo: THREE.BufferGeometry;
  private readonly farSpireMat: THREE.ShaderMaterial;
  private readonly farSpireMesh: THREE.InstancedMesh;
  private readonly farSpireMetaArr = new Float32Array(FAR_SPIRE_CAPACITY * 2);
  private readonly farSpireMetaAttr: THREE.InstancedBufferAttribute;
  private readonly farSpireSegments = new Map<number, PoolSegmentData>();

  private readonly farAstGeo: THREE.BufferGeometry;
  private readonly farAstMat: THREE.ShaderMaterial;
  private readonly farAstMesh: THREE.InstancedMesh;
  private readonly farAstSpinArr = new Float32Array(FAR_ASTEROID_CAPACITY * 4);
  private readonly farAstSpinAttr: THREE.InstancedBufferAttribute;
  private readonly farAstMetaArr = new Float32Array(FAR_ASTEROID_CAPACITY * 4);
  private readonly farAstMetaAttr: THREE.InstancedBufferAttribute;
  private readonly farAstSegments = new Map<number, PoolSegmentData>();

  private readonly crysGeo: THREE.BufferGeometry;
  private readonly crysMat: THREE.ShaderMaterial;
  private readonly crysMesh: THREE.InstancedMesh;
  private readonly crysSpinArr = new Float32Array(CRYSTAL_CAPACITY * 4);
  private readonly crysSpinAttr: THREE.InstancedBufferAttribute;
  private readonly crysSegments = new Map<number, PoolSegmentData>();

  // G5 World-Space 3D Fly-By Relativistic Black Hole (worldScene, hardware depth-tested, dstAlpha preserved)
  private readonly bhGeo: THREE.PlaneGeometry;
  private readonly bhMat: THREE.ShaderMaterial;
  private readonly bhMesh: THREE.Mesh;
  private readonly bhDir = new THREE.Vector3(-0.32, 0.14, -0.93).normalize();
  private readonly bhRight = new THREE.Vector3(1, 0, 0);
  private readonly bhUp = new THREE.Vector3(0, 1, 0);
  private bhFlyby: BlackHoleFlybySpec | null = null;
  private bhVisibility = 0;
  private bhShadowRad = 3.0 * DEG;

  // G6 Pre-Bloom Dual-Mode 3D Meteor (4 layers directly inside worldScene)
  private readonly cometGroup = new THREE.Group();
  private readonly cometCoreGeo: THREE.BufferGeometry;
  private readonly cometCoreMat: THREE.ShaderMaterial;
  private readonly cometHaloGeo: THREE.PlaneGeometry;
  private readonly cometHaloMat: THREE.ShaderMaterial;
  private readonly cometHaloMesh: THREE.Mesh;
  private readonly cometTailGeo: THREE.BufferGeometry;
  private readonly cometTailMat: THREE.ShaderMaterial;
  private readonly cometTailMesh: THREE.Mesh;
  private readonly cometDebrisGeo: THREE.BufferGeometry;
  private readonly cometDebrisMat: THREE.ShaderMaterial;
  private readonly cometDebrisPoints: THREE.Points;
  private readonly volumetricMaterialsList: THREE.ShaderMaterial[] = [];

  // G7 Unified World-Space Stardust, Cool Faceted Crystals & Physical Motion-Blur Streaks (InstancedBufferGeometry)
  private readonly dustGeo: THREE.InstancedBufferGeometry;
  private readonly dustMat: THREE.ShaderMaterial;
  private readonly dustMesh: THREE.Mesh;

  // Pre-allocated scratch objects (zero per-frame GC).
  private readonly tmpMat4 = new THREE.Matrix4();
  private readonly tmpVecA = new THREE.Vector3();
  private readonly tmpVecB = new THREE.Vector3();
  private readonly tmpVecC = new THREE.Vector3();
  private readonly tmpVecD = new THREE.Vector3();
  private readonly tmpVecE = new THREE.Vector3();
  private readonly scratchKeys: number[] = [];
  private readonly galaxyCandIndices: number[] = [];
  private readonly galaxyCandDots: number[] = [];
  private readonly tmpSize = new THREE.Vector2();
  private readonly bhScreen = new THREE.Vector4(0.5, 0.5, 0, 0);
  private readonly postFrame: SolarPostFrame;
  private lastCoronaPulse = 0;
  private lastTrackTime = 0;
  private lastStarHeat = 0;
  private lastValley = 0;
  private lastClimaxW = 0;
  private lastSection = 0;
  private lastIsSilent = true;

  constructor(post?: SolarPostAdapter | null) {
    this.post = post === undefined ? new SolarPost() : post;

    // Upload deterministic 64^3 RGBA periodic 3D noise volume once (1.0 MiB VRAM).
    const noiseBytes = buildCosmicNoiseVolume(NOISE_VOLUME_SIZE);
    this.noiseTex = new THREE.Data3DTexture(noiseBytes, NOISE_VOLUME_SIZE, NOISE_VOLUME_SIZE, NOISE_VOLUME_SIZE);
    this.noiseTex.format = THREE.RGBAFormat;
    this.noiseTex.type = THREE.UnsignedByteType;
    this.noiseTex.generateMipmaps = true;
    this.noiseTex.minFilter = THREE.LinearMipmapLinearFilter;
    this.noiseTex.magFilter = THREE.LinearFilter;
    this.noiseTex.wrapS = THREE.RepeatWrapping;
    this.noiseTex.wrapT = THREE.RepeatWrapping;
    this.noiseTex.wrapR = THREE.RepeatWrapping;
    this.noiseTex.unpackAlignment = 1;
    this.noiseTex.needsUpdate = true;
    const uNoise = { value: this.noiseTex };

    // G8 — Deep Velvet 360° Cosmic Dome + One-Time Baked Physical-Channel Nebula Cubemap (Celestial Pass, alpha = 0.0).
    this.nebulaCubeTarget = new THREE.WebGLCubeRenderTarget(512, {
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      generateMipmaps: false,
      depthBuffer: false,
    });
    this.skyGeo = new THREE.SphereGeometry(1, 32, 24);
    this.skyMat = new THREE.ShaderMaterial({
      vertexShader: SKY_DOME_VERT,
      fragmentShader: SKY_DOME_FRAG,
      uniforms: {
        tNebulaCube: { value: this.nebulaCubeTarget.texture },
        uTime: this.uTime,
        uSalt: this.uSalt,
        uStarDir: this.uStarDirCelestial,
        uStarHeat: this.uStarHeat,
        uValleyClarity: this.uValleyClarity,
        uSlopeBias: this.uSlopeBias,
        uRiftBoost: { value: 0 },
        uDomeLift: { value: 0 },
        uRiftAxis: { value: new THREE.Vector3(0.32, 0.88, 0.35).normalize() },
      },
      side: THREE.BackSide,
      depthTest: false,
      depthWrite: false,
    });
    this.skyMesh = new THREE.Mesh(this.skyGeo, this.skyMat);
    this.skyMesh.renderOrder = -100;
    this.skyMesh.frustumCulled = false;
    this.celestialScene.add(this.skyMesh);

    // G8c — Stationary volumetric 3D multi-morphology spiral galaxies (16-quad pool in celestialScene, PREMULTIPLIED_PRESERVE_ALPHA).
    this.galaxyGeo = new THREE.PlaneGeometry(1, 1);
    for (let i = 0; i < GALAXY_POOL_SIZE; i++) {
      const mat = new THREE.ShaderMaterial({
        vertexShader: GALAXY_VERT,
        fragmentShader: GALAXY_FRAG,
        uniforms: {
          tNoise: uNoise,
          uDiskU: { value: new THREE.Vector3(1, 0, 0) },
          uDiskV: { value: new THREE.Vector3(0, 1, 0) },
          uDiskN: { value: new THREE.Vector3(0, 0, 1) },
          uGalCamRel: { value: new THREE.Vector3(0, 0, 10) },
          uGalRadiusRad: { value: 0.10 },
          uSpinAngle: { value: 0 },
          uArmCount: { value: 2 },
          uPaletteVariant: { value: 0.3 },
          uSeedPhase: { value: 0 },
          uVisibility: { value: 0 },
          uBhAtten: { value: 1 },
          uMorphology: { value: 0 },
        },
        ...PREMULTIPLIED_PRESERVE_ALPHA,
        side: THREE.DoubleSide,
        depthTest: false,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.galaxyGeo, mat);
      mesh.renderOrder = -90;
      mesh.frustumCulled = false;
      mesh.visible = false;
      this.galaxyMats.push(mat);
      this.galaxyMeshes.push(mesh);
      this.celestialScene.add(mesh);
    }

    // G1 — Unified Analytic Ray-Sphere Living Star + 360° Celestial Prominences (Celestial Pass, 2 tris!).
    this.starGeo = new THREE.PlaneGeometry(1, 1);
    this.starMat = new THREE.ShaderMaterial({
      vertexShader: STAR_UNIFIED_VERT,
      fragmentShader: STAR_UNIFIED_FRAG,
      uniforms: {
        tNoise: uNoise,
        uTime: this.uTime,
        uStarDir: this.uStarDirCelestial,
        uStarRight: this.uStarRight,
        uStarUp: this.uStarUp,
        uStarRadiusRad: this.uStarRadiusRad,
        uStarHeat: this.uStarHeat,
        uCoronaPulse: { value: 0 },
        uProminenceWave: { value: 0.12 },
        uBuildup: this.uBuildup,
        uSlopeBias: this.uSlopeBias,
      },
      ...PREMULTIPLIED_PRESERVE_ALPHA,
      side: THREE.DoubleSide,
      depthTest: false,
      depthWrite: false,
    });
    this.starMesh = new THREE.Mesh(this.starGeo, this.starMat);
    this.starMesh.renderOrder = -90;
    this.starMesh.frustumCulled = false;
    buildCelestialBasis(
      this.uStarDirCelestial.value,
      this.uStarRight.value,
      this.uStarUp.value,
      this.starMesh.quaternion,
      this.tmpMat4,
      this.tmpVecA,
    );
    this.celestialScene.add(this.starMesh);

    // G5 — World-Space 3D Fly-By Relativistic Black Hole (hardware depthTest against rings/track, preserves dstAlpha).
    this.bhGeo = new THREE.PlaneGeometry(1, 1);
    this.bhMat = new THREE.ShaderMaterial({
      vertexShader: BH_QUAD_VERT,
      fragmentShader: BH_QUAD_FRAG,
      uniforms: {
        tNoise: uNoise,
        uTime: this.uTime,
        uBhDir: { value: this.bhDir },
        uBhRight: { value: this.bhRight },
        uBhUp: { value: this.bhUp },
        uBhShadowRad: { value: 3.0 * DEG },
        uStarColor: this.uStarColor,
        uAccentColor: this.uAccentColor,
        uDiskEnergy: { value: 0 },
        uVisibility: { value: 0 },
      },
      ...NORMAL_PRESERVE_ALPHA,
      side: THREE.DoubleSide,
      depthTest: true,
      depthWrite: false,
    });
    this.bhMesh = new THREE.Mesh(this.bhGeo, this.bhMat);
    this.bhMesh.renderOrder = 1;
    this.bhMesh.frustumCulled = false;
    this.bhMesh.visible = false;
    buildCelestialBasis(
      this.bhDir,
      this.bhRight,
      this.bhUp,
      this.bhMesh.quaternion,
      this.tmpMat4,
      this.tmpVecA,
    );
    this.scene.add(this.bhMesh);

    // G2 — Shared Always-Continuous Reflective Glass Track Material (reuses baked tNebulaCube, zero extra VRAM).
    this.ribbonMat = new THREE.ShaderMaterial({
      vertexShader: RIBBON_VERT,
      fragmentShader: RIBBON_FRAG,
      uniforms: {
        tNebulaCube: { value: this.nebulaCubeTarget.texture },
        uTime: this.uTime,
        uCamPos: this.uCamPos,
        uStarDir: this.uStarDirWorld,
        uStarColor: this.uStarColor,
        uAccentColor: this.uAccentColor,
        uStarHeat: this.uStarHeat,
        uSlopeBias: this.uSlopeBias,
        uFilamentWave: { value: 0.12 },
        uFluxGlow: this.uFluxGlow,
        uRailSpark: { value: 0.1 },
        uHandoverRange: this.uHandoverRange,
      },
      transparent: true,
      depthTest: true,
      depthWrite: true,
      side: THREE.DoubleSide,
    });

    // G2b — Spaced Edge Brackets & Volumetric Chamfered Track Collar Rings.
    this.hwMat = new THREE.ShaderMaterial({
      vertexShader: HARDWARE_VERT,
      fragmentShader: HARDWARE_FRAG,
      uniforms: {
        tNoise: uNoise,
        uSalt: this.uSalt,
        uCamPos: this.uCamPos,
        uStarDir: this.uStarDirWorld,
        uStarColor: this.uStarColor,
        uAccentColor: this.uAccentColor,
        uStarHeat: this.uStarHeat,
        uSlopeBias: this.uSlopeBias,
        uFluxGlow: this.uFluxGlow,
        uNearOnlyFade: this.uNearOnlyFade,
      },
      depthTest: true,
      depthWrite: true,
    });

    this.bracketGeo = buildBracketGeometry();
    this.bracketMetaAttr = new THREE.InstancedBufferAttribute(this.bracketMetaArr, 2);
    this.bracketGeo.setAttribute('aHwMeta', this.bracketMetaAttr);
    this.bracketMesh = new THREE.InstancedMesh(this.bracketGeo, this.hwMat, BRACKET_CAPACITY);
    this.bracketMesh.count = 0;
    this.bracketMesh.visible = false;
    this.bracketMesh.frustumCulled = false;
    this.bracketMesh.renderOrder = 3;
    this.scene.add(this.bracketMesh);

    this.collarGeo = buildCollarHoopGeometry();
    this.collarMetaAttr = new THREE.InstancedBufferAttribute(this.collarMetaArr, 2);
    this.collarGeo.setAttribute('aHwMeta', this.collarMetaAttr);
    this.collarMesh = new THREE.InstancedMesh(this.collarGeo, this.hwMat, COLLAR_CAPACITY);
    this.collarMesh.count = 0;
    this.collarMesh.visible = false;
    this.collarMesh.frustumCulled = false;
    this.collarMesh.renderOrder = 3;
    this.scene.add(this.collarMesh);

    // G3 — Spaced Heavy 48-Segment Volumetric Mega-Ring Portals.
    this.ringGeo = buildMegaRingGeometry();
    this.ringMetaAttr = new THREE.InstancedBufferAttribute(this.ringMetaArr, 2);
    this.ringGeo.setAttribute('aRingMeta', this.ringMetaAttr);
    this.ringMat = new THREE.ShaderMaterial({
      vertexShader: RING_VERT,
      fragmentShader: RING_FRAG,
      uniforms: {
        tNoise: uNoise,
        uTime: this.uTime,
        uSalt: this.uSalt,
        uCamPos: this.uCamPos,
        uStarDir: this.uStarDirWorld,
        uStarColor: this.uStarColor,
        uAccentColor: this.uAccentColor,
        uStarHeat: this.uStarHeat,
        uSlopeBias: this.uSlopeBias,
        uFluxGlow: this.uFluxGlow,
        uRingAccent: { value: 0.1 },
        uHandoverRange: this.uHandoverRange,
        uIntroReveal: this.uIntroReveal,
      },
      depthTest: true,
      depthWrite: true,
    });
    this.ringMesh = new THREE.InstancedMesh(this.ringGeo, this.ringMat, RING_CAPACITY);
    this.ringMesh.count = 0;
    this.ringMesh.visible = false;
    this.ringMesh.frustumCulled = false;
    this.ringMesh.renderOrder = 2;
    this.scene.add(this.ringMesh);

    // G3b — Floating Beat-Synchronized Glossy Dark Obsidian Tori.
    this.torusGeo = buildObsidianTorusGeometry();
    this.torusMetaAttr = new THREE.InstancedBufferAttribute(this.torusMetaArr, 2);
    this.torusGeo.setAttribute('aTorusMeta', this.torusMetaAttr);
    this.torusMat = new THREE.ShaderMaterial({
      vertexShader: TORUS_VERT,
      fragmentShader: TORUS_FRAG,
      uniforms: {
        uTime: this.uTime,
        uCamPos: this.uCamPos,
        uStarDir: this.uStarDirWorld,
        uStarColor: this.uStarColor,
        uAccentColor: this.uAccentColor,
        uNearOnlyFade: this.uNearOnlyFade,
        uRingBeatPulse: { value: 0 },
        uRingBeatAge: { value: 0 },
        uIntroReveal: this.uIntroReveal,
      },
      depthTest: true,
      depthWrite: true,
    });
    this.torusMesh = new THREE.InstancedMesh(this.torusGeo, this.torusMat, TORUS_CAPACITY);
    this.torusMesh.count = 0;
    this.torusMesh.visible = false;
    this.torusMesh.frustumCulled = false;
    this.torusMesh.renderOrder = 2;
    this.scene.add(this.torusMesh);

    // G3c — Towering Vertical Dark Megastructure Conduits & Spires.
    this.spireGeo = buildSpireGeometry();
    this.spireMetaAttr = new THREE.InstancedBufferAttribute(this.spireMetaArr, 2);
    this.spireGeo.setAttribute('aSpireMeta', this.spireMetaAttr);
    this.spireMat = new THREE.ShaderMaterial({
      vertexShader: SPIRE_VERT,
      fragmentShader: SPIRE_FRAG,
      uniforms: {
        uCamPos: this.uCamPos,
        uStarDir: this.uStarDirWorld,
        uStarColor: this.uStarColor,
        uStarRadiusRad: this.uStarRadiusRad,
        uHandoverRange: this.uHandoverRange,
        uIntroReveal: this.uIntroReveal,
      },
      transparent: true,
      blending: THREE.NormalBlending,
      depthTest: true,
      depthWrite: true,
    });
    this.spireMesh = new THREE.InstancedMesh(this.spireGeo, this.spireMat, SPIRE_CAPACITY);
    this.spireMesh.count = 0;
    this.spireMesh.visible = false;
    this.spireMesh.frustumCulled = false;
    this.spireMesh.renderOrder = 1;
    this.scene.add(this.spireMesh);

    // G8b — 1/2-Res 3D Volumetric Raymarched Close Nebula Clouds (BackSide bounding box [-1,1]^3 in nebulaScene).
    this.pillarGeo = new THREE.BoxGeometry(2, 2, 2);
    this.pillarMetaAttr = new THREE.InstancedBufferAttribute(this.pillarMetaArr, 4);
    this.pillarGeo.setAttribute('aPillarMeta', this.pillarMetaAttr);
    this.pillarMat = new THREE.ShaderMaterial({
      vertexShader: CANYON_PILLAR_VERT,
      fragmentShader: CANYON_PILLAR_FRAG,
      uniforms: {
        tNoise: uNoise,
        tDepth: { value: null },
        uTime: this.uTime,
        uCamPos: this.uCamPos,
        uCamFwd: { value: new THREE.Vector3(0, 0, -1) },
        uCamNear: { value: 0.5 },
        uCamFar: { value: 2800 },
        uInvRes: { value: new THREE.Vector2(1 / 640, 1 / 360) },
        uSceneTexel: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
        uStarDir: this.uStarDirWorld,
        uStarColor: this.uStarColor,
        uStarHeat: this.uStarHeat,
        uFadeRange: this.uFadeRange,
        uIntroReveal: this.uIntroReveal,
      },
      ...VOLUMETRIC_NEBULA_BLEND,
      side: THREE.BackSide,
      depthTest: false,
      depthWrite: false,
    });
    this.pillarMesh = new THREE.InstancedMesh(this.pillarGeo, this.pillarMat, PILLAR_CAPACITY);
    this.pillarMesh.count = 0;
    this.pillarMesh.visible = false;
    this.pillarMesh.frustumCulled = false;
    this.nebulaScene.add(this.pillarMesh);

    // G4a — Backlit Craggy Rocky Asteroid Silhouettes + Lava/Ice Procedural Materials.
    this.astGeo = buildCraggyAsteroidGeometry();
    this.astSpinAttr = new THREE.InstancedBufferAttribute(this.astSpinArr, 4);
    this.astMetaAttr = new THREE.InstancedBufferAttribute(this.astMetaArr, 4);
    this.astGeo.setAttribute('aSpin', this.astSpinAttr);
    this.astGeo.setAttribute('aAstMeta', this.astMetaAttr);
    this.astMat = new THREE.ShaderMaterial({
      vertexShader: ASTEROID_VERT,
      fragmentShader: ASTEROID_FRAG,
      uniforms: {
        tNoise: uNoise,
        uTime: this.uTime,
        uCamPos: this.uCamPos,
        uStarDir: this.uStarDirWorld,
        uStarColor: this.uStarColor,
        uStarHeat: this.uStarHeat,
        uRimBoost: { value: 0 },
        uHandoverRange: this.uAstHandoverRange,
        uNearOnlyFade: this.uAstNearFade,
        uFarMinDiam: { value: FAR_ASTEROID_MIN_DIAMETER },
        uIntroReveal: this.uIntroReveal,
      },
      depthTest: true,
      depthWrite: true,
    });
    this.astMesh = new THREE.InstancedMesh(this.astGeo, this.astMat, ASTEROID_CAPACITY);
    this.astMesh.count = 0;
    this.astMesh.visible = false;
    this.astMesh.frustumCulled = false;
    this.astMesh.renderOrder = 1;
    this.scene.add(this.astMesh);

    // G4b — Contrasting Sparkling Faceted Quartz/Ice Shards.
    this.crysGeo = buildCrystalShardGeometry();
    this.crysSpinAttr = new THREE.InstancedBufferAttribute(this.crysSpinArr, 4);
    this.crysGeo.setAttribute('aSpin', this.crysSpinAttr);
    this.crysMat = new THREE.ShaderMaterial({
      vertexShader: ASTEROID_VERT,
      fragmentShader: CRYSTAL_FRAG,
      uniforms: {
        uTime: this.uTime,
        uCamPos: this.uCamPos,
        uStarDir: this.uStarDirWorld,
        uStarColor: this.uStarColor,
        uAccentColor: this.uAccentColor,
        uStarHeat: this.uStarHeat,
        uRimBoost: { value: 0 },
        uNearOnlyFade: this.uNearOnlyFade,
        uFarMinDiam: { value: 0 },
        uIntroReveal: this.uIntroReveal,
      },
      depthTest: true,
      depthWrite: true,
    });
    this.crysMesh = new THREE.InstancedMesh(this.crysGeo, this.crysMat, CRYSTAL_CAPACITY);
    this.crysMesh.count = 0;
    this.crysMesh.visible = false;
    this.crysMesh.frustumCulled = false;
    this.crysMesh.renderOrder = 1;
    this.scene.add(this.crysMesh);

    // Far-Field LOD Materials & Instanced Pools (660..2100 m).
    this.farRibbonMat = new THREE.ShaderMaterial({
      vertexShader: FAR_RIBBON_VERT,
      fragmentShader: FAR_RIBBON_FRAG,
      uniforms: {
        tNebulaCube: { value: this.nebulaCubeTarget.texture },
        uTime: this.uTime,
        uStarHeat: this.uStarHeat,
        uSlopeBias: this.uSlopeBias,
        uCamPos: this.uCamPos,
        uStarDir: this.uStarDirWorld,
        uStarColor: this.uStarColor,
        uAccentColor: this.uAccentColor,
        uHandoverRange: this.uHandoverRange,
        uFarFadeRange: this.uFarFadeRange,
      },
      transparent: true,
      depthTest: true,
      depthWrite: true,
      side: THREE.DoubleSide,
    });

    this.farRingGeo = buildFarMegaRingGeometry();
    this.farRingMetaAttr = new THREE.InstancedBufferAttribute(this.farRingMetaArr, 2);
    this.farRingGeo.setAttribute('aRingMeta', this.farRingMetaAttr);
    this.farRingMat = new THREE.ShaderMaterial({
      vertexShader: FAR_RING_VERT,
      fragmentShader: FAR_RING_FRAG,
      uniforms: {
        uCamPos: this.uCamPos,
        uStarDir: this.uStarDirWorld,
        uStarColor: this.uStarColor,
        uAccentColor: this.uAccentColor,
        uHandoverRange: this.uHandoverRange,
        uFarFadeRange: this.uFarFadeRange,
        uIntroReveal: this.uIntroReveal,
      },
      transparent: true,
      blending: THREE.NormalBlending,
      depthTest: true,
      depthWrite: false,
    });
    this.farRingMesh = new THREE.InstancedMesh(this.farRingGeo, this.farRingMat, FAR_RING_CAPACITY);
    this.farRingMesh.count = 0;
    this.farRingMesh.visible = false;
    this.farRingMesh.frustumCulled = false;
    this.farRingMesh.renderOrder = 2;
    this.scene.add(this.farRingMesh);

    this.farSpireGeo = buildFarSpireGeometry();
    this.farSpireMetaAttr = new THREE.InstancedBufferAttribute(this.farSpireMetaArr, 2);
    this.farSpireGeo.setAttribute('aSpireMeta', this.farSpireMetaAttr);
    this.farSpireMat = new THREE.ShaderMaterial({
      vertexShader: FAR_SPIRE_VERT,
      fragmentShader: FAR_SPIRE_FRAG,
      uniforms: {
        uCamPos: this.uCamPos,
        uStarDir: this.uStarDirWorld,
        uStarColor: this.uStarColor,
        uStarRadiusRad: this.uStarRadiusRad,
        uHandoverRange: this.uHandoverRange,
        uFarFadeRange: this.uFarFadeRange,
        uIntroReveal: this.uIntroReveal,
      },
      transparent: true,
      blending: THREE.NormalBlending,
      depthTest: true,
      depthWrite: true,
    });
    this.farSpireMesh = new THREE.InstancedMesh(this.farSpireGeo, this.farSpireMat, FAR_SPIRE_CAPACITY);
    this.farSpireMesh.count = 0;
    this.farSpireMesh.visible = false;
    this.farSpireMesh.frustumCulled = false;
    this.farSpireMesh.renderOrder = 1;
    this.scene.add(this.farSpireMesh);

    this.farAstGeo = buildFarAsteroidGeometry();
    this.farAstSpinAttr = new THREE.InstancedBufferAttribute(this.farAstSpinArr, 4);
    this.farAstMetaAttr = new THREE.InstancedBufferAttribute(this.farAstMetaArr, 4);
    this.farAstGeo.setAttribute('aSpin', this.farAstSpinAttr);
    this.farAstGeo.setAttribute('aAstMeta', this.farAstMetaAttr);
    this.farAstMat = new THREE.ShaderMaterial({
      vertexShader: FAR_ASTEROID_VERT,
      fragmentShader: FAR_ASTEROID_FRAG,
      uniforms: {
        uTime: this.uTime,
        uCamPos: this.uCamPos,
        uStarDir: this.uStarDirWorld,
        uStarColor: this.uStarColor,
        uStarHeat: this.uStarHeat,
        uHandoverRange: this.uAstHandoverRange,
        uAstFarRange: this.uAstFarRange,
        uIntroReveal: this.uIntroReveal,
      },
      transparent: true,
      depthTest: true,
      depthWrite: false,
    });
    this.farAstMesh = new THREE.InstancedMesh(this.farAstGeo, this.farAstMat, FAR_ASTEROID_CAPACITY);
    this.farAstMesh.count = 0;
    this.farAstMesh.visible = false;
    this.farAstMesh.frustumCulled = false;
    this.farAstMesh.renderOrder = 4;
    this.scene.add(this.farAstMesh);

    // G6 — Pre-Bloom Dual-Mode 3D Meteor (4 layers directly inside worldScene).
    this.cometCoreGeo = buildCometCoreGeometry();
    this.cometCoreMat = new THREE.ShaderMaterial({
      vertexShader: COMET_CORE_VERT,
      fragmentShader: COMET_CORE_FRAG,
      uniforms: {
        tNoise: uNoise,
        uCamPos: this.uCamPos,
        uStarDir: this.uStarDirWorld,
        uTailDir: { value: new THREE.Vector3(1, 0, 0) },
        uStarHeat: this.uStarHeat,
        uTime: this.uTime,
        uVisibility: { value: 0 },
      },
      depthTest: true,
      depthWrite: true,
    });
    const cometCoreMesh = new THREE.Mesh(this.cometCoreGeo, this.cometCoreMat);
    cometCoreMesh.frustumCulled = false;
    cometCoreMesh.renderOrder = 6;

    this.cometHaloGeo = new THREE.PlaneGeometry(130, 130);
    this.cometHaloMat = new THREE.ShaderMaterial({
      vertexShader: COMET_HALO_VERT,
      fragmentShader: COMET_HALO_FRAG,
      uniforms: {
        uStarHeat: this.uStarHeat,
        uTailGlow: { value: 0 },
        uVisibility: { value: 0 },
      },
      ...ADDITIVE_PRESERVE_ALPHA,
      depthTest: true,
      depthWrite: false,
    });
    this.cometHaloMesh = new THREE.Mesh(this.cometHaloGeo, this.cometHaloMat);
    this.cometHaloMesh.frustumCulled = false;
    this.cometHaloMesh.renderOrder = 7;

    this.cometTailGeo = buildCometTailGeometry();
    this.cometTailMat = new THREE.ShaderMaterial({
      vertexShader: COMET_TAIL_VERT,
      fragmentShader: COMET_TAIL_FRAG,
      uniforms: {
        tNoise: uNoise,
        uCamPos: this.uCamPos,
        uStarHeat: this.uStarHeat,
        uTailGlow: { value: 0 },
        uTime: this.uTime,
        uVisibility: { value: 0 },
      },
      ...ADDITIVE_PRESERVE_ALPHA,
      side: THREE.DoubleSide,
      depthTest: true,
      depthWrite: false,
    });
    this.cometTailMesh = new THREE.Mesh(this.cometTailGeo, this.cometTailMat);
    this.cometTailMesh.frustumCulled = false;
    this.cometTailMesh.renderOrder = 7;

    this.cometDebrisGeo = new THREE.BufferGeometry();
    const debrisPos = new Float32Array(COMET_DEBRIS_COUNT * 3);
    const debrisSeed = new Float32Array(COMET_DEBRIS_COUNT * 2);
    const debrisRng = createRng([71, 89, 103, 131]);
    for (let i = 0; i < COMET_DEBRIS_COUNT; i++) {
      debrisPos[i * 3] = 0;
      debrisPos[i * 3 + 1] = 0;
      debrisPos[i * 3 + 2] = 0;
      debrisSeed[i * 2] = debrisRng();
      debrisSeed[i * 2 + 1] = debrisRng();
    }
    this.cometDebrisGeo.setAttribute('position', new THREE.BufferAttribute(debrisPos, 3));
    this.cometDebrisGeo.setAttribute('aSeed', new THREE.BufferAttribute(debrisSeed, 2));
    this.cometDebrisMat = new THREE.ShaderMaterial({
      vertexShader: COMET_DEBRIS_VERT,
      fragmentShader: COMET_DEBRIS_FRAG,
      uniforms: {
        uTime: this.uTime,
        uProjScale: { value: 500 },
        uStarHeat: this.uStarHeat,
        uVisibility: { value: 0 },
      },
      ...ADDITIVE_PRESERVE_ALPHA,
      depthTest: true,
      depthWrite: false,
    });
    this.cometDebrisPoints = new THREE.Points(this.cometDebrisGeo, this.cometDebrisMat);
    this.cometDebrisPoints.frustumCulled = false;
    this.cometDebrisPoints.renderOrder = 8;

    this.cometGroup.add(cometCoreMesh, this.cometHaloMesh, this.cometTailMesh, this.cometDebrisPoints);
    this.cometGroup.visible = false;
    this.scene.add(this.cometGroup);

    // G7 — Unified World-Space Stardust, Cool Faceted Crystals & Physical Motion-Blur Quads (1 draw call).
    this.dustGeo = new THREE.InstancedBufferGeometry();
    this.dustGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(
        new Float32Array([
          -1, -1, 0,
           1, -1, 0,
           1,  1, 0,
          -1,  1, 0,
        ]),
        3,
      ),
    );
    this.dustGeo.setIndex([0, 1, 2, 0, 2, 3]);
    this.dustGeo.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(new Float32Array(DUST_COUNT * 3), 3));
    this.dustGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(DUST_COUNT * 2), 2));
    this.dustGeo.instanceCount = DUST_COUNT;
    this.populateDust([11, 23, 37, 53]);

    this.dustMat = new THREE.ShaderMaterial({
      vertexShader: DUST_VERT,
      fragmentShader: DUST_FRAG,
      uniforms: {
        uTime: this.uTime,
        uCamPos: this.uCamPos,
        uCamVel: { value: new THREE.Vector3(0, 0, -33.33) },
        uShutterS: { value: 0 },
        uStarDir: this.uStarDirWorld,
        uProjScale: { value: 760 },
        uResolution: { value: new THREE.Vector2(1920, 1080) },
        uStarColor: this.uStarColor,
        uAccentColor: this.uAccentColor,
        uDustSparkle: { value: 0.12 },
        uStarHeat: this.uStarHeat,
      },
      ...ADDITIVE_PRESERVE_ALPHA,
      side: THREE.DoubleSide,
      depthTest: true,
      depthWrite: false,
    });
    this.dustMesh = new THREE.Mesh(this.dustGeo, this.dustMat);
    this.dustMesh.frustumCulled = false;
    this.dustMesh.renderOrder = 10;
    this.scene.add(this.dustMesh);

    // Initialize reusable post-processing frame descriptor (zero per-frame allocations).
    this.postFrame = {
      celestialScene: this.celestialScene,
      celestialCamera: this.celestialCamera,
      nebulaScene: null,
      volumetricMaterials: [this.pillarMat],
      starDir: this.uStarDirCelestial.value,
      starColor: this.uStarColor.value,
      starHeat: 0,
      coronaPulse: 0,
      buildup: 0,
      flareStrength: 0.4,
      solarDimming: 1,
      bhScreen: new THREE.Vector4(0.5, 0.5, 0, 0),
      time: 0,
    };
  }

  private populateDust(worldSeed: Seed): void {
    const rng = createRng(deriveSeed(worldSeed, 'dust-field'));
    const pos = this.dustGeo.getAttribute('aBasePos') as THREE.InstancedBufferAttribute;
    const seeds = this.dustGeo.getAttribute('aSeed') as THREE.InstancedBufferAttribute;
    for (let i = 0; i < DUST_COUNT; i++) {
      pos.setXYZ(i, rng() * 80, rng() * 80, rng() * 80);
      seeds.setXY(i, rng(), rng());
    }
    pos.needsUpdate = true;
    seeds.needsUpdate = true;
  }

  attach(ctx: ScenarioSceneContext): void {
    this.path = ctx.path;
    this.analysis = analyzeSolarLoom(ctx.timeline, ctx.worldSeed);

    // Fixed deep-space living star bearing (never tracks or chases camera).
    const [sx, sy, sz] = starDirectionAt(ctx.worldSeed);
    this.uStarDirCelestial.value.set(sx, sy, sz).normalize();
    this.uStarDirWorld.value.copy(this.uStarDirCelestial.value);
    buildCelestialBasis(
      this.uStarDirCelestial.value,
      this.uStarRight.value,
      this.uStarUp.value,
      this.starMesh.quaternion,
      this.tmpMat4,
      this.tmpVecA,
    );

    // Seed G8 sky dome, baked nebula, and G7 world-space stardust deterministically.
    const skySeed = deriveSeed(ctx.worldSeed, 'sky-dome');
    this.uSalt.value = rand(skySeed, 0);
    const rx = rand(skySeed, 1) * 2 - 1;
    const ry = 0.55 + rand(skySeed, 2) * 0.45;
    const rz = rand(skySeed, 3) * 2 - 1;
    (this.skyMat.uniforms.uRiftAxis!.value as THREE.Vector3).set(rx, ry, rz).normalize();
    this.nebulaBaked = false;

    this.populateDust(ctx.worldSeed);

    // Cache selected macro-events & stationary 3D deep-space galaxy schedule.
    this.galaxySchedule = buildGalaxyScheduleForPath(this.path, this.analysis, ctx.worldSeed);
    this.bhEvent = this.analysis.macroEvents.find((e) => e.kind === 'kerr-black-hole');
    this.cometEvent = this.analysis.macroEvents.find((e) => e.kind === 'ionic-comet');
    this.riftEvent = this.analysis.nebulaRift ?? undefined;

    if (this.bhEvent && this.path && !this.analysis.isSilent) {
      const sd = this.uStarDirCelestial.value;
      this.bhFlyby = computeBlackHoleFlyby(this.path, this.bhEvent, [sd.x, sd.y, sd.z], ctx.worldSeed);
      this.bhMesh.position.set(this.bhFlyby.wx, this.bhFlyby.wy, this.bhFlyby.wz);
    } else {
      this.bhFlyby = null;
    }
  }

  addSegment(index: number, descriptor: unknown, _startDistance: number): void {
    const desc = descriptor as SolarLoomSegment;
    this.removeSegment(index);

    // 1. G2 Always-Continuous Reflective Glass Track mesh from zero-copy interleaved buffer.
    const geo = new THREE.BufferGeometry();
    const interleaved = new THREE.InterleavedBuffer(desc.ribbon.vertices, 8);
    geo.setAttribute('position', new THREE.InterleavedBufferAttribute(interleaved, 3, 0));
    geo.setAttribute('normal', new THREE.InterleavedBufferAttribute(interleaved, 3, 3));
    geo.setAttribute('uv', new THREE.InterleavedBufferAttribute(interleaved, 2, 6));
    geo.setAttribute('aSpineFactor', new THREE.BufferAttribute(desc.ribbon.spineFactor, 1));
    geo.setIndex(new THREE.BufferAttribute(desc.ribbon.indices, 1));
    const mesh = new THREE.Mesh(geo, this.ribbonMat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    this.scene.add(mesh);
    this.ribbons.set(index, { mesh, geometry: geo });

    // 2. G2b Hardware (brackets + collars).
    if (desc.hardware.count > 0) {
      this.hwSegments.set(index, {
        matrices: desc.hardware.matrices,
        extra: desc.hardware.meta,
        count: desc.hardware.count,
      });
      this.rebuildHardwarePools();
    }

    // 3. G3 Spaced Mega-Ring Portals.
    if (desc.megaRings.count > 0) {
      this.ringSegments.set(index, {
        matrices: desc.megaRings.matrices,
        extra: desc.megaRings.meta,
        count: desc.megaRings.count,
      });
      this.rebuildSimplePool(this.ringSegments, this.ringMesh, this.ringMetaArr, this.ringMetaAttr, 2, RING_CAPACITY);
    }

    // 4. G3b Floating Obsidian Tori.
    if (desc.obsidianTori.count > 0) {
      this.torusSegments.set(index, {
        matrices: desc.obsidianTori.matrices,
        extra: desc.obsidianTori.meta,
        count: desc.obsidianTori.count,
      });
      this.rebuildSimplePool(this.torusSegments, this.torusMesh, this.torusMetaArr, this.torusMetaAttr, 2, TORUS_CAPACITY);
    }

    // 5. G3c Vertical Megastructure Spires.
    if (desc.spires.count > 0) {
      this.spireSegments.set(index, {
        matrices: desc.spires.matrices,
        extra: desc.spires.meta,
        count: desc.spires.count,
      });
      this.rebuildSimplePool(this.spireSegments, this.spireMesh, this.spireMetaArr, this.spireMetaAttr, 2, SPIRE_CAPACITY);
    }

    // 6. G8b 3D Nebula Canyon Pillars.
    if (desc.canyonPillars.count > 0) {
      this.pillarSegments.set(index, {
        matrices: desc.canyonPillars.matrices,
        extra: desc.canyonPillars.meta,
        count: desc.canyonPillars.count,
      });
      this.rebuildSimplePool(this.pillarSegments, this.pillarMesh, this.pillarMetaArr, this.pillarMetaAttr, 4, PILLAR_CAPACITY);
    }

    // 7. G4a Backlit Craggy Rocky Asteroids (with aAstMeta).
    if (desc.asteroids.count > 0) {
      this.astSegments.set(index, {
        matrices: desc.asteroids.matrices,
        extra: desc.asteroids.spin,
        extra2: desc.asteroids.meta,
        count: desc.asteroids.count,
      });
      this.rebuildSimplePool(
        this.astSegments,
        this.astMesh,
        this.astSpinArr,
        this.astSpinAttr,
        4,
        ASTEROID_CAPACITY,
        this.currentNearIndex,
        this.astMetaArr,
        this.astMetaAttr,
        4,
      );
    }

    // 8. G4b Contrasting Quartz/Ice Shards.
    if (desc.crystals.count > 0) {
      this.crysSegments.set(index, {
        matrices: desc.crystals.matrices,
        extra: desc.crystals.spin,
        count: desc.crystals.count,
      });
      this.rebuildSimplePool(this.crysSegments, this.crysMesh, this.crysSpinArr, this.crysSpinAttr, 4, CRYSTAL_CAPACITY);
    }
  }

  removeSegment(index: number): void {
    const ribbon = this.ribbons.get(index);
    if (ribbon) {
      this.scene.remove(ribbon.mesh);
      ribbon.geometry.dispose();
      this.ribbons.delete(index);
    }
    if (this.hwSegments.delete(index)) this.rebuildHardwarePools();
    if (this.ringSegments.delete(index)) {
      this.rebuildSimplePool(this.ringSegments, this.ringMesh, this.ringMetaArr, this.ringMetaAttr, 2, RING_CAPACITY);
    }
    if (this.torusSegments.delete(index)) {
      this.rebuildSimplePool(this.torusSegments, this.torusMesh, this.torusMetaArr, this.torusMetaAttr, 2, TORUS_CAPACITY);
    }
    if (this.spireSegments.delete(index)) {
      this.rebuildSimplePool(this.spireSegments, this.spireMesh, this.spireMetaArr, this.spireMetaAttr, 2, SPIRE_CAPACITY);
    }
    if (this.pillarSegments.delete(index)) {
      this.rebuildSimplePool(this.pillarSegments, this.pillarMesh, this.pillarMetaArr, this.pillarMetaAttr, 4, PILLAR_CAPACITY);
    }
    if (this.astSegments.delete(index)) {
      this.rebuildSimplePool(
        this.astSegments,
        this.astMesh,
        this.astSpinArr,
        this.astSpinAttr,
        4,
        ASTEROID_CAPACITY,
        this.currentNearIndex,
        this.astMetaArr,
        this.astMetaAttr,
        4,
      );
    }
    if (this.crysSegments.delete(index)) {
      this.rebuildSimplePool(this.crysSegments, this.crysMesh, this.crysSpinArr, this.crysSpinAttr, 4, CRYSTAL_CAPACITY);
    }
  }

  addFarSegment(index: number, descriptor: unknown, _startDistance: number): void {
    const desc = descriptor as SolarLoomFarSegment;
    this.removeFarSegment(index);

    const geo = new THREE.BufferGeometry();
    const interleaved = new THREE.InterleavedBuffer(desc.ribbon.vertices, 8);
    geo.setAttribute('position', new THREE.InterleavedBufferAttribute(interleaved, 3, 0));
    geo.setAttribute('normal', new THREE.InterleavedBufferAttribute(interleaved, 3, 3));
    geo.setAttribute('uv', new THREE.InterleavedBufferAttribute(interleaved, 2, 6));
    geo.setAttribute('aSpineFactor', new THREE.BufferAttribute(desc.ribbon.spineFactor, 1));
    geo.setIndex(new THREE.BufferAttribute(desc.ribbon.indices, 1));
    const mesh = new THREE.Mesh(geo, this.farRibbonMat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    this.scene.add(mesh);
    this.farRibbons.set(index, { mesh, geometry: geo });

    if (desc.megaRings.count > 0) {
      this.farRingSegments.set(index, {
        matrices: desc.megaRings.matrices,
        extra: desc.megaRings.meta,
        count: desc.megaRings.count,
      });
      this.rebuildSimplePool(
        this.farRingSegments,
        this.farRingMesh,
        this.farRingMetaArr,
        this.farRingMetaAttr,
        2,
        FAR_RING_CAPACITY,
        this.currentFarIndex,
      );
    }

    if (desc.spires.count > 0) {
      this.farSpireSegments.set(index, {
        matrices: desc.spires.matrices,
        extra: desc.spires.meta,
        count: desc.spires.count,
      });
      this.rebuildSimplePool(
        this.farSpireSegments,
        this.farSpireMesh,
        this.farSpireMetaArr,
        this.farSpireMetaAttr,
        2,
        FAR_SPIRE_CAPACITY,
        this.currentFarIndex,
      );
    }

    if (desc.asteroids.count > 0) {
      this.farAstSegments.set(index, {
        matrices: desc.asteroids.matrices,
        extra: desc.asteroids.spin,
        extra2: desc.asteroids.meta,
        count: desc.asteroids.count,
      });
      this.rebuildSimplePool(
        this.farAstSegments,
        this.farAstMesh,
        this.farAstSpinArr,
        this.farAstSpinAttr,
        4,
        FAR_ASTEROID_CAPACITY,
        this.currentFarIndex,
        this.farAstMetaArr,
        this.farAstMetaAttr,
        4,
      );
    }
  }

  removeFarSegment(index: number): void {
    const ribbon = this.farRibbons.get(index);
    if (ribbon) {
      this.scene.remove(ribbon.mesh);
      ribbon.geometry.dispose();
      this.farRibbons.delete(index);
    }
    if (this.farRingSegments.delete(index)) {
      this.rebuildSimplePool(
        this.farRingSegments,
        this.farRingMesh,
        this.farRingMetaArr,
        this.farRingMetaAttr,
        2,
        FAR_RING_CAPACITY,
        this.currentFarIndex,
      );
    }
    if (this.farSpireSegments.delete(index)) {
      this.rebuildSimplePool(
        this.farSpireSegments,
        this.farSpireMesh,
        this.farSpireMetaArr,
        this.farSpireMetaAttr,
        2,
        FAR_SPIRE_CAPACITY,
        this.currentFarIndex,
      );
    }
    if (this.farAstSegments.delete(index)) {
      this.rebuildSimplePool(
        this.farAstSegments,
        this.farAstMesh,
        this.farAstSpinArr,
        this.farAstSpinAttr,
        4,
        FAR_ASTEROID_CAPACITY,
        this.currentFarIndex,
        this.farAstMetaArr,
        this.farAstMetaAttr,
        4,
      );
    }
  }

  private sortKeysNearestFirst(map: Map<number, PoolSegmentData>, anchorIndex: number): number[] {
    const keys = this.scratchKeys;
    keys.length = 0;
    for (const k of map.keys()) keys.push(k);
    keys.sort((a, b) => {
      const aAhead = a >= anchorIndex ? 0 : 1;
      const bAhead = b >= anchorIndex ? 0 : 1;
      if (aAhead !== bAhead) return aAhead - bAhead;
      return Math.abs(a - anchorIndex) - Math.abs(b - anchorIndex);
    });
    return keys;
  }

  private rebuildSimplePool(
    map: Map<number, PoolSegmentData>,
    mesh: THREE.InstancedMesh,
    extraArr: Float32Array,
    extraAttr: THREE.InstancedBufferAttribute,
    extraStride: number,
    capacity: number,
    anchorIndex = this.currentNearIndex,
    extra2Arr?: Float32Array,
    extra2Attr?: THREE.InstancedBufferAttribute,
    extra2Stride = 0,
  ): void {
    const keys = this.sortKeysNearestFirst(map, anchorIndex);
    let cursor = 0;
    for (let ki = 0; ki < keys.length && cursor < capacity; ki++) {
      const seg = map.get(keys[ki]!)!;
      for (let i = 0; i < seg.count && cursor < capacity; i++) {
        this.tmpMat4.fromArray(seg.matrices, i * 16);
        mesh.setMatrixAt(cursor, this.tmpMat4);
        const srcO = i * extraStride;
        const dstO = cursor * extraStride;
        for (let k = 0; k < extraStride; k++) extraArr[dstO + k] = seg.extra[srcO + k]!;
        if (extra2Arr && seg.extra2 && extra2Stride > 0) {
          const src2 = i * extra2Stride;
          const dst2 = cursor * extra2Stride;
          for (let k = 0; k < extra2Stride; k++) extra2Arr[dst2 + k] = seg.extra2[src2 + k]!;
        }
        cursor++;
      }
    }
    mesh.count = cursor;
    mesh.visible = cursor > 0;
    mesh.instanceMatrix.needsUpdate = true;
    extraAttr.needsUpdate = true;
    if (extra2Attr) extra2Attr.needsUpdate = true;
  }

  private rebuildHardwarePools(): void {
    const keys = this.sortKeysNearestFirst(this.hwSegments, this.currentNearIndex);
    let bCursor = 0;
    let cCursor = 0;
    for (let ki = 0; ki < keys.length; ki++) {
      const seg = this.hwSegments.get(keys[ki]!)!;
      for (let i = 0; i < seg.count; i++) {
        const kind = seg.extra[i * 2]!;
        const heat = seg.extra[i * 2 + 1]!;
        this.tmpMat4.fromArray(seg.matrices, i * 16);
        if (kind >= 0.5) {
          if (cCursor < COLLAR_CAPACITY) {
            this.collarMesh.setMatrixAt(cCursor, this.tmpMat4);
            this.collarMetaArr[cCursor * 2] = kind;
            this.collarMetaArr[cCursor * 2 + 1] = heat;
            cCursor++;
          }
        } else if (bCursor < BRACKET_CAPACITY) {
          this.bracketMesh.setMatrixAt(bCursor, this.tmpMat4);
          this.bracketMetaArr[bCursor * 2] = kind;
          this.bracketMetaArr[bCursor * 2 + 1] = heat;
          bCursor++;
        }
      }
    }
    this.bracketMesh.count = bCursor;
    this.bracketMesh.visible = bCursor > 0;
    this.bracketMesh.instanceMatrix.needsUpdate = true;
    this.bracketMetaAttr.needsUpdate = true;

    this.collarMesh.count = cCursor;
    this.collarMesh.visible = cCursor > 0;
    this.collarMesh.instanceMatrix.needsUpdate = true;
    this.collarMetaAttr.needsUpdate = true;
  }

  /** Selects up to GALAXY_POOL_SIZE (16) galaxies visible in actual view direction (zero allocations). */
  private updateGalaxyPool(cameraPosition: THREE.Vector3, viewDir: THREE.Vector3, trackTime: number): void {
    for (let i = 0; i < GALAXY_POOL_SIZE; i++) {
      this.galaxyMeshes[i]!.visible = false;
    }
    const a = this.analysis;
    const schedule = this.galaxySchedule.length > 0 ? this.galaxySchedule : a?.galaxies ?? [];
    if (!a || schedule.length === 0) return;

    const vLen = Math.hypot(viewDir.x, viewDir.y, viewDir.z) || 1;
    const vdx = viewDir.x / vLen;
    const vdy = viewDir.y / vLen;
    const vdz = viewDir.z / vLen;

    const candIdx = this.galaxyCandIndices;
    const candDots = this.galaxyCandDots;
    candIdx.length = 0;
    candDots.length = 0;

    for (let i = 0; i < schedule.length; i++) {
      const st = resolveGalaxyState(schedule[i]!, trackTime, this.path);
      if (!st.visible) continue;
      const dot = st.dirX * vdx + st.dirY * vdy + st.dirZ * vdz;
      if (dot <= -0.35) continue;
      candIdx.push(i);
      candDots.push(dot);
    }

    // Partial selection sort descending by view alignment (at most GALAXY_POOL_SIZE swaps, zero GC).
    const limit = Math.min(GALAXY_POOL_SIZE, candIdx.length);
    for (let p = 0; p < limit; p++) {
      let bestPos = p;
      let bestDot = candDots[p]!;
      for (let q = p + 1; q < candIdx.length; q++) {
        if (candDots[q]! > bestDot) {
          bestDot = candDots[q]!;
          bestPos = q;
        }
      }
      if (bestPos !== p) {
        const tmpI = candIdx[p]!;
        candIdx[p] = candIdx[bestPos]!;
        candIdx[bestPos] = tmpI;
        const tmpD = candDots[p]!;
        candDots[p] = candDots[bestPos]!;
        candDots[bestPos] = tmpD;
      }
    }

    const spinPhase = sampleCurve(a.galaxySpinPhase, a.rate, trackTime);
    const bhAtten = 1.0 - 0.35 * this.bhVisibility;

    for (let p = 0; p < limit; p++) {
      const g = schedule[candIdx[p]!]!;
      const resolved = resolveGalaxyState(g, trackTime, this.path);

      // Compute exact world sightline and dimensionless relative camera origin from live cameraPosition to fixed P_gal.
      this.tmpVecA.set(
        g.worldX - cameraPosition.x,
        g.worldY - cameraPosition.y,
        g.worldZ - cameraPosition.z,
      );
      const distM = Math.max(1e-3, this.tmpVecA.length());
      this.tmpVecA.divideScalar(distM);
      const invPhysR = 1 / Math.max(1e-3, g.physicalRadiusM);

      const mesh = this.galaxyMeshes[p]!;
      const mat = this.galaxyMats[p]!;
      mesh.visible = true;
      mesh.position.copy(cameraPosition).addScaledVector(this.tmpVecA, 1300);
      // Generous proxy quad margin so the 1.15-radius volumetric bounding sphere never clips even at 139° climax FOV.
      const quadDiam = 1300 * Math.tan(Math.min(0.28, resolved.apparentRadiusRad * 1.25)) * 2.55;
      mesh.scale.set(quadDiam, quadDiam, 1);
      buildCelestialBasis(this.tmpVecA, this.tmpVecB, this.tmpVecC, mesh.quaternion, this.tmpMat4, this.tmpVecD);

      (mat.uniforms.uDiskU!.value as THREE.Vector3).set(g.diskUx, g.diskUy, g.diskUz);
      (mat.uniforms.uDiskV!.value as THREE.Vector3).set(g.diskVx, g.diskVy, g.diskVz);
      (mat.uniforms.uDiskN!.value as THREE.Vector3).set(g.diskNx, g.diskNy, g.diskNz);
      (mat.uniforms.uGalCamRel!.value as THREE.Vector3).set(
        (cameraPosition.x - g.worldX) * invPhysR,
        (cameraPosition.y - g.worldY) * invPhysR,
        (cameraPosition.z - g.worldZ) * invPhysR,
      );
      mat.uniforms.uGalRadiusRad!.value = resolved.apparentRadiusRad;
      mat.uniforms.uSpinAngle!.value = spinPhase * g.spinDirection * g.spinScale;
      mat.uniforms.uArmCount!.value = g.armCount;
      mat.uniforms.uPaletteVariant!.value = g.paletteVariant;
      mat.uniforms.uSeedPhase!.value = g.seedPhase;
      mat.uniforms.uVisibility!.value = resolved.visibility;
      mat.uniforms.uBhAtten!.value = bhAtten;
      mat.uniforms.uMorphology!.value = g.morphology;
    }
  }

  update(rawParams: unknown, cameraPosition: THREE.Vector3, trackTime: number): void {
    const p = rawParams as SolarLoomParams;
    this.lastTrackTime = trackTime;
    this.uTime.value = trackTime;
    this.uCamPos.value.copy(cameraPosition);
    this.lastCoronaPulse = p.starCoronaPulse;

    // Sample precomputed stateless whole-track curves purely by trackTime.
    let starHeat = 0;
    let section = 0;
    let valley = 0;
    let buildup = 0;
    let fluxEnv = 0;
    let climaxW = 0;
    let canyonW = 0;
    let slopeBias = 0;

    const a = this.analysis;
    this.uIntroReveal.value = a ? introRevealAt(trackTime, a.introClearS) : 1;
    if (this.path) {
      const camDist = this.path.distanceAt(trackTime);
      this.currentNearIndex = Math.max(0, Math.floor(camDist / 120));
      this.currentFarIndex = Math.max(0, Math.floor(camDist / 360));
    }
    if (a && !a.isSilent) {
      starHeat = sampleCurve(a.starHeat, a.rate, trackTime);
      section = sampleCurve(a.section, a.rate, trackTime);
      valley = sampleCurve(a.valley, a.rate, trackTime);
      buildup = sampleCurve(a.buildup, a.rate, trackTime);
      fluxEnv = sampleCurve(a.fluxEnvelope, a.rate, trackTime);
      climaxW = sampleCurve(a.climaxWeight, a.rate, trackTime);
      canyonW = sampleCurve(a.canyonWeight, a.rate, trackTime);
      const slope = this.path ? this.path.slopeAt(trackTime) : 0;
      slopeBias = Math.max(-0.25, Math.min(0.25, -slope * 1.4));
    }

    // R5: Continuous 3-regime thermal gradient (Cool Blue -> Golden Sun/Emerald -> Crimson Red Giant).
    this.uStarHeat.value = starHeat;
    this.uSlopeBias.value = slopeBias;
    this.uValleyClarity.value = a?.isSilent ? 0.85 : smoothstep(0, 1, valley);
    this.uBuildup.value = buildup;
    this.uFluxGlow.value = 0.10 + 0.90 * sigmoidResponse(fluxEnv, 5.5);
    evalStarColors(Math.max(0, Math.min(1, starHeat + slopeBias * 0.06)), this.uStarColor.value, this.uAccentColor.value);

    // G1 — Unified Analytic Ray-Sphere Living Star + 360° Prominences with ~75% optical FOV compensation (v9).
    this.lastStarHeat = starHeat;
    this.lastValley = valley;
    this.lastClimaxW = climaxW;
    this.lastSection = section;
    this.lastIsSilent = a?.isSilent ?? false;
    const estFovDeg = this.path?.fovAt ? this.path.fovAt(trackTime) : STAR_FOV_REF_DEG;
    this.applyStarScale(estFovDeg);

    this.starMesh.position.copy(cameraPosition).addScaledVector(this.uStarDirCelestial.value, STAR_DISTANCE);
    this.starMat.uniforms.uCoronaPulse!.value = p.starCoronaPulse;
    this.starMat.uniforms.uProminenceWave!.value = p.starProminenceWave * (0.55 + 0.45 * section);

    // Subtle horizontal anamorphic solar flare strongest in calm blue & canyon stretches (Refs 3, 6).
    this.postFrame.flareStrength = a?.isSilent
      ? 0.48
      : Math.max(0.18, 0.58 * (1 - smoothstep(0.28, 0.60, starHeat)) + 0.42 * canyonW);

    // G2 — Continuous Reflective Track live filament & rail accents.
    this.ribbonMat.uniforms.uFilamentWave!.value = p.ribbonFilamentWave * (0.5 + 0.5 * section);
    this.ribbonMat.uniforms.uRailSpark!.value = p.ribbonRailSpark;

    // G3 — Mega-Ring plasma accents & G3b — Beat-synchronized floating off-track ring pulse/vibration.
    this.ringMat.uniforms.uRingAccent!.value = p.ringPlasmaAccent;
    if (a) {
      const fbDrive = 0.60 * section + 0.40 * fluxEnv;
      const ringBeat = evaluateFloatingRingBeat(a.beats, trackTime, fbDrive, a.isSilent);
      this.torusMat.uniforms.uRingBeatPulse!.value = ringBeat.pulse;
      this.torusMat.uniforms.uRingBeatAge!.value = ringBeat.ageS;
    } else {
      this.torusMat.uniforms.uRingBeatPulse!.value = 0;
      this.torusMat.uniforms.uRingBeatAge!.value = 0;
    }

    // G4a/G4b — Backlit Asteroid & Crystal Shard rim contrast.
    this.astMat.uniforms.uRimBoost!.value = p.asteroidRimBoost;
    this.crysMat.uniforms.uRimBoost!.value = p.asteroidRimBoost;

    // G5 — World-Space 3D Fly-By Relativistic Black Hole (worldScene, depth-tested against rings/track).
    if (this.bhEvent && this.bhFlyby && a && !a.isSilent) {
      const vis =
        smoothstep(this.bhEvent.startS, this.bhEvent.startS + 4.5, trackTime) *
        smoothstep(this.bhEvent.endS, this.bhEvent.endS - 4.0, trackTime);
      this.bhVisibility = vis;
      this.bhMesh.visible = vis > 0.01;
      if (this.bhMesh.visible) {
        this.bhMesh.position.set(this.bhFlyby.wx, this.bhFlyby.wy, this.bhFlyby.wz);
        this.bhDir.subVectors(this.bhMesh.position, cameraPosition);
        const dist = Math.max(80, this.bhDir.length());
        this.bhDir.divideScalar(dist);
        this.bhShadowRad = Math.atan2(this.bhFlyby.shadowRadiusM, dist);
        buildCelestialBasis(
          this.bhDir,
          this.bhRight,
          this.bhUp,
          this.bhMesh.quaternion,
          this.tmpMat4,
          this.tmpVecA,
        );
        this.bhMesh.scale.setScalar(this.bhFlyby.outerDiskRadiusM * 2.15);
        this.bhMat.uniforms.uBhShadowRad!.value = this.bhShadowRad;
        this.bhMat.uniforms.uVisibility!.value = vis;
        this.bhMat.uniforms.uDiskEnergy!.value = p.blackHoleDiskEnergy;
      }
    } else {
      this.bhVisibility = 0;
      this.bhMesh.visible = false;
    }

    // G6 — Natural 4-Part 3D Volumetric Ionic Comet (600–950 m clearance, tails away from Star).
    let cometBoost = 0;
    if (this.cometEvent && a && !a.isSilent && this.path?.poseAt) {
      const sd = this.uStarDirWorld.value;
      const state = evaluateCometFlyby(
        this.path,
        this.cometEvent,
        [sd.x, sd.y, sd.z],
        trackTime,
        [cameraPosition.x, cameraPosition.y, cameraPosition.z],
      );
      this.cometGroup.visible = state.visible;
      if (state.visible) {
        cometBoost = state.visibility * 0.45;
        this.cometGroup.position.set(state.wx, state.wy, state.wz);
        this.cometCoreMat.uniforms.uVisibility!.value = state.visibility;
        (this.cometCoreMat.uniforms.uTailDir!.value as THREE.Vector3).set(state.tailDirX, state.tailDirY, state.tailDirZ);
        this.cometHaloMat.uniforms.uVisibility!.value = state.visibility;
        this.cometHaloMat.uniforms.uTailGlow!.value = p.cometTailGlow;
        this.cometTailMat.uniforms.uVisibility!.value = state.visibility;
        this.cometTailMat.uniforms.uTailGlow!.value = p.cometTailGlow;
        this.cometDebrisMat.uniforms.uVisibility!.value = state.visibility;

        // Orient tail shells & spark wake along (right = curveDir x tailDir, up = curveDir, +Z = tailDir).
        this.tmpVecC.set(state.tailDirX, state.tailDirY, state.tailDirZ).normalize();
        this.tmpVecB.set(state.curveDirX, state.curveDirY, state.curveDirZ).normalize();
        this.tmpVecA.crossVectors(this.tmpVecB, this.tmpVecC).normalize();
        this.tmpVecB.crossVectors(this.tmpVecC, this.tmpVecA).normalize();
        this.tmpMat4.makeBasis(this.tmpVecA, this.tmpVecB, this.tmpVecC);
        this.cometTailMesh.quaternion.setFromRotationMatrix(this.tmpMat4);
        this.cometDebrisPoints.quaternion.copy(this.cometTailMesh.quaternion);
      }
    } else {
      this.cometGroup.visible = false;
    }

    // G7 — Unified World-Space Stardust, Cool Faceted Crystals & Physical Motion-Blur Exposure.
    this.dustMat.uniforms.uDustSparkle!.value = Math.min(1.0, p.dustSparkle + cometBoost);
    let speedMs = 60 / 3.6;
    const camVel = this.dustMat.uniforms.uCamVel!.value as THREE.Vector3;
    if (this.path) {
      const dtS = 0.05;
      speedMs = Math.max(0, (this.path.distanceAt(trackTime + dtS) - this.path.distanceAt(trackTime)) / dtS);
      if (this.path.poseAt) {
        const pose = this.path.poseAt(trackTime);
        camVel.set(pose.fx * speedMs, pose.fy * speedMs, pose.fz * speedMs);
      } else {
        camVel.set(0, 0, -speedMs);
      }
    } else {
      camVel.set(0, 0, -speedMs);
    }
    const speedKmh = speedMs * 3.6;
    const shutterRamp = a?.isSilent ? 0 : smoothstep(135, 235, speedKmh);
    const climaxShutter = a?.isSilent ? 0 : climaxW * 0.25 * smoothstep(130, 190, speedKmh);
    this.dustMat.uniforms.uShutterS!.value = Math.min(0.036, (shutterRamp + climaxShutter) * 0.030);

    // G8 — Dense Nebula Rift macro-event boost + bounded ambient breath.
    this.skyMat.uniforms.uRiftBoost!.value = this.riftEvent && a && !a.isSilent ? 0.85 : 0.0;
    this.skyMat.uniforms.uDomeLift!.value = p.domeAmbientLift;

    // G8c — Continuous Persistent 3D Multi-Morphology Spiral Galaxies (path pose fallback for headless update()).
    if (this.path?.poseAt) {
      const pathPose = this.path.poseAt(trackTime);
      this.tmpVecE.set(pathPose.fx, pathPose.fy, pathPose.fz);
    } else {
      this.tmpVecE.set(0, 0, -1);
    }
    this.updateGalaxyPool(cameraPosition, this.tmpVecE, trackTime);
  }

  /** Computes screen-space projection of G5 Black Hole using celestialCamera (zero allocations). */
  private updateBlackHoleScreen(camera: THREE.PerspectiveCamera): void {
    if (!this.bhMesh.visible || this.bhVisibility <= 0.01) {
      this.bhScreen.set(0.5, 0.5, 0, 0);
      return;
    }
    this.tmpVecA.subVectors(this.bhMesh.position, camera.position);
    const dist = this.tmpVecA.length();
    camera.getWorldDirection(this.tmpVecB);
    if (dist < 1 || this.tmpVecA.dot(this.tmpVecB) <= 0) {
      this.bhScreen.set(0.5, 0.5, 0, 0);
      return;
    }
    this.tmpVecC.copy(this.bhMesh.position).project(camera);
    if (Math.abs(this.tmpVecC.x) > 1.35 || Math.abs(this.tmpVecC.y) > 1.35 || this.tmpVecC.z > 1.0) {
      this.bhScreen.set(0.5, 0.5, 0, 0);
      return;
    }
    const uvX = this.tmpVecC.x * 0.5 + 0.5;
    const uvY = this.tmpVecC.y * 0.5 + 0.5;
    const halfFovRad = camera.fov * 0.5 * DEG;
    const apparentR = (Math.tan(this.bhShadowRad) / Math.max(0.1, Math.tan(halfFovRad))) * 0.5;
    const edgeFade =
      (1 - smoothstep(0.85, 1.35, Math.abs(this.tmpVecC.x))) *
      (1 - smoothstep(0.85, 1.35, Math.abs(this.tmpVecC.y)));
    this.bhScreen.set(uvX, uvY, Math.max(0.015, Math.min(0.18, apparentR)), this.bhVisibility * edgeFade);
  }

  /**
   * Synchronizes the roll-attenuated celestialCamera (periodic ±15° sway during 360° corkscrews)
   * and rotates uStarDirWorld by the exact inverse roll delta so world specular reflections, shadows,
   * and god-rays align sub-pixel with the rendered Sun and Black Hole (zero per-frame allocations).
   */
  private syncCelestialCamera(camera: THREE.PerspectiveCamera): void {
    this.celestialCamera.position.copy(camera.position);
    this.celestialCamera.quaternion.copy(camera.quaternion);
    this.celestialCamera.fov = camera.fov;
    this.celestialCamera.aspect = camera.aspect;
    this.celestialCamera.near = camera.near;
    this.celestialCamera.far = camera.far;
    this.celestialCamera.projectionMatrix.copy(camera.projectionMatrix);
    this.celestialCamera.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    this.uStarDirWorld.value.copy(this.uStarDirCelestial.value);
    this.celestialCamera.updateMatrixWorld();

    // Keep celestial quad positions anchored on cameraPosition even on frame-0 prepare() before update().
    this.starMesh.position.copy(camera.position).addScaledVector(this.uStarDirCelestial.value, STAR_DISTANCE);
  }

  /** Performs a one-time GPU cubemap bake of the fixed-structure astronomical nebula. */
  private ensureNebulaBaked(renderer: THREE.WebGLRenderer): void {
    if (this.nebulaBaked) return;
    this.nebulaBaked = true;
    const bakeScene = new THREE.Scene();
    const bakeGeo = new THREE.SphereGeometry(5, 24, 16);
    const bakeMat = new THREE.ShaderMaterial({
      vertexShader: NEBULA_BAKE_VERT,
      fragmentShader: NEBULA_BAKE_FRAG,
      uniforms: {
        tNoise: { value: this.noiseTex },
        uSalt: this.uSalt,
        uStarDir: this.uStarDirCelestial,
        uRiftAxis: this.skyMat.uniforms.uRiftAxis!,
      },
      side: THREE.BackSide,
      depthTest: false,
      depthWrite: false,
    });
    const bakeMesh = new THREE.Mesh(bakeGeo, bakeMat);
    bakeMesh.frustumCulled = false;
    bakeScene.add(bakeMesh);
    const cubeCamera = new THREE.CubeCamera(0.1, 10, this.nebulaCubeTarget);
    cubeCamera.update(renderer, bakeScene);
    bakeScene.remove(bakeMesh);
    bakeGeo.dispose();
    bakeMat.dispose();
  }

  /** Applies FOV-compensated angular radius and unclipped proxy quad scale for the Living Star (zero allocations). */
  private applyStarScale(fovDeg: number): void {
    const starRadiusRad = computeFovCompensatedStarRadiusRad(
      this.lastStarHeat,
      this.lastValley,
      this.lastClimaxW,
      this.lastSection,
      fovDeg,
      this.lastIsSilent,
    );
    const starQuadHalf =
      STAR_DISTANCE * Math.tan(Math.min(STAR_QUAD_MAX_HALF_ANGLE_DEG * DEG, starRadiusRad * 2.34));
    this.starMesh.scale.setScalar(starQuadHalf * 2.0);
    this.uStarRadiusRad.value = starRadiusRad;
  }

  /** Aligns celestial camera and renders via SolarPost HDR pipeline. */
  render(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera): void {
    this.ensureNebulaBaked(renderer);
    this.applyStarScale(camera.fov);
    renderer.getDrawingBufferSize(this.tmpSize);
    const halfFovRad = camera.fov * 0.5 * DEG;
    const projScale = (0.5 * this.tmpSize.y) / Math.max(0.1, Math.tan(halfFovRad));
    this.dustMat.uniforms.uProjScale!.value = projScale;
    (this.dustMat.uniforms.uResolution!.value as THREE.Vector2).set(
      Math.max(1, this.tmpSize.x),
      Math.max(1, this.tmpSize.y),
    );
    this.cometDebrisMat.uniforms.uProjScale!.value = projScale;

    this.syncCelestialCamera(camera);
    // Live actual-view pool selection including +/-65 deg free-look, ultrawide aspect, and curved turns.
    camera.getWorldDirection(this.tmpVecE);
    this.updateGalaxyPool(camera.position, this.tmpVecE, this.lastTrackTime);

    if (!this.post) {
      renderer.render(this.celestialScene, this.celestialCamera);
      const prevAutoClear = renderer.autoClear;
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(this.scene, camera);
      renderer.autoClear = prevAutoClear;
      return;
    }
    this.updateBlackHoleScreen(camera);
    let bhFrontPresence = 0;
    if (this.bhMesh.visible && this.bhVisibility > 0.01) {
      this.tmpVecA.subVectors(this.bhMesh.position, camera.position);
      const dist = Math.max(1, this.tmpVecA.length());
      this.tmpVecA.divideScalar(dist);
      camera.getWorldDirection(this.tmpVecB);
      const fwdDot = this.tmpVecA.dot(this.tmpVecB);
      bhFrontPresence = this.bhVisibility * smoothstep(0.15, 0.75, fwdDot) * smoothstep(1300, 620, dist);
    }
    this.postFrame.solarDimming = 1.0 - 0.30 * bhFrontPresence;

    if (this.cometGroup.visible) {
      this.cometHaloMesh.quaternion.copy(camera.quaternion);
    }

    this.volumetricMaterialsList.length = 0;
    if (this.pillarMesh.visible) this.volumetricMaterialsList.push(this.pillarMat);
    this.postFrame.volumetricMaterials = this.volumetricMaterialsList;
    this.postFrame.nebulaScene = this.volumetricMaterialsList.length > 0 ? this.nebulaScene : null;
    this.postFrame.starHeat = this.uStarHeat.value;
    this.postFrame.coronaPulse = this.lastCoronaPulse;
    this.postFrame.buildup = this.uBuildup.value;
    this.postFrame.bhScreen.copy(this.bhScreen);
    this.postFrame.time = this.uTime.value;
    this.post.render(renderer, this.scene, camera, this.postFrame);
  }

  dispose(): void {
    for (const entry of this.ribbons.values()) {
      this.scene.remove(entry.mesh);
      entry.geometry.dispose();
    }
    this.ribbons.clear();
    for (const entry of this.farRibbons.values()) {
      this.scene.remove(entry.mesh);
      entry.geometry.dispose();
    }
    this.farRibbons.clear();
    this.hwSegments.clear();
    this.ringSegments.clear();
    this.torusSegments.clear();
    this.spireSegments.clear();
    this.pillarSegments.clear();
    this.astSegments.clear();
    this.crysSegments.clear();
    this.farRingSegments.clear();
    this.farSpireSegments.clear();
    this.farAstSegments.clear();

    this.noiseTex.dispose();
    this.skyGeo.dispose();
    this.skyMat.dispose();
    this.nebulaCubeTarget.dispose();
    this.galaxyGeo.dispose();
    for (const mat of this.galaxyMats) mat.dispose();
    this.starGeo.dispose();
    this.starMat.dispose();
    this.bhGeo.dispose();
    this.bhMat.dispose();
    this.ribbonMat.dispose();
    this.farRibbonMat.dispose();
    this.bracketGeo.dispose();
    this.collarGeo.dispose();
    this.hwMat.dispose();
    this.bracketMesh.dispose();
    this.collarMesh.dispose();
    this.ringGeo.dispose();
    this.ringMat.dispose();
    this.ringMesh.dispose();
    this.farRingGeo.dispose();
    this.farRingMat.dispose();
    this.farRingMesh.dispose();
    this.torusGeo.dispose();
    this.torusMat.dispose();
    this.torusMesh.dispose();
    this.spireGeo.dispose();
    this.spireMat.dispose();
    this.spireMesh.dispose();
    this.farSpireGeo.dispose();
    this.farSpireMat.dispose();
    this.farSpireMesh.dispose();
    this.pillarGeo.dispose();
    this.pillarMat.dispose();
    this.pillarMesh.dispose();
    this.astGeo.dispose();
    this.astMat.dispose();
    this.astMesh.dispose();
    this.farAstGeo.dispose();
    this.farAstMat.dispose();
    this.farAstMesh.dispose();
    this.crysGeo.dispose();
    this.crysMat.dispose();
    this.crysMesh.dispose();
    this.cometCoreGeo.dispose();
    this.cometCoreMat.dispose();
    this.cometHaloGeo.dispose();
    this.cometHaloMat.dispose();
    this.cometTailGeo.dispose();
    this.cometTailMat.dispose();
    this.cometDebrisGeo.dispose();
    this.cometDebrisMat.dispose();
    this.dustGeo.dispose();
    this.dustMat.dispose();
    this.post?.dispose();
  }
}
