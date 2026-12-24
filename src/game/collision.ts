import type {
  CylinderCollider,
  OrientedBoxCollider,
  YardCollider,
} from './types';

export function createObbCollider(
  x: number,
  z: number,
  width: number,
  depth: number,
  rotationY: number,
  height: number,
): OrientedBoxCollider {
  return {
    type: 'obb',
    x,
    z,
    halfWidth: width * 0.5,
    halfDepth: depth * 0.5,
    rotationY,
    cos: Math.cos(rotationY),
    sin: Math.sin(rotationY),
    height,
  };
}

export function createCylinderCollider(
  x: number,
  z: number,
  radius: number,
  height: number,
): CylinderCollider {
  return {
    type: 'cylinder',
    x,
    z,
    radius,
    height,
  };
}

export interface Vec2Out {
  x: number;
  z: number;
}

/**
 * Resolves circle collisions on the XZ plane against all oriented boxes,
 * cylinders, and the fenced yard perimeter. Runs multiple passes for smooth
 * corner sliding without snagging.
 */
export function resolveCircleCollisions(
  x: number,
  z: number,
  radius: number,
  colliders: YardCollider[],
  arenaHalfSize: number,
  out: Vec2Out,
): Vec2Out {
  let px = x;
  let pz = z;

  const limit = arenaHalfSize - radius;

  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];

      if (c.type === 'cylinder') {
        const dx = px - c.x;
        const dz = pz - c.z;
        const minDist = radius + c.radius;
        const distSq = dx * dx + dz * dz;

        if (distSq < minDist * minDist) {
          const dist = Math.sqrt(distSq);
          if (dist > 0.0001) {
            const push = minDist - dist;
            px += (dx / dist) * push;
            pz += (dz / dist) * push;
          } else {
            px += minDist;
          }
        }
      } else {
        // Transform circle center into OBB local space
        const dx = px - c.x;
        const dz = pz - c.z;
        const localX = dx * c.cos - dz * c.sin;
        const localZ = dx * c.sin + dz * c.cos;

        const clampedX = Math.max(-c.halfWidth, Math.min(c.halfWidth, localX));
        const clampedZ = Math.max(-c.halfDepth, Math.min(c.halfDepth, localZ));

        const diffX = localX - clampedX;
        const diffZ = localZ - clampedZ;
        const distSq = diffX * diffX + diffZ * diffZ;

        if (distSq < radius * radius) {
          let pushLocalX = 0;
          let pushLocalZ = 0;

          if (distSq > 0.000001) {
            const dist = Math.sqrt(distSq);
            const overlap = radius - dist;
            pushLocalX = (diffX / dist) * overlap;
            pushLocalZ = (diffZ / dist) * overlap;
          } else {
            // Center is inside OBB — push out along shallowest axis
            const penX = c.halfWidth - Math.abs(localX) + radius;
            const penZ = c.halfDepth - Math.abs(localZ) + radius;
            if (penX < penZ) {
              pushLocalX = localX >= 0 ? penX : -penX;
            } else {
              pushLocalZ = localZ >= 0 ? penZ : -penZ;
            }
          }

          // Rotate push vector back to world space
          px += pushLocalX * c.cos + pushLocalZ * c.sin;
          pz += -pushLocalX * c.sin + pushLocalZ * c.cos;
        }
      }
    }

    // Clamp to perimeter fence
    if (px < -limit) px = -limit;
    else if (px > limit) px = limit;
    if (pz < -limit) pz = -limit;
    else if (pz > limit) pz = limit;
  }

  out.x = px;
  out.z = pz;
  return out;
}

/**
 * Computes a gentle steering repulsion vector for drones so they flank smoothly
 * around vehicles and oil drums instead of grinding directly into cover.
 */
export function computeAvoidanceVector(
  x: number,
  z: number,
  lookAheadRadius: number,
  colliders: YardCollider[],
  out: Vec2Out,
): Vec2Out {
  let steerX = 0;
  let steerZ = 0;

  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];

    if (c.type === 'cylinder') {
      const dx = x - c.x;
      const dz = z - c.z;
      const threshold = c.radius + lookAheadRadius;
      const distSq = dx * dx + dz * dz;
      if (distSq < threshold * threshold && distSq > 0.0001) {
        const dist = Math.sqrt(distSq);
        const strength = (threshold - dist) / threshold;
        steerX += (dx / dist) * strength * 2.2;
        steerZ += (dz / dist) * strength * 2.2;
      }
    } else {
      const dx = x - c.x;
      const dz = z - c.z;
      const localX = dx * c.cos - dz * c.sin;
      const localZ = dx * c.sin + dz * c.cos;

      const clampedX = Math.max(-c.halfWidth, Math.min(c.halfWidth, localX));
      const clampedZ = Math.max(-c.halfDepth, Math.min(c.halfDepth, localZ));

      const diffX = localX - clampedX;
      const diffZ = localZ - clampedZ;
      const distSq = diffX * diffX + diffZ * diffZ;

      if (distSq < lookAheadRadius * lookAheadRadius && distSq > 0.0001) {
        const dist = Math.sqrt(distSq);
        const strength = (lookAheadRadius - dist) / lookAheadRadius;
        const nx = diffX / dist;
        const nz = diffZ / dist;

        // Add outward repulsion + slight tangential slide so drones never deadlock head-on
        const worldNx = nx * c.cos + nz * c.sin;
        const worldNz = -nx * c.sin + nz * c.cos;
        steerX += (worldNx - worldNz * 0.45) * strength * 2.6;
        steerZ += (worldNz + worldNx * 0.45) * strength * 2.6;
      }
    }
  }

  out.x = steerX;
  out.z = steerZ;
  return out;
}
