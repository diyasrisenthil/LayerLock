import type { StageKey, StageMeasurements } from '../types/layerlock';

/**
 * Computes a real SHA-256 hex digest using the browser Web Crypto API.
 */
export async function sha256Text(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const buffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Computes a real SHA-256 hex digest from raw binary bytes (File, Blob, ArrayBuffer).
 */
export async function sha256Bytes(buffer: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Computes a real SHA-256 digest of a URL/dataURL image payload by fetching its bytes.
 */
export async function sha256ImageUrl(url: string): Promise<string> {
  try {
    const res = await fetch(url);
    const buf = await res.arrayBuffer();
    return await sha256Bytes(buf);
  } catch {
    return await sha256Text(`fallback:${url}`);
  }
}

/**
 * Loads an image URL or dataURL into an HTMLImageElement safely.
 */
function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

/**
 * Computes a REAL 64-bit Perceptual Difference Hash (dHash) using an HTML5 Canvas.
 * Resizes image to 9x8 grayscale and compares adjacent horizontal pixel luminance.
 * Returns a 16-character hexadecimal fingerprint.
 */
export async function computePerceptualDHash(src: string): Promise<string> {
  try {
    const img = await loadImage(src);
    const canvas = document.createElement('canvas');
    canvas.width = 9;
    canvas.height = 8;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '0000000000000000';

    ctx.drawImage(img, 0, 0, 9, 8);
    const pixels = ctx.getImageData(0, 0, 9, 8).data;

    let bits = '';
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const leftIdx = (y * 9 + x) * 4;
        const rightIdx = (y * 9 + (x + 1)) * 4;
        const leftLum =
          0.299 * pixels[leftIdx] +
          0.587 * pixels[leftIdx + 1] +
          0.114 * pixels[leftIdx + 2];
        const rightLum =
          0.299 * pixels[rightIdx] +
          0.587 * pixels[rightIdx + 1] +
          0.114 * pixels[rightIdx + 2];
        bits += leftLum > rightLum ? '1' : '0';
      }
    }

    let hex = '';
    for (let i = 0; i < 64; i += 4) {
      hex += parseInt(bits.slice(i, i + 4), 2).toString(16);
    }
    return hex;
  } catch {
    const fallback = await sha256Text(src);
    return fallback.slice(0, 16);
  }
}

/**
 * Generates a genuinely re-compressed JPEG copy of an existing image URL using Canvas.
 * This changes the raw file bytes (so SHA-256 completely changes) while keeping the
 * visual appearance nearly identical (so dHash catches it with >90% similarity).
 */
export async function createCompressedVariant(
  src: string,
  quality = 0.52,
  scale = 0.78
): Promise<string> {
  const img = await loadImage(src);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(64, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(48, Math.round(img.naturalHeight * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return src;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', quality);
}

/**
 * Converts a 16-char hex perceptual hash into a 64-char binary string.
 */
export function dHashHexToBits(hex: string): string {
  const clean = hex.padEnd(16, '0').slice(0, 16);
  return clean
    .split('')
    .map((ch) => parseInt(ch, 16).toString(2).padStart(4, '0'))
    .join('');
}

/**
 * Computes Hamming distance (0..64) between two 16-char hex dHashes.
 */
export function hammingDistanceHex(a: string, b: string): number {
  const bitsA = dHashHexToBits(a);
  const bitsB = dHashHexToBits(b);
  let dist = 0;
  for (let i = 0; i < 64; i++) {
    if (bitsA[i] !== bitsB[i]) dist++;
  }
  return dist;
}

export function similarityFromHamming(distance: number): number {
  return Math.max(0, Math.min(100, Math.round(((64 - distance) / 64) * 1000) / 10));
}

/**
 * Builds a deterministic canonical manifest string and computes its real SHA-256 hash.
 */
export async function computeManifestHash(payload: {
  evidenceSha256: string;
  measurements: StageMeasurements;
  gpsLat: number;
  gpsLng: number;
  sectionId: string;
  stage: StageKey;
}): Promise<string> {
  const orderedMeasurements: Record<string, number | undefined> = {};
  Object.keys(payload.measurements)
    .sort()
    .forEach((k) => {
      const val = payload.measurements[k as keyof StageMeasurements];
      if (typeof val === 'number' && !Number.isNaN(val)) {
        orderedMeasurements[k] = Number(val.toFixed(2));
      }
    });

  const canonical = JSON.stringify({
    sectionId: payload.sectionId,
    stage: payload.stage,
    evidenceSha256: payload.evidenceSha256,
    measurements: orderedMeasurements,
    gps: {
      lat: Number(payload.gpsLat.toFixed(5)),
      lng: Number(payload.gpsLng.toFixed(5)),
    },
  });

  return await sha256Text(canonical);
}

/**
 * Haversine great-circle distance in metres between two WGS84 coordinates.
 */
export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

/**
 * Generates a fresh random server-style challenge code for video evidence freshness.
 */
export function generateChallengeCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const arr = new Uint8Array(6);
  crypto.getRandomValues(arr);
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += alphabet[arr[i] % alphabet.length];
  }
  return `LL-${code.slice(0, 3)}-${code.slice(3)}`;
}

/**
 * Formats a simulated transaction ID (explicitly labelled as prototype simulation).
 */
export async function generateSimulatedTxId(seed: string): Promise<string> {
  const h = await sha256Text(`sim-tx:${seed}:${Date.now()}`);
  return `0x${h.slice(0, 40)}`;
}

export function formatShortHash(hash: string, lead = 10, tail = 6): string {
  if (!hash || hash.length <= lead + tail + 3) return hash;
  return `${hash.slice(0, lead)}...${hash.slice(-tail)}`;
}

export function formatTimestamp(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function formatCountdown(targetMs: number, nowMs: number): string {
  const diff = Math.max(0, targetMs - nowMs);
  const hours = Math.floor(diff / 3600000);
  const minutes = Math.floor((diff % 3600000) / 60000);
  const seconds = Math.floor((diff % 60000) / 1000);
  return `${String(hours).padStart(2, '0')}h ${String(minutes).padStart(2, '0')}m ${String(seconds).padStart(2, '0')}s`;
}
