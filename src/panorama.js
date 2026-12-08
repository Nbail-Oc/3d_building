import {
  BackSide, CanvasTexture, CircleGeometry, Group, LinearFilter, Mesh, MeshBasicMaterial,
  PerspectiveCamera, PlaneGeometry, Raycaster, RepeatWrapping, RingGeometry, Scene, ShaderMaterial,
  SphereGeometry, SRGBColorSpace, TextureLoader, Vector2, Vector3,
} from 'three';

function makeMarkerLabel(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(24, 34, 28, 0.82)';
  ctx.beginPath();
  ctx.roundRect(16, 20, 480, 88, 44);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 32px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const label = text.length > 26 ? text.slice(0, 25) + '…' : text;
  ctx.fillText(label, 256, 65);
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  return tex;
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

  const gazeRingMat = new MeshBasicMaterial({ color: 0x9fe0a6, transparent: true, opacity: 0.95, depthTest: false });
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
  const hitTargets = [];
  const raycaster = new Raycaster();
  const centerNdc = new Vector2(0, 0);

  let tourScenes, sequence = 0, roomId = null;
  let vrActive = false, gazedSpot = null, gazeStart = 0, gazeTriggered = false;

  function clearHotspots() {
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
    gazedSpot = null;
    gazeStart = 0;
    gazeTriggered = false;
    gazeRing.visible = false;
  }

  function buildHotspots(spots = []) {
    clearHotspots();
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

      const ring = new Mesh(
        new CircleGeometry(0.3, 24),
        new MeshBasicMaterial({ color: 0x1f3b2c, transparent: true, opacity: 0.9, depthTest: false })
      );
      ring.renderOrder = 4;
      ring.userData.sceneId = spot.sceneId;
      holder.add(ring);

      const disc = new Mesh(
        new CircleGeometry(0.22, 24),
        new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthTest: false })
      );
      disc.renderOrder = 5;
      disc.userData.sceneId = spot.sceneId;
      holder.add(disc);
      hitTargets.push(disc);

      const tex = makeMarkerLabel(spot.text || spot.sceneId);
      const pill = new Mesh(
        new PlaneGeometry(1.3, 0.325),
        new MeshBasicMaterial({ map: tex, transparent: true, depthTest: false })
      );
      pill.position.set(0, 0.38, 0);
      pill.renderOrder = 6;
      pill.userData.sceneId = spot.sceneId;
      holder.add(pill);

      hotspotGroup.add(holder);
    }
    hotspotGroup.visible = Boolean(roomId);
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
    const target = hits[0]?.object?.userData?.sceneId || null;
    if (target && target === gazedSpot) {
      const elapsed = now - gazeStart;
      const progress = Math.min(1, elapsed / 2000);
      gazeRing.visible = true;
      gazeRing.scale.setScalar(0.75 + progress * 0.55);
      if (elapsed >= 2000 && !gazeTriggered) {
        gazeTriggered = true;
        gazeRing.visible = false;
        onNavigate?.(target);
      }
    } else {
      gazedSpot = target;
      gazeStart = now;
      gazeTriggered = false;
      gazeRing.visible = false;
    }
  }

  function selectGazed() {
    if (gazedSpot && !gazeTriggered) {
      gazeTriggered = true;
      gazeRing.visible = false;
      onNavigate?.(gazedSpot);
    }
  }

  function spotAt(clientX, clientY, domElement) {
    if (!roomId || !hotspotGroup.visible || !domElement) return null;
    const rect = domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    centerNdc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    view.updateMatrixWorld();
    raycaster.setFromCamera(centerNdc, view);
    const hits = raycaster.intersectObjects(hotspotGroup.children, true);
    centerNdc.set(0, 0);
    return hits.find(h => h.object.userData.sceneId)?.object.userData.sceneId || null;
  }

  return {
    show, clear, scene, view, stepGaze, selectGazed, spotAt,
    get roomId() { return roomId; },
    setVrMode(enabled) {
      vrActive = enabled;
      reticle.visible = enabled;
      hotspotGroup.visible = Boolean(roomId);
      if (!enabled) {
        gazedSpot = null;
        gazeRing.visible = false;
      }
      invalidate();
    },
    render(renderer, camera, effect = null) {
      if (!roomId) return false;
      if (!effect && !renderer.xr.isPresenting && view.aspect !== camera.aspect) {
        view.aspect = camera.aspect;
        const vertical = 2 * Math.atan(Math.tan(52 * Math.PI / 180) / view.aspect) * 180 / Math.PI;
        view.fov = Math.min(94, Math.max(52, vertical));
        view.updateProjectionMatrix();
      }
      if (!renderer.xr.isPresenting) view.quaternion.copy(camera.quaternion);
      if (effect) effect.render(scene, view);
      else renderer.render(scene, view);
      return true;
    },
  };
}
