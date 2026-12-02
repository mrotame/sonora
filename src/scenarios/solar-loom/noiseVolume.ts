// The Solar Loom: pure, Worker- and Node-safe periodic 3D noise volume (64^3 RGBA, 1.0 MiB).
// Zero Three.js or DOM imports; 100% deterministic integer hashes (zero Math.random).
// Channels:
//   R: Billowy Perlin-Worley nebula/cloud density (4 + 8 gradient octaves eroded by cellular billows)
//   G: Sharp cellular Worley/convective ridge pattern (8 + 16 octaves: solar granulation, comet filaments, BH spirals)
//   B: High-frequency turbulence detail (16 gradient + 16 Worley: prominences, rock roughness, wispy edges)
//   A: Coarse dark-dust absorption clumping (4 + 8 soft clumps for light-absorbing nebula cores)

export const NOISE_VOLUME_SIZE = 64;

function hash3(x: number, y: number, z: number, salt: number): number {
  let h =
    Math.imul(x, 0x8da6b343) ^
    Math.imul(y, 0xd8163841) ^
    Math.imul(z, 0xcb1ab31f) ^
    Math.imul(salt, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

const wrap = (i: number, n: number): number => ((i % n) + n) % n;
const fade = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const remap = (v: number, lo: number, hi: number): number =>
  hi > lo ? clamp01((v - lo) / (hi - lo)) : 0.5;

const GRAD = [
  [1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0],
  [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1],
  [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1],
] as const;

function perlin3(x: number, y: number, z: number, p: number, salt: number): number {
  const px = x * p;
  const py = y * p;
  const pz = z * p;
  const ix = Math.floor(px);
  const iy = Math.floor(py);
  const iz = Math.floor(pz);
  const fx = px - ix;
  const fy = py - iy;
  const fz = pz - iz;
  const dot = (cx: number, cy: number, cz: number): number => {
    const g = GRAD[Math.floor(hash3(wrap(ix + cx, p), wrap(iy + cy, p), wrap(iz + cz, p), salt) * 12)]!;
    return g[0] * (fx - cx) + g[1] * (fy - cy) + g[2] * (fz - cz);
  };
  const u = fade(fx);
  const v = fade(fy);
  const w = fade(fz);
  return lerp(
    lerp(lerp(dot(0, 0, 0), dot(1, 0, 0), u), lerp(dot(0, 1, 0), dot(1, 1, 0), u), v),
    lerp(lerp(dot(0, 0, 1), dot(1, 0, 1), u), lerp(dot(0, 1, 1), dot(1, 1, 1), u), v),
    w,
  );
}

function featurePoints(cells: number, salt: number): Float32Array {
  const pts = new Float32Array(cells * cells * cells * 3);
  for (let z = 0; z < cells; z++) {
    for (let y = 0; y < cells; y++) {
      for (let x = 0; x < cells; x++) {
        const i = (x + cells * (y + cells * z)) * 3;
        pts[i] = hash3(x, y, z, salt);
        pts[i + 1] = hash3(x, y, z, salt + 1);
        pts[i + 2] = hash3(x, y, z, salt + 2);
      }
    }
  }
  return pts;
}

function worley3(x: number, y: number, z: number, cells: number, pts: Float32Array): number {
  const px = x * cells;
  const py = y * cells;
  const pz = z * cells;
  const ix = Math.floor(px);
  const iy = Math.floor(py);
  const iz = Math.floor(pz);
  let best = 9;
  for (let dz = -1; dz <= 1; dz++) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const cx = ix + dx;
        const cy = iy + dy;
        const cz = iz + dz;
        const idx = (wrap(cx, cells) + cells * (wrap(cy, cells) + cells * wrap(cz, cells))) * 3;
        const ex = cx + pts[idx]! - px;
        const ey = cy + pts[idx + 1]! - py;
        const ez = cz + pts[idx + 2]! - pz;
        const d2 = ex * ex + ey * ey + ez * ez;
        if (d2 < best) best = d2;
      }
    }
  }
  return Math.min(1, Math.sqrt(best));
}

/** Builds a deterministic, periodic `size^3` RGBA volume ready for `THREE.Data3DTexture`. */
export function buildCosmicNoiseVolume(size = NOISE_VOLUME_SIZE): Uint8Array {
  const n = size * size * size;
  const raw = new Float32Array(n * 4);
  const w4 = featurePoints(4, 17);
  const w8 = featurePoints(8, 41);
  const w16 = featurePoints(16, 73);

  for (let k = 0; k < size; k++) {
    const z = k / size;
    for (let j = 0; j < size; j++) {
      const y = j / size;
      for (let i = 0; i < size; i++) {
        const x = i / size;
        const p4 = perlin3(x, y, z, 4, 3);
        const p8 = perlin3(x, y, z, 8, 7);
        const p16 = perlin3(x, y, z, 16, 13);

        const c4 = 1 - worley3(x, y, z, 4, w4);
        const c8 = 1 - worley3(x, y, z, 8, w8);
        const c16 = 1 - worley3(x, y, z, 16, w16);

        const o = (i + size * (j + size * k)) * 4;
        // R: Billowy Perlin-Worley nebula cloud density
        const pBase = 0.5 + 0.5 * (p4 * 0.62 + p8 * 0.28 + p16 * 0.10);
        const billow = c4 * 0.60 + c8 * 0.28 + c16 * 0.12;
        raw[o] = remap(pBase, -(1 - billow) * 0.85, 1);

        // G: Sharp cellular convective / filamentary structure (solar cells, BH spirals, comet streaks)
        raw[o + 1] = c8 * 0.68 + c16 * 0.32;

        // B: High-frequency turbulence detail (prominence curls, rock bump, fine cloud edges)
        raw[o + 2] = (0.5 + 0.5 * p16) * 0.52 + c16 * 0.48;

        // A: Coarse dark-dust clumping (light-absorbing nebula cores)
        const pDust = 0.5 + 0.5 * (p4 * 0.72 + p8 * 0.28);
        raw[o + 3] = pDust * 0.55 + c4 * 0.45;
      }
    }
  }

  // Stretch each channel independently across its 1st..99th percentile into [0, 255].
  const out = new Uint8Array(n * 4);
  const scratch = new Float32Array(n);
  for (let ch = 0; ch < 4; ch++) {
    for (let i = 0; i < n; i++) scratch[i] = raw[i * 4 + ch]!;
    scratch.sort();
    const lo = scratch[Math.floor(n * 0.01)]!;
    const hi = scratch[Math.floor(n * 0.99)]!;
    for (let i = 0; i < n; i++) {
      out[i * 4 + ch] = Math.round(remap(raw[i * 4 + ch]!, lo, hi) * 255);
    }
  }
  return out;
}
