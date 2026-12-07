import {
  BackSide, Mesh, PMREMGenerator, RepeatWrapping, ShaderMaterial, SphereGeometry,
  SRGBColorSpace, TextureLoader,
} from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

export function makeOutdoorSky(scene,renderer,invalidate) {
  const asset=name=>new URL(`environment/${name}`,document.baseURI).href;
  const sky=new Mesh(new SphereGeometry(95,24,16),new ShaderMaterial({
    side:BackSide,depthWrite:false,toneMapped:false,
    uniforms:{panorama:{value:null}},
    vertexShader:`
      varying vec3 direction;
      void main(){
        direction=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
      }
    `,
    fragmentShader:`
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
  sky.renderOrder=6;
  sky.visible=false;
  sky.frustumCulled=false;
  scene.add(sky);
  const textures=new Map();
  const loader=new TextureLoader();
  for(const [daylight,file] of [[true,'overcast-day.webp'],[false,'rooftop-evening.webp']]){
    loader.loadAsync(asset(file)).then(texture=>{
      texture.colorSpace=SRGBColorSpace;
      texture.wrapS=RepeatWrapping;
      texture.generateMipmaps=false;
      texture.minFilter=texture.magFilter;
      textures.set(daylight,texture);
      invalidate();
    }).catch(error=>console.warn('Exterior panorama unavailable',error));
  }
  let reflection,previousEnvironment=scene.environment;
  new HDRLoader().loadAsync(asset('rooftop-evening.hdr')).then(texture=>{
    const generator=new PMREMGenerator(renderer);
    reflection=generator.fromEquirectangular(texture).texture;
    generator.dispose();
    texture.dispose();
    invalidate();
  }).catch(error=>console.warn('Exterior HDR lighting unavailable',error));
  return {
    update(camera,daylight){
      const texture=textures.get(daylight!==false);
      sky.visible=Boolean(camera&&texture);
      if(sky.visible){
        sky.position.copy(camera.position);
        sky.material.uniforms.panorama.value=texture;
      }
      if(reflection){
        if(scene.environment!==reflection)previousEnvironment=scene.environment;
        if(daylight===false)scene.environment=reflection;
        else if(scene.environment===reflection)scene.environment=previousEnvironment;
      }
    },
  };
}
