import {
  CanvasTexture, DoubleSide, Group, LinearFilter, LinearMipmapLinearFilter,
  Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, Sprite, SpriteMaterial, TextureLoader,
} from 'three';

function drawPinTexture() {
  const width = 256;
  const height = 320;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  const cx = width / 2;
  const cy = 112;
  const r = 78;
  const tipY = 296;

  // Soft drop shadow behind pin
  ctx.save();
  ctx.shadowColor = 'rgba(12, 34, 68, 0.35)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 8;

  // Teardrop silhouette
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI * 0.82, Math.PI * 0.18, false);
  ctx.quadraticCurveTo(cx + r * 0.62, cy + r * 1.15, cx, tipY);
  ctx.quadraticCurveTo(cx - r * 0.62, cy + r * 1.15, cx - r * Math.cos(Math.PI * 0.18), cy + r * Math.sin(Math.PI * 0.18));
  ctx.closePath();

  const grad = ctx.createLinearGradient(cx, cy - r, cx, tipY);
  grad.addColorStop(0, '#4bb3ff');
  grad.addColorStop(0.55, '#1d84f6');
  grad.addColorStop(1, '#1259c9');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.restore();

  // Crisp white outline
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI * 0.82, Math.PI * 0.18, false);
  ctx.quadraticCurveTo(cx + r * 0.62, cy + r * 1.15, cx, tipY);
  ctx.quadraticCurveTo(cx - r * 0.62, cy + r * 1.15, cx - r * Math.cos(Math.PI * 0.18), cy + r * Math.sin(Math.PI * 0.18));
  ctx.closePath();
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.stroke();
  ctx.restore();

  // Inner subtle highlight disc + wave/360 motif
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, 46, 0, Math.PI * 2);
  const inner = ctx.createLinearGradient(cx, cy - 46, cx, cy + 46);
  inner.addColorStop(0, 'rgba(255, 255, 255, 0.36)');
  inner.addColorStop(1, 'rgba(255, 255, 255, 0.12)');
  ctx.fillStyle = inner;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.68)';
  ctx.stroke();

  // Smooth wave ribbon inside badge
  ctx.beginPath();
  ctx.moveTo(cx - 32, cy + 4);
  ctx.bezierCurveTo(cx - 14, cy - 16, cx + 10, cy + 20, cx + 32, cy - 2);
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.stroke();
  ctx.restore();

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function drawRippleTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const c = size / 2;

  const glow = ctx.createRadialGradient(c, c, 8, c, c, c * 0.92);
  glow.addColorStop(0, 'rgba(34, 144, 255, 0.42)');
  glow.addColorStop(0.55, 'rgba(34, 144, 255, 0.14)');
  glow.addColorStop(1, 'rgba(34, 144, 255, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  for (const [radius, alpha, width] of [[34, 0.8, 5], [64, 0.55, 4], [96, 0.32, 3]]) {
    ctx.beginPath();
    ctx.arc(c, c, radius, 0, Math.PI * 2);
    ctx.lineWidth = width;
    ctx.strokeStyle = `rgba(45, 152, 255, ${alpha})`;
    ctx.stroke();
  }

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export function makePanoPins(scene, index, spawns) {
  const group = new Group();
  group.name = 'pano-pins';
  group.visible = false;
  scene.add(group);

  const pinTexture = drawPinTexture();
  const rippleTexture = drawRippleTexture();
  const spriteMaterial = new SpriteMaterial({
    map: pinTexture,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const rippleMaterial = new MeshBasicMaterial({
    map: rippleTexture,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    side: DoubleSide,
  });
  const rippleGeometry = new PlaneGeometry(0.92, 0.92);

  const items = [];
  const sprites = [];
  let activeUnit = null;

  for (const room of index.rooms) {
    if (room.kind === 'circulation') continue;
    const spawn = spawns.get(room.id);
    const x = spawn ? spawn.feet.x : room.center.x;
    const z = spawn ? spawn.feet.z : room.center.z;
    const floorY = room.bound.max.y;
    const unitId = (room.id.match(/^(unit-\d+)--/) || [])[1] || 'common';

    const holder = new Group();
    holder.name = `pano-pin--${room.id}`;
    holder.userData.unitId = unitId;

    const ripple = new Mesh(rippleGeometry, rippleMaterial);
    ripple.position.set(x, floorY + 0.72, z);
    ripple.rotation.x = -Math.PI / 2;
    ripple.renderOrder = 7;
    ripple.castShadow = false;
    ripple.receiveShadow = false;
    ripple.raycast = () => {};

    const pin = new Sprite(spriteMaterial);
    pin.center.set(0.5, 0.04);
    pin.position.set(x, floorY + 0.72, z);
    pin.scale.set(0.76, 0.95, 1);
    pin.renderOrder = 8;
    pin.userData.panoRoomId = room.id;

    holder.add(ripple, pin);
    holder.userData.roomId = room.id;
    group.add(holder);
    items.push(holder);
    sprites.push(pin);
  }

  function syncUnitFilter() {
    for (const holder of items) {
      holder.visible = !activeUnit || holder.userData.unitId === activeUnit;
    }
  }
  let requestedPreviews = false;
  async function loadPreviews(invalidate) {
    if (requestedPreviews) return;
    requestedPreviews = true;
    const base = new URL('panoramas/', new URL(import.meta.env.BASE_URL, document.baseURI));
    try {
      const response = await fetch(new URL('manifest.json', base));
      if (!response.ok) throw new Error('No previews available');
      const {rooms} = await response.json();
      const loader = new TextureLoader();
      await Promise.allSettled(items.map(async holder => {
        const id = holder.userData.roomId;
        const photo = rooms[id]?.preview;
        if (!photo) return;
        const texture = await loader.loadAsync(new URL(photo, base).href);
        texture.colorSpace = SRGBColorSpace;
        const preview = new Sprite(new SpriteMaterial({map:texture,depthTest:false,toneMapped:false}));
        const pin = holder.children[1];
        preview.position.copy(pin.position);
        preview.position.y += 1.42;
        preview.scale.set(2.3,1.38,1);
        preview.renderOrder = 11;
        preview.userData.panoRoomId = id;
        holder.add(preview);
        sprites.push(preview);
        invalidate();
      }));
    } catch {
      requestedPreviews = false;
    }
  }

  return {
    loadPreviews,
    setVisible(visible) {
      group.visible = Boolean(visible);
    },
    setUnitFilter(unitId) {
      activeUnit = unitId || null;
      syncUnitFilter();
    },
    hit(raycaster) {
      if (!group.visible) return null;
      const activeSprites = sprites.filter(s => s.parent?.visible);
      return raycaster.intersectObjects(activeSprites, false)[0]?.object.userData.panoRoomId;
    },
    dispose() {
      group.removeFromParent();
      pinTexture.dispose();
      rippleTexture.dispose();
      spriteMaterial.dispose();
      rippleMaterial.dispose();
      rippleGeometry.dispose();
    },
  };
}
