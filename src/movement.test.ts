import { describe, expect, it } from 'vitest';
import { Vector2, Vector3 } from 'three';
import { addCameraRelativeMovementInput } from './movement';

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
