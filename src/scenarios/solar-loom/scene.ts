// The Solar Loom: Three.js main-thread ScenarioScene managing all 8 isolated visual groups (G1–G8).
// Implements attach(ctx), addSegment/removeSegment for G2/G3/G4 pools, zero-allocation update(),
// optional SolarPost HDR pipeline via render(), and complete GPU resource disposal.
import * as THREE from 'three';
import type { ScenarioScene, ScenarioSceneContext, TrackPath } from '../types.ts';
import { sigmoidResponse, smoothstep } from '../dynamics.ts';
import { createRng, deriveSeed, rand, type Seed } from '../../world/identity/seed.ts';
import { analyzeSolarLoom, sampleCurve, type MacroEventPlacement, type SolarLoomAnalysis } from './analysis.ts';
import { starDirectionAt } from './path.ts';
import type { SolarLoomSegment } from './geometry.ts';
import type { SolarLoomParams } from './logic.ts';
import {
  ASTEROID_FRAG,
  ASTEROID_VERT,
  BH_DISK_FRAG,
  BH_DISK_VERT,
  BH_HORIZON_FRAG,
  BH_HORIZON_VERT,
  COMET_CORE_FRAG,
  COMET_CORE_VERT,
  COMET_TAIL_FRAG,
  COMET_TAIL_VERT,
  DUST_FRAG,
  DUST_VERT,
  RIBBON_FRAG,
  RIBBON_VERT,
  RING_FRAG,
  RING_VERT,
  SKY_DOME_FRAG,
  SKY_DOME_VERT,
  STAR_ARCS_FRAG,
  STAR_ARCS_VERT,
  STAR_CORE_FRAG,
  STAR_CORE_VERT,
} from './shaders.ts';

import { SolarPost } from './post.ts';

const RING_CAPACITY = 128;
const ASTEROID_CAPACITY = 384;
const DUST_COUNT = 2048;
const STAR_DISTANCE = 1000;
const BH_DISTANCE = 1150;
const FADE_NEAR = 560;
const FADE_FAR = 820;
const DEG = Math.PI / 180;

/** Evaluates continuous Blue -> Golden-Amber -> Vivid Crimson Red Giant linear RGB color on CPU. */
function evalStarColors(heat: number, outCore: THREE.Color, outAccent: THREE.Color): void {
  const t1 = smoothstep(0.18, 0.52, heat);
  const t2 = smoothstep(0.62, 0.88, heat);
  // Core: Blue (0.45, 0.84, 1.0) -> Gold (1.0, 0.80, 0.34) -> Vivid Red Giant (1.0, 0.14, 0.07)
  const cr1 = 0.45 + (1.0 - 0.45) * t1;
  const cg1 = 0.84 + (0.80 - 0.84) * t1;
  const cb1 = 1.0 + (0.34 - 1.0) * t1;
  outCore.setRGB(
    cr1 + (1.0 - cr1) * t2,
    cg1 + (0.14 - cg1) * t2,
    cb1 + (0.07 - cb1) * t2,
  );
  // Accent: Electric Cyan (0.15, 0.88, 1.0) -> Ionized Gold (1.0, 0.72, 0.16) -> Crimson Scarlet (1.0, 0.20, 0.08)
  const ar1 = 0.15 + (1.0 - 0.15) * t1;
  const ag1 = 0.88 + (0.72 - 0.88) * t1;
  const ab1 = 1.0 + (0.16 - 1.0) * t1;
  outAccent.setRGB(
    ar1 + (1.0 - ar1) * t2,
    ag1 + (0.20 - ag1) * t2,
    ab1 + (0.08 - ab1) * t2,
  );
}

