import {
  ACESFilmicToneMapping, Box3, BufferGeometry, Color, Float32BufferAttribute, Mesh, MeshLambertMaterial,
  PerspectiveCamera, PCFShadowMap,
  PMREMGenerator, Quaternion, Raycaster, Scene, SRGBColorSpace, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { gsap } from 'gsap';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadFloor } from './loader.js';
import { buildSpawn, indexFloor } from './plan.js';
import { makeCollision } from './collision.js';
import { makeMenu } from './menu.js';
import { makeWalk } from './first-person.js';
import { makeLighting } from './lighting.js';
import { makeUi, loading, loadError, ui } from './ui.js';
import { makeQualityPreview } from './quality-preview.js';
import { instanceFurniture } from './instance-furniture.js';
import { makeRoomLabels } from './room-labels.js';
import { makePanoPins } from './pano-pins.js';
import { prepareUnitMeshes, makeUnitIsolation } from './unit-isolation.js';
import { makeOpenings } from './openings.js';
import { makeDetail } from './detail.js';
import { makeOutdoorSky } from './outdoor-sky.js';
import { furnishDetails } from './decor.js';
import { makePanorama } from './panorama.js';
import wallCaps from './wall-caps.json';

const motion=seconds=>matchMedia('(prefers-reduced-motion:reduce)').matches?0:seconds;
const canvas=ui('scene');
const landscape=matchMedia('(pointer: coarse) and (orientation: landscape)');
const fullscreen=ui('fullscreen');
function syncFullscreen(){
  fullscreen.hidden=!landscape.matches||!document.fullscreenEnabled||Boolean(document.fullscreenElement);
}
function enterFullscreen(){
  if(document.fullscreenEnabled&&!document.fullscreenElement){
    document.documentElement.requestFullscreen().catch(()=>{});
  }
}
fullscreen.addEventListener('click',enterFullscreen);
document.addEventListener('fullscreenchange',syncFullscreen);
landscape.addEventListener('change',()=>{
  if(landscape.matches&&navigator.userActivation?.isActive)enterFullscreen();
  else if(!landscape.matches&&document.fullscreenElement===document.documentElement){
    document.exitFullscreen().catch(()=>{});
  }
  syncFullscreen();
});
syncFullscreen();
async function boot(){
  const query=new URLSearchParams(location.search);
  const renderer=new WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});
  const nativeScale=Math.min(devicePixelRatio,matchMedia('(pointer:coarse)').matches?1.25:1.55);
  const photoScale=Math.min(devicePixelRatio,2);
  renderer.setPixelRatio(nativeScale);
  renderer.outputColorSpace=SRGBColorSpace;
  renderer.toneMapping=ACESFilmicToneMapping;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=PCFShadowMap;
  renderer.transmissionResolutionScale=.35;
  const scene=new Scene();
  scene.background=new Color('#dce4dc');
  let dirty=true;
  const {plan,model,quality,settings}=await loadFloor(renderer,loading);
  if(settings?.room!=='all'){
    const pmrem=new PMREMGenerator(renderer);
    const studio=new RoomEnvironment();
    scene.environment=pmrem.fromScene(studio,.045).texture;
    studio.dispose();
    pmrem.dispose();
  }
  if(!query.has('plan')&&!query.has('model')){
    const geometry=new BufferGeometry();
    geometry.setAttribute('position',new Float32BufferAttribute(wallCaps.vertices,3));
    geometry.setIndex(wallCaps.indices);
    geometry.computeVertexNormals();
    const caps=new Mesh(geometry,new MeshLambertMaterial({color:'#d9c5aa',flatShading:true}));
    caps.name='overview-wall-caps';
    caps.userData.overviewOnly=true;
    model.add(caps);
  }
  prepareUnitMeshes(model);
  const preview=quality?await makeQualityPreview(renderer,scene,model,plan,quality,settings,()=>{dirty=true;}):null;
  loading(undefined,'Preparing rooms and walkable surfaces');
  scene.add(model);
  model.updateMatrixWorld(true);
  const bounds=new Box3().setFromObject(model);
  const index=indexFloor(plan,model);
  if(bounds.isEmpty()||!index.rooms.length) throw new Error('No room IDs in the plan could be matched to floor meshes.');
  const operable=makeOpenings(model,index,plan,motion,()=>{dirty=true;});
  const collider=makeCollision(model,index,operable);
  if(quality)furnishDetails(model,index,plan,collider);
  const batches=instanceFurniture(model);
  const spawns=new Map(index.rooms.map(room=>[room.id,buildSpawn(room,index,collider)]));
  const menuCamera=new PerspectiveCamera(38,1,.15,Math.max(160,bounds.getSize(new Vector3()).length()*7));
  const walkCamera=new PerspectiveCamera(63,1,.035,115);
  const lights=makeLighting(scene,renderer,plan,index,bounds,Boolean(quality));
  const sky=makeOutdoorSky(scene,renderer,()=>{dirty=true;});
  const outdoorViews=new Map(index.rooms.map(room=>[room.id,index.openings.filter(opening=>
    opening.connects.includes(room.id)&&['window','sliding'].includes(opening.kind))]));
  const lookDirection=new Vector3(),toOpening=new Vector3();
  function seesSky(camera,room){
    if(room?.kind==='balcony')return true;
    camera.getWorldDirection(lookDirection);
    return outdoorViews.get(room?.id)?.some(opening=>{
      toOpening.copy(opening.position);
      toOpening.y+=opening.height*.5;
      return toOpening.sub(camera.position).normalize().dot(lookDirection)>.20;
    });
  }
  const roomLabels=makeRoomLabels(scene,renderer,index);
  const panoPins=makePanoPins(scene,index,spawns);
  const isolation=makeUnitIsolation(renderer,model,index,roomLabels,panoPins,motion,()=>{dirty=true;});
  const detail=makeDetail(model);
  let mode='menu',transitioning=false,last=0,focusRoom=null,returnFocus=null,labelsVisible=false,panoVisible=false;
  let panorama=false;
  const usePhotos=!['plan','model','furnished','quality'].some(key=>query.has(key));
  const photo=makePanorama(()=>{dirty=true;}, message=>{
    const status=ui('pano-status');
    status.hidden=!message;
    status.textContent=message;
  });
  let ceilingVisible=plan.viewer?.first_person_ceiling??true;
  let menu=null;
  function focusUnit(unitId, animate=true){
    menu?.clearHover();
    detail.setOverview(!unitId);
    const targetBounds=isolation.setUnit(unitId,{animate:animate&&Boolean(unitId)});
    if(menu){
      if(targetBounds) menu.focusBounds(targetBounds,!animate,.96);
      else menu.focusBounds(bounds,!animate,1.06);
    }
    dirty=true;
  }
  const display=makeUi(plan,index,lights,{
    enter,back,lock:()=>walker.requestLock(),reset:()=>menu.reset(),light:key=>{
      if(panorama)setPanorama(false);
      lights.select(key);applyLighting();
    },focusUnit:id=>focusUnit(id,true),
  });
  function applyLighting(){
    preview?.apply(focusRoom?.id,lights.selected,lights.fixturesOn);
    ui('fixture-toggle').setAttribute('aria-pressed',String(lights.fixturesOn));
    dirty=true;
  }
  ui('fixture-toggle').addEventListener('click',()=>{
    if(panorama)setPanorama(false);
    lights.toggleFixtures();applyLighting();
    if(mode==='walk')canvas.focus({preventScroll:true});
  });
  menu=makeMenu(menuCamera,canvas,index,bounds,{...display,enter,
    roomFromPin:ray=>index.byId.get(panoPins.hit(ray)),
    select(room,touch){display.select(room,touch);dirty=true;}},motion);
  const walker=makeWalk(walkCamera,canvas,ui('joystick'),collider,index,room=>{
    focusRoom=room;
    display.walk(room);
    lights.update('walk',room);
    isolation.walk(index.groups.get(room.unit));
    syncLabels();
    applyLighting();
  },back,locked=>{
    ui('look').hidden=locked;
    ui('walk-hud').classList.toggle('mouse-locked',locked);
  },interact);
  const interaction=ui('interact');
  function interact(){
    if(mode!=='walk'||panorama)return;
    const part=operable.target(walkCamera,focusRoom,collider);
    if(part)operable.toggle(part,walker.feet);
    dirty=true;
    canvas.focus({preventScroll:true});
  }
  interaction.addEventListener('click',interact);
  function setArchitecture(walking){
    for(const object of index.ceilings){
      const kind=object.userData.kind;
      if(kind==='cutaway'){object.visible=!walking;continue;}
      object.visible=walking&&ceilingVisible;
    }
    ui('ceiling-toggle').setAttribute('aria-pressed',String(ceilingVisible));
    dirty=true;
  }
  ui('ceiling-toggle').addEventListener('click',()=>{
    ceilingVisible=!ceilingVisible;
    setArchitecture(mode==='walk');
    canvas.focus({preventScroll:true});
  });
  function syncLabels(){
    roomLabels.setVisible(labelsVisible&&mode==='menu');
    ui('walk-label').hidden=mode!=='walk'||!labelsVisible;
    ui('walk-label').textContent=mode==='walk'&&focusRoom?focusRoom.name:'';
    ui('label-toggle').setAttribute('aria-pressed',String(labelsVisible));
    panoPins.setVisible(panoVisible&&mode==='menu');
    ui('pano-toggle').setAttribute('aria-pressed',String(mode==='walk'?panorama:panoVisible));
    dirty=true;
  }
  ui('label-toggle').addEventListener('click',()=>{
    labelsVisible=!labelsVisible;
    syncLabels();
    if(mode==='walk')canvas.focus({preventScroll:true});
  });
  ui('pano-toggle').addEventListener('click',()=>{
    if(mode==='walk')setPanorama(!panorama);
    else {
      panoVisible=!panoVisible;
      if(panoVisible&&usePhotos)panoPins.loadPreviews(()=>{dirty=true;});
    }
    syncLabels();
  });
  function setPanorama(value){
    panorama=value;
    walker.setPanorama(value);
    ui('walk-hud').classList.toggle('panorama',value);
    if(value&&usePhotos&&focusRoom)photo.show(focusRoom.id,query.get('pano-source')==='sample');
    else photo.clear();
    syncLabels();
    if(mode==='walk')canvas.focus({preventScroll:true});
  }
  function resize(){
    const width=canvas.clientWidth,height=canvas.clientHeight;
    if(!width||!height)return;
    dirty=true;
    renderer.setSize(width,height,false);
    const horizontalMinimum=52*Math.PI/360;
    walkCamera.fov=Math.min(85,Math.max(63,360/Math.PI*Math.atan(Math.tan(horizontalMinimum)*height/width)));
    for (const camera of [menuCamera,walkCamera]){
      camera.aspect=width/height;
      camera.updateProjectionMatrix();
    }
    if(mode==='menu')menu.fit();
  }
  new ResizeObserver(resize).observe(ui('viewport'));
  function fade(switchView){
    gsap.timeline({onComplete:()=>{transitioning=false;}})
      .to(ui('fade'),{opacity:1,duration:motion(.17),ease:'power1.in'})
      .call(switchView)
      .to(ui('fade'),{opacity:0,duration:motion(.25),ease:'power2.out'});
  }
  function enter(room, panoramic=false){
    if(mode!=='menu'||transitioning)return;
    const spawn=spawns.get(room.id);
    if(!spawn){display.error(`No safe starting point in ${room.name}.`);return;}
    transitioning=true;
    returnFocus=document.activeElement instanceof HTMLElement?document.activeElement:null;
    menu.pause();
    fade(()=>{
      mode='walk';
      detail.setOverview(false);
      setArchitecture(true);
      syncLabels();
      display.mode(mode);
      walker.start(spawn,room);
      if(panoramic&&usePhotos)walkCamera.rotation.set(0,0,0);
      setPanorama(panoramic);
      syncLabels();
      resize();
      canvas.focus({preventScroll:true});
    });
  }
  function back(){
    if(mode!=='walk'||transitioning)return;
    transitioning=true;
    walker.stop();
    fade(()=>{
      mode='menu';
      setPanorama(false);
      focusRoom=null;
      display.mode(mode);
      setArchitecture(false);
      isolation.setUnit(isolation.activeUnit,{animate:false});
      detail.setOverview(!isolation.activeUnit);
      syncLabels();
      lights.update(mode);
      applyLighting();
      resize();
      menu.resume();
      if(returnFocus?.isConnected) returnFocus.focus({preventScroll:true});
      else canvas.focus({preventScroll:true});
    });
  }
  loading(undefined,'Preparing interior materials');
  const firstRoom=index.rooms.find(room=>spawns.has(room.id));
  if(firstRoom){
    const spawn=spawns.get(firstRoom.id);
    walkCamera.position.copy(spawn.feet);
    walkCamera.position.y+=1.6;
    walkCamera.lookAt(spawn.looking);
    setArchitecture(true);
    lights.update('walk',firstRoom);
    preview?.apply(firstRoom.id,lights.selected,lights.fixturesOn);
    sky.update(walkCamera,lights.profiles[lights.selected]?.daylight);
    await renderer.compileAsync(scene,walkCamera);
    renderer.setSize(24,24,false);
    renderer.render(scene,walkCamera);
    sky.update(null);
  }
  setArchitecture(false);
  lights.update('menu');
  detail.setOverview(true);
  applyLighting();
  resize();
  display.mode('menu');
  ui('loading').hidden=true;
  ui('viewport').setAttribute('aria-busy','false');
  const performanceSamples=[];
  const visualCameras={menu:menuCamera,walk:walkCamera};
  const savedPosition=new Vector3(),savedRotation=new Quaternion();
  let previousCamera=null,lastRender=0,renderCount=0,benchmarking=false;
  let frameAverage=16.7,continuousFrames=0,walkScale=nativeScale;
  renderer.setAnimationLoop(now=>{
    if(benchmarking)return;
    const dt=last?Math.min(.075,(now-last)/1000):0;
    last=now;
    if(mode==='menu')menu.step(now);
    else walker.step(dt);
    const camera=visualCameras[mode];
    const moved=savedPosition.distanceToSquared(camera.position)>1e-8 ||
      Math.abs(savedRotation.dot(camera.quaternion))<1-1e-10;
    if(dirty||moved||camera!==previousCamera){
      const overview=mode==='menu';
      sky.update(!overview&&seesSky(walkCamera,focusRoom)?camera:null,lights.profiles[lights.selected]?.daylight);
      const action=mode==='walk'&&!panorama?operable.target(walkCamera,focusRoom,collider):null;
      interaction.hidden=!action;
      if(action)interaction.lastElementChild.textContent=`${action.open?'Close':'Open'} ${action.sliding?'balcony slider':'door'}`;
      if(lastRender&&now-lastRender<250){
        performanceSamples.push(now-lastRender);
        if(performanceSamples.length>90)performanceSamples.shift();
      }
      const viewingPhoto=panorama&&photo.roomId;
      if(camera!==previousCamera||viewingPhoto){
        continuousFrames=0;
        frameAverage=16.7;
      } else if(mode==='walk'&&moved&&now-lastRender<100){
        frameAverage+=((now-lastRender)-frameAverage)*.12;
        if(++continuousFrames===24){
          const next=frameAverage>24?Math.max(nativeScale*.72,walkScale-.12)
            :frameAverage<18?Math.min(nativeScale,walkScale+.06):walkScale;
          walkScale=next;
          continuousFrames=0;
        }
      } else continuousFrames=0;
      const ratio=viewingPhoto?photoScale:mode==='walk'?walkScale:nativeScale;
      if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio);
      if(overview){
        const background=scene.background;
        scene.background=null;
        renderer.render(scene,camera);
        scene.background=background;
      } else if(!panorama||!photo.render(renderer,camera)){
        renderer.render(scene,camera);
      }
      previousCamera=camera;
      savedPosition.copy(camera.position);
      savedRotation.copy(camera.quaternion);
      lastRender=now;
      renderCount++;
      dirty=false;
    }
  });
  if(import.meta.env.DEV){
    const benchmarkDirection=new Vector3(),benchmarkPosition=[];
    window.__floorViewer={
      get mode(){return mode;},get currentRoom(){return focusRoom?.id;},
      get photoRoom(){return photo.roomId;},
      get renderCount(){return renderCount;},
      get openings(){return operable.states;},
      get renderStats(){return {...renderer.info.render};},
      get fps(){return 1000*performanceSamples.length/performanceSamples.reduce((a,b)=>a+b,0);},
      get feet(){return walker.feet.toArray();},
      get contacts(){return {...walker.counter};},get grounded(){return walker.grounded;},get locked(){return walker.locked;},
      get collision(){return {source:collider.source,glass:collider.glassMeshes,barriers:collider.barriers,
        furniture:collider.furnitureCount};},
      get furnitureBatches(){return batches;},
      get rooms(){return index.rooms.map(r=>({id:r.id,name:r.name,center:r.center.toArray(),
        kind:r.kind,unit:r.unit,dimensions:r.dimensions,area:r.area,
        polygon:r.polygon.map(point=>point.toArray()),
        bounds:[r.bound.min.toArray(),r.bound.max.toArray()],spawn:spawns.get(r.id)?.feet.toArray()}));},
      get menuPose(){return {camera:menuCamera.position.toArray(),target:menu.orbit.target.toArray()};},
      get activeUnit(){return isolation.activeUnit;},
      focusUnit(id, animate=true){display.setUnitSwitch(id||'',false);focusUnit(id,animate);},
      get openingPositions(){return index.openings.map(o=>({id:o.id,connects:o.connects,kind:o.kind,
        point:o.position.toArray(),axis:o.axis?.toArray(),width:o.width,height:o.height}));},
      screen(id){return menu.screenPoint(index.byId.get(id));},
      hit(x,y){return menu.hit(x,y)?.id;},
      aim(x,y,z){if(mode==='walk')walkCamera.lookAt(x,y,z);},
      reviewCeiling(visible){ceilingVisible=visible;setArchitecture(mode==='walk');},
      reviewCamera(view){
        if(mode!=='walk')return;
        walker.stop();
        const [x,y,z]=view.eye,[tx,ty,tz]=view.target;
        walkCamera.up.set(...(view.up||[0,1,0]));
        walkCamera.position.set(x,z,-y);
        walkCamera.lookAt(tx,tz,-ty);
        walkCamera.fov=360/Math.PI*Math.atan(18/view.lens/walkCamera.aspect);
        walkCamera.updateProjectionMatrix();
        dirty=true;
      },
      reviewSun(value){
        scene.traverse(object=>{if(object.isDirectionalLight)object.visible=value;});
        dirty=true;
      },
      probeSun(x,y){
        const meshes=[];
        model.traverseVisible(object=>{if(object.isMesh&&object.material.colorWrite)meshes.push(object);});
        const ray=new Raycaster();
        ray.setFromCamera(new Vector2(2*x/canvas.clientWidth-1,1-2*y/canvas.clientHeight),walkCamera);
        const surface=ray.intersectObjects(meshes,false)[0];
        const sun=scene.children.find(object=>object.isDirectionalLight);
        if(!surface||!sun)return null;
        const direction=sun.position.clone().sub(sun.target.position).normalize();
        ray.set(surface.point.clone().addScaledVector(direction,.0005),direction);
        const occluders=ray.intersectObjects(meshes,false).slice(0,8);
        return {surface:surface.object.name,point:surface.point.toArray(),
          occluders:occluders.map(hit=>[hit.object.name,hit.distance])};
      },
      benchmarkFrame(frame){
        if(mode!=='walk')return;
        if(frame===0){benchmarking=true;walkCamera.getWorldDirection(benchmarkDirection);}
        const yaw=Math.sin(frame*.16)*.045;
        walkCamera.position.toArray(benchmarkPosition);
        walkCamera.lookAt(benchmarkPosition[0]+benchmarkDirection.x*Math.cos(yaw)-benchmarkDirection.z*Math.sin(yaw),
          benchmarkPosition[1]+benchmarkDirection.y,
          benchmarkPosition[2]+benchmarkDirection.x*Math.sin(yaw)+benchmarkDirection.z*Math.cos(yaw));
        sky.update(seesSky(walkCamera,focusRoom)?walkCamera:null,lights.profiles[lights.selected]?.daylight);
        renderer.render(scene,walkCamera);
      },
      endBenchmark(){benchmarking=false;dirty=true;},
    };
  }
  canvas.dataset.ready='true';
  const requestedPhoto=index.byId.get(query.get('pano'));
  if(usePhotos&&requestedPhoto)enter(requestedPhoto,true);
}
boot().catch(error=>{console.error(error);loadError(error);});
