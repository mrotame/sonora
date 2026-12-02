// The Solar Loom v2: Three.js main-thread ScenarioScene managing all isolated visual groups (G1–G8b).
// Uploads a single deterministic 64^3 RGBA periodic Data3DTexture (1.0 MiB) shared across shaders,
// manages pooled InstancedMeshes for G2b/G3/G3b/G3c/G4a/G4b/G8b + G7/G7b particles, updates camera-aligned
// billboards cleanly with zero per-frame allocations, and disposes every GPU resource on teardown.
import * as THREE from 'three';
import type { ScenarioScene, ScenarioSceneContext, TrackPath } from '../types.ts';
import { sigmoidResponse, smoothstep } from '../dynamics.ts';
import { createRng, deriveSeed, rand, type Seed } from '../../world/identity/seed.ts';
import { analyzeSolarLoom, sampleCurve, type MacroEventPlacement, type SolarLoomAnalysis } from './analysis.ts';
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
  COMET_COMA_FRAG,
  COMET_COMA_VERT,
  COMET_CORE_FRAG,
  COMET_CORE_VERT,
  COMET_TAIL_FRAG,
  COMET_TAIL_VERT,
  CRYSTAL_FRAG,
  DUST_FRAG,
  DUST_VERT,
  HARDWARE_FRAG,
  HARDWARE_VERT,
  RIBBON_FRAG,
  RIBBON_VERT,
  RING_FRAG,
  RING_VERT,
  SKY_DOME_FRAG,
  SKY_DOME_VERT,
  SPIRE_FRAG,
  SPIRE_VERT,
  STAR_CORE_FRAG,
  STAR_CORE_VERT,
  STAR_PROMINENCE_FRAG,
  STAR_PROMINENCE_VERT,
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
const CRYSTAL_CAPACITY = 160;
const DUST_COUNT = 2048;
const STREAK_COUNT = 200;

const STAR_DISTANCE = 1000;
const BH_DISTANCE = 1150;
const FADE_NEAR = 560;
const FADE_FAR = 820;
const DEG = Math.PI / 180;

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

