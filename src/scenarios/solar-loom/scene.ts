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
  computeBlackHoleFlyby,
  evaluateCometFlyby,
  sampleCurve,
  type BlackHoleFlybySpec,
  type MacroEventPlacement,
  type SolarLoomAnalysis,
} from './analysis.ts';
import { starDirectionAt } from './path.ts';
import { buildCosmicNoiseVolume, NOISE_VOLUME_SIZE } from './noiseVolume.ts';
import { COLLAR_INNER_RADIUS, MEGA_RING_INNER_RADIUS, type SolarLoomSegment } from './geometry.ts';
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
  COMET_VOL_FRAG,
  COMET_VOL_VERT,
  CRYSTAL_FRAG,
  DUST_FRAG,
  DUST_VERT,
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
  STREAK_FRAG,
  STREAK_VERT,
  TORUS_FRAG,
  TORUS_VERT,
} from './shaders.ts';
import { SolarPost } from './post.ts';

const BRACKET_CAPACITY = 160;
const COLLAR_CAPACITY = 128;
const RING_CAPACITY = 64;
const TORUS_CAPACITY = 48;
const SPIRE_CAPACITY = 48;
const PILLAR_CAPACITY = 64;
const ASTEROID_CAPACITY = 256;
const CRYSTAL_CAPACITY = 224;
const DUST_COUNT = 2048;
const COMET_DEBRIS_COUNT = 128;
const GALAXY_POOL_SIZE = 3;
const STREAK_COUNT = 200;

const STAR_DISTANCE = 1000;
const FADE_NEAR = 560;
const FADE_FAR = 820;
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

/** Evaluates continuous Cool Blue -> Golden Sun -> Vivid Crimson Red Giant linear RGB on CPU. */
function evalStarColors(heat: number, outCore: THREE.Color, outAccent: THREE.Color): void {
  const t1 = smoothstep(0.18, 0.48, heat);
  const t2 = smoothstep(0.62, 0.88, heat);
  // Starlight: Sky-Blue (0.55, 0.86, 1.0) -> Golden Sun (1.0, 0.76, 0.24) -> Crimson Orange (1.0, 0.22, 0.08)
  const cr1 = 0.55 + (1.0 - 0.55) * t1;
  const cg1 = 0.86 + (0.76 - 0.86) * t1;
  const cb1 = 1.0 + (0.24 - 1.0) * t1;
  outCore.setRGB(
    cr1 + (1.0 - cr1) * t2,
    cg1 + (0.22 - cg1) * t2,
    cb1 + (0.08 - cb1) * t2,
  );
  // Track/Ring Accent: Electric Cyan (0.12, 0.90, 1.0) -> Molten Gold (1.0, 0.66, 0.10) -> Fiery Scarlet (1.0, 0.24, 0.06)
  const ar1 = 0.12 + (1.0 - 0.12) * t1;
  const ag1 = 0.90 + (0.66 - 0.90) * t1;
  const ab1 = 1.0 + (0.10 - 1.0) * t1;
  outAccent.setRGB(
    ar1 + (1.0 - ar1) * t2,
    ag1 + (0.24 - ag1) * t2,
    ab1 + (0.06 - ab1) * t2,
  );
}

