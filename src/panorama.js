import { BackSide, LinearFilter, Mesh, RepeatWrapping, Scene, ShaderMaterial, SphereGeometry, SRGBColorSpace, TextureLoader } from 'three';

export function makePanorama(invalidate, report) {
  const base = new URL('panoramas/', new URL(import.meta.env.BASE_URL, document.baseURI));
  const scene = new Scene();
  const loader = new TextureLoader();
  const material = new ShaderMaterial({
    side: BackSide,
    uniforms: {panorama: {value: null}},
    vertexShader: `
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D panorama;
      varying vec3 ray;
      void main(){
        const float PI=3.141592653589793;
        vec3 n=normalize(ray);
        vec2 uv=vec2(.5+atan(n.x,-n.z)/(2.0*PI),.5+asin(clamp(n.y,-1.0,1.0))/PI);
        gl_FragColor=texture2D(panorama,uv);
        #include <colorspace_fragment>
      }
    `,
  });
  const sphere = new Mesh(new SphereGeometry(6, 32, 20), material);
  scene.add(sphere);
  let manifest, sequence = 0, roomId = null;
  function clear() {
    sequence++;
    roomId = null;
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
      manifest ??= fetch(new URL('manifest.json', base)).then(response => {
        if (!response.ok) throw new Error('Panorama manifest unavailable');
        return response.json();
      }).catch(error => { manifest = null; throw error; });
      const {rooms} = await manifest;
      if (current !== sequence) return;
      const entry = rooms[id];
      if (!entry) throw new Error('Room panorama unavailable');
      const texture = await loader.loadAsync(new URL(entry.file, base).href);
      if (current !== sequence) { texture.dispose(); return; }
      texture.colorSpace = SRGBColorSpace;
      texture.wrapS = RepeatWrapping;
      texture.generateMipmaps = false;
      texture.minFilter = LinearFilter;
      material.uniforms.panorama.value = texture;
      roomId = id;
      report('');
      invalidate();
    } catch {
      if (current === sequence) report('Showing the live 3D room while the photo is unavailable.');
    }
  }
  return {
    show, clear,
    get roomId(){ return roomId; },
    render(renderer, camera) {
      if (!roomId) return false;
      sphere.position.copy(camera.position);
      renderer.render(scene, camera);
      return true;
    },
  };
}
