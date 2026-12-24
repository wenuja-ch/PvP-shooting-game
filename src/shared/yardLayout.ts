import { createCylinderCollider, createObbCollider } from '../game/collision.ts';
import type { SpawnPoint, YardCollider } from '../game/types.ts';

export const ARENA_HALF_SIZE = 23.5;

export interface TruckPlacement {
  x: number;
  z: number;
  rot: number;
  paintIdx: number;
  boxCargo: boolean;
  spawnOffset: [number, number];
}

export interface CarPlacement {
  x: number;
  z: number;
  rot: number;
  paintIdx: number;
  missingWheel: boolean;
  hasSpawn: boolean;
}

export interface TyrePlacement {
  x: number;
  z: number;
  count: number;
  leaning: boolean;
  rotY: number;
}

export interface DrumPlacement {
  x: number;
  z: number;
  colorIdx: number;
  tipped: boolean;
  rotY: number;
}

export interface PlayerSpawnSlot {
  x: number;
  z: number;
  yaw: number;
  colorHex: string;
}

export const PLAYER_SPAWN_SLOTS: PlayerSpawnSlot[] = [
  { x: 0, z: 4.5, yaw: 0, colorHex: '#f59e0b' },
  { x: -2.4, z: 4.1, yaw: -0.1, colorHex: '#38bdf8' },
  { x: 2.4, z: 4.1, yaw: 0.1, colorHex: '#34d399' },
  { x: 0, z: 1.9, yaw: 0, colorHex: '#fb7185' },
];

export const TRUCK_PLACEMENTS: TruckPlacement[] = [
  {
    x: -13.5,
    z: -12.0,
    rot: 0.42,
    paintIdx: 1,
    boxCargo: true,
    spawnOffset: [-3.4, -2.8],
  },
  {
    x: 13.8,
    z: -9.5,
    rot: -0.58,
    paintIdx: 3,
    boxCargo: false,
    spawnOffset: [3.2, -3.2],
  },
  {
    x: 10.5,
    z: 14.0,
    rot: 2.45,
    paintIdx: 2,
    boxCargo: true,
    spawnOffset: [2.8, 3.4],
  },
];

export const CAR_PLACEMENTS: CarPlacement[] = [
  { x: -3.2, z: -15.5, rot: 1.48, paintIdx: 0, missingWheel: true, hasSpawn: true },
  { x: 5.4, z: -15.2, rot: -1.25, paintIdx: 5, missingWheel: false, hasSpawn: true },
  { x: -16.0, z: 2.8, rot: 0.18, paintIdx: 2, missingWheel: false, hasSpawn: true },
  { x: -10.8, z: 14.5, rot: 0.88, paintIdx: 4, missingWheel: true, hasSpawn: true },
  { x: 16.5, z: 3.4, rot: -0.22, paintIdx: 1, missingWheel: true, hasSpawn: true },
  { x: -7.5, z: -4.2, rot: 0.65, paintIdx: 3, missingWheel: false, hasSpawn: false },
  { x: 7.4, z: 5.2, rot: -0.92, paintIdx: 0, missingWheel: false, hasSpawn: false },
];

export const TYRE_PLACEMENTS: TyrePlacement[] = [
  { x: -2.5, z: -7.8, count: 4, leaning: true, rotY: 0.3 },
  { x: 6.8, z: -5.6, count: 3, leaning: false, rotY: 1.2 },
  { x: -12.2, z: 6.2, count: 5, leaning: true, rotY: 0.8 },
  { x: -1.8, z: 13.8, count: 4, leaning: true, rotY: 2.1 },
  { x: 13.2, z: -1.5, count: 4, leaning: false, rotY: 0.5 },
  { x: -18.2, z: -5.5, count: 5, leaning: true, rotY: 1.5 },
  { x: 18.2, z: 11.2, count: 4, leaning: false, rotY: 2.4 },
];

