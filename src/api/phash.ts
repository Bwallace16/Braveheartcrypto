/**
 * Perceptual Hash (pHash) implementation using DCT.
 *
 * Algorithm:
 *  1. Resize image to 32x32 grayscale
 *  2. Apply 2D Discrete Cosine Transform
 *  3. Take top-left 8x8 block (low-frequency coefficients)
 *  4. Compute mean of the 64 values (excluding DC component at [0,0])
 *  5. Build 64-bit hash: bit=1 if value >= mean, else 0
 *
 * Hamming distance <= 10 → similar image (~90%+ accuracy threshold)
 * Hamming distance == 0  → identical or near-identical
 */

import sharp from "sharp";

const HASH_SIZE = 8;    // final hash is HASH_SIZE² bits
const SAMPLE_SIZE = 32; // resize target before DCT

/** Compute 2D DCT of a SAMPLE_SIZE×SAMPLE_SIZE matrix */
function dct2d(pixels: Float64Array): Float64Array {
  const N = SAMPLE_SIZE;
  const out = new Float64Array(N * N);

  // Row DCT
  const rowDct = new Float64Array(N * N);
  for (let y = 0; y < N; y++) {
    for (let u = 0; u < N; u++) {
      let sum = 0;
      for (let x = 0; x < N; x++) {
        sum += pixels[y * N + x] * Math.cos(((2 * x + 1) * u * Math.PI) / (2 * N));
      }
      rowDct[y * N + u] = sum;
    }
  }

  // Column DCT
  for (let u = 0; u < N; u++) {
    for (let v = 0; v < N; v++) {
      let sum = 0;
      for (let y = 0; y < N; y++) {
        sum += rowDct[y * N + u] * Math.cos(((2 * y + 1) * v * Math.PI) / (2 * N));
      }
      out[v * N + u] = sum;
    }
  }

  return out;
}

/** Compute pHash from raw image buffer. Returns 64-bit hash as BigInt */
export async function computePhash(imageBuffer: Buffer): Promise<bigint> {
  // Resize to SAMPLE_SIZE×SAMPLE_SIZE and convert to grayscale
  const resized = await sharp(imageBuffer)
    .resize(SAMPLE_SIZE, SAMPLE_SIZE, { fit: "fill" })
    .grayscale()
    .raw()
    .toBuffer();

  const pixels = new Float64Array(SAMPLE_SIZE * SAMPLE_SIZE);
  for (let i = 0; i < resized.length; i++) {
    pixels[i] = resized[i];
  }

  // Apply DCT
  const dct = dct2d(pixels);

  // Extract top-left HASH_SIZE×HASH_SIZE block
  const lowFreq = new Float64Array(HASH_SIZE * HASH_SIZE);
  for (let y = 0; y < HASH_SIZE; y++) {
    for (let x = 0; x < HASH_SIZE; x++) {
      lowFreq[y * HASH_SIZE + x] = dct[y * SAMPLE_SIZE + x];
    }
  }

  // Compute mean (skip DC component at index 0)
  let sum = 0;
  for (let i = 1; i < lowFreq.length; i++) sum += lowFreq[i];
  const mean = sum / (lowFreq.length - 1);

  // Build hash
  let hash = 0n;
  for (let i = 0; i < lowFreq.length; i++) {
    hash = (hash << 1n) | (lowFreq[i] >= mean ? 1n : 0n);
  }

  return hash;
}

/** Hamming distance between two pHashes */
export function hammingDistance(a: bigint, b: bigint): number {
  let diff = a ^ b;
  let dist = 0;
  while (diff > 0n) {
    dist += Number(diff & 1n);
    diff >>= 1n;
  }
  return dist;
}

/** Convert pHash bigint to hex string */
export function hashToHex(hash: bigint): string {
  return hash.toString(16).padStart(16, "0");
}

/** Convert hex string back to bigint */
export function hexToHash(hex: string): bigint {
  return BigInt("0x" + hex);
}

/**
 * Similarity score (0–1) based on Hamming distance.
 * distance 0  → 1.0 (identical)
 * distance 10 → ~0.84 (similar, our 90% threshold boundary)
 * distance 32 → ~0.5 (unrelated)
 */
export function similarityScore(a: bigint, b: bigint): number {
  const dist = hammingDistance(a, b);
  return Math.max(0, 1 - dist / 64);
}