/** Builds heavy 48-segment chamfered monumental Mega-Ring geometry (innerR = 10.5 m, outerR = 13.8 m, 0 square pegs!). */
function buildMegaRingGeometry(): THREE.BufferGeometry {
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
        positions.push(ca * r, sa * r, z);
        normals.push(ca * nr, sa * nr, nz);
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
  // 1. Heavy beveled dark-metallic armored shell (10.85..13.80 m radius, depth 2.6 m).
  pushLathe(
    48,
    [
      [ir + 0.35, -1.05, -0.85, -0.52],
      [ir + 0.70, -1.30, -0.25, -0.97],
      [ir + 2.85, -1.30, 0.25, -0.97],
      [ir + 3.30, -0.85, 0.94, -0.34],
      [ir + 3.30, 0.85, 0.94, 0.34],
      [ir + 2.85, 1.30, 0.25, 0.97],
      [ir + 0.70, 1.30, -0.25, 0.97],
      [ir + 0.35, 1.05, -0.85, 0.52],
    ],
    0.0,
  );

  // 2. Wide continuous inner luminous lining (Refs 5 & 7, innerR = 10.5 m).
  pushLathe(
    48,
    [
      [ir + 0.35, -1.05, -0.7, -0.7],
      [ir, -0.88, -1.0, 0.0],
      [ir, 0.88, -1.0, 0.0],
      [ir + 0.35, 1.05, -0.7, 0.7],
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

/** Builds paired curved outer track edge brackets (Refs 1, 2) sitting strictly outside |x| >= 4.05 m. */
function buildBracketGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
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
    }
    for (let i = 0; i < idx.count; i++) indices.push(base + idx.getX(i));
    box.dispose();
  };

  for (const side of [-1, 1]) {
    // Sleek angled side fin/rib clamping the outer guardrail bevel (Ref 1 curve brackets).
    pushBox(0.55, 0.24, 0.42, side * 4.30, 0.16, 0, side * 0.32);
    pushBox(0.28, 0.92, 0.34, side * 4.58, 0.56, 0, side * -0.28);
    pushBox(0.42, 0.18, 0.30, side * 4.46, 0.98, 0, side * -0.62);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setIndex(indices);
  return geo;
}

/** Builds sleek circular metallic collar hoop (Ref 4) centered on eye at innerR = 6.5 m (>= 6.0 m clearance). */
function buildCollarHoopGeometry(): THREE.BufferGeometry {
  return new THREE.TorusGeometry(COLLAR_INNER_RADIUS + 0.18, 0.18, 8, 32);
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

/** Builds jagged incandescent icy-rock comet head geometry (radius ~42 m, Ref 1). */
function buildCometCoreGeometry(): THREE.BufferGeometry {
  const base = new THREE.IcosahedronGeometry(42, 2);
  const pos = base.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const len = Math.hypot(x, y, z) || 1;
    const nx = x / len;
    const ny = y / len;
    const nz = z / len;
    const d = 0.82 + 0.22 * Math.sin(nx * 5.2 + ny * 3.8) * Math.cos(nz * 4.7 - nx * 2.9);
    pos.setXYZ(i, x * d, y * d * 0.86, z * d * 1.15);
  }
  base.computeVertexNormals();
  return base;
}

/** Builds 3 fanned curved crossed ribbon planes for G6 Ionic Comet tail (0..2200 m along +Z). */
function buildCometTailGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const steps = 28;
  const length = 2200;

  for (let plane = 0; plane < 3; plane++) {
    const rot = (plane * Math.PI) / 3;
    const cr = Math.cos(rot);
    const sr = Math.sin(rot);
    const base = positions.length / 3;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const z = u * length;
      const halfW = 38 + Math.pow(u, 0.85) * 320;
      const bend = u * u * 95;
      for (let s = 0; s < 2; s++) {
        const w = (s === 0 ? -1 : 1) * halfW;
        const lx = w * cr + bend * 0.25;
        const ly = w * sr + bend * 0.75;
        positions.push(lx, ly, z);
        normals.push(-sr, cr, 0);
        uvs.push(u, s);
      }
    }
    for (let i = 0; i < steps; i++) {
      const a = base + i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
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

export interface SolarPostAdapter {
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
  ): void;
  dispose(): void;
}

export class SolarLoomScene implements ScenarioScene {
  readonly scene = new THREE.Scene();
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
  private readonly uStarDir = { value: new THREE.Vector3(0.14, 0.12, -0.982).normalize() };
  private readonly uStarColor = { value: new THREE.Color(0.55, 0.86, 1.0) };
  private readonly uAccentColor = { value: new THREE.Color(0.12, 0.90, 1.0) };
  private readonly uStarHeat = { value: 0 };
  private readonly uSlopeBias = { value: 0 };
  private readonly uValleyClarity = { value: 0.5 };
  private readonly uBuildup = { value: 0 };
  private readonly uFluxGlow = { value: 0.1 };
  private readonly uFadeRange = { value: new THREE.Vector2(FADE_NEAR, FADE_FAR) };

  // G8 Deep Velvet Cosmic Dome
  private readonly skyGeo: THREE.SphereGeometry;
  private readonly skyMat: THREE.ShaderMaterial;
  private readonly skyMesh: THREE.Mesh;

  // G1 Living Star Core + Camera-Aligned Single-Quad 360° Limb Prominences
  private readonly starGeo: THREE.IcosahedronGeometry;
  private readonly starMat: THREE.ShaderMaterial;
  private readonly starMesh: THREE.Mesh;
  private readonly promGeo: THREE.PlaneGeometry;
  private readonly promMat: THREE.ShaderMaterial;
  private readonly promMesh: THREE.Mesh;

  // G2 Always-Continuous Reflective Glass Track segments
  private readonly ribbonMat: THREE.ShaderMaterial;
  private readonly ribbons = new Map<number, RibbonEntry>();

  // G2b Spaced Structural Edge Brackets & Eye-Cleared Fiery Collar Hoops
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

  // G8b 3D-Parallax Volumetric Nebula Canyon Pillars
  private readonly pillarGeo: THREE.PlaneGeometry;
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

  // G5 Single-Quad Analytical Double-Arch Relativistic Black Hole (Celestial Pass, 2 tris!)
  private readonly bhGeo: THREE.PlaneGeometry;
  private readonly bhMat: THREE.ShaderMaterial;
  private readonly bhMesh: THREE.Mesh;
  private readonly bhDir = new THREE.Vector3(-0.32, 0.14, -0.93).normalize();
  private bhVisibility = 0;
  private bhShadowWorldRadius = 100;

  // G6 Monumental Filamentous Ionic Comet (Core + Coma Billboard + 3-Ribbon Fan Tail)
  private readonly cometGroup = new THREE.Group();
  private readonly cometCoreGeo: THREE.BufferGeometry;
  private readonly cometCoreMat: THREE.ShaderMaterial;
  private readonly cometComaGeo: THREE.PlaneGeometry;
  private readonly cometComaMat: THREE.ShaderMaterial;
  private readonly cometComaMesh: THREE.Mesh;
  private readonly cometTailGeo: THREE.BufferGeometry;
  private readonly cometTailMat: THREE.ShaderMaterial;
  private readonly cometTailMesh: THREE.Mesh;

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
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpSize = new THREE.Vector2();
  private readonly bhScreen = new THREE.Vector4(0.5, 0.5, 0, 0);
  private readonly postFrame = {
    starDir: this.uStarDir.value,
    starColor: this.uStarColor.value,
    starHeat: 0,
    coronaPulse: 0,
    buildup: 0,
    flareStrength: 0.4,
    bhScreen: new THREE.Vector4(0.5, 0.5, 0, 0),
    time: 0,
  };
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

    // G8 — Deep Velvet 360° Cosmic Dome (Celestial Pass, renderOrder -100, alpha = 0.0).
    this.skyGeo = new THREE.SphereGeometry(1, 32, 24);
    this.skyMat = new THREE.ShaderMaterial({
      vertexShader: SKY_DOME_VERT,
      fragmentShader: SKY_DOME_FRAG,
      uniforms: {
        tNoise: uNoise,
        uTime: this.uTime,
        uSalt: this.uSalt,
        uStarDir: this.uStarDir,
        uStarHeat: this.uStarHeat,
        uValleyClarity: this.uValleyClarity,
        uSlopeBias: this.uSlopeBias,
        uRiftBoost: { value: 0 },
        uDomeLift: { value: 0 },
        uRiftAxis: { value: new THREE.Vector3(0.32, 0.88, 0.35).normalize() },
        uGalaxyDirA: { value: new THREE.Vector3(-0.52, 0.48, -0.70).normalize() },
        uGalaxyDirB: { value: new THREE.Vector3(0.60, -0.35, -0.72).normalize() },
      },
      side: THREE.BackSide,
      depthTest: false,
      depthWrite: false,
    });
    this.skyMesh = new THREE.Mesh(this.skyGeo, this.skyMat);
    this.skyMesh.renderOrder = -100;
    this.skyMesh.frustumCulled = false;
    this.scene.add(this.skyMesh);

    // G1 — Convective Living Star Core + Single-Quad 360° Prominences (Celestial Pass).
    this.starGeo = new THREE.IcosahedronGeometry(1, 4);
    this.starMat = new THREE.ShaderMaterial({
      vertexShader: STAR_CORE_VERT,
      fragmentShader: STAR_CORE_FRAG,
      uniforms: {
        tNoise: uNoise,
        uTime: this.uTime,
        uStarHeat: this.uStarHeat,
        uCoronaPulse: { value: 0 },
        uSlopeBias: this.uSlopeBias,
      },
      depthTest: false,
      depthWrite: false,
    });
    this.starMesh = new THREE.Mesh(this.starGeo, this.starMat);
    this.starMesh.renderOrder = -90;
    this.starMesh.frustumCulled = false;
    this.scene.add(this.starMesh);

    this.promGeo = new THREE.PlaneGeometry(1, 1);
    this.promMat = new THREE.ShaderMaterial({
      vertexShader: STAR_PROMINENCE_VERT,
      fragmentShader: STAR_PROMINENCE_FRAG,
      uniforms: {
        tNoise: uNoise,
        uTime: this.uTime,
        uStarHeat: this.uStarHeat,
        uProminenceWave: { value: 0.12 },
        uBuildup: this.uBuildup,
      },
      ...ADDITIVE_PRESERVE_ALPHA,
      depthTest: false,
      depthWrite: false,
    });
    this.promMesh = new THREE.Mesh(this.promGeo, this.promMat);
    this.promMesh.renderOrder = -89;
    this.promMesh.frustumCulled = false;
    this.scene.add(this.promMesh);

    // G5 — Single-Quad Analytical Double-Arch Relativistic Black Hole (Celestial Pass, 2 tris!).
    this.bhGeo = new THREE.PlaneGeometry(1, 1);
    this.bhMat = new THREE.ShaderMaterial({
      vertexShader: BH_QUAD_VERT,
      fragmentShader: BH_QUAD_FRAG,
      uniforms: {
        tNoise: uNoise,
        uTime: this.uTime,
        uStarColor: this.uStarColor,
        uAccentColor: this.uAccentColor,
        uDiskEnergy: { value: 0 },
        uVisibility: { value: 0 },
      },
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    this.bhMesh = new THREE.Mesh(this.bhGeo, this.bhMat);
    this.bhMesh.renderOrder = -85;
    this.bhMesh.frustumCulled = false;
    this.bhMesh.visible = false;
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
        uStarDir: this.uStarDir,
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

    // G2b — Spaced Edge Brackets & Eye-Cleared Fiery Track Collar Hoops.
    this.hwMat = new THREE.ShaderMaterial({
      vertexShader: HARDWARE_VERT,
      fragmentShader: HARDWARE_FRAG,
      uniforms: {
        uCamPos: this.uCamPos,
        uStarDir: this.uStarDir,
        uStarColor: this.uStarColor,
        uAccentColor: this.uAccentColor,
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

    // G3 — Spaced Heavy 48-Segment Mega-Ring Portals.
    this.ringGeo = buildMegaRingGeometry();
    this.ringMetaAttr = new THREE.InstancedBufferAttribute(this.ringMetaArr, 2);
    this.ringGeo.setAttribute('aRingMeta', this.ringMetaAttr);
    this.ringMat = new THREE.ShaderMaterial({
      vertexShader: RING_VERT,
      fragmentShader: RING_FRAG,
      uniforms: {
        uTime: this.uTime,
        uCamPos: this.uCamPos,
        uStarDir: this.uStarDir,
        uStarColor: this.uStarColor,
        uAccentColor: this.uAccentColor,
        uStarHeat: this.uStarHeat,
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
        uStarDir: this.uStarDir,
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
        uStarDir: this.uStarDir,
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

    // G8b — 3D-Parallax Volumetric Nebula Canyon Pillars (dark dusty clouds softly occluding crepuscular rays).
    this.pillarGeo = new THREE.PlaneGeometry(1, 1);
    this.pillarMetaAttr = new THREE.InstancedBufferAttribute(this.pillarMetaArr, 4);
    this.pillarGeo.setAttribute('aPillarMeta', this.pillarMetaAttr);
    this.pillarMat = new THREE.ShaderMaterial({
      vertexShader: CANYON_PILLAR_VERT,
      fragmentShader: CANYON_PILLAR_FRAG,
      uniforms: {
        tNoise: uNoise,
        uTime: this.uTime,
        uCamPos: this.uCamPos,
        uStarDir: this.uStarDir,
        uStarColor: this.uStarColor,
        uStarHeat: this.uStarHeat,
        uFadeRange: this.uFadeRange,
      },
      transparent: true,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
      depthTest: true,
      depthWrite: false,
    });
    this.pillarMesh = new THREE.InstancedMesh(this.pillarGeo, this.pillarMat, PILLAR_CAPACITY);
    this.pillarMesh.count = 0;
    this.pillarMesh.visible = false;
    this.pillarMesh.frustumCulled = false;
    this.pillarMesh.renderOrder = 0;
    this.scene.add(this.pillarMesh);

    // G4a — Backlit Craggy Rocky Asteroid Silhouettes (zero cyan veins!).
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
        uStarDir: this.uStarDir,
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
        uStarDir: this.uStarDir,
        uStarColor: this.uStarColor,
        uAccentColor: this.uAccentColor,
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

    // G6 — Monumental Filamentous Ionic Comet (Core + Additive Coma + 3-Ribbon Fan Tail).
    this.cometCoreGeo = buildCometCoreGeometry();
    this.cometCoreMat = new THREE.ShaderMaterial({
      vertexShader: COMET_CORE_VERT,
      fragmentShader: COMET_CORE_FRAG,
      uniforms: {
        tNoise: uNoise,
        uCamPos: this.uCamPos,
        uStarDir: this.uStarDir,
        uStarColor: this.uStarColor,
        uAccentColor: this.uAccentColor,
        uVisibility: { value: 0 },
      },
      depthTest: true,
      depthWrite: true,
    });
    const cometCoreMesh = new THREE.Mesh(this.cometCoreGeo, this.cometCoreMat);
    cometCoreMesh.frustumCulled = false;

    this.cometComaGeo = new THREE.PlaneGeometry(240, 240);
    this.cometComaMat = new THREE.ShaderMaterial({
      vertexShader: COMET_COMA_VERT,
      fragmentShader: COMET_COMA_FRAG,
      uniforms: {
        uAccentColor: this.uAccentColor,
        uVisibility: { value: 0 },
      },
      ...ADDITIVE_PRESERVE_ALPHA,
      depthTest: true,
      depthWrite: false,
    });
    this.cometComaMesh = new THREE.Mesh(this.cometComaGeo, this.cometComaMat);
    this.cometComaMesh.frustumCulled = false;
    this.cometComaMesh.renderOrder = 7;

    this.cometTailGeo = buildCometTailGeometry();
    this.cometTailMat = new THREE.ShaderMaterial({
      vertexShader: COMET_TAIL_VERT,
      fragmentShader: COMET_TAIL_FRAG,
      uniforms: {
        tNoise: uNoise,
        uTime: this.uTime,
        uStarColor: this.uStarColor,
        uAccentColor: this.uAccentColor,
        uTailGlow: { value: 0 },
        uVisibility: { value: 0 },
      },
      ...ADDITIVE_PRESERVE_ALPHA,
      side: THREE.DoubleSide,
      depthTest: true,
      depthWrite: false,
    });
    this.cometTailMesh = new THREE.Mesh(this.cometTailGeo, this.cometTailMat);
    this.cometTailMesh.frustumCulled = false;
    this.cometTailMesh.renderOrder = 6;

    this.cometGroup.add(cometCoreMesh, this.cometComaMesh, this.cometTailMesh);
    this.cometGroup.visible = false;
    this.scene.add(this.cometGroup);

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
    this.uStarDir.value.set(sx, sy, sz).normalize();

    // Seed G8 sky dome, distant spiral galaxies, G7 dust, and G7b climax streaks deterministically.
    const skySeed = deriveSeed(ctx.worldSeed, 'sky-dome');
    this.uSalt.value = rand(skySeed, 0);
    const rx = rand(skySeed, 1) * 2 - 1;
    const ry = 0.55 + rand(skySeed, 2) * 0.45;
    const rz = rand(skySeed, 3) * 2 - 1;
    (this.skyMat.uniforms.uRiftAxis!.value as THREE.Vector3).set(rx, ry, rz).normalize();
    (this.skyMat.uniforms.uGalaxyDirA!.value as THREE.Vector3)
      .set(-0.35 - rand(skySeed, 4) * 0.45, 0.25 + rand(skySeed, 5) * 0.45, -0.75)
      .normalize();
    (this.skyMat.uniforms.uGalaxyDirB!.value as THREE.Vector3)
      .set(0.35 + rand(skySeed, 6) * 0.45, -0.15 - rand(skySeed, 7) * 0.35, -0.75)
      .normalize();

    this.populateDust(ctx.worldSeed);
    this.populateStreaks(ctx.worldSeed);

    // Cache selected macro-events (0 when silent, 2 otherwise).
    this.bhEvent = this.analysis.macroEvents.find((e) => e.kind === 'kerr-black-hole');
    this.cometEvent = this.analysis.macroEvents.find((e) => e.kind === 'ionic-comet');
    this.riftEvent = this.analysis.macroEvents.find((e) => e.kind === 'nebula-rift');

    if (this.bhEvent) {
      const az = this.bhEvent.azimuthOffsetRad;
      const el = this.bhEvent.elevationOffsetRad;
      this.bhDir.set(Math.cos(el) * Math.sin(az), Math.sin(el), -Math.cos(el) * Math.cos(az)).normalize();
      if (this.bhDir.dot(this.uStarDir.value) > Math.cos(24 * DEG)) {
        this.bhDir.x = -this.bhDir.x;
        this.bhDir.y = -this.bhDir.y * 0.5 + 0.14;
        this.bhDir.normalize();
      }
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

    // G1 — Living Star coherent apparent scale across regimes:
    //   Calm/Blue (Refs 1, 3): 3.8..4.8 deg radius (7.6..9.6 deg diameter)
    //   Golden Cruise (Refs 2, 6): 8.0..10.0 deg radius (16..20 deg diameter)
    //   Crimson Climax (Refs 4, 7): 12.5..15.5 deg radius (25..31 deg diameter)
    const heatScaleDeg = 4.2 + 5.6 * smoothstep(0.16, 0.52, starHeat) + 4.8 * smoothstep(0.60, 0.92, starHeat);
    const baseRadiusDeg = a?.isSilent
      ? 4.0
      : Math.max(3.6, Math.min(16.0, heatScaleDeg * (1 - 0.16 * valley + 0.14 * climaxW * section)));
    const coronaElasticity = 1 + 0.03 * (p.starCoronaPulse - 0.5) * 2;
    const starWorldRadius = STAR_DISTANCE * Math.tan(baseRadiusDeg * DEG);

    this.starMesh.position.copy(cameraPosition).addScaledVector(this.uStarDir.value, STAR_DISTANCE);
    this.starMesh.scale.setScalar(starWorldRadius);
    this.starMat.uniforms.uCoronaPulse!.value = p.starCoronaPulse;

    // Single-quad 360° prominence halo centered on the star sphere (sphere limb sits at r = 1 / 2.2 = 0.4545 UV).
    this.promMesh.position.copy(this.starMesh.position);
    this.promMesh.scale.setScalar(starWorldRadius * 4.4 * coronaElasticity);
    this.promMat.uniforms.uProminenceWave!.value = p.starProminenceWave * (0.55 + 0.45 * section);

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

    // G5 — Single-Quad Analytical Double-Arch Relativistic Black Hole (Ref 5).
    if (this.bhEvent && a && !a.isSilent) {
      const vis =
        smoothstep(this.bhEvent.startS, this.bhEvent.startS + 8.0, trackTime) *
        smoothstep(this.bhEvent.endS, this.bhEvent.endS - 8.0, trackTime);
      this.bhVisibility = vis;
      this.bhMesh.visible = vis > 0.01;
      if (this.bhMesh.visible) {
        const approach = 0.72 + 0.28 * Math.exp(-Math.pow((trackTime - this.bhEvent.anchorTimeS) / 14.0, 2));
        this.bhShadowWorldRadius = BH_DISTANCE * Math.tan((3.2 + 2.2 * approach) * DEG);
        this.bhMesh.position.copy(cameraPosition).addScaledVector(this.bhDir, BH_DISTANCE);
        // BH_QUAD_FRAG maps [-1, 1] UV to [-3.8, +3.8], so quad side = 7.6 * shadowRadius.
        this.bhMesh.scale.setScalar(this.bhShadowWorldRadius * 7.6);
        this.bhMat.uniforms.uVisibility!.value = vis;
        this.bhMat.uniforms.uDiskEnergy!.value = p.blackHoleDiskEnergy;
      }
    } else {
      this.bhVisibility = 0;
      this.bhMesh.visible = false;
    }

    // G6 — Monumental Filamentous Ionic Comet (Ref 1, >= 320 m clearance, tails away from Star).
    let cometBoost = 0;
    if (this.cometEvent && a && !a.isSilent && this.path?.poseAt) {
      const vis =
        smoothstep(this.cometEvent.startS, this.cometEvent.startS + 4.0, trackTime) *
        smoothstep(this.cometEvent.endS, this.cometEvent.endS - 5.0, trackTime);
      this.cometGroup.visible = vis > 0.01;
      if (this.cometGroup.visible) {
        cometBoost = vis * 0.45;
        const anchorPose = this.path.poseAt(this.cometEvent.anchorTimeS);
        const dtComet = trackTime - this.cometEvent.anchorTimeS;
        const sideSign = this.cometEvent.azimuthOffsetRad >= 0 ? 1 : -1;
        const lateralOffset = sideSign * 360 - sideSign * dtComet * 16;
        const verticalOffset = 210 + dtComet * 5;
        const forwardOffset = 500 - dtComet * 12;

        this.cometGroup.position.set(
          anchorPose.x + lateralOffset,
          anchorPose.y + verticalOffset,
          anchorPose.z - forwardOffset,
        );
        this.tmpVecA.subVectors(this.cometGroup.position, cameraPosition);
        const camDist = this.tmpVecA.length();
        if (camDist < 320) {
          this.tmpVecA.normalize().multiplyScalar(320);
          this.cometGroup.position.copy(cameraPosition).add(this.tmpVecA);
        }

        // Orient 3-ribbon turbulent tail (+Z local) strictly away from uStarDir.
        this.tmpVecB.copy(this.uStarDir.value).negate().normalize();
        this.tmpVecC.set(0, 0, 1);
        this.tmpQuat.setFromUnitVectors(this.tmpVecC, this.tmpVecB);
        this.cometTailMesh.quaternion.copy(this.tmpQuat);

        this.cometCoreMat.uniforms.uVisibility!.value = vis;
        this.cometComaMat.uniforms.uVisibility!.value = vis;
        this.cometTailMat.uniforms.uVisibility!.value = vis;
        this.cometTailMat.uniforms.uTailGlow!.value = p.cometTailGlow;
      }
    } else {
      this.cometGroup.visible = false;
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
  }

  /** Computes screen-space projection of G5 Black Hole for conditional lensing (zero allocations). */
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
    const apparentR = (this.bhShadowWorldRadius / Math.max(1, dist * Math.tan(halfFovRad))) * 0.5;
    const edgeFade =
      (1 - smoothstep(0.85, 1.35, Math.abs(this.tmpVecC.x))) *
      (1 - smoothstep(0.85, 1.35, Math.abs(this.tmpVecC.y)));
    this.bhScreen.set(uvX, uvY, Math.max(0.015, Math.min(0.18, apparentR)), this.bhVisibility * edgeFade);
  }

  /** Aligns camera-facing billboards/streaks and renders via SolarPost HDR pipeline. */
  render(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera): void {
    renderer.getDrawingBufferSize(this.tmpSize);
    const halfFovRad = camera.fov * 0.5 * DEG;
    this.dustMat.uniforms.uProjScale!.value = (0.5 * this.tmpSize.y) / Math.max(0.1, Math.tan(halfFovRad));

    // Align single-quad celestial & coma billboards cleanly to camera orientation (zero allocations).
    this.promMesh.quaternion.copy(camera.quaternion);
    if (this.bhMesh.visible) this.bhMesh.quaternion.copy(camera.quaternion);
    if (this.cometGroup.visible) this.cometComaMesh.quaternion.copy(camera.quaternion);

    // Extract camera basis axes for peripheral climax warp streaks (zero allocations).
    if (this.streakLines.visible) {
      camera.updateMatrixWorld();
      const e = camera.matrixWorld.elements;
      (this.streakMat.uniforms.uCamRight!.value as THREE.Vector3).set(e[0]!, e[1]!, e[2]!).normalize();
      (this.streakMat.uniforms.uCamUp!.value as THREE.Vector3).set(e[4]!, e[5]!, e[6]!).normalize();
      (this.streakMat.uniforms.uCamFwd!.value as THREE.Vector3).set(-e[8]!, -e[9]!, -e[10]!).normalize();
    }

    if (!this.post) {
      renderer.render(this.scene, camera);
      return;
    }
    this.updateBlackHoleScreen(camera);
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
    this.starGeo.dispose();
    this.starMat.dispose();
    this.promGeo.dispose();
    this.promMat.dispose();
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
    this.cometComaGeo.dispose();
    this.cometComaMat.dispose();
    this.cometTailGeo.dispose();
    this.cometTailMat.dispose();
    this.dustGeo.dispose();
    this.dustMat.dispose();
    this.streakGeo.dispose();
    this.streakMat.dispose();
    this.post?.dispose();
  }
}