/** Builds merged composite G3 Induction Ring geometry: chamfered outer titanium shell + 4 fins + inner groove. */
function buildInductionRingGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const masks: number[] = [];
  const indices: number[] = [];

  const pushMesh = (
    pArr: number[],
    nArr: number[],
    iArr: number[],
    channelMask: number,
  ): void => {
    const base = positions.length / 3;
    for (let i = 0; i < pArr.length; i += 3) {
      positions.push(pArr[i]!, pArr[i + 1]!, pArr[i + 2]!);
      normals.push(nArr[i]!, nArr[i + 1]!, nArr[i + 2]!);
      masks.push(channelMask);
    }
    for (let i = 0; i < iArr.length; i++) {
      indices.push(base + iArr[i]!);
    }
  };

  // Sweep a closed cross-section around a 16-sided octagonal-toroidal ring in the XY plane.
  const buildLatheRing = (
    segments: number,
    profile: readonly (readonly [number, number, number, number])[],
    mask: number,
  ): void => {
    const pArr: number[] = [];
    const nArr: number[] = [];
    const iArr: number[] = [];
    const pv = profile.length;
    for (let s = 0; s <= segments; s++) {
      const a = (s / segments) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      for (let k = 0; k < pv; k++) {
        const [r, z, nr, nz] = profile[k]!;
        pArr.push(ca * r, sa * r, z);
        nArr.push(ca * nr, sa * nr, nz);
      }
    }
    for (let s = 0; s < segments; s++) {
      const r0 = s * pv;
      const r1 = (s + 1) * pv;
      for (let k = 0; k < pv - 1; k++) {
        const a = r0 + k;
        const b = r0 + k + 1;
        const c = r1 + k;
        const d = r1 + k + 1;
        iArr.push(a, c, b, b, c, d);
      }
    }
    pushMesh(pArr, nArr, iArr, mask);
  };

  // 1. Chamfered outer titanium shell: innerR = 7.22 m, outerR = 8.20 m (16.4 m OD), depth = 1.2 m.
  buildLatheRing(
    24,
    [
      [7.22, -0.45, -1, 0],
      [7.35, -0.60, -0.4, -0.9],
      [8.02, -0.60, 0.3, -0.95],
      [8.20, -0.36, 0.95, -0.3],
      [8.20, 0.36, 0.95, 0.3],
      [8.02, 0.60, 0.3, 0.95],
      [7.35, 0.60, -0.4, 0.9],
      [7.22, 0.45, -1, 0],
    ],
    0.0,
  );

  // 2. Recessed continuous inner glowing induction groove: innerR = 7.00 m (14.0 m clear inner diameter >= 6 m radius).
  buildLatheRing(
    24,
    [
      [7.22, -0.20, -0.6, -0.8],
      [7.00, -0.14, -1, 0],
      [7.00, 0.14, -1, 0],
      [7.22, 0.20, -0.6, 0.8],
    ],
    1.0,
  );

  // 3. Four radial magnetic anchor fins at 45°, 135°, 225°, 315° (channelMask = 0.0).
  const finBox = new THREE.BoxGeometry(1.35, 0.36, 0.82);
  const finPosAttr = finBox.getAttribute('position') as THREE.BufferAttribute;
  const finNormAttr = finBox.getAttribute('normal') as THREE.BufferAttribute;
  const finIdxAttr = finBox.getIndex()!;
  for (let f = 0; f < 4; f++) {
    const a = (f * 90 + 45) * DEG;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const pArr: number[] = [];
    const nArr: number[] = [];
    const iArr: number[] = [];
    for (let i = 0; i < finPosAttr.count; i++) {
      const lx = finPosAttr.getX(i) + 8.65;
      const ly = finPosAttr.getY(i);
      const lz = finPosAttr.getZ(i);
      pArr.push(lx * ca - ly * sa, lx * sa + ly * ca, lz);
      const nx = finNormAttr.getX(i);
      const ny = finNormAttr.getY(i);
      const nz = finNormAttr.getZ(i);
      nArr.push(nx * ca - ny * sa, nx * sa + ny * ca, nz);
    }
    for (let i = 0; i < finIdxAttr.count; i++) iArr.push(finIdxAttr.getX(i));
    pushMesh(pArr, nArr, iArr, 0.0);
  }
  finBox.dispose();

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('aChannelMask', new THREE.Float32BufferAttribute(masks, 1));
  geo.setIndex(indices);
  return geo;
}

