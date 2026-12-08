import { Vector2, Vector3 } from 'three';

export interface BoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface CircleCollider {
  x: number;
  z: number;
  radius: number;
}

export interface MovementBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export function addCameraRelativeMovementInput(
  target: Vector2,
  horizontalInput: number,
  verticalInput: number,
  cameraForward: Vector3
): void {
  const forwardLength = Math.hypot(cameraForward.x, cameraForward.z);
  if (forwardLength === 0) return;

  const forwardX = cameraForward.x / forwardLength;
  const forwardZ = cameraForward.z / forwardLength;
  target.x += horizontalInput * -forwardZ - verticalInput * forwardX;
  target.y += horizontalInput * forwardX - verticalInput * forwardZ;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Resolves circle collisions against world bounds, axis-aligned boxes, and circular obstacles
 * so movement slides smoothly along edges instead of snagging or clipping.
 */
export function resolveFarmerPosition(
  x: number,
  z: number,
  radius: number,
  boxes: readonly BoxCollider[],
  circles: readonly CircleCollider[],
  bounds: MovementBounds
): { x: number; z: number } {
  let px = clamp(x, bounds.minX, bounds.maxX);
  let pz = clamp(z, bounds.minZ, bounds.maxZ);
  const radiusSq = radius * radius;

  for (let pass = 0; pass < 3; pass++) {
    for (const box of boxes) {
      const closestX = clamp(px, box.minX, box.maxX);
      const closestZ = clamp(pz, box.minZ, box.maxZ);
      const dx = px - closestX;
      const dz = pz - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq >= radiusSq) continue;

      if (distSq > 1e-8) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist;
        px += (dx / dist) * push;
        pz += (dz / dist) * push;
      } else {
        // Center is inside the box; push out through the nearest face.
        const penLeft = Math.abs(px - box.minX);
        const penRight = Math.abs(box.maxX - px);
        const penBack = Math.abs(pz - box.minZ);
        const penFront = Math.abs(box.maxZ - pz);
        const minPen = Math.min(penLeft, penRight, penBack, penFront);
        if (minPen === penLeft) px = box.minX - radius;
        else if (minPen === penRight) px = box.maxX + radius;
        else if (minPen === penBack) pz = box.minZ - radius;
        else pz = box.maxZ + radius;
      }
    }

    for (const circle of circles) {
      const dx = px - circle.x;
      const dz = pz - circle.z;
      const minDist = radius + circle.radius;
      const distSq = dx * dx + dz * dz;
      if (distSq >= minDist * minDist) continue;

      if (distSq > 1e-8) {
        const dist = Math.sqrt(distSq);
        const push = minDist - dist;
        px += (dx / dist) * push;
        pz += (dz / dist) * push;
      } else {
        pz = circle.z + minDist;
      }
    }

    px = clamp(px, bounds.minX, bounds.maxX);
    pz = clamp(pz, bounds.minZ, bounds.maxZ);
  }

  return { x: px, z: pz };
}
