import {
  BackSide, Mesh, RepeatWrapping, ShaderMaterial, SphereGeometry,
  SRGBColorSpace, TextureLoader,
} from 'three';

export function makeOutdoorSky(scene, invalidate) {
  const asset = name => new URL(`environment/${name}`, document.baseURI).href;
  const sky = new Mesh(new SphereGeometry(95, 24, 16), new ShaderMaterial({
    side: BackSide, depthWrite: false, toneMapped: false,
    uniforms: { panorama: { value: null } },
    vertexShader: `
      varying vec3 direction;
      void main(){
        direction=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D panorama;
      varying vec3 direction;
      void main(){
        vec3 ray=normalize(direction);
        vec2 uv=vec2(.5+atan(ray.z,ray.x)*.159154943,.5+asin(clamp(ray.y,-1.,1.))*.318309886);
        gl_FragColor=texture2D(panorama,uv);
        #include <colorspace_fragment>
      }
    `,
  }));
  sky.renderOrder = 6;
  sky.visible = false;
  sky.frustumCulled = false;
  scene.add(sky);

  let texture = null;
  new TextureLoader().loadAsync(asset('aerial-city-clouds.webp')).then(loaded => {
    loaded.colorSpace = SRGBColorSpace;
    loaded.wrapS = RepeatWrapping;
    loaded.generateMipmaps = false;
    loaded.minFilter = loaded.magFilter;
    texture = loaded;
    invalidate();
  }).catch(error => console.warn('Exterior panorama unavailable', error));

  return {
    mesh: sky,
    update(camera) {
      sky.visible = Boolean(camera && texture);
      if (sky.visible) {
        sky.position.copy(camera.position);
        sky.material.uniforms.panorama.value = texture;
      }
    },
  };
}
