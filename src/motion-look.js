import { Euler, MathUtils, Quaternion, Vector3 } from 'three';

const ZEE = new Vector3(0, 0, 1);
const UP = new Vector3(0, 1, 0);
const Q1 = new Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2);

export function computeDeviceQuaternion(alphaDeg, betaDeg, gammaDeg, screenAngleDeg, out = new Quaternion()) {
  const euler = new Euler(
    MathUtils.degToRad(betaDeg || 0),
    MathUtils.degToRad(alphaDeg || 0),
    -MathUtils.degToRad(gammaDeg || 0),
    'YXZ',
  );
  const q0 = new Quaternion().setFromAxisAngle(ZEE, -MathUtils.degToRad(screenAngleDeg || 0));
  return out.setFromEuler(euler).multiply(Q1).multiply(q0);
}

export function makeMotionLook(camera, onStatus, onState) {
  let active = false;
  let hasReading = false;
  let screenAngle = screen.orientation?.angle ?? window.orientation ?? 0;
  let needsCalibration = false;
  let baseYaw = 0;

  const rawQuat = new Quaternion();
  const offsetQuat = new Quaternion();
  const targetQuat = new Quaternion();
  const tempEuler = new Euler(0, 0, 0, 'YXZ');

  function updateOffset(desiredYaw) {
    tempEuler.setFromQuaternion(rawQuat, 'YXZ');
    offsetQuat.setFromAxisAngle(UP, desiredYaw - tempEuler.y);
  }

  function onOrientation(event) {
    if (event.alpha == null && event.beta == null && event.gamma == null) return;
    hasReading = true;
    computeDeviceQuaternion(event.alpha, event.beta, event.gamma, screenAngle, rawQuat);
    if (needsCalibration) {
      updateOffset(baseYaw);
      needsCalibration = false;
    }
  }

  function onScreenChange() {
    screenAngle = screen.orientation?.angle ?? window.orientation ?? 0;
  }

  async function enable() {
    if (active) return { ok: true };
    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
      onStatus?.('Motion sensors unavailable on this device. Use touch or mouse.');
      return { ok: false, reason: 'unsupported' };
    }
    if (!window.isSecureContext) {
      onStatus?.('Motion sensors require HTTPS. Open the HTTPS site to use Motion Mode.');
      return { ok: false, reason: 'insecure' };
    }
    if (typeof DeviceOrientationEvent.requestPermission === 'function') {
      try {
        const result = await DeviceOrientationEvent.requestPermission();
        if (result !== 'granted') {
          onStatus?.('Motion access blocked by browser. Reopen tab or allow Motion & Orientation in Safari.');
          return { ok: false, reason: 'denied' };
        }
      } catch {
        onStatus?.('Motion permission could not be requested. Touch controls remain active.');
        return { ok: false, reason: 'denied' };
      }
    }
    tempEuler.setFromQuaternion(camera.quaternion, 'YXZ');
    baseYaw = tempEuler.y;
    hasReading = false;
    needsCalibration = true;
    screenAngle = screen.orientation?.angle ?? window.orientation ?? 0;
    window.addEventListener('deviceorientation', onOrientation);
    window.addEventListener('orientationchange', onScreenChange);
    screen.orientation?.addEventListener?.('change', onScreenChange);
    active = true;
    onState?.(true);
    setTimeout(() => {
      if (active && !hasReading) {
        disable();
        onStatus?.('No gyroscope signal detected. Using touch/mouse controls.');
      }
    }, 1200);
    return { ok: true };
  }

  function disable() {
    if (!active) return;
    active = false;
    hasReading = false;
    window.removeEventListener('deviceorientation', onOrientation);
    window.removeEventListener('orientationchange', onScreenChange);
    screen.orientation?.removeEventListener?.('change', onScreenChange);
    onState?.(false);
  }

  function recenter() {
    if (!active) return;
    if (hasReading) updateOffset(0);
    else {
      baseYaw = 0;
      needsCalibration = true;
    }
  }

  function step(dt = 0.016) {
    if (!active || !hasReading) return false;
    targetQuat.multiplyQuaternions(offsetQuat, rawQuat);
    const alpha = 1 - Math.exp(-14 * Math.min(Math.max(dt, 0.001), 0.05));
    camera.quaternion.slerp(targetQuat, alpha);
    return true;
  }

  return {
    enable,
    disable,
    recenter,
    step,
    get active() { return active; },
    get hasReading() { return hasReading; },
  };
}