/** Builds faceted obsidian/ice crystal shard geometry strictly bounded inside unit sphere (radius <= 1.0). */
function buildCrystalShardGeometry(): THREE.BufferGeometry {
  const base = new THREE.IcosahedronGeometry(1.0, 1);
  const geo = base.index ? base.toNonIndexed() : base;
  if (base.index) base.dispose();
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // Deterministic crystal faceting strictly inside [0.64, 0.98] so max radius never exceeds 1.0.
    const h = Math.sin(x * 7.3 + y * 5.1) * Math.cos(z * 6.7 - x * 4.3);
    const r = 0.80 + 0.16 * h;
    pos.setXYZ(i, x * r, y * r, z * r);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Builds 3 arched coronal loom ribbons around the unit star rim. */
function buildCoronalArcsGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const arcDefs: readonly { tiltX: number; tiltZ: number; span: number; lift: number; width: number }[] = [
    { tiltX: 0.25, tiltZ: 0.4, span: 1.55, lift: 0.58, width: 0.11 },
    { tiltX: -0.55, tiltZ: 2.35, span: 1.35, lift: 0.46, width: 0.09 },
    { tiltX: 0.68, tiltZ: 4.35, span: 1.45, lift: 0.52, width: 0.10 },
  ];

  const steps = 28;
  const euler = new THREE.Euler();
  const mat = new THREE.Matrix4();
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();

  for (const arc of arcDefs) {
    euler.set(arc.tiltX, 0, arc.tiltZ);
    mat.makeRotationFromEuler(euler);
    const base = positions.length / 3;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const theta = (u - 0.5) * arc.span;
      const arch = Math.sin(u * Math.PI);
      const r = 0.98 + arc.lift * arch * arch;
      const cx = Math.cos(theta) * r;
      const cy = Math.sin(theta) * r;
      for (let side = 0; side < 2; side++) {
        const w = (side === 0 ? -0.5 : 0.5) * arc.width * (0.4 + 0.6 * arch);
        v.set(cx, cy, w).applyMatrix4(mat);
        n.set(Math.cos(theta), Math.sin(theta), 0).applyMatrix4(mat).normalize();
        positions.push(v.x, v.y, v.z);
        normals.push(n.x, n.y, n.z);
        uvs.push(u, side);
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

/** Builds crossed curved ribbon geometry for G6 Ionic Comet twin tails extending along +Z (0..1800 m). */
function buildCometTailGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const steps = 24;
  const length = 1800;

  for (let plane = 0; plane < 2; plane++) {
    const base = positions.length / 3;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const z = u * length;
      const halfW = 24 + u * 210;
      const bend = u * u * 70;
      for (let s = 0; s < 2; s++) {
        const w = (s === 0 ? -1 : 1) * halfW;
        if (plane === 0) {
          positions.push(w, bend, z);
          normals.push(0, 1, 0);
        } else {
          positions.push(bend * 0.35, w, z);
          normals.push(1, 0, 0);
        }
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

interface InstanceSegmentData {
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
      bhScreen: THREE.Vector4;
      time: number;
    },
  ): void;
  dispose(): void;
}

export class SolarLoomScene implements ScenarioScene {
  readonly scene = new THREE.Scene();
  readonly background = new THREE.Color(0x02040a);

  // Track-wide read-only context attached once before the first frame.
  private analysis: SolarLoomAnalysis | null = null;
  private path: TrackPath | undefined;
  private bhEvent: MacroEventPlacement | undefined;
  private cometEvent: MacroEventPlacement | undefined;
  private riftEvent: MacroEventPlacement | undefined;
  private post: SolarPostAdapter | null = null;

  // Shared uniforms updated statelessly per frame (zero allocations).
  private readonly uTime = { value: 0 };
  private readonly uCamPos = { value: new THREE.Vector3() };
  private readonly uStarDir = { value: new THREE.Vector3(0.14, 0.12, -0.982).normalize() };
  private readonly uStarColor = { value: new THREE.Color(0.55, 0.84, 1.0) };
  private readonly uAccentColor = { value: new THREE.Color(0.20, 0.88, 1.0) };
  private readonly uStarHeat = { value: 0 };
  private readonly uSlopeBias = { value: 0 };
  private readonly uValleyClarity = { value: 0.5 };
  private readonly uBuildup = { value: 0 };
  private readonly uFluxGlow = { value: 0.1 };
  private readonly uFadeRange = { value: new THREE.Vector2(FADE_NEAR, FADE_FAR) };

  // G8 Cosmic Dome
  private readonly skyGeo: THREE.SphereGeometry;
  private readonly skyMat: THREE.ShaderMaterial;
  private readonly skyMesh: THREE.Mesh;

  // G1 Living Star + Coronal Loom Arcs
  private readonly starGeo: THREE.IcosahedronGeometry;
  private readonly starMat: THREE.ShaderMaterial;
  private readonly starMesh: THREE.Mesh;
  private readonly arcsGeo: THREE.BufferGeometry;
  private readonly arcsMat: THREE.ShaderMaterial;
  private readonly arcsMesh: THREE.Mesh;

  // G2 Quantum Ribbon segments
  private readonly ribbonMat: THREE.ShaderMaterial;
  private readonly ribbons = new Map<number, RibbonEntry>();

  // G3 Magnetic Induction Rings shared InstancedMesh
  private readonly ringGeo: THREE.BufferGeometry;
  private readonly ringMat: THREE.ShaderMaterial;
  private readonly ringMesh: THREE.InstancedMesh;
  private readonly ringMetaArray = new Float32Array(RING_CAPACITY * 2);
  private readonly ringMetaAttr: THREE.InstancedBufferAttribute;
  private readonly ringSegments = new Map<number, InstanceSegmentData>();

  // G4 Crystalline Asteroids shared InstancedMesh
  private readonly astGeo: THREE.BufferGeometry;
  private readonly astMat: THREE.ShaderMaterial;
  private readonly astMesh: THREE.InstancedMesh;
  private readonly astSpinArray = new Float32Array(ASTEROID_CAPACITY * 4);
  private readonly astSpinAttr: THREE.InstancedBufferAttribute;
  private readonly astSegments = new Map<number, InstanceSegmentData>();

  // G5 Kerr Black Hole (Celestial Pass)
  private readonly bhGroup = new THREE.Group();
  private readonly bhHorizonGeo: THREE.SphereGeometry;
  private readonly bhHorizonMat: THREE.ShaderMaterial;
  private readonly bhDiskGeo: THREE.RingGeometry;
  private readonly bhDiskMat: THREE.ShaderMaterial;
  private readonly bhDir = new THREE.Vector3(-0.32, 0.16, -0.93).normalize();
  private bhVisibility = 0;

  // G6 Ionic Comet (Main World Pass, depth-tested)
  private readonly cometGroup = new THREE.Group();
  private readonly cometCoreGeo: THREE.IcosahedronGeometry;
  private readonly cometCoreMat: THREE.ShaderMaterial;
  private readonly cometTailGeo: THREE.BufferGeometry;
  private readonly cometTailMat: THREE.ShaderMaterial;
  private readonly cometTailMesh: THREE.Mesh;

  // G7 Foreground Star Dust & Ice Crystals (Points)
  private readonly dustGeo: THREE.BufferGeometry;
  private readonly dustMat: THREE.ShaderMaterial;
  private readonly dustPoints: THREE.Points;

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
    bhScreen: new THREE.Vector4(0.5, 0.5, 0, 0),
    time: 0,
  };
  private lastCoronaPulse = 0;

  constructor(post?: SolarPostAdapter | null) {
    this.post = post === undefined ? new SolarPost() : post;

    // G8 — 360° Cosmic Dome (Celestial Pass, renderOrder -100, 0 MB cubemap VRAM).
    this.skyGeo = new THREE.SphereGeometry(1, 32, 24);
    this.skyMat = new THREE.ShaderMaterial({
      vertexShader: SKY_DOME_VERT,
      fragmentShader: SKY_DOME_FRAG,
      uniforms: {
        uTime: this.uTime,
        uSalt: { value: 0.37 },
        uStarDir: this.uStarDir,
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
    this.scene.add(this.skyMesh);

    // G1 — Living Star Core & Coronal Loom Arcs (Celestial Pass, renderOrder -90 / -89).
    this.starGeo = new THREE.IcosahedronGeometry(1, 4);
    this.starMat = new THREE.ShaderMaterial({
      vertexShader: STAR_CORE_VERT,
      fragmentShader: STAR_CORE_FRAG,
      uniforms: {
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

    this.arcsGeo = buildCoronalArcsGeometry();
    this.arcsMat = new THREE.ShaderMaterial({
      vertexShader: STAR_ARCS_VERT,
      fragmentShader: STAR_ARCS_FRAG,
      uniforms: {
        uTime: this.uTime,
        uStarHeat: this.uStarHeat,
        uArcWave: { value: 0.1 },
        uBuildup: this.uBuildup,
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthTest: false,
      depthWrite: false,
    });
    this.arcsMesh = new THREE.Mesh(this.arcsGeo, this.arcsMat);
    this.arcsMesh.renderOrder = -89;
    this.arcsMesh.frustumCulled = false;
    this.scene.add(this.arcsMesh);

    // G5 — Kerr Black Hole (Celestial Pass, >= 900 m beyond 820 m track fade).
    this.bhHorizonGeo = new THREE.SphereGeometry(1, 24, 18);
    this.bhHorizonMat = new THREE.ShaderMaterial({
      vertexShader: BH_HORIZON_VERT,
      fragmentShader: BH_HORIZON_FRAG,
      uniforms: {
        uStarColor: this.uStarColor,
        uAccentColor: this.uAccentColor,
        uVisibility: { value: 0 },
      },
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    const bhHorizonMesh = new THREE.Mesh(this.bhHorizonGeo, this.bhHorizonMat);
    bhHorizonMesh.renderOrder = -85;
    bhHorizonMesh.frustumCulled = false;

    this.bhDiskGeo = new THREE.RingGeometry(1.05, 3.6, 64, 4);
    this.bhDiskMat = new THREE.ShaderMaterial({
      vertexShader: BH_DISK_VERT,
      fragmentShader: BH_DISK_FRAG,
      uniforms: {
        uTime: this.uTime,
        uCamPos: this.uCamPos,
        uStarColor: this.uStarColor,
        uAccentColor: this.uAccentColor,
        uDiskEnergy: { value: 0 },
        uVisibility: { value: 0 },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthTest: false,
      depthWrite: false,
    });
    const bhDiskMesh = new THREE.Mesh(this.bhDiskGeo, this.bhDiskMat);
    bhDiskMesh.rotation.set(1.18, 0.35, 0.25);
    bhDiskMesh.renderOrder = -84;
    bhDiskMesh.frustumCulled = false;

    this.bhGroup.add(bhHorizonMesh, bhDiskMesh);
    this.bhGroup.visible = false;
    this.scene.add(this.bhGroup);

    // G2 — Shared Quantum Ribbon Material.
    this.ribbonMat = new THREE.ShaderMaterial({
      vertexShader: RIBBON_VERT,
      fragmentShader: RIBBON_FRAG,
      uniforms: {
        uTime: this.uTime,
        uCamPos: this.uCamPos,
        uStarDir: this.uStarDir,
        uStarColor: this.uStarColor,
        uAccentColor: this.uAccentColor,
        uFilamentWave: { value: 0.1 },
        uFluxGlow: this.uFluxGlow,
        uGuideSpark: { value: 0.1 },
        uFadeRange: this.uFadeRange,
      },
      transparent: true,
      depthTest: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    // G3 — Shared Magnetic Induction Rings InstancedMesh (capacity 128).
    this.ringGeo = buildInductionRingGeometry();
    this.ringMetaAttr = new THREE.InstancedBufferAttribute(this.ringMetaArray, 2);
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
        uFluxGlow: this.uFluxGlow,
        uRingAccent: { value: 0.1 },
        uFadeRange: this.uFadeRange,
      },
      transparent: true,
      depthTest: true,
      depthWrite: true,
    });
    this.ringMesh = new THREE.InstancedMesh(this.ringGeo, this.ringMat, RING_CAPACITY);
    this.ringMesh.count = 0;
    this.ringMesh.frustumCulled = false;
    this.ringMesh.renderOrder = 2;
    this.scene.add(this.ringMesh);

    // G4 — Shared Crystalline Obsidian/Ice Asteroids InstancedMesh (capacity 384).
    this.astGeo = buildCrystalShardGeometry();
    this.astSpinAttr = new THREE.InstancedBufferAttribute(this.astSpinArray, 4);
    this.astGeo.setAttribute('aSpin', this.astSpinAttr);
    this.astMat = new THREE.ShaderMaterial({
      vertexShader: ASTEROID_VERT,
      fragmentShader: ASTEROID_FRAG,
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
    this.astMesh = new THREE.InstancedMesh(this.astGeo, this.astMat, ASTEROID_CAPACITY);
    this.astMesh.count = 0;
    this.astMesh.frustumCulled = false;
    this.astMesh.renderOrder = 1;
    this.scene.add(this.astMesh);

    // G6 — Ionic Comet (Main World Pass: opaque core + additive plasma tails, depth-tested).
    this.cometCoreGeo = new THREE.IcosahedronGeometry(30, 1);
    this.cometCoreMat = new THREE.ShaderMaterial({
      vertexShader: COMET_CORE_VERT,
      fragmentShader: COMET_CORE_FRAG,
      uniforms: {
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

    this.cometTailGeo = buildCometTailGeometry();
    this.cometTailMat = new THREE.ShaderMaterial({
      vertexShader: COMET_TAIL_VERT,
      fragmentShader: COMET_TAIL_FRAG,
      uniforms: {
        uTime: this.uTime,
        uStarColor: this.uStarColor,
        uAccentColor: this.uAccentColor,
        uTailGlow: { value: 0 },
        uVisibility: { value: 0 },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthTest: true,
      depthWrite: false,
    });
    this.cometTailMesh = new THREE.Mesh(this.cometTailGeo, this.cometTailMat);
    this.cometTailMesh.frustumCulled = false;
    this.cometTailMesh.renderOrder = 6;

    this.cometGroup.add(cometCoreMesh, this.cometTailMesh);
    this.cometGroup.visible = false;
    this.scene.add(this.cometGroup);

    // G7 — Foreground Star Dust & Ice Crystals (2,048 static vertices, world-space wrap).
    this.dustGeo = new THREE.BufferGeometry();
    const dustPos = new Float32Array(DUST_COUNT * 3);
    const dustSeed = new Float32Array(DUST_COUNT * 2);
    this.dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    this.dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(dustSeed, 2));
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
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthTest: true,
      depthWrite: false,
    });
    this.dustPoints = new THREE.Points(this.dustGeo, this.dustMat);
    this.dustPoints.frustumCulled = false;
    this.dustPoints.renderOrder = 10;
    this.scene.add(this.dustPoints);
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

  attach(ctx: ScenarioSceneContext): void {
    this.path = ctx.path;
    this.analysis = analyzeSolarLoom(ctx.timeline, ctx.worldSeed);

    // Fixed deep-space living star bearing (never tracks or chases camera).
    const [sx, sy, sz] = starDirectionAt(ctx.worldSeed);
    this.uStarDir.value.set(sx, sy, sz).normalize();

    // Seed G8 sky dome & G7 dust field deterministically.
    const skySeed = deriveSeed(ctx.worldSeed, 'sky-dome');
    this.skyMat.uniforms.uSalt!.value = rand(skySeed, 0);
    const rx = rand(skySeed, 1) * 2 - 1;
    const ry = 0.55 + rand(skySeed, 2) * 0.45;
    const rz = rand(skySeed, 3) * 2 - 1;
    (this.skyMat.uniforms.uRiftAxis!.value as THREE.Vector3).set(rx, ry, rz).normalize();
    this.populateDust(ctx.worldSeed);

    // Cache selected macro-events (0 when silent, 2 otherwise).
    this.bhEvent = this.analysis.macroEvents.find((e) => e.kind === 'kerr-black-hole');
    this.cometEvent = this.analysis.macroEvents.find((e) => e.kind === 'ionic-comet');
    this.riftEvent = this.analysis.macroEvents.find((e) => e.kind === 'nebula-rift');

    if (this.bhEvent) {
      const az = this.bhEvent.azimuthOffsetRad;
      const el = this.bhEvent.elevationOffsetRad;
      this.bhDir.set(Math.cos(el) * Math.sin(az), Math.sin(el), -Math.cos(el) * Math.cos(az)).normalize();
      // Keep Kerr Black Hole well separated from the star (> 24° angular separation).
      if (this.bhDir.dot(this.uStarDir.value) > Math.cos(24 * DEG)) {
        this.bhDir.x = -this.bhDir.x;
        this.bhDir.y = -this.bhDir.y * 0.5 + 0.15;
        this.bhDir.normalize();
      }
    }
  }

  addSegment(index: number, descriptor: unknown, _startDistance: number): void {
    const desc = descriptor as SolarLoomSegment;
    this.removeSegment(index);

    // 1. G2 Quantum Ribbon mesh from zero-copy interleaved transferable buffer.
    const geo = new THREE.BufferGeometry();
    const interleaved = new THREE.InterleavedBuffer(desc.ribbon.vertices, 8);
    geo.setAttribute('position', new THREE.InterleavedBufferAttribute(interleaved, 3, 0));
    geo.setAttribute('normal', new THREE.InterleavedBufferAttribute(interleaved, 3, 3));
    geo.setAttribute('uv', new THREE.InterleavedBufferAttribute(interleaved, 2, 6));
    geo.setAttribute('aModeAlpha', new THREE.BufferAttribute(desc.ribbon.modeAlpha, 1));
    geo.setIndex(new THREE.BufferAttribute(desc.ribbon.indices, 1));
    const mesh = new THREE.Mesh(geo, this.ribbonMat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    this.scene.add(mesh);
    this.ribbons.set(index, { mesh, geometry: geo });

    // 2. G3 Induction Rings pool update.
    if (desc.rings.count > 0) {
      this.ringSegments.set(index, {
        matrices: desc.rings.matrices,
        extra: desc.rings.meta,
        count: desc.rings.count,
      });
      this.rebuildRingPool();
    }

    // 3. G4 Crystalline Asteroids pool update.
    if (desc.asteroids.count > 0) {
      this.astSegments.set(index, {
        matrices: desc.asteroids.matrices,
        extra: desc.asteroids.spin,
        count: desc.asteroids.count,
      });
      this.rebuildAsteroidPool();
    }
  }

  removeSegment(index: number): void {
    const ribbon = this.ribbons.get(index);
    if (ribbon) {
      this.scene.remove(ribbon.mesh);
      ribbon.geometry.dispose();
      this.ribbons.delete(index);
    }
    if (this.ringSegments.delete(index)) {
      this.rebuildRingPool();
    }
    if (this.astSegments.delete(index)) {
      this.rebuildAsteroidPool();
    }
  }

  private rebuildRingPool(): void {
    let cursor = 0;
    for (const seg of this.ringSegments.values()) {
      for (let i = 0; i < seg.count && cursor < RING_CAPACITY; i++) {
        this.tmpMat4.fromArray(seg.matrices, i * 16);
        this.ringMesh.setMatrixAt(cursor, this.tmpMat4);
        this.ringMetaArray[cursor * 2] = seg.extra[i * 2]!;
        this.ringMetaArray[cursor * 2 + 1] = seg.extra[i * 2 + 1]!;
        cursor++;
      }
    }
    this.ringMesh.count = cursor;
    this.ringMesh.instanceMatrix.needsUpdate = true;
    this.ringMetaAttr.needsUpdate = true;
  }

  private rebuildAsteroidPool(): void {
    let cursor = 0;
    for (const seg of this.astSegments.values()) {
      for (let i = 0; i < seg.count && cursor < ASTEROID_CAPACITY; i++) {
        this.tmpMat4.fromArray(seg.matrices, i * 16);
        this.astMesh.setMatrixAt(cursor, this.tmpMat4);
        const o = i * 4;
        const d = cursor * 4;
        this.astSpinArray[d] = seg.extra[o]!;
        this.astSpinArray[d + 1] = seg.extra[o + 1]!;
        this.astSpinArray[d + 2] = seg.extra[o + 2]!;
        this.astSpinArray[d + 3] = seg.extra[o + 3]!;
        cursor++;
      }
    }
    this.astMesh.count = cursor;
    this.astMesh.instanceMatrix.needsUpdate = true;
    this.astSpinAttr.needsUpdate = true;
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
    let inClimax = 0;
    let slopeBias = 0;

    const a = this.analysis;
    if (a && !a.isSilent) {
      starHeat = sampleCurve(a.starHeat, a.rate, trackTime);
      section = sampleCurve(a.section, a.rate, trackTime);
      valley = sampleCurve(a.valley, a.rate, trackTime);
      buildup = sampleCurve(a.buildup, a.rate, trackTime);
      fluxEnv = sampleCurve(a.fluxEnvelope, a.rate, trackTime);
      inClimax = a.climaxSpans.some((s) => trackTime >= s.t0 && trackTime <= s.t1) ? 1 : 0;
      const slope = this.path ? this.path.slopeAt(trackTime) : 0;
      slopeBias = Math.max(-0.25, Math.min(0.25, -slope * 1.4));
    }

    // R5: Continuous Blue -> Golden-Amber -> Vivid Crimson Red Giant palette.
    this.uStarHeat.value = starHeat;
    this.uSlopeBias.value = slopeBias;
    this.uValleyClarity.value = a?.isSilent ? 0.8 : smoothstep(0, 1, valley);
    this.uBuildup.value = buildup;
    this.uFluxGlow.value = 0.10 + 0.90 * sigmoidResponse(fluxEnv, 5.5);
    evalStarColors(Math.max(0, Math.min(1, starHeat + slopeBias * 0.08)), this.uStarColor.value, this.uAccentColor.value);

    // G1 — Living Star position (strictly fixed deep-space direction) & angular radius (8.4°..14.7°).
    const baseRadiusDeg = a?.isSilent
      ? 8.4
      : Math.max(8.4, Math.min(14.7, 10.5 * (1 - 0.20 * valley + 0.40 * inClimax * section)));
    const coronaElasticity = 1 + 0.03 * (p.starCoronaPulse - 0.5) * 2;
    const starWorldRadius = STAR_DISTANCE * Math.tan(baseRadiusDeg * DEG);

    this.starMesh.position.copy(cameraPosition).addScaledVector(this.uStarDir.value, STAR_DISTANCE);
    this.starMesh.scale.setScalar(starWorldRadius);
    this.starMat.uniforms.uCoronaPulse!.value = p.starCoronaPulse;

    this.arcsMesh.position.copy(this.starMesh.position);
    this.arcsMesh.scale.setScalar(starWorldRadius * coronaElasticity);
    this.arcsMesh.rotation.set(trackTime * 0.06, trackTime * 0.09, trackTime * 0.04);
    this.arcsMat.uniforms.uArcWave!.value = p.starArcWave * (0.5 + 0.5 * section);

    // G2 — Quantum Ribbon live filament & guide accents.
    this.ribbonMat.uniforms.uFilamentWave!.value = p.ribbonFilamentWave * (0.5 + 0.5 * section);
    this.ribbonMat.uniforms.uGuideSpark!.value = p.ribbonGuideSpark;

    // G3 — Induction Rings micro accent.
    this.ringMat.uniforms.uRingAccent!.value = p.ringMicroAccent;

    // G4 — Crystalline Asteroids rim contrast.
    this.astMat.uniforms.uRimBoost!.value = p.asteroidRimBoost;

    // G5 — Kerr Black Hole (Celestial Pass, >= 900 m).
    if (this.bhEvent && a && !a.isSilent) {
      const vis =
        smoothstep(this.bhEvent.startS, this.bhEvent.startS + 8.0, trackTime) *
        smoothstep(this.bhEvent.endS, this.bhEvent.endS - 8.0, trackTime);
      this.bhVisibility = vis;
      this.bhGroup.visible = vis > 0.01;
      if (this.bhGroup.visible) {
        const approach = 0.72 + 0.28 * Math.exp(-Math.pow((trackTime - this.bhEvent.anchorTimeS) / 14.0, 2));
        const bhRadius = BH_DISTANCE * Math.tan((4.2 + 2.8 * approach) * DEG) * 0.34;
        this.bhGroup.position.copy(cameraPosition).addScaledVector(this.bhDir, BH_DISTANCE);
        this.bhGroup.scale.setScalar(bhRadius);
        this.bhHorizonMat.uniforms.uVisibility!.value = vis;
        this.bhDiskMat.uniforms.uVisibility!.value = vis;
        this.bhDiskMat.uniforms.uDiskEnergy!.value = p.blackHoleDiskEnergy;
      }
    } else {
      this.bhVisibility = 0;
      this.bhGroup.visible = false;
    }

    // G6 — Ionic Comet (Main World Pass, oblique ballistic chord >= 300 m clearance, tails away from Star).
    if (this.cometEvent && a && !a.isSilent && this.path?.poseAt) {
      const vis =
        smoothstep(this.cometEvent.startS, this.cometEvent.startS + 4.0, trackTime) *
        smoothstep(this.cometEvent.endS, this.cometEvent.endS - 5.0, trackTime);
      this.cometGroup.visible = vis > 0.01;
      if (this.cometGroup.visible) {
        const anchorPose = this.path.poseAt(this.cometEvent.anchorTimeS);
        const dtComet = trackTime - this.cometEvent.anchorTimeS;
        const sideSign = this.cometEvent.azimuthOffsetRad >= 0 ? 1 : -1;
        // Ballistic chord crossing high and obliquely >= 360 m clear of the spline centerline.
        const lateralOffset = sideSign * 380 - sideSign * dtComet * 18;
        const verticalOffset = 220 + dtComet * 6;
        const forwardOffset = 520 - dtComet * 14;

        this.cometGroup.position.set(
          anchorPose.x + lateralOffset,
          anchorPose.y + verticalOffset,
          anchorPose.z - forwardOffset,
        );
        // Guarantee strict >= 320 m clearance from current camera position as well.
        this.tmpVecA.subVectors(this.cometGroup.position, cameraPosition);
        const camDist = this.tmpVecA.length();
        if (camDist < 320) {
          this.tmpVecA.normalize().multiplyScalar(320);
          this.cometGroup.position.copy(cameraPosition).add(this.tmpVecA);
        }

        // Orient twin plasma tails (+Z local) strictly AWAY from uStarDir (-uStarDir).
        this.tmpVecB.copy(this.uStarDir.value).negate().normalize();
        this.tmpVecC.set(0, 0, 1);
        this.tmpQuat.setFromUnitVectors(this.tmpVecC, this.tmpVecB);
        this.cometTailMesh.quaternion.copy(this.tmpQuat);

        this.cometCoreMat.uniforms.uVisibility!.value = vis;
        this.cometTailMat.uniforms.uVisibility!.value = vis;
        this.cometTailMat.uniforms.uTailGlow!.value = p.cometTailGlow;
      }
    } else {
      this.cometGroup.visible = false;
    }

    // G7 — Foreground Dust & Ice Crystals.
    this.dustMat.uniforms.uDustSparkle!.value = p.dustSparkle;

    // G8 — Dense Nebula Rift macro-event boost + bounded ambient breath.
    this.skyMat.uniforms.uRiftBoost!.value = this.riftEvent && a && !a.isSilent ? 0.85 : 0.0;
    this.skyMat.uniforms.uDomeLift!.value = p.domeAmbientLift;
  }

  /** Computes screen-space projection of G5 Kerr Black Hole for conditional lensing (zero allocations). */
  private updateBlackHoleScreen(camera: THREE.PerspectiveCamera): void {
    if (!this.bhGroup.visible || this.bhVisibility <= 0.01) {
      this.bhScreen.set(0.5, 0.5, 0, 0);
      return;
    }
    // Check dot with camera forward so behind-camera projections are immediately rejected.
    this.tmpVecA.subVectors(this.bhGroup.position, camera.position);
    const dist = this.tmpVecA.length();
    camera.getWorldDirection(this.tmpVecB);
    if (dist < 1 || this.tmpVecA.dot(this.tmpVecB) <= 0) {
      this.bhScreen.set(0.5, 0.5, 0, 0);
      return;
    }
    this.tmpVecC.copy(this.bhGroup.position).project(camera);
    if (Math.abs(this.tmpVecC.x) > 1.35 || Math.abs(this.tmpVecC.y) > 1.35 || this.tmpVecC.z > 1.0) {
      this.bhScreen.set(0.5, 0.5, 0, 0);
      return;
    }
    const uvX = this.tmpVecC.x * 0.5 + 0.5;
    const uvY = this.tmpVecC.y * 0.5 + 0.5;
    const halfFovRad = camera.fov * 0.5 * DEG;
    const apparentR = (this.bhGroup.scale.x / Math.max(1, dist * Math.tan(halfFovRad))) * 0.5;
    const edgeFade =
      (1 - smoothstep(0.85, 1.35, Math.abs(this.tmpVecC.x))) *
      (1 - smoothstep(0.85, 1.35, Math.abs(this.tmpVecC.y)));
    this.bhScreen.set(uvX, uvY, Math.max(0.015, Math.min(0.18, apparentR)), this.bhVisibility * edgeFade);
  }

  /** Renders via SolarPost HDR pipeline when enabled, or direct render for Milestone 1 verification. */
  render(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera): void {
    renderer.getDrawingBufferSize(this.tmpSize);
    const halfFovRad = camera.fov * 0.5 * DEG;
    this.dustMat.uniforms.uProjScale!.value = (0.5 * this.tmpSize.y) / Math.max(0.1, Math.tan(halfFovRad));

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
    this.ringSegments.clear();
    this.astSegments.clear();

    this.skyGeo.dispose();
    this.skyMat.dispose();
    this.starGeo.dispose();
    this.starMat.dispose();
    this.arcsGeo.dispose();
    this.arcsMat.dispose();
    this.ribbonMat.dispose();
    this.ringGeo.dispose();
    this.ringMat.dispose();
    this.ringMesh.dispose();
    this.astGeo.dispose();
    this.astMat.dispose();
    this.astMesh.dispose();
    this.bhHorizonGeo.dispose();
    this.bhHorizonMat.dispose();
    this.bhDiskGeo.dispose();
    this.bhDiskMat.dispose();
    this.cometCoreGeo.dispose();
    this.cometCoreMat.dispose();
    this.cometTailGeo.dispose();
    this.cometTailMat.dispose();
    this.dustGeo.dispose();
    this.dustMat.dispose();
    this.post?.dispose();
  }
}
