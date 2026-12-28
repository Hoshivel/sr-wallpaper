// Axial hex math for the 37-hex (radius 3) floating island grid.
import type { HexCoord } from "./types.ts";

export const ISLAND_RADIUS = 3;

export const HEX_DIRS: readonly HexCoord[] = [
  { q: 1, r: 0 },
  { q: 1, r: -1 },
  { q: 0, r: -1 },
  { q: -1, r: 0 },
  { q: -1, r: 1 },
  { q: 0, r: 1 },
];

export function hexKey(q: number, r: number): string {
  return `${q},${r}`;
}

export function parseHexKey(key: string): HexCoord {
  const [qs, rs] = key.split(",");
  return { q: Number(qs), r: Number(rs) };
}

export function hexDist(a: HexCoord, b: HexCoord): number {
  const dq = a.q - b.q;
  const dr = a.r - b.r;
  const ds = -a.q - a.r - (-b.q - b.r);
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(ds)) / 2;
}

export function hexNeighbors(q: number, r: number): HexCoord[] {
  return HEX_DIRS.map((d) => ({ q: q + d.q, r: r + d.r }));
}

export function hexRing(center: HexCoord, radius: number): HexCoord[] {
  if (radius <= 0) return [{ q: center.q, r: center.r }];
  const out: HexCoord[] = [];
  let q = center.q + HEX_DIRS[4].q * radius;
  let r = center.r + HEX_DIRS[4].r * radius;
  for (let side = 0; side < 6; side++) {
    for (let step = 0; step < radius; step++) {
      out.push({ q, r });
      q += HEX_DIRS[side].q;
      r += HEX_DIRS[side].r;
    }
  }
  return out;
}

export function hexDisk(radius: number): HexCoord[] {
  const coords: HexCoord[] = [];
  for (let r = -radius; r <= radius; r++) {
    const qMin = Math.max(-radius, -r - radius);
    const qMax = Math.min(radius, -r + radius);
    for (let q = qMin; q <= qMax; q++) {
      coords.push({ q, r });
    }
  }
  // Sort back-to-front for isometric painter's order (y = 1.5 * r).
  coords.sort((a, b) => a.r - b.r || a.q - b.q);
  return coords;
}

/** Canonical 37-hex floating island coordinates sorted back-to-front. */
export const ISLAND_COORDS: readonly HexCoord[] = hexDisk(ISLAND_RADIUS);

export function isOnIsland(q: number, r: number): boolean {
  return hexDist({ q, r }, { q: 0, r: 0 }) <= ISLAND_RADIUS;
}

/** Pointy-top axial coordinate to normalized 2D plane (hex radius = 1). */
export function axialToFlat(q: number, r: number): { x: number; y: number } {
  const x = Math.sqrt(3) * (q + r / 2);
  const y = 1.5 * r;
  return { x, y };
}
