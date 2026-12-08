import { describe, expect, it } from 'vitest';
import { Vector2, Vector3 } from 'three';
import { addCameraRelativeMovementInput, resolveFarmerPosition } from './movement';

describe('camera-relative movement', () => {
  it('moves forward along the camera direction', () => {
    const movement = new Vector2();

    addCameraRelativeMovementInput(movement, 0, -1, new Vector3(0, 0, -1));

    expect(movement.x).toBeCloseTo(0);
    expect(movement.y).toBeCloseTo(-1);
  });

  it('rotates forward movement with the camera direction', () => {
    const movement = new Vector2();

    addCameraRelativeMovementInput(movement, 0, -1, new Vector3(1, 0, 0));

    expect(movement.x).toBeCloseTo(1);
    expect(movement.y).toBeCloseTo(0);
  });

  it('strafes to the camera right', () => {
    const movement = new Vector2();

    addCameraRelativeMovementInput(movement, 1, 0, new Vector3(1, 0, 0));

    expect(movement.x).toBeCloseTo(0);
    expect(movement.y).toBeCloseTo(1);
  });
});

describe('resolveFarmerPosition', () => {
  const bounds = { minX: -3.6, maxX: 4.3, minZ: -3.4, maxZ: 2.4 };

  it('pushes the character outside box colliders while preserving tangential slide', () => {
    const res = resolveFarmerPosition(
      0.5,
      -1.58,
      0.21,
      [{ minX: 0.25, maxX: 1.95, minZ: -1.73, maxZ: -1.63 }],
      [],
      bounds
    );

    expect(res.x).toBeCloseTo(0.5);
    expect(res.z).toBeCloseTo(-1.63 + 0.21);
  });

  it('slides smoothly around circular crop or animal obstacles', () => {
    const res = resolveFarmerPosition(
      0.15,
      0.15,
      0.21,
      [],
      [{ x: 0, z: 0, radius: 0.16 }],
      bounds
    );

    expect(Math.hypot(res.x, res.z)).toBeCloseTo(0.37);
    expect(res.x).toBeGreaterThan(0.2);
    expect(res.z).toBeGreaterThan(0.2);
  });

  it('clamps character within farmstead world bounds', () => {
    const res = resolveFarmerPosition(-5, 4, 0.21, [], [], bounds);

    expect(res.x).toBe(bounds.minX);
    expect(res.z).toBe(bounds.maxZ);
  });
});
