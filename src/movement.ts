import { Vector2, Vector3 } from 'three';

export function addCameraRelativeJoystickInput(
  target: Vector2,
  joystickX: number,
  joystickY: number,
  cameraForward: Vector3
): void {
  const forwardLength = Math.hypot(cameraForward.x, cameraForward.z);
  if (forwardLength === 0) return;

  const forwardX = cameraForward.x / forwardLength;
  const forwardZ = cameraForward.z / forwardLength;
  target.x += joystickX * -forwardZ - joystickY * forwardX;
  target.y += joystickX * forwardX - joystickY * forwardZ;
}
