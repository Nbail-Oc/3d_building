import { StereoEffect } from 'three/addons/effects/StereoEffect.js';

export function makeVr(renderer, photo, motionLook, onState, onNotice) {
  let active = false;
  let mode = 'none'; // 'none' | 'webxr' | 'cardboard'
  let webxrSupported = false;
  let xrSession = null;
  let wakeLock = null;
  let stereo = null;

  const isMobilePhone = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) && !/Quest|Oculus|Pico|Vive/i.test(navigator.userAgent);
  if (!isMobilePhone && navigator.xr?.isSessionSupported) {
    navigator.xr.isSessionSupported('immersive-vr')
      .then(supported => { webxrSupported = Boolean(supported); })
      .catch(() => { webxrSupported = false; });
  }

  const c0 = renderer.xr.getController(0);
  const c1 = renderer.xr.getController(1);
  const onSelect = () => { if (mode === 'webxr') photo.selectGazed(); };
  c0.addEventListener('select', onSelect);
  c1.addEventListener('select', onSelect);

  async function requestWakeLock() {
    try {
      if ('wakeLock' in navigator && !wakeLock) wakeLock = await navigator.wakeLock.request('screen');
    } catch {}
  }

  function releaseWakeLock() {
    wakeLock?.release().catch(() => {});
    wakeLock = null;
  }

  async function enterWebXr() {
    renderer.xr.enabled = true;
    renderer.xr.setReferenceSpaceType('local');
    const session = await navigator.xr.requestSession('immersive-vr', {
      optionalFeatures: ['local', 'local-floor'],
    });
    xrSession = session;
    motionLook.disable();
    session.addEventListener('end', () => {
      xrSession = null;
      renderer.xr.enabled = false;
      exit();
    }, { once: true });
    await renderer.xr.setSession(session);
    mode = 'webxr';
    active = true;
    photo.setVrMode(true);
    onState?.(true, mode);
  }

  async function enterCardboard() {
    if (!stereo) {
      stereo = new StereoEffect(renderer);
      stereo.setEyeSeparation(0);
    }
    const res = await motionLook.enable();
    if (!res.ok && res.reason === 'denied') {
      onNotice?.('VR head tracking needs Motion permission. Using touch/recenter in split-screen.');
    }
    try {
      if (document.fullscreenEnabled && !document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      }
    } catch {}
    try {
      await screen.orientation?.lock?.('landscape');
    } catch {}
    await requestWakeLock();
    mode = 'cardboard';
    active = true;
    photo.setVrMode(true);
    photo.view.fov = 94;
    photo.view.updateProjectionMatrix();
    onState?.(true, mode);
  }

  async function enter() {
    if (active) return;
    if (webxrSupported && navigator.xr?.requestSession) {
      try {
        await enterWebXr();
        return;
      } catch {
        // Fall back to mobile Cardboard split-screen VR
      }
    }
    await enterCardboard();
  }

  async function exit() {
    if (!active && !xrSession) return;
    active = false;
    const prevMode = mode;
    mode = 'none';
    photo.setVrMode(false);
    if (xrSession) {
      const s = xrSession;
      xrSession = null;
      await s.end().catch(() => {});
    }
    renderer.xr.enabled = false;
    if (prevMode === 'cardboard') {
      motionLook.disable();
      releaseWakeLock();
      try { screen.orientation?.unlock?.(); } catch {}
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
      } catch {}
    }
    onState?.(false, mode);
  }

  document.addEventListener('fullscreenchange', () => {
    if (mode === 'cardboard' && !document.fullscreenElement) {
      // Keep VR active if user just exited fullscreen, or allow VR button to exit cleanly
    }
  });

  return {
    enter,
    exit,
    toggle: () => (active ? exit() : enter()),
    get active() { return active; },
    get mode() { return mode; },
    get effect() { return mode === 'cardboard' ? stereo : null; },
    get webxrSupported() { return webxrSupported; },
  };
}