export const DRUM_PLACEMENTS: DrumPlacement[] = [
  { x: -4.8, z: 4.6, colorIdx: 0, tipped: false, rotY: 0 },
  { x: -4.0, z: 5.1, colorIdx: 2, tipped: false, rotY: 0.8 },
  { x: -5.3, z: 5.4, colorIdx: 1, tipped: true, rotY: 0.5 },

  { x: 4.4, z: -2.8, colorIdx: 1, tipped: false, rotY: 0 },
  { x: 5.15, z: -2.3, colorIdx: 0, tipped: false, rotY: 1.2 },

  { x: 1.8, z: 8.2, colorIdx: 2, tipped: false, rotY: 0 },
  { x: 2.6, z: 8.55, colorIdx: 3, tipped: false, rotY: 0.4 },
  { x: 1.4, z: 9.0, colorIdx: 0, tipped: false, rotY: 1.1 },

  { x: -10.2, z: -7.8, colorIdx: 3, tipped: false, rotY: 0 },
  { x: -9.4, z: -8.2, colorIdx: 0, tipped: false, rotY: 0.9 },
  { x: 10.2, z: -6.4, colorIdx: 2, tipped: false, rotY: 0 },
  { x: 10.8, z: -5.7, colorIdx: 1, tipped: true, rotY: 1.4 },
  { x: -14.2, z: 10.6, colorIdx: 0, tipped: false, rotY: 0 },
  { x: -13.4, z: 11.0, colorIdx: 3, tipped: false, rotY: 0.6 },
  { x: 14.0, z: 8.8, colorIdx: 1, tipped: false, rotY: 0 },
  { x: 14.7, z: 8.3, colorIdx: 2, tipped: false, rotY: 0.3 },
  { x: -1.2, z: -12.4, colorIdx: 0, tipped: false, rotY: 0 },
  { x: 8.2, z: 1.2, colorIdx: 3, tipped: false, rotY: 0.7 },
];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function buildSharedYardCollisionData(): {
  colliders: YardCollider[];
  spawnPoints: SpawnPoint[];
  arenaHalfSize: number;
} {
  const colliders: YardCollider[] = [];
  const spawnPoints: SpawnPoint[] = [];

  for (const spec of TRUCK_PLACEMENTS) {
    const offsetZ = 0.35;
    const cx = spec.x + Math.sin(spec.rot) * offsetZ;
    const cz = spec.z + Math.cos(spec.rot) * offsetZ;
    colliders.push(createObbCollider(cx, cz, 2.6, 7.35, spec.rot, 2.95));

    const sx = clamp(
      spec.x + spec.spawnOffset[0],
      -ARENA_HALF_SIZE + 2.2,
      ARENA_HALF_SIZE - 2.2,
    );
    const sz = clamp(
      spec.z + spec.spawnOffset[1],
      -ARENA_HALF_SIZE + 2.2,
      ARENA_HALF_SIZE - 2.2,
    );
    const len = Math.hypot(sx, sz) || 1;
    spawnPoints.push({ x: sx, z: sz, outwardX: -sx / len, outwardZ: -sz / len });
  }

  for (const spec of CAR_PLACEMENTS) {
    colliders.push(createObbCollider(spec.x, spec.z, 2.1, 4.5, spec.rot, 1.62));
    if (spec.hasSpawn) {
      const len = Math.hypot(spec.x, spec.z) || 1;
      const ax = spec.x / len;
      const az = spec.z / len;
      const sx = clamp(
        spec.x + ax * 3.1,
        -ARENA_HALF_SIZE + 2.0,
        ARENA_HALF_SIZE - 2.0,
      );
      const sz = clamp(
        spec.z + az * 3.1,
        -ARENA_HALF_SIZE + 2.0,
        ARENA_HALF_SIZE - 2.0,
      );
      spawnPoints.push({ x: sx, z: sz, outwardX: -ax, outwardZ: -az });
    }
  }

  for (const spec of TYRE_PLACEMENTS) {
    const r = spec.leaning ? 0.82 : 0.62;
    colliders.push(createCylinderCollider(spec.x, spec.z, r, spec.count * 0.34));
  }

  for (const spec of DRUM_PLACEMENTS) {
    colliders.push(
      createCylinderCollider(
        spec.x,
        spec.z,
        spec.tipped ? 0.56 : 0.42,
        spec.tipped ? 0.72 : 1.05,
      ),
    );
  }

  return { colliders, spawnPoints, arenaHalfSize: ARENA_HALF_SIZE };
}

/**
 * Pure 3D ray intersection against all oriented boxes, cylinders, and the
 * perimeter fence so the multiplayer server can authoritatively block shots
 * behind vehicles and oil drums without requiring Three.js on the server.
 */
