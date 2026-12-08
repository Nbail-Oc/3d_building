const locationSelect = document.querySelector('#location');
const destinations = document.querySelector('#destinations');
const status = document.querySelector('#status');
const walk = document.querySelector('#walk');
const vrLink = document.querySelector('#vr-link');
const fullscreenBtn = document.querySelector('#fullscreen');
const motionBtn = document.querySelector('#motion');
const recenterBtn = document.querySelector('#recenter');
const query = new URLSearchParams(window.location.search);

function createTourMotion(viewer, showNotice) {
  let active = false;
  let hasReading = false;
  let rafId = 0;
  let lastTime = 0;
  let yawOffset = 0;
  let needsCalibration = false;
  let baseYawDeg = 0;
  let rawYawDeg = 0;
  let rawPitchDeg = 0;
  let smoothYawDeg = 0;
  let smoothPitchDeg = 0;
  let screenAngle = screen.orientation?.angle ?? window.orientation ?? 0;

  const deg2rad = Math.PI / 180;
  const rad2deg = 180 / Math.PI;

  function qMul(a, b) {
    return [
      a[0]*b[0] - a[1]*b[1] - a[2]*b[2] - a[3]*b[3],
      a[0]*b[1] + a[1]*b[0] + a[2]*b[3] - a[3]*b[2],
      a[0]*b[2] - a[1]*b[3] + a[2]*b[0] + a[3]*b[1],
      a[0]*b[3] + a[1]*b[2] - a[2]*b[1] + a[3]*b[0],
    ];
  }

  function orientationToYawPitch(alpha, beta, gamma, angle) {
    const x = (beta || 0) * deg2rad / 2;
    const y = (alpha || 0) * deg2rad / 2;
    const z = -(gamma || 0) * deg2rad / 2;
    const cx = Math.cos(x), sx = Math.sin(x);
    const cy = Math.cos(y), sy = Math.sin(y);
    const cz = Math.cos(z), sz = Math.sin(z);
    // YXZ Euler quaternion [w, x, y, z]
    let q = [
      cx*cy*cz + sx*sy*sz,
      sx*cy*cz + cx*sy*sz,
      cx*sy*cz - sx*cy*sz,
      cx*cy*sz - sx*sy*cz,
    ];
    const s = Math.SQRT1_2;
    q = qMul(q, [s, -s, 0, 0]);
    const sa = -(angle || 0) * deg2rad / 2;
    q = qMul(q, [Math.cos(sa), 0, 0, Math.sin(sa)]);
    // Extract yaw & pitch from forward vector (0, 0, -1) rotated by q
    const [w, qx, qy, qz] = q;
    const fx = -2 * (qx * qz + w * qy);
    const fy = -2 * (qy * qz - w * qx);
    const fz = -(1 - 2 * (qx * qx + qy * qy));
    const yaw = Math.atan2(fx, -fz) * rad2deg;
    const pitch = Math.asin(Math.max(-1, Math.min(1, fy))) * rad2deg;
    return { yaw, pitch };
  }

  function wrapDelta(target, current) {
    return ((target - current + 540) % 360) - 180;
  }

  function onOrientation(event) {
    if (event.alpha == null && event.beta == null && event.gamma == null) return;
    hasReading = true;
    const { yaw, pitch } = orientationToYawPitch(event.alpha, event.beta, event.gamma, screenAngle);
    rawYawDeg = yaw;
    rawPitchDeg = pitch;
    if (needsCalibration) {
      yawOffset = baseYawDeg - rawYawDeg;
      smoothYawDeg = baseYawDeg;
      smoothPitchDeg = rawPitchDeg;
      needsCalibration = false;
    }
  }

  function onScreenChange() {
    screenAngle = screen.orientation?.angle ?? window.orientation ?? 0;
  }

  function tick(now) {
    if (!active) return;
    const dt = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 0.016;
    lastTime = now;
    if (hasReading) {
      const alpha = 1 - Math.exp(-14 * dt);
      const targetYaw = rawYawDeg + yawOffset;
      smoothYawDeg += wrapDelta(targetYaw, smoothYawDeg) * alpha;
      smoothPitchDeg += (rawPitchDeg - smoothPitchDeg) * alpha;
      viewer.setYaw(smoothYawDeg, false);
      viewer.setPitch(Math.max(-85, Math.min(85, smoothPitchDeg)), false);
    }
    rafId = requestAnimationFrame(tick);
  }

  function syncUi() {
    motionBtn.setAttribute('aria-pressed', String(active));
    recenterBtn.hidden = !active;
  }

  async function enable() {
    if (active) return;
    if (!('DeviceOrientationEvent' in window)) {
      showNotice('Motion sensors unavailable on this device. Touch drag remains active.');
      return;
    }
    if (!window.isSecureContext) {
      showNotice('Motion sensors require HTTPS. Open the HTTPS site to use Motion Mode.');
      return;
    }
    if (typeof DeviceOrientationEvent.requestPermission === 'function') {
      try {
        const res = await DeviceOrientationEvent.requestPermission();
        if (res !== 'granted') {
          showNotice('Motion access blocked by browser. Reopen tab or allow Motion & Orientation in Safari.');
          return;
        }
      } catch {
        showNotice('Motion permission could not be requested. Touch drag remains active.');
        return;
      }
    }
    baseYawDeg = viewer.getYaw();
    hasReading = false;
    needsCalibration = true;
    lastTime = 0;
    screenAngle = screen.orientation?.angle ?? window.orientation ?? 0;
    window.addEventListener('deviceorientation', onOrientation);
    window.addEventListener('orientationchange', onScreenChange);
    screen.orientation?.addEventListener?.('change', onScreenChange);
    active = true;
    syncUi();
    rafId = requestAnimationFrame(tick);
    setTimeout(() => {
      if (active && !hasReading) {
        disable();
        showNotice('No gyroscope detected. Touch/mouse drag remains active.');
      }
    }, 1200);
  }

  function disable() {
    if (!active) return;
    active = false;
    hasReading = false;
    cancelAnimationFrame(rafId);
    window.removeEventListener('deviceorientation', onOrientation);
    window.removeEventListener('orientationchange', onScreenChange);
    screen.orientation?.removeEventListener?.('change', onScreenChange);
    syncUi();
  }

  function recenter() {
    if (!active) return;
    if (hasReading) yawOffset = -rawYawDeg;
    else {
      baseYawDeg = 0;
      needsCalibration = true;
    }
  }

  return {
    enable,
    disable,
    recenter,
    toggle: () => (active ? disable() : enable()),
    get active() { return active; },
  };
}