/**
 * Builds heavy 48-segment chamfered monumental Mega-Ring geometry (innerR = 10.5 m, outerR = 14.0 m, depth = 4.0 m).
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
  // 1. Heavy stepped beveled titanium shell (10.95..14.00 m radius, 4.0 m axial depth, -Z -> outer -> +Z).
  pushLathe(
    48,
    [
      [ir + 0.45, -1.65, -0.707, -0.707],
      [ir + 0.95, -2.00, -0.28, -0.96],
      [ir + 2.95, -2.00, 0.25, -0.97],
      [ir + 3.50, -1.40, 0.94, -0.34],
      [ir + 3.50, 1.40, 0.94, 0.34],
      [ir + 2.95, 2.00, 0.25, 0.97],
      [ir + 0.95, 2.00, -0.28, 0.96],
      [ir + 0.45, 1.65, -0.707, 0.707],
    ],
    0.0,
  );

  // 2. Front inner HDR neon chamfer strip (+Z -> inward, dz < 0 -> front-facing inward + forward!).
  pushLathe(
    48,
    [
      [ir + 0.45, 1.65, -0.64, 0.77],
      [ir + 0.12, 1.34, -0.74, 0.67],
      [ir, 1.20, -1.0, 0.0],
    ],
    1.0,
  );

  // 3. Wide polished curved metallic inner barrel (+1.20 -> -1.20, dz < 0 -> normal strictly -rHat inward!).
  pushLathe(
    48,
    [
      [ir, 1.20, -1.0, 0.0],
      [ir, 0.45, -1.0, 0.0],
      [ir, -0.45, -1.0, 0.0],
      [ir, -1.20, -1.0, 0.0],
    ],
    0.5,
  );

  // 4. Rear inner HDR neon chamfer strip (-1.20 -> -1.65, dz < 0 -> front-facing inward + backward!).
  pushLathe(
    48,
    [
      [ir, -1.20, -1.0, 0.0],
      [ir + 0.12, -1.34, -0.74, -0.67],
      [ir + 0.45, -1.65, -0.64, -0.77],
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

/** Builds paired curved outer track edge brackets sitting strictly outside |x| >= 4.05 m. */
function buildBracketGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const masks: number[] = [];
  const indices: number[] = [];

  const pushBox = (sx: number, sy: number, sz: number, tx: number, ty: number, tz: number, rotZ: number): void => {
    const box = new THREE.BoxGeometry(sx, sy, sz);
    const p = box.getAttribute('position') as THREE.BufferAttribute;
    const n = box.getAttribute('normal') as THREE.BufferAttribute;
    const idx = box.getIndex()!;
    const base = positions.length / 3;
    const cz = Math.cos(rotZ);
    const szr = Math.sin(rotZ);
    for (let i = 0; i < p.count; i++) {
      const lx = p.getX(i);
      const ly = p.getY(i);
      const lz = p.getZ(i);
      positions.push(lx * cz - ly * szr + tx, lx * szr + ly * cz + ty, lz + tz);
      const nx = n.getX(i);
      const ny = n.getY(i);
      normals.push(nx * cz - ny * szr, nx * szr + ny * cz, n.getZ(i));
      masks.push(0.0);
    }
    for (let i = 0; i < idx.count; i++) indices.push(base + idx.getX(i));
    box.dispose();
  };

  for (const side of [-1, 1]) {
    // Sleek angled side fin/rib clamping the outer guardrail bevel.
    pushBox(0.55, 0.24, 0.42, side * 4.30, 0.16, 0, side * 0.32);
    pushBox(0.28, 0.92, 0.34, side * 4.58, 0.56, 0, side * -0.28);
    pushBox(0.42, 0.18, 0.30, side * 4.46, 0.98, 0, side * -0.62);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('aChannelMask', new THREE.Float32BufferAttribute(masks, 1));
  geo.setIndex(indices);
  return geo;
}

/**
 * Builds volumetric 40-segment chamfered track collar ring centered on eye at innerR = 6.5 m (>= 6.0 m clearance).
 * Replaces thin 0.18 m torus wire with a 0.78 m radial x 1.24 m axial beveled 3D ring featuring a sunlit inner
 * metallic barrel (aChannelMask = 0.5) and crisp central HDR neon strip (aChannelMask = 1.0).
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
  // 1. Beveled dark metallic outer shell (6.68..7.28 m radius, 1.24 m axial depth, -Z -> outer -> +Z).
  pushLathe(
    40,
    [
      [ir + 0.18, -0.46, -0.707, -0.707],
      [ir + 0.34, -0.62, -0.25, -0.97],
      [ir + 0.62, -0.62, 0.25, -0.97],
      [ir + 0.78, -0.42, 0.94, -0.34],
      [ir + 0.78, 0.42, 0.94, 0.34],
      [ir + 0.62, 0.62, 0.25, 0.97],
      [ir + 0.34, 0.62, -0.25, 0.97],
      [ir + 0.18, 0.46, -0.707, 0.707],
    ],
    0.0,
  );

  // 2. Front sunlit inner chamfer & metallic barrel (+0.46 -> +0.14, dz < 0 -> front-facing inward!).
  pushLathe(
    40,
    [
      [ir + 0.18, 0.46, -0.707, 0.707],
      [ir, 0.34, -1.0, 0.0],
      [ir, 0.14, -1.0, 0.0],
    ],
    0.5,
  );

  // 3. Central glowing HDR inner neon band (+0.14 -> -0.14, dz < 0 -> front-facing inward!).
  pushLathe(
    40,
    [
      [ir, 0.14, -1.0, 0.0],
      [ir, -0.14, -1.0, 0.0],
    ],
    1.0,
  );

  // 4. Rear sunlit inner metallic barrel & chamfer (-0.14 -> -0.46, dz < 0 -> front-facing inward!).
  pushLathe(
    40,
    [
      [ir, -0.14, -1.0, 0.0],
      [ir, -0.34, -1.0, 0.0],
      [ir + 0.18, -0.46, -0.707, -0.707],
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

/** Builds smooth glossy thick obsidian torus geometry (Ref 2). */
function buildObsidianTorusGeometry(): THREE.BufferGeometry {
  return new THREE.TorusGeometry(1.0, 0.28, 12, 28);
}

/** Builds monumental vertical dark megastructure conduit column with beveled collar rings (Refs 6, 7). */
function buildSpireGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];

  const pushCyl = (rTop: number, rBot: number, h: number, yCenter: number, segs: number): void => {
    const cyl = new THREE.CylinderGeometry(rTop, rBot, h, segs, 1, false);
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

  // Main shaft height 1.0 (scaled 180..380 m by instance matrix) + 4 raised industrial structural collars.
  pushCyl(0.72, 1.0, 1.0, 0.0, 12);
  pushCyl(1.18, 1.18, 0.055, -0.28, 12);
  pushCyl(1.12, 1.12, 0.055, -0.04, 12);
  pushCyl(1.04, 1.04, 0.050, 0.20, 12);
  pushCyl(0.92, 0.92, 0.045, 0.40, 12);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setIndex(indices);
  return geo;
}

