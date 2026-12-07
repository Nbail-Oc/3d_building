import { BackSide, Color, Mesh, ShaderMaterial, SphereGeometry } from 'three';

export function makeOutdoorSky(scene) {
  const sky=new Mesh(new SphereGeometry(95,20,12),new ShaderMaterial({
    side:BackSide,depthWrite:false,
    uniforms:{skyColor:{value:new Color()},cloudColor:{value:new Color()}},
    vertexShader:`
      varying vec3 direction;
      void main() {
        direction=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
      }
    `,
    fragmentShader:`
      varying vec3 direction;
      uniform vec3 skyColor;
      uniform vec3 cloudColor;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                   mix(hash(i+vec2(0,1)),hash(i+1.0),f.x),f.y);
      }
      void main(){
        vec3 ray=normalize(direction);
        float horizon=clamp(ray.y,0.0,1.0);
        vec3 color=mix(skyColor*1.55,skyColor,smoothstep(0.0,.7,horizon));
        if(ray.y>.055){
          vec2 origin=ray.xz/max(.12,ray.y)*1.4;
          float transmittance=1.0;
          vec3 scattered=vec3(0.0);
          for(int i=0;i<5;i++){
            float height=float(i)*.075;
            vec2 p=origin*(1.0+height)+vec2(8,11);
            float density=noise(p)*.65+noise(p*2.17)*.25+noise(p*4.71)*.1;
            float opacity=smoothstep(.48,.79,density)*.46;
            scattered+=cloudColor*(.67+height)*transmittance*opacity;
            transmittance*=1.0-opacity;
          }
          color=mix(color,color*transmittance+scattered,smoothstep(.055,.23,ray.y));
        }
        gl_FragColor=vec4(color,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }));
  sky.renderOrder=6;
  sky.visible=false;
  scene.add(sky);
  return {
    update(camera,daylight){
      sky.visible=Boolean(camera);
      if(!camera)return;
      sky.position.copy(camera.position);
      sky.material.uniforms.skyColor.value.set(daylight?'#8cb3d6':'#344866');
      sky.material.uniforms.cloudColor.value.set(daylight?'#f3f1e9':'#8e8294');
    },
  };
}
