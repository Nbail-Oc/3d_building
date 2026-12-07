import { Color, DirectionalLight, HemisphereLight, MathUtils, PointLight, Vector3 } from 'three';
import { world } from './plan.js';

function kelvin(k){
  const t=(k||5500)/100;
  const r=t<=66?255:329.7*(t-60)**-.1332;
  const g=t<=66?99.47*Math.log(t)-161.12:288.12*(t-60)**-.0755;
  const b=t>=66?255:t<=19?0:138.52*Math.log(t-10)-305.04;
  return new Color().setRGB(...[r,g,b].map(x=>MathUtils.clamp(x/255,0,1)),'srgb');
}
const fallback={daylight:{daylight:true,description:'Daylight'}};

export function makeLighting(scene,renderer,plan,index,bounds,baked=false) {
  const lighting=plan.lighting||{};
  const profiles=lighting.profiles||fallback;
  const keys=Object.keys(profiles);
  const mobile=matchMedia('(pointer:coarse)').matches;
  const sky=new HemisphereLight('#eef4fa','#b2a89a',1.3);
  const sun=new DirectionalLight(0xfff4e0,2.4);
  const center=bounds.getCenter(new Vector3()), span=bounds.getSize(new Vector3()).length();
  const maximum=Math.max(0,Math.min(lighting.budget?.visible_local_max ?? 4,baked||mobile?2:4));
  const points=Array.from({length:maximum},()=>new PointLight(0xffffff,0,0,2));
  sun.shadow.mapSize.setScalar(mobile?768:1536);
  sun.shadow.normalBias=.025;
  sun.shadow.bias=-.00016;
  const shadowSize=span*.38;
  Object.assign(sun.shadow.camera,{left:-shadowSize,right:shadowSize,top:shadowSize,bottom:-shadowSize,near:.6,far:span*2});
  sun.shadow.camera.updateProjectionMatrix();
  sun.target.position.copy(center);
  sun.shadow.autoUpdate=false;
  points.forEach(p=>{
    p.shadow.mapSize.setScalar(mobile?192:384);
    p.shadow.normalBias=.026;
    p.shadow.bias=-.00014;
    p.shadow.autoUpdate=false;
  });
  scene.add(sky,sun,sun.target,...points);
  const fixtures=(lighting.placements||[]).filter(l=>['point','spot'].includes(l.type)).map(l=>({
    ...l,position:world(...l.position_m),color:kelvin(l.color_temperature_k),
  }));
  const adjacent=new Map();
  for (const opening of index.openings) {
    if(!['door','opening'].includes(opening.kind)) continue;
    for(const from of opening.connects){
      if(!adjacent.has(from)) adjacent.set(from,new Set());
      for(const to of opening.connects) if(to!==from) adjacent.get(from).add(to);
    }
  }
  let selected=keys.includes('iEvening')?'iEvening':keys.includes(lighting.active_profile)?lighting.active_profile:keys[0];
  let fixturesOn=true;
  let currentRoom,overview=true;
  function update(mode,room){
    overview=mode==='menu';
    currentRoom=room;
    const data=profiles[selected]||{};
    const daylight=data.daylight??true;
    sun.visible=overview||daylight;
    sun.castShadow=daylight && !baked && (lighting.budget?.day_shadow_directional_max??1)>0;
    const direction=world(...(data.sun_direction_plan||[-.65,.63,-1]).slice(0,2),data.sun_direction_plan?.[2]??-1);
    sun.position.copy(center).addScaledVector(direction.normalize(),-span*.88);
    sun.color.copy(kelvin(daylight?(data.sun_kelvin||5900):4800));
    sun.intensity=overview?(daylight?2.45:1.65):(data.sun_illumination_lux??21000)/10000;
    sun.shadow.needsUpdate=daylight && sun.castShadow;
    const soft=(data.sun_angular_size_rad||.07)>.1;
    sun.shadow.radius=soft?3:1.2;
    sky.color.set(daylight?'#e8f0ff':'#d3e0fd');
    sky.groundColor.set(daylight?'#b3aba0':'#8c7b72');
    sky.intensity=overview?(daylight?1.45:1.25):daylight?(soft?1.35:.47):.43;
    scene.environmentIntensity=overview?.52:daylight?.22:.19;
    scene.background.set(daylight?'#dce4dc':'#364856');
    renderer.toneMappingExposure=overview?.98:daylight?1.03:1.14;

    const neighbors=adjacent.get(room?.id);
    const candidates=overview||!room||!fixturesOn?[]:fixtures.filter(l=>
      l.room_id===room.id||neighbors?.has(l.room_id));
    candidates.sort((a,b)=>Number(b.room_id===room.id)-Number(a.room_id===room.id)
      ||a.position.distanceToSquared(room.center)-b.position.distanceToSquared(room.center));
    points.forEach((lamp,i)=>{
      const f=candidates[i];
      lamp.visible=true;
      lamp.intensity=0;
      lamp.castShadow=Boolean(!baked&&f&&!daylight&&i===0&&(lighting.budget?.evening_shadow_max??1)>0);
      if(!f)return;
      const scale=f.profile_intensity_scale?.[selected]??1;
      lamp.position.copy(f.position);
      lamp.color.copy(f.color);
      lamp.distance=f.range_m||4;
      lamp.intensity=(f.intensity_cd||90)*scale*.58*(f.room_id===room.id?1:.30);
      lamp.shadow.camera.far=lamp.distance;
      lamp.shadow.camera.updateProjectionMatrix();
      lamp.shadow.needsUpdate=lamp.castShadow;
    });
    for(const object of index.ceilings){
      if(object.userData.kind!=='ceiling-fixture'||!object.isMesh) continue;
      const id=object.userData.light_id;
      const f=candidates.find(record=>record.id===id);
      if(!object.userData.viewerMaterial){
        object.material=object.material.clone();
        object.userData.viewerMaterial=true;
      }
      object.material.emissive?.copy(f?.color || new Color(0x000000));
      object.material.emissiveIntensity=f?(f.profile_intensity_scale?.[selected]??1)*1.15:0;
    }
  }
  return {keys,profiles,update,
    get selected(){return selected;},
    get fixturesOn(){return fixturesOn;},
    toggleFixtures(){fixturesOn=!fixturesOn;update(overview?'menu':'walk',currentRoom);},
    select(key){if(keys.includes(key)){selected=key;update(overview?'menu':'walk',currentRoom);}},
  };
}
