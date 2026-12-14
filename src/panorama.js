import {
  BackSide, CanvasTexture, Group, LinearFilter, Mesh, MeshBasicMaterial,
  PerspectiveCamera, PlaneGeometry, Raycaster, RepeatWrapping, RingGeometry, Scene, ShaderMaterial,
  SphereGeometry, SRGBColorSpace, TextureLoader, Vector2, Vector3,
} from 'three';

const markerSize = .29;
const labelHeight = .19;
const labelOffset = .18;
const previewWidth = 1.65;
const previewHeight = 1.72;

function markerTexture(text) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const font = '600 40px system-ui, sans-serif';
  ctx.font = font;
  const label = text && (text.length > 32 ? `${text.slice(0, 31)}…` : text);
  canvas.width = label ? Math.ceil(ctx.measureText(label).width + 40) : 128;
  canvas.height = label ? 72 : 128;
  ctx.fillStyle = '#27261f';
  ctx.beginPath();
  if (label) {
    ctx.roundRect(1, 1, canvas.width - 2, 70, 12);
    ctx.fill();
    ctx.font = font;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff8e9';
    ctx.fillText(label, 20, 36);
  } else {
    ctx.arc(64, 64, 57, 0, 2 * Math.PI);
    ctx.fill();
    ctx.strokeStyle = '#dfc38c';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.strokeStyle = '#fff8e9';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(48, 80);
    ctx.lineTo(80, 48);
    ctx.moveTo(54, 48);
    ctx.lineTo(80, 48);
    ctx.lineTo(80, 74);
    ctx.stroke();
  }
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

function drawPreview(canvas, name, image) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (image) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(192, 136, 114, 0, Math.PI * 2);
    ctx.clip();
    const size = Math.min(image.width, image.height);
    ctx.drawImage(image, (image.width - size) / 2, (image.height - size) / 2, size, size, 78, 22, 228, 228);
    ctx.restore();
    ctx.beginPath();
    ctx.arc(192, 136, 120, 0, Math.PI * 2);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#dfc38c';
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.roundRect(12, 267, 360, 119, 20);
  ctx.fillStyle = '#27261f';
  ctx.fill();
  ctx.strokeStyle = '#dfc38c80';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '600 23px system-ui, sans-serif';
  ctx.fillStyle = '#dfc38c';
  ctx.fillText('NEXT SCENE', 192, 302);
  ctx.font = '600 34px system-ui, sans-serif';
  ctx.fillStyle = '#fff8e9';
  ctx.fillText(name, 192, 348, 324);
}

