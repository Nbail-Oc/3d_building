import {
  CanvasTexture, Group, Mesh, MeshBasicMaterial, PlaneGeometry, Raycaster, RingGeometry,
  SRGBColorSpace, Vector2, Vector3,
} from 'three';

const width = 640;
const height = 384;
const distance = 2.3;
const dwellMs = 1500;
const perPage = 4;
const gold = '#dfc38c';
const ivory = '#fff8e9';

function surface(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return { ctx: canvas.getContext('2d'), texture };
}

function box(ctx, x, y, w, h, radius, fill, border) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = border;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function lettering(ctx, value, x, y, size, color, maxWidth = width - 48) {
  ctx.font = `600 ${size}px system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y, maxWidth);
}

export function makeVrNavigation({ state, openRoom, changeView, teleport, recenter, exit, anchorVisible }) {
  const panelArt = surface(width, height);
  const plane = new PlaneGeometry(1, 1);
  const panel = new Mesh(plane, new MeshBasicMaterial({
    map: panelArt.texture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
  }));
  panel.renderOrder = 8;
  const group = new Group();
  group.add(panel);

  const nodeArt = surface(128, 128);
  const ctx = nodeArt.ctx;
  ctx.beginPath();
  ctx.arc(64, 64, 51, 0, Math.PI * 2);
  ctx.fillStyle = '#27261fdf';
  ctx.fill();
  ctx.strokeStyle = gold;
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.textAlign = 'center';
  lettering(ctx, '↑', 64, 61, 63, ivory);
  nodeArt.texture.needsUpdate = true;
  const nodeMaterial = new MeshBasicMaterial({ map: nodeArt.texture, transparent: true, depthWrite: false, toneMapped: false });
  const nodes = Array.from({ length: 4 }, () => {
    const mesh = new Mesh(plane, nodeMaterial);
    mesh.rotation.x = -Math.PI / 2;
    mesh.scale.setScalar(.56);
    mesh.visible = false;
    group.add(mesh);
    return mesh;
  });

  const reticle = new Mesh(new RingGeometry(.016, .024, 24), new MeshBasicMaterial({ color: 0xffffff, depthTest: false, depthWrite: false, toneMapped: false }));
  const progress = makeProgress();
  reticle.renderOrder = 12;
  progress.renderOrder = 13;
  group.add(reticle, progress);
  for (const mesh of group.children) mesh.layers.enableAll();

  const ray = new Raycaster();
  const center = new Vector2();
  const eye = new Vector3();
  const forward = new Vector3();
  const flat = new Vector3(0, 0, -1);
  const launcherHeading = new Vector3();
  const launcherRight = new Vector3();
  const firedDirection = new Vector3();
  const images = new Map();
  const thumbs = new URL('tour-panoramas/thumbs/', new URL(import.meta.env.BASE_URL, document.baseURI));
  const buttons = [];
  let page = '', offset = 0, paint = true, place = true;
  let target = null, started = 0, armed = true, sceneKey = '', roomState;

  function makeProgress() {
    const geometry = new RingGeometry(.027, .039, 40);
    const mesh = new Mesh(geometry, new MeshBasicMaterial({ color: 0xdfc38c, depthTest: false, depthWrite: false, toneMapped: false }));
    return mesh;
  }

  function showPage(name) {
    if (!page || !name) place = true;
    page = name;
    offset = 0;
    paint = true;
  }

  function chooseRoom(id) {
    showPage('');
    openRoom(id);
  }

  function getThumbnail(id) {
    if (!images.has(id)) {
      const image = new Image();
      image.onload = () => { paint = true; };
      image.src = new URL(`${id}.webp`, thumbs).href;
      images.set(id, image);
    }
    return images.get(id);
  }

  function draw() {
    paint = false;
    const { ctx, texture } = panelArt;
    ctx.clearRect(0, 0, width, height);
    ctx.textAlign = 'left';
    buttons.length = 0;

    function button(id, name, x, y, w, h, action, item = {}) {
      buttons.push({ id, action, x, y, w, h });
      const hot = id === target?.id;
      box(ctx, x, y, w, h, 11, hot ? '#6c5738' : '#38352d', hot ? gold : '#c3a87a65');
      const image = item.image && getThumbnail(item.image);
      if (image?.naturalWidth) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(x + 7, y + 7, 96, h - 14, 6);
        ctx.clip();
        ctx.drawImage(image, x + 7, y + 7, 96, h - 14);
        ctx.restore();
      }
      const inset = image ? 114 : 16;
      lettering(ctx, name, x + inset, y + h * (item.detail ? .37 : .5), 25, ivory, w - inset - 12);
      if (item.detail) lettering(ctx, item.detail, x + inset, y + h * .71, 18, gold, w - inset - 10);
    }

    if (!page) {
      // The launcher uses a shallow plane with the same texture and hit coordinates.
      buttons.push({ id: 'explore', x: 0, y: 0, w: width, h: height, action: () => showPage('menu') });
      box(ctx, 5, 10, 630, 364, 75, target?.id === 'explore' ? '#6c5738' : '#27261f', gold);
      ctx.textAlign = 'center';
      ctx.save();
      ctx.translate(width / 2, height / 2);
      ctx.scale(1, 1.7);
      lettering(ctx, 'Explore', 0, 0, 160, ivory);
      ctx.restore();
      texture.needsUpdate = true;
      return;
    }

    box(ctx, 2, 2, width - 4, height - 4, 24, '#27261ff7', '#c3a87aa8');
    const title = page === 'rooms' ? `Rooms · Unit ${roomState.unit}` : page === 'units' ? roomState.floor : 'Explore';
    lettering(ctx, title, 24, 36, 32, ivory, 460);
    button('close', 'Close', 516, 14, 100, 44, () => showPage(''));

    if (page === 'menu') {
      button('rooms', 'Rooms', 24, 77, 287, 74, () => showPage(roomState.unit ? 'rooms' : 'units'), { detail: 'Jump to a room' });
      button('units', 'Floor & units', 329, 77, 287, 74, () => showPage('units'), { detail: 'Jump to a residence' });
      if (roomState.canWalk || roomState.walking) {
        button('view', roomState.walking ? '360° photo tour' : '3D walkthrough', 24, 164, 287, 74, () => {
          showPage('');
          changeView(!roomState.walking);
        }, { detail: roomState.walking ? 'Return to panoramas' : 'Aim at floor markers to move' });
      }
      button('recenter', 'Recenter', 329, 164, 287, 74, () => { showPage(''); recenter(); });
      button('exit', 'Exit VR', 24, 251, 287, 74, () => { showPage(''); exit(); });
      lettering(ctx, 'Hold your gaze to select', 329, 287, 20, gold);
    } else {
      const entries = page === 'rooms' ? roomState.rooms : roomState.units;
      for (const [i, entry] of entries.slice(offset, offset + perPage).entries()) {
        const x = 24 + (i % 2) * 305;
        const y = 77 + Math.floor(i / 2) * 103;
        button(entry.id, entry.name, x, y, 287, 90, () => chooseRoom(entry.id), {
          image: entry.id, detail: entry.id === roomState.room ? 'Current room' : entry.detail,
        });
      }
      button('back', 'Back', 24, 302, 96, 55, () => showPage('menu'));
      if (offset > 0) button('prev', 'Previous', 290, 302, 147, 55, () => { offset -= perPage; paint = true; });
      if (offset + perPage < entries.length) button('next', 'Next', 458, 302, 158, 55, () => { offset += perPage; paint = true; });
    }
    texture.needsUpdate = true;
  }

  function reset() {
    group.removeFromParent();
    sceneKey = '';
    target = null;
    armed = true;
    showPage('');
  }

  function select() {
    if (!target || !armed) return false;
    armed = false;
    firedDirection.copy(forward);
    target.action();
    return true;
  }

  function update(stage, camera, now, moving, aspect, coversHotspot) {
    roomState = state();
    const key = `${stage.id}/${roomState.room}`;
    if (sceneKey !== key) {
      sceneKey = key;
      paint = place = true;
    }
    if (group.parent !== stage) stage.add(group);
    camera.getWorldPosition(eye);
    camera.getWorldDirection(forward);
    if (Math.abs(forward.y) < .998) flat.set(forward.x, 0, forward.z).normalize();
    if (!page || place) {
      // Give the viewer room to turn toward the launcher before it follows their heading.
      if (!page && (place || launcherHeading.dot(flat) < .79)) launcherHeading.copy(flat);
      place = false;
      panel.position.copy(eye).addScaledVector(page ? forward : launcherHeading, distance);
      if (!page) {
        panel.position.y -= roomState.walking ? .86 : 1.25;
        launcherRight.set(-launcherHeading.z, 0, launcherHeading.x);
        const eyeWidth = Math.tan(camera.fov * Math.PI / 360) * aspect / 2;
        panel.position.addScaledVector(launcherRight, distance * Math.min(.48, .46 * eyeWidth));
        if (coversHotspot?.(panel.position)) panel.position.y -= .55;
        if (coversHotspot?.(panel.position)) panel.position.y -= .55;
      }
      panel.lookAt(eye);
    }
    const scale = Math.max(.28, Math.min(1, aspect / 1.28));
    panel.scale.set(page ? 2.1 * scale : .74 * scale, page ? 1.26 * scale : .25 * scale, 1);
    for (const [i, node] of nodes.entries()) {
      const spot = roomState.anchors[i];
      node.visible = !page && Boolean(spot) && anchorVisible(spot, eye);
      if (!node.visible) continue;
      node.position.copy(spot.feet);
      node.position.y += .025;
      node.userData.spot = spot;
    }
    if (paint) draw();
    group.updateMatrixWorld(true);
    ray.set(eye, forward);
    let candidate = null;
    if (!moving) {
      const hit = ray.intersectObject(panel, false)[0]?.uv;
      if (hit) {
        center.set(hit.x * width, (1 - hit.y) * height);
        candidate = buttons.find(({ x, y, w, h }) => center.x >= x && center.x < x + w && center.y >= y && center.y < y + h);
      }
      if (!candidate && !page) {
        const node = ray.intersectObjects(nodes, false).find(hit => hit.object.visible)?.object;
        if (node) candidate = { id: `move-${node.id}`, action: () => teleport(node.userData.spot) };
      }
    }
    if (!armed && (!candidate || forward.dot(firedDirection) < .9976)) {
      armed = true;
      started = now;
    }
    if (candidate?.id !== target?.id) {
      started = now;
      paint = true;
    }
    target = candidate;
    const elapsed = Math.max(0, now - started);
    const ownsGaze = Boolean(page || target || moving);
    reticle.visible = roomState.walking;
    progress.visible = Boolean(target && armed);
    if (reticle.visible || progress.visible) {
      reticle.position.copy(eye).addScaledVector(forward, 1.8);
      progress.position.copy(eye).addScaledVector(forward, 1.79);
      reticle.lookAt(eye);
      progress.quaternion.copy(reticle.quaternion);
      progress.geometry.setDrawRange(0, Math.ceil(Math.min(1, elapsed / dwellMs) * 40) * 6);
    }
    if (progress.visible && elapsed >= dwellMs && select()) progress.visible = false;
    return ownsGaze;
  }

  return {
    update, select, reset,
    get status() {
      return { page, offset, target: target?.id, destinations: nodes.filter(node => node.visible).map(node => `move-${node.id}`) };
    },
    directionTo(id) {
      const button = buttons.find(button => button.id === id);
      const node = nodes.find(node => node.visible && id === `move-${node.id}`);
      if (button) {
        const x = (button.x + button.w / 2) / width - .5;
        const y = .5 - (button.y + button.h / 2) / height;
        return panel.localToWorld(new Vector3(x, y, 0)).sub(eye);
      }
      return node?.position.clone().sub(eye);
    },
  };
}