async function openTour() {
  const response = await fetch('scenes.json');
  if (!response.ok) throw new Error('Tour data unavailable');
  const scenes = await response.json();
  const requested = query.get('room');
  const firstScene = Object.hasOwn(scenes, requested) ? requested : 'unit-01--living';
  const groups = new Map();
  for (const [id, scene] of Object.entries(scenes)) {
    const unit = id.match(/^unit-(\d+)/)?.[1];
    const label = unit ? `Unit ${unit}` : 'Shared spaces';
    if (!groups.has(label)) {
      const group = document.createElement('optgroup');
      group.label = label;
      groups.set(label, group);
      locationSelect.append(group);
    }
    groups.get(label).append(new Option(unit ? scene.title.split(' · ')[1] : scene.title, id));
  }
  const viewer = window.pannellum.viewer('panorama', {
    default: {
      firstScene, autoLoad: true, sceneFadeDuration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 250,
      hfov: 102, pitch: -7, minHfov: 55, maxHfov: 115, showZoomCtrl: false, showFullscreenCtrl: false, showControls: true,
    },
    scenes,
  });

  if (!document.fullscreenEnabled) fullscreenBtn.hidden = true;
  fullscreenBtn.addEventListener('click', () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen().catch(() => {});
  });
  document.addEventListener('fullscreenchange', () => {
    fullscreenBtn.textContent = document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen';
  });

  function showNotice(text) {
    status.textContent = text;
    status.hidden = false;
    setTimeout(() => { if (status.textContent === text) status.hidden = true; }, 3200);
  }

  const motion = createTourMotion(viewer, showNotice);
  motionBtn.addEventListener('click', () => motion.toggle());
  recenterBtn.addEventListener('click', () => motion.recenter());
  window.addEventListener('pagehide', () => motion.disable());

  const UNIT_ORDER = [
    'living', 'balcony-living', 'dining', 'kitchen', 'balcony-kitchen', 'circulation',
    'bedroom-primary', 'toilet-primary', 'bedroom-inner', 'bedroom-outer', 'toilet-upper', 'toilet-common',
  ];
  const tourOrder = [];
  for (const unit of ['unit-01', 'unit-02', 'unit-03', 'unit-04']) {
    for (const room of UNIT_ORDER) {
      const id = `${unit}--${room}`;
      if (Object.hasOwn(scenes, id)) tourOrder.push(id);
    }
  }
  if (Object.hasOwn(scenes, 'passage')) tourOrder.push('passage');
  for (const id of Object.keys(scenes)) {
    if (!tourOrder.includes(id)) tourOrder.push(id);
  }

  let currentRoom = firstScene;
  let lastPose = null;
  function loadRoom(id) {
    lastPose = motion.active ? { yaw: viewer.getYaw(), pitch: viewer.getPitch(), hfov: viewer.getHfov() } : null;
    viewer.loadScene(id, lastPose?.pitch, lastPose?.yaw, lastPose?.hfov);
  }

  document.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
    if (document.activeElement?.matches('button, select, input, textarea, a')) return;
    const idx = tourOrder.indexOf(currentRoom);
    if (idx === -1 || !tourOrder.length) return;
    event.preventDefault();
    loadRoom(tourOrder[(idx + 1) % tourOrder.length]);
  });

  function update(id) {
    currentRoom = id;
    locationSelect.value = id;
    walk.href = `../?room=${encodeURIComponent(id)}`;
    vrLink.href = `../?pano=${encodeURIComponent(id)}&vr=1`;
    const url = new URL(window.location.href);
    url.searchParams.set('room', id);
    history.replaceState(null, '', url);
    destinations.replaceChildren();
    for (const spot of scenes[id].hotSpots) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = spot.text;
      button.addEventListener('click', () => loadRoom(spot.sceneId));
      destinations.append(button);
    }
    destinations.hidden = !destinations.childElementCount;
  }
  locationSelect.addEventListener('change', () => loadRoom(locationSelect.value));
  viewer.on('scenechange', update);
  viewer.on('load', () => { status.hidden = true; });
  viewer.on('error', () => {
    status.hidden = false;
    status.textContent = 'Choose another location to continue.';
  });
  locationSelect.disabled = false;
  update(firstScene);
}

openTour().catch(error => {
  console.error(error);
  status.textContent = 'The floor tour could not be opened.';
});