export function raycastYardObstacles(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  colliders: YardCollider[],
  arenaHalfSize: number,
  maxDist = 110,
): number {
  let closest = maxDist;

  // Perimeter fence walls (height 3.1m)
  const fenceHeight = 3.1;
  if (Math.abs(dx) > 1e-6) {
    for (const wx of [-arenaHalfSize, arenaHalfSize]) {
      const t = (wx - ox) / dx;
      if (t > 0.05 && t < closest) {
        const hy = oy + dy * t;
        const hz = oz + dz * t;
        if (hy >= 0 && hy <= fenceHeight && Math.abs(hz) <= arenaHalfSize + 0.1) {
          closest = t;
        }
      }
    }
  }
  if (Math.abs(dz) > 1e-6) {
    for (const wz of [-arenaHalfSize, arenaHalfSize]) {
      const t = (wz - oz) / dz;
      if (t > 0.05 && t < closest) {
        const hy = oy + dy * t;
        const hx = ox + dx * t;
        if (hy >= 0 && hy <= fenceHeight && Math.abs(hx) <= arenaHalfSize + 0.1) {
          closest = t;
        }
      }
    }
  }

  // Vehicles, trucks, stacked tyres & oil drums
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (c.type === 'obb') {
      // Transform ray origin & direction into OBB local space
      const rx = ox - c.x;
      const rz = oz - c.z;
      const lox = rx * c.cos - rz * c.sin;
      const loz = rx * c.sin + rz * c.cos;
      const ldx = dx * c.cos - dz * c.sin;
      const ldz = dx * c.sin + dz * c.cos;

      let tMin = 0.05;
      let tMax = closest;

      // X slab
      if (Math.abs(ldx) < 1e-6) {
        if (lox < -c.halfWidth || lox > c.halfWidth) continue;
      } else {
        let t1 = (-c.halfWidth - lox) / ldx;
        let t2 = (c.halfWidth - lox) / ldx;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        tMin = Math.max(tMin, t1);
        tMax = Math.min(tMax, t2);
        if (tMin > tMax) continue;
      }

      // Y slab [0, c.height]
      if (Math.abs(dy) < 1e-6) {
        if (oy < 0 || oy > c.height) continue;
      } else {
        let t1 = (0 - oy) / dy;
        let t2 = (c.height - oy) / dy;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        tMin = Math.max(tMin, t1);
        tMax = Math.min(tMax, t2);
        if (tMin > tMax) continue;
      }

      // Z slab
      if (Math.abs(ldz) < 1e-6) {
        if (loz < -c.halfDepth || loz > c.halfDepth) continue;
      } else {
        let t1 = (-c.halfDepth - loz) / ldz;
        let t2 = (c.halfDepth - loz) / ldz;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        tMin = Math.max(tMin, t1);
        tMax = Math.min(tMax, t2);
        if (tMin > tMax) continue;
      }

      if (tMin > 0.05 && tMin < closest) {
        closest = tMin;
      }
    } else {
      // Finite vertical cylinder [0, c.height]
      const rx = ox - c.x;
      const rz = oz - c.z;
      const a = dx * dx + dz * dz;
      if (a > 1e-8) {
        const b = 2 * (rx * dx + rz * dz);
        const k = rx * rx + rz * rz - c.radius * c.radius;
        const disc = b * b - 4 * a * k;
        if (disc >= 0) {
          const sqrtD = Math.sqrt(disc);
          const t1 = (-b - sqrtD) / (2 * a);
          const t2 = (-b + sqrtD) / (2 * a);
          const t = t1 > 0.05 ? t1 : t2;
          if (t > 0.05 && t < closest) {
            const hy = oy + dy * t;
            if (hy >= 0 && hy <= c.height) {
              closest = t;
            }
          }
        }
      }
      // Top cap disk check
      if (dy < -1e-6) {
        const tCap = (c.height - oy) / dy;
        if (tCap > 0.05 && tCap < closest) {
          const hx = ox + dx * tCap - c.x;
          const hz = oz + dz * tCap - c.z;
          if (hx * hx + hz * hz <= c.radius * c.radius) {
            closest = tCap;
          }
        }
      }
    }
  }

  return closest;
}

export function raycastSphere(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  cx: number,
  cy: number,
  cz: number,
  radius: number,
  maxDist: number,
): number | null {
  const rx = ox - cx;
  const ry = oy - cy;
  const rz = oz - cz;
  const b = rx * dx + ry * dy + rz * dz;
  const c = rx * rx + ry * ry + rz * rz - radius * radius;
  const disc = b * b - c;
  if (disc < 0) return null;
  const sqrtD = Math.sqrt(disc);
  const t1 = -b - sqrtD;
  const t2 = -b + sqrtD;
  const t = t1 > 0.05 ? t1 : t2;
  if (t > 0.05 && t < maxDist) return t;
  return null;
}
