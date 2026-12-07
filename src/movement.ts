import { Vector2, Vector3 } from 'three';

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