export function makePanorama(invalidate, report, onNavigate, onReady) {
  const tourBase = new URL('tour-panoramas/', new URL(import.meta.env.BASE_URL, document.baseURI));
  const scene = new Scene();
  const view = new PerspectiveCamera(94, 1, .1, 12);
  scene.add(view);

  const reticleMat = new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthTest: false });
  const reticle = new Mesh(new RingGeometry(0.016, 0.025, 24), reticleMat);
  reticle.position.set(0, 0, -2.0);
  reticle.renderOrder = 10;
  reticle.visible = false;
  view.add(reticle);

  const gazeRingMat = new MeshBasicMaterial({ color: 0xdfc38c, transparent: true, opacity: 0.95, depthTest: false });
  const gazeRing = new Mesh(new RingGeometry(0.028, 0.040, 32), gazeRingMat);
  gazeRing.position.set(0, 0, -1.99);
  gazeRing.renderOrder = 11;
  gazeRing.visible = false;
  view.add(gazeRing);

  const loader = new TextureLoader();
  const material = new ShaderMaterial({
    side: BackSide,
    uniforms: { panorama: { value: null }, texel: { value: new Vector2() }, sharpen: { value: 0 }, heading: { value: 0 } },
    vertexShader: `
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D panorama;
      uniform vec2 texel;
      uniform float sharpen;
      uniform float heading;
      varying vec3 ray;
      void main(){
        const float PI=3.141592653589793;
        vec3 n=normalize(ray);
        vec2 uv=vec2(.5+heading+atan(n.x,-n.z)/(2.0*PI),.5+asin(clamp(n.y,-1.0,1.0))/PI);
        vec3 color=texture2D(panorama,uv).rgb;
        if(sharpen>0.0){
          vec3 north=texture2D(panorama,uv+vec2(0.0,texel.y)).rgb;
          vec3 south=texture2D(panorama,uv-vec2(0.0,texel.y)).rgb;
          vec3 east=texture2D(panorama,uv+vec2(texel.x,0.0)).rgb;
          vec3 west=texture2D(panorama,uv-vec2(texel.x,0.0)).rgb;
          vec3 low=min(color,min(min(north,south),min(east,west)));
          vec3 high=max(color,max(max(north,south),max(east,west)));
          vec3 detail=color-(north+south+east+west)*.25;
          color=clamp(color+detail*sharpen*clamp(1.0-(high-low)*1.4,.25,1.0),low,high);
        }
        gl_FragColor=vec4(color,1.0);
        #include <colorspace_fragment>
      }
    `,
  });
  const sphere = new Mesh(new SphereGeometry(6, 32, 20), material);
  scene.add(sphere);

  const hotspotGroup = new Group();
  scene.add(hotspotGroup);
  const previewCanvas = document.createElement('canvas');
  previewCanvas.width = 384;
  previewCanvas.height = 400;
  const previewMap = new CanvasTexture(previewCanvas);
  previewMap.colorSpace = SRGBColorSpace;
  const preview = new Mesh(new PlaneGeometry(previewWidth, previewHeight), new MeshBasicMaterial({
    map: previewMap, transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
  }));
  preview.renderOrder = 7;
  preview.visible = false;
  scene.add(preview);
  const hitTargets = [];
  const markers = [];
  const raycaster = new Raycaster();
  const centerNdc = new Vector2(0, 0);
  const projected = new Vector3();
  const eye = new Vector3(), launcherDirection = new Vector3(), markerDirection = new Vector3();

  let tourScenes, sequence = 0, roomId = null;
  let vrActive = false, gazedSpot = null, gazeStart = 0, gazeTriggered = false;
  let previewMarker = null, previewImageReady = false;

  function setPreview(marker) {
    if (marker === previewMarker) return;
    previewMarker = marker;
    previewImageReady = false;
    preview.visible = false;
    invalidate();
    if (!marker) return;
    drawPreview(previewCanvas, marker.name);
    previewMap.needsUpdate = true;
    const image = new Image();
    image.onload = () => {
      if (previewMarker !== marker) return;
      drawPreview(previewCanvas, marker.name, image);
      previewMap.needsUpdate = true;
      previewImageReady = true;
      invalidate();
    };
    image.src = new URL(`thumbs/${marker.id}.webp`, tourBase).href;
  }

  function clearHotspots() {
    setPreview(null);
    for (const child of [...hotspotGroup.children]) {
      child.traverse(o => {
        o.geometry?.dispose();
        if (o.material) {
          o.material.map?.dispose();
          o.material.dispose();
        }
      });
      hotspotGroup.remove(child);
    }
    hitTargets.length = 0;
    markers.length = 0;
    gazedSpot = null;
    gazeStart = 0;
    gazeTriggered = false;
    gazeRing.visible = false;
  }

  function clearGaze() {
    if (gazedSpot) setPreview(null);
    gazedSpot = null;
    gazeTriggered = false;
    gazeRing.visible = false;
  }

  function buildHotspots(spots = []) {
    clearHotspots();
    const ownUnit = roomId?.match(/^unit-\d+--/)?.[0];
    for (const spot of spots) {
      if (!spot.sceneId) continue;
      const yaw = (spot.yaw || 0) * Math.PI / 180;
      const pitch = (spot.pitch || 0) * Math.PI / 180;
      const r = 4.5;
      const cosP = Math.cos(pitch);
      const pos = new Vector3(r * cosP * Math.sin(yaw), r * Math.sin(pitch), -r * cosP * Math.cos(yaw));

      const holder = new Group();
      holder.position.copy(pos);
      holder.lookAt(0, 0, 0);

      const button = new Mesh(
        new PlaneGeometry(markerSize, markerSize),
        new MeshBasicMaterial({ map: markerTexture(), transparent: true, depthTest: false, depthWrite: false })
      );
      button.renderOrder = 5;
      holder.add(button);
      hitTargets.push(button);

      const text = spot.text || spot.sceneId;
      const name = ownUnit && spot.sceneId.startsWith(ownUnit) ? text.replace(/^Unit \d+\s*·\s*/i, '') : text;
      const tex = markerTexture(name);
      const labelWidth = labelHeight * tex.image.width / tex.image.height;
      const label = new Mesh(
        new PlaneGeometry(labelWidth, labelHeight),
        new MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false })
      );
      label.position.x = labelOffset + labelWidth / 2;
      label.renderOrder = 6;
      holder.add(label);

      hotspotGroup.add(holder);
      button.userData.markerIndex = label.userData.markerIndex = markers.length;
      markers.push({ id: spot.sceneId, name, holder, button, label, labelWidth });
    }
    hotspotGroup.visible = Boolean(roomId);
  }

  function markerBounds(holder, x, width, height, y = 0) {
    const box = { left: Infinity, right: -Infinity, top: -Infinity, bottom: Infinity };
    for (const dx of [-width / 2, width / 2]) {
      for (const dy of [-height / 2, height / 2]) {
        projected.set(x + dx, y + dy, 0).applyMatrix4(holder.matrixWorld).project(view);
        if (projected.z < -1 || projected.z > 1) return null;
        box.left = Math.min(box.left, projected.x);
        box.right = Math.max(box.right, projected.x);
        box.top = Math.max(box.top, projected.y);
        box.bottom = Math.min(box.bottom, projected.y);
      }
    }
    return box;
  }

  function layoutHotspots(renderer, stereo) {
    hotspotGroup.updateMatrixWorld(true);
    if (renderer.xr.isPresenting) {
      for (const { button, label, labelWidth } of markers) {
        button.visible = label.visible = true;
        label.position.x = labelOffset + labelWidth / 2;
      }
      return;
    }
    view.updateMatrixWorld();
    // Cardboard uses the central half of the camera frustum in each eye.
    const safeX = (stereo ? .46 : 1) - 16 / Math.max(1, renderer.domElement.clientWidth);
    const safeY = 1 - 16 / Math.max(1, renderer.domElement.clientHeight);
    const fits = box => box && box.left > -safeX && box.right < safeX && box.bottom > -safeY && box.top < safeY;
    const occupied = [];
    for (const { holder, button } of markers) {
      const box = markerBounds(holder, 0, markerSize, markerSize);
      button.visible = Boolean(fits(box));
      if (button.visible) occupied.push(box);
    }
    // Keep the authored anchors and hide labels that compete for space.
    for (const { holder, button, label, labelWidth } of markers) {
      label.visible = false;
      if (!button.visible) continue;
      for (const side of [1, -1]) {
        const x = side * (labelOffset + labelWidth / 2);
        const box = markerBounds(holder, x, labelWidth, labelHeight);
        if (!fits(box) || occupied.some(other => box.left < other.right && box.right > other.left &&
          box.top > other.bottom && box.bottom < other.top)) continue;
        label.position.x = x;
        label.visible = true;
        occupied.push(box);
        break;
      }
    }
    return fits;
  }

  function layoutPreview(fits) {
    preview.visible = false;
    if (!previewMarker?.button.visible) return;
    const { holder } = previewMarker;
    const rise = (previewHeight + markerSize) / 2 + .09;
    for (const y of [rise, -rise]) {
      for (const x of [0, -.52, .52, -.83, .83]) {
        if (fits && !fits(markerBounds(holder, x, previewWidth, previewHeight, y))) continue;
        preview.position.set(x, y, 0).applyMatrix4(holder.matrixWorld);
        preview.quaternion.copy(holder.quaternion);
        preview.visible = true;
        return;
      }
    }
  }

  function clear() {
    sequence++;
    roomId = null;
    clearHotspots();
    material.uniforms.panorama.value?.dispose();
    material.uniforms.panorama.value = null;
    report('');
    invalidate();
  }

  async function show(id) {
    clear();
    const current = sequence;
    report('Loading room panorama…');
    try {
      tourScenes ??= fetch(new URL('scenes.json', tourBase)).then(r => {
        if (!r.ok) throw new Error('Tour data unavailable');
        return r.json();
      }).catch(error => { tourScenes = null; throw error; });
      const tour = await tourScenes;
      if (current !== sequence) return;
      const tourEntry = tour[id];
      if (!tourEntry?.panorama) throw new Error('Room panorama unavailable');
      const file = tourEntry.panorama.split('/').pop();
      const texture = await loader.loadAsync(new URL(file, tourBase).href);
      if (current !== sequence) { texture.dispose(); return; }
      texture.colorSpace = SRGBColorSpace;
      texture.wrapS = RepeatWrapping;
      texture.generateMipmaps = false;
      texture.minFilter = LinearFilter;
      const { width, height } = texture.image;
      material.uniforms.texel.value.set(1 / width, 1 / height);
      material.uniforms.sharpen.value = width < 2400 ? .3 : 0;
      material.uniforms.heading.value = 0;
      material.uniforms.panorama.value = texture;
      roomId = id;
      buildHotspots(tourEntry.hotSpots || []);
      onReady?.(tourEntry);
      report('');
      invalidate();
    } catch {
      if (current === sequence) report('Showing the live 3D room while the photo is unavailable.');
    }
  }

  function stepGaze(now) {
    if (!vrActive || !roomId || !hitTargets.length) {
      gazeRing.visible = false;
      return;
    }
    raycaster.setFromCamera(centerNdc, view);
    const hits = raycaster.intersectObjects(hitTargets, false);
    const target = markers[hits.find(hit => hit.object.visible)?.object.userData.markerIndex] || null;
    if (target && target === gazedSpot) {
      const elapsed = now - gazeStart;
      const progress = Math.min(1, elapsed / 2000);
      gazeRing.visible = !gazeTriggered;
      gazeRing.scale.setScalar(0.75 + progress * 0.55);
      if (elapsed >= 2000 && !gazeTriggered) {
        gazeTriggered = true;
        gazeRing.visible = false;
        setPreview(null);
        onNavigate?.(target.id);
      }
    } else {
      gazedSpot = target;
      gazeStart = now;
      gazeTriggered = false;
      gazeRing.visible = false;
      setPreview(target);
    }
  }

  function selectGazed() {
    if (gazedSpot && !gazeTriggered) {
      gazeTriggered = true;
      gazeRing.visible = false;
      setPreview(null);
      onNavigate?.(gazedSpot.id);
    }
  }

  function markerAt(clientX, clientY, domElement) {
    if (!roomId || !hotspotGroup.visible || !domElement) return null;
    const rect = domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    centerNdc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    view.updateMatrixWorld();
    raycaster.setFromCamera(centerNdc, view);
    const hits = raycaster.intersectObjects(hotspotGroup.children, true);
    centerNdc.set(0, 0);
    return markers[hits.find(hit => hit.object.visible)?.object.userData.markerIndex] || null;
  }

  function coversHotspot(position) {
    view.getWorldPosition(eye);
    launcherDirection.subVectors(position, eye).normalize();
    return markers.some(({ holder, button }) => button.visible &&
      markerDirection.setFromMatrixPosition(holder.matrixWorld).sub(eye).normalize().dot(launcherDirection) > .993);
  }

  return {
    show, clear, scene, view, selectGazed,
    spotAt: (...point) => markerAt(...point)?.id || null,
    hoverAt(...point) {
      const marker = markerAt(...point);
      setPreview(marker);
      return Boolean(marker);
    },
    clearHover() {
      if (!vrActive) setPreview(null);
    },
    get roomId() { return roomId; },
    get nextScenePreview() {
      return preview.visible ? { id: previewMarker.id, imageReady: previewImageReady } : null;
    },
    setVrMode(enabled) {
      setPreview(null);
      vrActive = enabled;
      reticle.visible = enabled;
      hotspotGroup.visible = Boolean(roomId);
      if (!enabled) {
        gazedSpot = null;
        gazeRing.visible = false;
      }
      invalidate();
    },
    render(renderer, camera, effect, now, handleVrNavigation) {
      if (!roomId) return false;
      if (!renderer.xr.isPresenting) {
        const vertical = 2 * Math.atan(Math.tan(52 * Math.PI / 180) / camera.aspect) * 180 / Math.PI;
        const fov = effect ? 94 : Math.min(94, Math.max(52, vertical));
        if (view.aspect !== camera.aspect || view.fov !== fov) {
          view.aspect = camera.aspect;
          view.fov = fov;
          view.updateProjectionMatrix();
        }
      }
      if (!renderer.xr.isPresenting) view.quaternion.copy(camera.quaternion);
      const fits = layoutHotspots(renderer, Boolean(effect));
      if (vrActive) {
        if (handleVrNavigation?.(scene, view, now, coversHotspot)) clearGaze();
        else stepGaze(now);
      }
      layoutPreview(fits);
      if (effect) effect.render(scene, view);
      else renderer.render(scene, view);
      return true;
    },
  };
}
