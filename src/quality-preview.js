import { AgXToneMapping, Color, LinearSRGBColorSpace, NoColorSpace, PMREMGenerator, TextureLoader } from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

export async function makeQualityPreview(renderer,scene,model,plan,url,settings,invalidate=()=>{}) {
  const loader=new TextureLoader();
  const entries=Object.entries(settings.profiles);
  const variants=new Map();
  const pending=new Map();
  function loadVariant(key){
    if(variants.has(key))return Promise.resolve(variants.get(key));
    if(pending.has(key))return pending.get(key);
    const entry=settings.profiles[key];
    const request=(async()=>{
      const texture=await loader.loadAsync(new URL(entry.file,url).href);
      texture.colorSpace=NoColorSpace;
      texture.channel=1;
      texture.flipY=false;
      texture.needsUpdate=true;
      const result={texture,range:entry.linear_range};
      variants.set(key,result);
      return result;
    })().finally(()=>pending.delete(key));
    pending.set(key,request);
    return request;
  }
  const first=settings.profiles.iEvening?'iEvening':settings.profiles[plan.lighting?.active_profile]?plan.lighting.active_profile:entries[0][0];
  const [sky,initial]=await Promise.all([
    new HDRLoader().loadAsync(new URL(settings.environment,url).href),loadVariant(first),
  ]);
  sky.colorSpace=LinearSRGBColorSpace;
  const pmrem=new PMREMGenerator(renderer);
  const reflection=pmrem.fromEquirectangular(sky).texture;
  pmrem.dispose();
  sky.dispose();
  const baseEnvironment=scene.environment, baseTone=renderer.toneMapping;
  const baked=new Set();
  const grade={contrast:{value:1},gain:{value:1},tint:{value:new Color(1,1,1)},overview:{value:0}};
  let activeVariant=initial,appliedVariant=null,request=0;
  model.traverse(object=>{
    if(!object.isMesh||object.userData.splitReplaced)return;
    if(!object.geometry.getAttribute('uv1'))return;
    object.material=object.material.clone();
    const surface=object.material;
    baked.add(surface);
    surface.lightMap=initial.texture;
    surface.onBeforeCompile=shader=>{
      shader.uniforms.bakeContrast=grade.contrast;
      shader.uniforms.bakeGain=grade.gain;
      shader.uniforms.bakeTint=grade.tint;
      shader.uniforms.bakeOverview=grade.overview;
      shader.fragmentShader='uniform float bakeContrast;\nuniform float bakeGain;\nuniform vec3 bakeTint;\nuniform float bakeOverview;\n'+shader.fragmentShader
        .replace('vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;',
          'vec3 packedIrradiance = texture2D(lightMap, vLightMapUv).rgb;\n'+
          'vec3 bakedIrradiance = packedIrradiance * packedIrradiance * lightMapIntensity;\n'+
          'vec3 totalDiffuse = pow(bakedIrradiance, vec3(bakeContrast)) * bakeGain * bakeTint * diffuseColor.rgb;\n'+
          'totalDiffuse = mix(totalDiffuse, reflectedLight.directDiffuse + reflectedLight.indirectDiffuse, bakeOverview);')
        .replace('vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;',
          'vec3 totalSpecular = reflectedLight.directSpecular * 0.19 + reflectedLight.indirectSpecular * 0.48;');
    };
    surface.customProgramCacheKey=()=> 'floor-rgb-sqrt-lightmap';
    surface.needsUpdate=true;
  });
  if(!baked.size) throw new Error('The preview shell has no second UV channel.');
  return {
    apply(room,key,fixturesOn=true){
      const ticket=++request;
      const active=settings.room==='all'||room===settings.room;
      const variant=variants.get(key)||activeVariant;
      if(!variants.has(key)&&settings.profiles[key]){
        loadVariant(key).then(()=>{
          if(ticket!==request)return;
          this.apply(room,key,fixturesOn);
          invalidate();
        }).catch(error=>console.warn('Could not load alternate lightmap',error));
      } else activeVariant=variant;
      if(variant!==appliedVariant){
        appliedVariant=variant;
        for(const surface of baked){
          surface.lightMap=variant.texture;
          surface.lightMapIntensity=variant.range;
        }
      }
      scene.environment=active?reflection:baseEnvironment;
      renderer.toneMapping=active?AgXToneMapping:baseTone;
      if(!active)return;
      const profile=plan.lighting.profiles[key];
      const directional=profile.daylight&&(profile.review_window_fill_w_per_m2||0)<1;
      const grading=settings.profiles[key]?.grade || {};
      grade.contrast.value=grading.contrast??1;
      grade.gain.value=(grading.gain??1)*(fixturesOn?1:profile.daylight?.74:.22);
      grade.tint.value.setRGB(...(grading.tint||[1,1,1]));
      grade.overview.value=room==null ? .26 : fixturesOn?.085:.025;
      renderer.toneMappingExposure=2**profile.review_exposure*(directional?.78:1);
      scene.environmentIntensity=profile.daylight?.19:.13;
      scene.background.set(directional?'#9ab0c8':profile.daylight?'#e1ebf6':'#3d5c83');
    },
  };
}