/** Builds irregular craggy volcanic/rocky asteroid geometry strictly bounded inside unit sphere (radius <= 1.0).
 *  Uses smooth indexed IcosahedronGeometry(1.0, 1) (80 tris — 4x lighter!) paired with fragment 3D noise bump. */
function buildCraggyAsteroidGeometry(): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1.0, 1);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // Multi-frequency deterministic craggy ridges + crater indentations strictly inside [0.56, 0.99].
    const n1 = Math.sin(x * 3.7 + y * 2.9 - z * 3.1) * Math.cos(z * 4.1 - x * 2.3);
    const n2 = Math.abs(Math.sin(x * 7.3 - y * 6.1 + z * 5.7));
    const crater = Math.max(0, 0.55 - Math.hypot(x - 0.52, y - 0.44, z - 0.42)) * 0.42;
    const r = Math.max(0.54, Math.min(0.99, 0.78 + 0.16 * n1 + 0.10 * (n2 - 0.5) - crater));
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

/** Builds sculpted craggy rocky-icy comet nucleus geometry (radius ~26 m). */
function buildCometCoreGeometry(): THREE.BufferGeometry {
  const base = new THREE.IcosahedronGeometry(26, 3);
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

interface RibbonEntry {
  mesh: THREE.Mesh;
  geometry: THREE.BufferGeometry;
}

interface PoolSegmentData {
  matrices: Float32Array;
  extra: Float32Array;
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
  private bhEvent: MacroEventPlacement | undefined;
  private cometEvent: MacroEventPlacement | undefined;
  private riftEvent: MacroEventPlacement | undefined;
  private post: SolarPostAdapter | null = null;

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
  private readonly astSegments = new Map<number, PoolSegmentData>();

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

  // G6 Natural 4-Part 3D Volumetric Ionic Comet (Sculpted Core + Debris Points in worldScene; Coma/Tails in nebulaScene)
  private readonly cometGroup = new THREE.Group();
  private readonly cometCoreGeo: THREE.BufferGeometry;
  private readonly cometCoreMat: THREE.ShaderMaterial;
  private readonly cometDebrisGeo: THREE.BufferGeometry;
  private readonly cometDebrisMat: THREE.ShaderMaterial;
  private readonly cometDebrisPoints: THREE.Points;
  private readonly cometVolGeo: THREE.BoxGeometry;
  private readonly cometVolMat: THREE.ShaderMaterial;
  private readonly cometVolMesh: THREE.Mesh;
  private readonly volumetricMaterialsList: THREE.ShaderMaterial[] = [];

  // G7 Foreground Stardust & Faceted Crystal Flecks (Points)
  private readonly dustGeo: THREE.BufferGeometry;
  private readonly dustMat: THREE.ShaderMaterial;
  private readonly dustPoints: THREE.Points;

  // G7b Peripheral Kinetic Climax Speed Streaks (LineSegments)
  private readonly streakGeo: THREE.BufferGeometry;
  private readonly streakMat: THREE.ShaderMaterial;
  private readonly streakLines: THREE.LineSegments;

  // Pre-allocated scratch objects (zero per-frame GC).
  private readonly tmpMat4 = new THREE.Matrix4();
  private readonly tmpVecA = new THREE.Vector3();
  private readonly tmpVecB = new THREE.Vector3();
  private readonly tmpVecC = new THREE.Vector3();
  private readonly tmpSize = new THREE.Vector2();
  private readonly bhScreen = new THREE.Vector4(0.5, 0.5, 0, 0);
  private readonly postFrame: SolarPostFrame;
  private lastCoronaPulse = 0;

  constructor(post?: SolarPostAdapter | null) {
    this.post = post === undefined ? new SolarPost() : post;

    // Upload deterministic 64^3 RGBA periodic 3D noise volume once (1.0 MiB VRAM).
    const noiseBytes = buildCosmicNoiseVolume(NOISE_VOLUME_SIZE);
    this.noiseTex = new THREE.Data3DTexture(noiseBytes, NOISE_VOLUME_SIZE, NOISE_VOLUME_SIZE, NOISE_VOLUME_SIZE);
    this.noiseTex.format = THREE.RGBAFormat;
    this.noiseTex.type = THREE.UnsignedByteType;
    this.noiseTex.minFilter = THREE.LinearFilter;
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

    // G8c — Enlarged Rhythm-Synced Progressing Background Spiral Galaxies (3-quad pool in celestialScene).
    this.galaxyGeo = new THREE.PlaneGeometry(1, 1);
    for (let i = 0; i < GALAXY_POOL_SIZE; i++) {
      const mat = new THREE.ShaderMaterial({
        vertexShader: GALAXY_VERT,
        fragmentShader: GALAXY_FRAG,
        uniforms: {
          tNoise: uNoise,
          uSpinAngle: { value: 0 },
          uTiltAspect: { value: 1.6 },
          uOrientation: { value: 0 },
          uArmCount: { value: 2 },
          uPaletteVariant: { value: 0.3 },
          uSeedPhase: { value: 0 },
          uVisibility: { value: 0 },
          uBhAtten: { value: 1 },
        },
        ...ADDITIVE_PRESERVE_ALPHA,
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
        uStarRadiusRad: { value: 4.2 * DEG },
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

    // G2 — Shared Always-Continuous Reflective Glass Track Material.
    this.ribbonMat = new THREE.ShaderMaterial({
      vertexShader: RIBBON_VERT,
      fragmentShader: RIBBON_FRAG,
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
        uFilamentWave: { value: 0.12 },
        uFluxGlow: this.uFluxGlow,
        uRailSpark: { value: 0.1 },
        uFadeRange: this.uFadeRange,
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
        uFadeRange: this.uFadeRange,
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
        uFadeRange: this.uFadeRange,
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

    // G3b — Floating Glossy Dark Obsidian Tori.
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
        uFadeRange: this.uFadeRange,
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
        uFadeRange: this.uFadeRange,
      },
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
        uCamFar: { value: 2400 },
        uInvRes: { value: new THREE.Vector2(1 / 640, 1 / 360) },
        uSceneTexel: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
        uStarDir: this.uStarDirWorld,
        uStarColor: this.uStarColor,
        uStarHeat: this.uStarHeat,
        uFadeRange: this.uFadeRange,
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

    // G4a — Backlit Craggy Rocky Asteroid Silhouettes.
    this.astGeo = buildCraggyAsteroidGeometry();
    this.astSpinAttr = new THREE.InstancedBufferAttribute(this.astSpinArr, 4);
    this.astGeo.setAttribute('aSpin', this.astSpinAttr);
    this.astMat = new THREE.ShaderMaterial({
      vertexShader: ASTEROID_VERT,
      fragmentShader: ASTEROID_FRAG,
      uniforms: {
        tNoise: uNoise,
        uTime: this.uTime,
        uCamPos: this.uCamPos,
        uStarDir: this.uStarDirWorld,
        uStarColor: this.uStarColor,
        uRimBoost: { value: 0 },
        uFadeRange: this.uFadeRange,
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
        uFadeRange: this.uFadeRange,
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

    // G6 — Natural 4-Part 3D Volumetric Ionic Comet (Nucleus + Debris in worldScene; Raymarched Coma/Tails in nebulaScene).
    this.cometCoreGeo = buildCometCoreGeometry();
    this.cometCoreMat = new THREE.ShaderMaterial({
      vertexShader: COMET_CORE_VERT,
      fragmentShader: COMET_CORE_FRAG,
      uniforms: {
        tNoise: uNoise,
        uCamPos: this.uCamPos,
        uStarDir: this.uStarDirWorld,
        uStarColor: this.uStarColor,
        uAccentColor: this.uAccentColor,
        uVisibility: { value: 0 },
      },
      depthTest: true,
      depthWrite: true,
    });
    const cometCoreMesh = new THREE.Mesh(this.cometCoreGeo, this.cometCoreMat);
    cometCoreMesh.frustumCulled = false;

    this.cometDebrisGeo = new THREE.BufferGeometry();
    const debrisPos = new Float32Array(COMET_DEBRIS_COUNT * 3);
    const debrisSeed = new Float32Array(COMET_DEBRIS_COUNT * 2);
    const debrisRng = createRng([71, 89, 103, 131]);
    for (let i = 0; i < COMET_DEBRIS_COUNT; i++) {
      const th = debrisRng() * Math.PI * 2;
      const r = 34 + Math.pow(debrisRng(), 0.7) * 145;
      const zSpread = (debrisRng() - 0.25) * 260;
      debrisPos[i * 3] = Math.cos(th) * r;
      debrisPos[i * 3 + 1] = Math.sin(th) * r;
      debrisPos[i * 3 + 2] = zSpread;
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
        uVisibility: { value: 0 },
      },
      ...ADDITIVE_PRESERVE_ALPHA,
      depthTest: true,
      depthWrite: false,
    });
    this.cometDebrisPoints = new THREE.Points(this.cometDebrisGeo, this.cometDebrisMat);
    this.cometDebrisPoints.frustumCulled = false;
    this.cometDebrisPoints.renderOrder = 7;

    this.cometGroup.add(cometCoreMesh, this.cometDebrisPoints);
    this.cometGroup.visible = false;
    this.scene.add(this.cometGroup);

    this.cometVolGeo = new THREE.BoxGeometry(2, 2, 2);
    this.cometVolMat = new THREE.ShaderMaterial({
      vertexShader: COMET_VOL_VERT,
      fragmentShader: COMET_VOL_FRAG,
      uniforms: {
        tNoise: uNoise,
        tDepth: { value: null },
        uInvRes: { value: new THREE.Vector2(1, 1) },
        uSceneTexel: { value: new THREE.Vector2(1, 1) },
        uCamNear: { value: 0.5 },
        uCamFar: { value: 2400 },
        uCamPos: this.uCamPos,
        uCamFwd: { value: new THREE.Vector3(0, 0, -1) },
        uCometPos: { value: new THREE.Vector3() },
        uIonDir: { value: new THREE.Vector3(0, 0, 1) },
        uDustCurve: { value: new THREE.Vector3(1, 0, 0) },
        uBoxHalfExtents: { value: new THREE.Vector3(600, 600, 600) },
        uTime: this.uTime,
        uTailGlow: { value: 0 },
        uVisibility: { value: 0 },
      },
      ...VOLUMETRIC_NEBULA_BLEND,
      side: THREE.BackSide,
      depthTest: false,
      depthWrite: false,
    });
    this.cometVolMesh = new THREE.Mesh(this.cometVolGeo, this.cometVolMat);
    this.cometVolMesh.frustumCulled = false;
    this.cometVolMesh.visible = false;
    this.nebulaScene.add(this.cometVolMesh);

    // G7 — Foreground Stardust & Crisp Faceted Crystal Flecks (Points, alpha-preserving additive).
    this.dustGeo = new THREE.BufferGeometry();
    this.dustGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DUST_COUNT * 3), 3));
    this.dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(new Float32Array(DUST_COUNT * 2), 2));
    this.populateDust([11, 23, 37, 53]);

    this.dustMat = new THREE.ShaderMaterial({
      vertexShader: DUST_VERT,
      fragmentShader: DUST_FRAG,
      uniforms: {
        uTime: this.uTime,
        uCamPos: this.uCamPos,
        uProjScale: { value: 760 },
        uStarColor: this.uStarColor,
        uAccentColor: this.uAccentColor,
        uDustSparkle: { value: 0.12 },
        uStarHeat: this.uStarHeat,
      },
      ...ADDITIVE_PRESERVE_ALPHA,
      depthTest: true,
      depthWrite: false,
    });
    this.dustPoints = new THREE.Points(this.dustGeo, this.dustMat);
    this.dustPoints.frustumCulled = false;
    this.dustPoints.renderOrder = 10;
    this.scene.add(this.dustPoints);

    // G7b — Peripheral Kinetic Climax Speed Streaks (LineSegments, 200 radial streaks = 1 draw!).
    this.streakGeo = new THREE.BufferGeometry();
    this.streakGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(STREAK_COUNT * 2 * 3), 3));
    this.streakGeo.setAttribute('aStreakMeta', new THREE.BufferAttribute(new Float32Array(STREAK_COUNT * 2 * 3), 3));
    this.streakGeo.setAttribute('aEnd', new THREE.BufferAttribute(new Float32Array(STREAK_COUNT * 2), 1));
    this.populateStreaks([11, 23, 37, 53]);

    this.streakMat = new THREE.ShaderMaterial({
      vertexShader: STREAK_VERT,
      fragmentShader: STREAK_FRAG,
      uniforms: {
        uTime: this.uTime,
        uWarpIntensity: { value: 0 },
        uCamPos: this.uCamPos,
        uCamRight: { value: new THREE.Vector3(1, 0, 0) },
        uCamUp: { value: new THREE.Vector3(0, 1, 0) },
        uCamFwd: { value: new THREE.Vector3(0, 0, -1) },
        uStarColor: this.uStarColor,
      },
      ...ADDITIVE_PRESERVE_ALPHA,
      depthTest: false,
      depthWrite: false,
    });
    this.streakLines = new THREE.LineSegments(this.streakGeo, this.streakMat);
    this.streakLines.frustumCulled = false;
    this.streakLines.visible = false;
    this.streakLines.renderOrder = 11;
    this.scene.add(this.streakLines);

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
    const pos = this.dustGeo.getAttribute('position') as THREE.BufferAttribute;
    const seeds = this.dustGeo.getAttribute('aSeed') as THREE.BufferAttribute;
    for (let i = 0; i < DUST_COUNT; i++) {
      pos.setXYZ(i, rng() * 80, rng() * 80, rng() * 80);
      seeds.setXY(i, rng(), rng());
    }
    pos.needsUpdate = true;
    seeds.needsUpdate = true;
  }

  private populateStreaks(worldSeed: Seed): void {
    const rng = createRng(deriveSeed(worldSeed, 'warp-streaks'));
    const meta = this.streakGeo.getAttribute('aStreakMeta') as THREE.BufferAttribute;
    const end = this.streakGeo.getAttribute('aEnd') as THREE.BufferAttribute;
    for (let i = 0; i < STREAK_COUNT; i++) {
      const ang = rng() * Math.PI * 2;
      const rad = 11.0 + Math.pow(rng(), 0.7) * 24.0; // peripheral shell strictly outside 6 m core!
      const zPhase = rng();
      const v0 = i * 2;
      const v1 = v0 + 1;
      meta.setXYZ(v0, ang, rad, zPhase);
      meta.setXYZ(v1, ang, rad, zPhase);
      end.setX(v0, 0);
      end.setX(v1, 1);
    }
    meta.needsUpdate = true;
    end.needsUpdate = true;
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

    // Seed G8 sky dome, baked nebula, G7 dust, and G7b climax streaks deterministically.
    const skySeed = deriveSeed(ctx.worldSeed, 'sky-dome');
    this.uSalt.value = rand(skySeed, 0);
    const rx = rand(skySeed, 1) * 2 - 1;
    const ry = 0.55 + rand(skySeed, 2) * 0.45;
    const rz = rand(skySeed, 3) * 2 - 1;
    (this.skyMat.uniforms.uRiftAxis!.value as THREE.Vector3).set(rx, ry, rz).normalize();
    this.nebulaBaked = false;

    this.populateDust(ctx.worldSeed);
    this.populateStreaks(ctx.worldSeed);

    // Cache selected macro-events (0 when silent, 2 otherwise).
    this.bhEvent = this.analysis.macroEvents.find((e) => e.kind === 'kerr-black-hole');
    this.cometEvent = this.analysis.macroEvents.find((e) => e.kind === 'ionic-comet');
    this.riftEvent = this.analysis.macroEvents.find((e) => e.kind === 'nebula-rift');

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

    // 7. G4a Backlit Craggy Rocky Asteroids.
    if (desc.asteroids.count > 0) {
      this.astSegments.set(index, {
        matrices: desc.asteroids.matrices,
        extra: desc.asteroids.spin,
        count: desc.asteroids.count,
      });
      this.rebuildSimplePool(this.astSegments, this.astMesh, this.astSpinArr, this.astSpinAttr, 4, ASTEROID_CAPACITY);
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
      this.rebuildSimplePool(this.astSegments, this.astMesh, this.astSpinArr, this.astSpinAttr, 4, ASTEROID_CAPACITY);
    }
    if (this.crysSegments.delete(index)) {
      this.rebuildSimplePool(this.crysSegments, this.crysMesh, this.crysSpinArr, this.crysSpinAttr, 4, CRYSTAL_CAPACITY);
    }
  }

  private rebuildSimplePool(
    map: Map<number, PoolSegmentData>,
    mesh: THREE.InstancedMesh,
    extraArr: Float32Array,
    extraAttr: THREE.InstancedBufferAttribute,
    extraStride: number,
    capacity: number,
  ): void {
    let cursor = 0;
    for (const seg of map.values()) {
      for (let i = 0; i < seg.count && cursor < capacity; i++) {
        this.tmpMat4.fromArray(seg.matrices, i * 16);
        mesh.setMatrixAt(cursor, this.tmpMat4);
        const srcO = i * extraStride;
        const dstO = cursor * extraStride;
        for (let k = 0; k < extraStride; k++) extraArr[dstO + k] = seg.extra[srcO + k]!;
        cursor++;
      }
    }
    mesh.count = cursor;
    mesh.visible = cursor > 0;
    mesh.instanceMatrix.needsUpdate = true;
    extraAttr.needsUpdate = true;
  }

  private rebuildHardwarePools(): void {
    let bCursor = 0;
    let cCursor = 0;
    for (const seg of this.hwSegments.values()) {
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

  update(rawParams: unknown, cameraPosition: THREE.Vector3, trackTime: number): void {
    const p = rawParams as SolarLoomParams;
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

    // G1 — Unified Analytic Ray-Sphere Living Star + 360° Prominences:
    //   Calm/Blue: 3.8..4.8 deg radius | Golden Cruise: 8.0..10.0 deg | Crimson Climax: 12.5..15.5 deg
    const heatScaleDeg = 4.2 + 5.6 * smoothstep(0.16, 0.52, starHeat) + 4.8 * smoothstep(0.60, 0.92, starHeat);
    const baseRadiusDeg = a?.isSilent
      ? 4.0
      : Math.max(3.6, Math.min(16.0, heatScaleDeg * (1 - 0.16 * valley + 0.14 * climaxW * section)));
    const starRadiusRad = baseRadiusDeg * DEG;
    const starQuadHalf = STAR_DISTANCE * Math.tan(Math.min(68 * DEG, starRadiusRad * 2.34));

    this.starMesh.position.copy(cameraPosition).addScaledVector(this.uStarDirCelestial.value, STAR_DISTANCE);
    this.starMesh.scale.setScalar(starQuadHalf * 2.0);
    this.starMat.uniforms.uStarRadiusRad!.value = starRadiusRad;
    this.starMat.uniforms.uCoronaPulse!.value = p.starCoronaPulse;
    this.starMat.uniforms.uProminenceWave!.value = p.starProminenceWave * (0.55 + 0.45 * section);

    // Subtle horizontal anamorphic solar flare strongest in calm blue & canyon stretches (Refs 3, 6).
    this.postFrame.flareStrength = a?.isSilent
      ? 0.48
      : Math.max(0.18, 0.58 * (1 - smoothstep(0.28, 0.60, starHeat)) + 0.42 * canyonW);

    // G2 — Continuous Reflective Track live filament & rail accents.
    this.ribbonMat.uniforms.uFilamentWave!.value = p.ribbonFilamentWave * (0.5 + 0.5 * section);
    this.ribbonMat.uniforms.uRailSpark!.value = p.ribbonRailSpark;

    // G3 — Mega-Ring plasma accents.
    this.ringMat.uniforms.uRingAccent!.value = p.ringPlasmaAccent;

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
      this.cometVolMesh.visible = state.visible;
      if (state.visible) {
        cometBoost = state.visibility * 0.45;
        this.cometGroup.position.set(state.wx, state.wy, state.wz);
        this.cometCoreMat.uniforms.uVisibility!.value = state.visibility;
        this.cometDebrisMat.uniforms.uVisibility!.value = state.visibility;

        // Compute tight world AABB enclosing nucleus + 950 m ion tail + 240 m curved dust tail.
        const minX = Math.min(state.wx, state.wx + state.ionDirX * 950, state.wx + state.ionDirX * 950 + state.dustCurveX * 240) - 140;
        const maxX = Math.max(state.wx, state.wx + state.ionDirX * 950, state.wx + state.ionDirX * 950 + state.dustCurveX * 240) + 140;
        const minY = Math.min(state.wy, state.wy + state.ionDirY * 950, state.wy + state.ionDirY * 950 + state.dustCurveY * 240) - 140;
        const maxY = Math.max(state.wy, state.wy + state.ionDirY * 950, state.wy + state.ionDirY * 950 + state.dustCurveY * 240) + 140;
        const minZ = Math.min(state.wz, state.wz + state.ionDirZ * 950, state.wz + state.ionDirZ * 950 + state.dustCurveZ * 240) - 140;
        const maxZ = Math.max(state.wz, state.wz + state.ionDirZ * 950, state.wz + state.ionDirZ * 950 + state.dustCurveZ * 240) + 140;
        const cx = 0.5 * (minX + maxX);
        const cy = 0.5 * (minY + maxY);
        const cz = 0.5 * (minZ + maxZ);
        const hx = Math.max(180, 0.5 * (maxX - minX));
        const hy = Math.max(180, 0.5 * (maxY - minY));
        const hz = Math.max(180, 0.5 * (maxZ - minZ));
        this.cometVolMesh.position.set(cx, cy, cz);
        this.cometVolMesh.scale.set(hx, hy, hz);
        (this.cometVolMat.uniforms.uCometPos!.value as THREE.Vector3).set(state.wx, state.wy, state.wz);
        (this.cometVolMat.uniforms.uIonDir!.value as THREE.Vector3).set(state.ionDirX, state.ionDirY, state.ionDirZ);
        (this.cometVolMat.uniforms.uDustCurve!.value as THREE.Vector3).set(state.dustCurveX, state.dustCurveY, state.dustCurveZ);
        (this.cometVolMat.uniforms.uBoxHalfExtents!.value as THREE.Vector3).set(hx, hy, hz);
        this.cometVolMat.uniforms.uTailGlow!.value = p.cometTailGlow;
        this.cometVolMat.uniforms.uVisibility!.value = state.visibility;
      }
    } else {
      this.cometGroup.visible = false;
      this.cometVolMesh.visible = false;
    }

    // G7 — Foreground Stardust & Faceted Crystal Flecks (boosted gently during Comet passage).
    this.dustMat.uniforms.uDustSparkle!.value = Math.min(1.0, p.dustSparkle + cometBoost);

    // G7b — Peripheral Kinetic Climax Speed Streaks (> 170 km/h, Ref 5).
    let speedKmh = 60;
    if (this.path) {
      const dtS = 0.05;
      speedKmh = ((this.path.distanceAt(trackTime + dtS) - this.path.distanceAt(trackTime)) / dtS) * 3.6;
    }
    const warpSpeed = smoothstep(168, 228, speedKmh);
    const warpIntensity = a?.isSilent ? 0 : Math.min(1, Math.max(warpSpeed, climaxW * 0.72 * smoothstep(145, 195, speedKmh)));
    this.streakMat.uniforms.uWarpIntensity!.value = warpIntensity;
    this.streakLines.visible = warpIntensity > 0.015;

    // G8 — Dense Nebula Rift macro-event boost + bounded ambient breath.
    this.skyMat.uniforms.uRiftBoost!.value = this.riftEvent && a && !a.isSilent ? 0.85 : 0.0;
    this.skyMat.uniforms.uDomeLift!.value = p.domeAmbientLift;

    // G8c — Enlarged Rhythm-Synced Progressing Background Spiral Galaxies.
    for (let i = 0; i < GALAXY_POOL_SIZE; i++) {
      this.galaxyMeshes[i]!.visible = false;
    }
    if (a && a.galaxies.length > 0) {
      const spinPhase = sampleCurve(a.galaxySpinPhase, a.rate, trackTime);
      const bhAtten = 1.0 - 0.35 * this.bhVisibility;
      let poolIdx = 0;
      for (let i = 0; i < a.galaxies.length && poolIdx < GALAXY_POOL_SIZE; i++) {
        const g = a.galaxies[i]!;
        if (trackTime < g.startS || trackTime > g.endS) continue;
        const fadeIn = smoothstep(g.startS, g.startS + g.fadeInS, trackTime);
        const fadeOut = smoothstep(g.endS, g.endS - g.fadeOutS, trackTime);
        const vis = fadeIn * fadeOut;
        if (vis <= 0.005) continue;

        const prog = (trackTime - g.startS) / Math.max(1e-3, g.endS - g.startS);
        this.tmpVecA
          .set(
            g.dirX + g.driftX * prog,
            g.dirY + g.driftY * prog,
            g.dirZ + g.driftZ * prog,
          )
          .normalize();
        const mesh = this.galaxyMeshes[poolIdx]!;
        const mat = this.galaxyMats[poolIdx]!;
        mesh.visible = true;
        mesh.position.copy(cameraPosition).addScaledVector(this.tmpVecA, 1300);
        const quadDiam = 1300 * Math.tan(g.angularRadiusRad) * 2.0;
        mesh.scale.set(quadDiam, quadDiam, 1);
        buildCelestialBasis(this.tmpVecA, this.tmpVecB, this.tmpVecC, mesh.quaternion, this.tmpMat4, this.tmpVecB);

        mat.uniforms.uSpinAngle!.value = spinPhase * g.spinDirection;
        mat.uniforms.uTiltAspect!.value = g.tiltAspect;
        mat.uniforms.uOrientation!.value = g.orientationRad;
        mat.uniforms.uArmCount!.value = g.armCount;
        mat.uniforms.uPaletteVariant!.value = g.paletteVariant;
        mat.uniforms.uSeedPhase!.value = g.seedPhase;
        mat.uniforms.uVisibility!.value = vis;
        mat.uniforms.uBhAtten!.value = bhAtten;
        poolIdx++;
      }
    }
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

  /** Aligns celestial camera, billboards/streaks and renders via SolarPost HDR pipeline. */
  render(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera): void {
    this.ensureNebulaBaked(renderer);
    renderer.getDrawingBufferSize(this.tmpSize);
    const halfFovRad = camera.fov * 0.5 * DEG;
    const projScale = (0.5 * this.tmpSize.y) / Math.max(0.1, Math.tan(halfFovRad));
    this.dustMat.uniforms.uProjScale!.value = projScale;
    this.cometDebrisMat.uniforms.uProjScale!.value = projScale;

    this.syncCelestialCamera(camera);

    // Extract camera basis axes for peripheral climax warp streaks (zero allocations).
    if (this.streakLines.visible) {
      camera.updateMatrixWorld();
      const e = camera.matrixWorld.elements;
      (this.streakMat.uniforms.uCamRight!.value as THREE.Vector3).set(e[0]!, e[1]!, e[2]!).normalize();
      (this.streakMat.uniforms.uCamUp!.value as THREE.Vector3).set(e[4]!, e[5]!, e[6]!).normalize();
      (this.streakMat.uniforms.uCamFwd!.value as THREE.Vector3).set(-e[8]!, -e[9]!, -e[10]!).normalize();
    }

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

    this.volumetricMaterialsList.length = 0;
    if (this.pillarMesh.visible) this.volumetricMaterialsList.push(this.pillarMat);
    if (this.cometVolMesh.visible) this.volumetricMaterialsList.push(this.cometVolMat);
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
    this.hwSegments.clear();
    this.ringSegments.clear();
    this.torusSegments.clear();
    this.spireSegments.clear();
    this.pillarSegments.clear();
    this.astSegments.clear();
    this.crysSegments.clear();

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
    this.bracketGeo.dispose();
    this.collarGeo.dispose();
    this.hwMat.dispose();
    this.bracketMesh.dispose();
    this.collarMesh.dispose();
    this.ringGeo.dispose();
    this.ringMat.dispose();
    this.ringMesh.dispose();
    this.torusGeo.dispose();
    this.torusMat.dispose();
    this.torusMesh.dispose();
    this.spireGeo.dispose();
    this.spireMat.dispose();
    this.spireMesh.dispose();
    this.pillarGeo.dispose();
    this.pillarMat.dispose();
    this.pillarMesh.dispose();
    this.astGeo.dispose();
    this.astMat.dispose();
    this.astMesh.dispose();
    this.crysGeo.dispose();
    this.crysMat.dispose();
    this.crysMesh.dispose();
    this.cometCoreGeo.dispose();
    this.cometCoreMat.dispose();
    this.cometDebrisGeo.dispose();
    this.cometDebrisMat.dispose();
    this.cometVolGeo.dispose();
    this.cometVolMat.dispose();
    this.dustGeo.dispose();
    this.dustMat.dispose();
    this.streakGeo.dispose();
    this.streakMat.dispose();
    this.post?.dispose();
  }
}
