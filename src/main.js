import {
  ACESFilmicToneMapping, AgXToneMapping, Box3, BoxGeometry, BufferGeometry, Color, Float32BufferAttribute, Mesh, MeshLambertMaterial,
  PerspectiveCamera, PMREMGenerator, Quaternion, Raycaster, Scene, SRGBColorSpace, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { gsap } from 'gsap';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadFloor } from './loader.js';
import { buildSpawn, indexFloor, project } from './plan.js';
import { applyOverviewWallThemes, makePartitionWallMaterial, setPlasterInvalidate } from './plaster.js';
import { makeCollision } from './collision.js';
import { makeMenu } from './menu.js';
import { makeWalk } from './first-person.js';
import { makeLighting } from './lighting.js';
import { makeUi, loading, loadError, ui } from './ui.js';
import { instanceFurniture } from './instance-furniture.js';
import { makeRoomLabels } from './room-labels.js';
import { prepareUnitMeshes, makeUnitIsolation } from './unit-isolation.js';
import { makeOpenings } from './openings.js';
import { makeDetail } from './detail.js';
import { makeOutdoorSky } from './outdoor-sky.js';
import { furnishDetails } from './decor.js';
import { makeWalkthroughBake } from './walkthrough-bake.js';
import { makeMotionLook } from './motion-look.js';
import { makeVr } from './vr.js';
import { makeVrNavigation } from './vr-navigation.js';
import { makePanorama } from './panorama.js';
import wallCaps from './wall-caps.json';

const motion=seconds=>matchMedia('(prefers-reduced-motion:reduce)').matches?0:seconds;
const canvas=ui('scene');
const fullscreen=ui('fullscreen');
const menuToggle=ui('menu-toggle');
const setMenuOpen=open=>{
  document.body.classList.toggle('menu-open',open);
  menuToggle.setAttribute('aria-expanded',String(open));
  menuToggle.textContent=open?'\u2715':'\u2630';
};
if(!document.fullscreenEnabled)fullscreen.hidden=true;
else fullscreen.hidden=false;
fullscreen.addEventListener('click',()=>{
  if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
  else document.documentElement.requestFullscreen().catch(()=>{});
});
menuToggle.addEventListener('click',()=>setMenuOpen(!document.body.classList.contains('menu-open')));
ui('topbar').addEventListener('click',event=>{
  if(event.target.closest('#back,#mode-vr'))setMenuOpen(false);
});
document.addEventListener('pointerdown',event=>{
  if(document.body.classList.contains('menu-open')&&!event.target.closest('#topbar,#menu-toggle'))setMenuOpen(false);
});
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&document.body.classList.contains('menu-open'))setMenuOpen(false);
});
async function boot(){
  const query=new URLSearchParams(location.search);
  const renderer=new WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});
  const nativeScale=Math.min(devicePixelRatio,matchMedia('(pointer:coarse)').matches?1.25:1.55);
  const photoScale=Math.min(devicePixelRatio,2);
  renderer.setPixelRatio(nativeScale);
  renderer.outputColorSpace=SRGBColorSpace;
  renderer.toneMapping=ACESFilmicToneMapping;
  renderer.shadowMap.enabled=false;
  renderer.transmissionResolutionScale=.35;
  const scene=new Scene();
  scene.background=new Color('#dce4dc');
  let dirty=true;
  setPlasterInvalidate(()=>{dirty=true;});
  const walkCamera=new PerspectiveCamera(63,1,.035,115);
  const roomLighting=query.has('model')||query.has('plan')||query.get('furnished')==='off' ? null : ui('room-lighting');
  const bake=makeWalkthroughBake(scene,walkCamera,query.get('detail')!=='0',()=>{dirty=true;},roomLighting);
  const directRoomId=query.get('room');
  const directUnit=directRoomId?.match(/^unit-(0[1-4])--/)?.[1];
  const initialBake=directRoomId&&bake.prepare({unit:directUnit,id:directRoomId},query.get('tour')!=='1')
    .catch(error=>console.warn('Baked entry unavailable.',error));
  const {plan,model}=await loadFloor(renderer,loading);
  {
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
  {
    const wallHeight=2.80, wallThickness=.15;
    for(const placement of plan.placements||[]){
      const unitId=placement.unit_id||placement.id;
      const a=project([-3.3778,9.7823677],placement), b=project([-3.3778,8.2286516],placement);
      const length=a.distanceTo(b);
      const partition=new Mesh(new BoxGeometry(length,wallHeight,wallThickness),makePartitionWallMaterial(unitId));
      partition.name=`${unitId}--living-bedroom-partition`;
      partition.userData.unitBucket=unitId;
      partition.userData.wallCollider=true;
      partition.position.copy(a).lerp(b,.5).setY(wallHeight/2);
      partition.rotation.y=Math.atan2(-(b.z-a.z),b.x-a.x);
      partition.layers.enable(1);
      partition.updateMatrixWorld(true);
      model.add(partition);
    }
  }
  loading(undefined,'Preparing rooms and walkable surfaces');
  scene.add(model);
  model.updateMatrixWorld(true);
  const bounds=new Box3().setFromObject(model);
  const index=indexFloor(plan,model);
  if(bounds.isEmpty()||!index.rooms.length) throw new Error('No room IDs in the plan could be matched to floor meshes.');
  const operable=await makeOpenings(model,index,plan,motion,()=>{dirty=true;});
  const collider=makeCollision(model,index,operable);
  if(query.get('furnished')!=='off')furnishDetails(model,index,plan,collider);
  const smallDetails=[];
  model.traverse(o=>{if(o.userData.smallDetail)smallDetails.push(o);});
  const syncOverviewDetail=low=>{
    for(const o of smallDetails)o.visible=!low;
    renderer.setPixelRatio(low?Math.min(nativeScale,1.25):nativeScale);
  };
  const batches=instanceFurniture(model);
  const spawns=new Map(index.rooms.map(room=>[room.id,buildSpawn(room,index,collider)]));
  const menuCamera=new PerspectiveCamera(38,1,.15,Math.max(160,bounds.getSize(new Vector3()).length()*7));
  const lights=makeLighting(scene,renderer,bounds);
  const sky=makeOutdoorSky(scene,()=>{dirty=true;});
  bake.install(model,sky.mesh,index.openings);
  const requestedRoom=index.byId.get(directRoomId);
  const outdoorViews=new Map(index.rooms.map(room=>[room.id,index.openings.filter(opening=>
    opening.connects.includes(room.id)&&['window','sliding'].includes(opening.kind))]));
  const roomLabels=makeRoomLabels(scene,renderer,index);
  let tableWood;
  model.traverse(object=>{
    if(!tableWood&&/^oak-floor/i.test(object.material?.name||''))tableWood=object.material.map;
  });
  index.objects.get('unit-01--dining--table')?.traverse(object=>{
    if(!object.isMesh)return;
    object.material=object.material.clone();
    object.material.map=tableWood||null;
    object.material.metalness=0;
    object.material.metalnessMap=null;
    object.material.roughness=.58;
    object.material.roughnessMap=null;
    object.material.aoMap=null;
    object.material.normalMap=null;
    object.material.color.set(tableWood?'#c09b76':'#754d33');
  });
  const isolation=makeUnitIsolation(renderer,model,index,roomLabels,motion,()=>{dirty=true;});
  applyOverviewWallThemes(model);
  const detail=makeDetail(model);
  let mode='menu',transitioning=false,last=0,focusRoom=null,returnFocus=null,labelsVisible=true,tourArmed=query.get('tour')==='1';
  let queuedEntry;
  let panorama=false;
  let vr;
  const UNIT_ORDER=['living','balcony-living','dining','kitchen','balcony-kitchen','circulation',
    'bedroom-primary','toilet-primary','bedroom-inner','bedroom-outer','toilet-upper','toilet-common'];
  const tourOrder=[];
  for(const unit of ['unit-01','unit-02','unit-03','unit-04']){
    for(const kind of UNIT_ORDER){
      const id=`${unit}--${kind}`;
      if(index.byId.has(id))tourOrder.push(id);
    }
  }
  if(index.byId.has('passage'))tourOrder.push('passage');
  for(const room of index.rooms)if(!tourOrder.includes(room.id))tourOrder.push(room.id);
  const roomName=id=>{
    const name=id.split('--')[1]?.replaceAll('-',' ')||index.byId.get(id).name;
    return name[0].toUpperCase()+name.slice(1);
  };
  const tourRooms=new Map();
  for(const id of tourOrder){
    const unit=index.byId.get(id).unit;
    if(!unit)continue;
    if(!tourRooms.has(unit))tourRooms.set(unit,[]);
    tourRooms.get(unit).push({id,name:roomName(id)});
  }
  const vrUnits=[...tourRooms].map(([unit,rooms])=>({id:rooms[0].id,name:`Unit ${unit}`,detail:rooms[0].name}));
  const floorNumber=query.get('fromFloor')?.match(/floor-(\d+)$/)?.[1];
  const vrFloorLabel=floorNumber ? `Floor ${Number(floorNumber)} · Units` : 'Units on this floor';

  let roomStripKey='';
  function renderDestinations(spots=[]){
    const nav=ui('tour-destinations');
    const unit=focusRoom?.unit;
    const ids=!panorama||!focusRoom ? [] : unit
      ? tourOrder.filter(id=>index.byId.get(id)?.unit===unit)
      : [focusRoom.id,...spots.map(spot=>spot.sceneId).filter(id=>index.byId.has(id))];
    const key=ids.join('|');
    if(key!==roomStripKey){
      roomStripKey=key;
      nav.replaceChildren();
      for(const id of ids){
        const room=index.byId.get(id);
        const button=document.createElement('button');
        const img=document.createElement('img');
        const label=document.createElement('span');
        button.type='button';
        button.dataset.roomId=id;
        img.alt='';
        img.loading='lazy';
        img.decoding='async';
        img.src=new URL(`tour-panoramas/thumbs/${id}.webp`,document.baseURI).href;
        img.addEventListener('error',()=>img.remove(),{once:true});
        label.textContent=(unit||!room.unit?'':`Unit ${room.unit} · `)+roomName(id);
        label.title=label.textContent;
        button.append(img,label);
        button.addEventListener('click',()=>{if(id!==focusRoom?.id)switchRoom(id);});
        nav.append(button);
      }
    }
    nav.hidden=!ids.length;
    for(const button of nav.children){
      if(button.dataset.roomId===focusRoom.id){
        if(button.getAttribute('aria-current')==='true')continue;
        button.setAttribute('aria-current','true');
        nav.scrollLeft=button.offsetLeft-(nav.clientWidth-button.offsetWidth)/2;
      } else button.removeAttribute('aria-current');
    }
  }

  function switchRoom(nextId){
    const nextRoom=index.byId.get(nextId);
    if(!nextRoom||transitioning)return;
    if(mode==='menu'){enter(nextRoom,tourArmed);return;}
    transitioning=true;
    const targetSpawn=spawns.get(nextRoom.id);
    const openAsPhoto=panorama||Boolean(vr?.active&&(nextRoom.unit!=='01'||!targetSpawn));
    const prepareNext=bake&&!bake.ready(nextRoom,!openAsPhoto)?bake.prepare(nextRoom,!openAsPhoto).catch(()=>{}):Promise.resolve();
    prepareNext.then(()=>{
      fade(()=>{
        focusRoom=nextRoom;
        if(!openAsPhoto&&targetSpawn){
          const orientation=vr.active&&walkCamera.quaternion.clone();
          walker.start(targetSpawn,nextRoom);
          if(orientation)walkCamera.quaternion.copy(orientation);
        }
        display.walk(nextRoom);
        isolation.walk(index.groups.get(nextRoom.unit));
        bake?.show(nextRoom);
        if(openAsPhoto&&!panorama)setPanorama(true);
        else if(panorama){
          renderDestinations();
          photo.show(nextRoom.id);
        }
        syncLabels();
        dirty=true;
      });
    });
  }

  const photo=makePanorama(()=>{dirty=true;}, message=>{
    const status=ui('pano-status');
    status.hidden=!message;
    status.textContent=message;
  }, switchRoom, entry=>{
    if(!motionLook.active&&!vr?.active&&entry?.yaw!=null){
      walkCamera.rotation.set(0,-(entry.yaw||0)*Math.PI/180,0);
    }
    renderDestinations(entry?.hotSpots||[]);
  });
  let panoPress=null;
  const clearPanoHover=()=>{
    canvas.style.cursor='';
    photo.clearHover();
  };
  canvas.addEventListener('pointerdown',event=>{
    if(mode==='walk'&&panorama&&!vr?.active&&(event.pointerType!=='mouse'||event.button===0)){
      clearPanoHover();
      panoPress={id:event.pointerId,x:event.clientX,y:event.clientY};
    }
  });
  canvas.addEventListener('pointermove',event=>{
    if(mode==='walk'&&panorama&&!vr?.active&&!event.buttons&&event.pointerType!=='touch')
      canvas.style.cursor=photo.hoverAt(event.clientX,event.clientY,canvas)?'pointer':'';
    else clearPanoHover();
  });
  canvas.addEventListener('pointerleave',clearPanoHover);
  canvas.addEventListener('pointerup',event=>{
    const press=panoPress;
    panoPress=null;
    if(!press||press.id!==event.pointerId||mode!=='walk'||!panorama||vr?.active)return;
    if(Math.hypot(event.clientX-press.x,event.clientY-press.y)>10)return;
    const nextId=photo.spotAt(event.clientX,event.clientY,canvas);
    if(nextId)switchRoom(nextId);
  });
  canvas.addEventListener('pointercancel',()=>panoPress=null);
  let ceilingVisible=plan.viewer?.first_person_ceiling??true;
  let menu=null;
  function focusUnit(unitId, animate=true){
    menu?.clearHover();
    detail.setOverview(!unitId);
    syncOverviewDetail(!unitId);
    const targetBounds=isolation.setUnit(unitId,{animate:animate&&Boolean(unitId)});
    lights.update(mode,mode==='menu'&&unitId==='unit-01');
    if(menu){
      if(targetBounds) menu.focusBounds(targetBounds,!animate,.96);
      else menu.focusBounds(bounds,!animate,1.06);
    }
    dirty=true;
  }
  const display=makeUi(plan,index,{
    enter,back,switchRoom,lock:()=>walker.requestLock(),reset:()=>menu.reset(),focusUnit:id=>focusUnit(id,true),
  });
  function applyLighting(){
    const walking=mode==='walk';
    renderer.toneMapping=walking?AgXToneMapping:ACESFilmicToneMapping;
    lights.update(mode,!walking&&isolation.activeUnit==='unit-01');
    dirty=true;
  }
  menu=makeMenu(menuCamera,canvas,index,bounds,{...display,enter,
    getUnitBounds:unit=>isolation.getUnitBounds(index.groups.get(unit)),
    invalidate:()=>{dirty=true;},
    select(room,touch){display.select(room,touch);dirty=true;}},motion);
  const motionLook=makeMotionLook(walkCamera, message=>{
    const status=ui('pano-status');
    status.hidden=!message;
    status.textContent=message||'';
    if(message)setTimeout(()=>{if(status.textContent===message)status.hidden=true;},3200);
  }, active=>{
    ui('motion-toggle').setAttribute('aria-pressed',String(active));
    ui('recenter-view').hidden=!active;
    dirty=true;
  });

  const vrAnchors=new Map();
  const sight=new Vector3();
  function teleportAnchors(room){
    if(vrAnchors.has(room.id))return vrAnchors.get(room.id);
    const spawn=spawns.get(room.id);
    if(!spawn)return [];
    const {min,max}=room.bound;
    const points=[spawn];
    const candidates=[];
    for(const tx of [.15,.32,.5,.68,.85])for(const tz of [.15,.32,.5,.68,.85]){
      const hit=index.floorAt(min.x+(max.x-min.x)*tx,min.z+(max.z-min.z)*tz,max.y+2);
      if(hit?.object.userData.roomId!==room.id)continue;
      const feet=hit.point.clone();
      feet.y+=.015;
      if(collider.canStand(feet))candidates.push({feet});
    }
    while(points.length<4&&candidates.length){
      const separation=point=>Math.min(...points.map(station=>station.feet.distanceToSquared(point.feet)));
      candidates.sort((a,b)=>separation(b)-separation(a));
      if(separation(candidates[0])<.55**2)break;
      points.push(candidates.shift());
    }
    vrAnchors.set(room.id,points);
    return points;
  }
  function anchorVisible(spot,eye){
    sight.copy(spot.feet);
    sight.y+=.07;
    const distance=eye.distanceTo(sight);
    return Math.hypot(eye.x-sight.x,eye.z-sight.z)>.42&&collider.viewDistance(eye,sight)>=distance-.08;
  }
  const vrNavigation=makeVrNavigation({
    state:()=>{
      const room=focusRoom;
      const walking=Boolean(room&&!panorama);
      return {room:room?.id,unit:room?.unit,rooms:tourRooms.get(room?.unit)||[],units:vrUnits,floor:vrFloorLabel,
        walking,canWalk:vr?.mode==='cardboard'&&room?.unit==='01'&&spawns.has(room.id),
        anchors:walking?teleportAnchors(room):[]};
    },
    openRoom:id=>{if(id!==focusRoom?.id)switchRoom(id);},
    changeView:async walking=>{
      if(transitioning||!focusRoom)return;
      const room=focusRoom;
      const spawn=spawns.get(room.id);
      if(walking&&(!spawn||room.unit!=='01'||vr.mode!=='cardboard'))return;
      transitioning=true;
      if(walking)await bake.prepare(room,true).catch(()=>{});
      if(!vr.active||focusRoom!==room){transitioning=false;return;}
      fade(()=>{
        if(walking){
          const orientation=walkCamera.quaternion.clone();
          walker.start(spawn,room);
          walkCamera.quaternion.copy(orientation);
        }
        setPanorama(!walking);
        if(walking)bake.show(room);
      });
    },
    teleport:spot=>{
      if(transitioning||panorama||!focusRoom||!collider.canStand(spot.feet)||!anchorVisible(spot,walkCamera.position))return;
      transitioning=true;
      fade(()=>{
        const orientation=walkCamera.quaternion.clone();
        const looking=walkCamera.getWorldDirection(new Vector3()).add(spot.feet);
        walker.start({feet:spot.feet,looking},focusRoom);
        walkCamera.quaternion.copy(orientation);
      });
    },
    recenter:()=>motionLook.recenter(),
    exit:()=>vr.exit(),
    anchorVisible,
  });
  const updateVrNavigation=(stage,camera,now,coversHotspot)=>vrNavigation.update(stage,camera,now,transitioning,
    vr.effect ? walkCamera.aspect : 2,coversHotspot);
  ui('motion-toggle').addEventListener('click',async()=>{
    if(motionLook.active)motionLook.disable();
    else await motionLook.enable();
    if(mode==='walk')canvas.focus({preventScroll:true});
  });
  const portraitLayout=matchMedia('(max-width:720px) and (orientation:portrait)');
  function syncChrome(){
    const isFs=Boolean(document.fullscreenElement);
    const collapsed=isFs||Boolean(vr?.active)||portraitLayout.matches;
    document.body.classList.toggle('is-collapsed',collapsed);
    setMenuOpen(collapsed&&document.body.classList.contains('menu-open'));
    menuToggle.hidden=!collapsed;
    fullscreen.textContent=isFs?'Exit fullscreen':'Fullscreen';
  }
  document.addEventListener('fullscreenchange',syncChrome);
  portraitLayout.addEventListener('change',syncChrome);

  vr=makeVr(renderer,photo,motionLook,(active)=>{
    ui('mode-vr').setAttribute('aria-pressed',String(active));
    ui('walk-hud').classList.toggle('vr-active',active);
    if(active&&document.pointerLockElement===canvas)document.exitPointerLock();
    walker.setVrTeleport(active&&!panorama);
    if(!active)vrNavigation.reset();
    syncModeButtons();
    syncChrome();
    resize();
    dirty=true;
  },message=>{
    const status=ui('pano-status');
    status.hidden=!message;
    status.textContent=message||'';
    if(message)setTimeout(()=>{if(status.textContent===message)status.hidden=true;},3200);
  },()=>vrNavigation.select());
  function syncModeButtons(){
    const inVr=Boolean(vr?.active);
    ui('mode-walk').setAttribute('aria-pressed',String(!panorama&&!inVr));
    ui('mode-tour').setAttribute('aria-pressed',String(panorama&&!inVr));
    ui('mode-vr').setAttribute('aria-pressed',String(inVr));
  }
  ui('mode-walk').addEventListener('click',async()=>{
    if(mode!=='walk')return;
    if(vr.active)await vr.exit();
    setPanorama(false);
    syncModeButtons();
  });
  ui('mode-tour').addEventListener('click',async()=>{
    if(mode!=='walk')return;
    if(vr.active)await vr.exit();
    setPanorama(true);
    syncModeButtons();
  });
  ui('mode-vr').addEventListener('click',async()=>{
    if(mode!=='walk')return;
    if(!vr.active&&!panorama)setPanorama(true);
    await vr.toggle();
    syncModeButtons();
    syncLabels();
    resize();
    canvas.focus({preventScroll:true});
  });
  ui('recenter-view').addEventListener('click',()=>{
    motionLook.recenter();
    dirty=true;
    if(mode==='walk')canvas.focus({preventScroll:true});
  });
  const walker=makeWalk(walkCamera,canvas,ui('joystick'),collider,index,room=>{
    focusRoom=room;
    display.walk(room);
    lights.update('walk',room);
    isolation.walk(index.groups.get(room.unit));
    bake?.show(room);
    syncLabels();
    applyLighting();
  },back,locked=>{
    ui('look').hidden=locked;
    ui('walk-hud').classList.toggle('mouse-locked',locked);
  },interact,motionLook);
  const interaction=ui('interact');
  function interact(){
    if(mode!=='walk'||panorama)return;
    const part=operable.target(walkCamera,focusRoom,collider);
    if(part){
      operable.toggle(part,walker.feet);
      const neighbor=part.opening.connects.find(id=>id!==focusRoom.id);
      bake?.prefetch(index.byId.get(neighbor));
    }
    dirty=true;
    canvas.focus({preventScroll:true});
  }
  interaction.addEventListener('click',interact);
  function setArchitecture(walking){
    syncOverviewDetail(!walking&&!isolation.activeUnit);
    for(const object of index.ceilings){
      const kind=object.userData.kind;
      if(kind==='cutaway'){object.visible=!walking;continue;}
      object.visible=walking&&ceilingVisible;
    }
    ui('ceiling-toggle').setAttribute('aria-pressed',String(ceilingVisible));
    ui('ceiling-toggle').disabled=walking;
    dirty=true;
  }
  ui('ceiling-toggle').addEventListener('click',()=>{
    ceilingVisible=!ceilingVisible;
    setArchitecture(mode==='walk');
    canvas.focus({preventScroll:true});
  });
  function syncLabels(){
    roomLabels.setVisible(labelsVisible&&mode==='menu');
    ui('room-location').hidden=mode!=='walk'||!labelsVisible;
    ui('label-toggle').setAttribute('aria-pressed',String(labelsVisible));
    ui('tour-toggle').setAttribute('aria-pressed',String(tourArmed));
    ui('tour-prompt').hidden=mode!=='menu'||!tourArmed;
    syncModeButtons();
    dirty=true;
  }
  ui('label-toggle').addEventListener('click',()=>{
    labelsVisible=!labelsVisible;
    syncLabels();
    if(mode==='walk')canvas.focus({preventScroll:true});
  });
  const panButton=ui('pan-view');
  panButton.addEventListener('click',()=>{
    const enabled=panButton.getAttribute('aria-pressed')!=='true';
    panButton.setAttribute('aria-pressed',String(enabled));
    menu.setPan(enabled);
    ui('overview-drag-hint').textContent=enabled?'Drag or use arrow keys to pan · Scroll to zoom'
      :'Drag to orbit · Shift-drag or arrow keys to pan · Scroll to zoom';
    ui('overview-touch-hint').textContent=enabled?'Drag to pan · Pinch to zoom':'Drag to orbit · Pinch to zoom';
    canvas.focus({preventScroll:true});
    dirty=true;
  });
  ui('tour-toggle').addEventListener('click',()=>{
    tourArmed=!tourArmed;
    syncLabels();
  });
  function setPanorama(value){
    panorama=value;
    bake.setWalkLighting(!value);
    walker.setPanorama(value);
    walker.setVrTeleport(Boolean(vr?.active&&!value));
    vr?.setWalkDepth(!value);
    ui('walk-hud').classList.toggle('panorama',value);
    if(value&&focusRoom){
      renderDestinations();
      photo.show(focusRoom.id);
    }
    else {
      panoPress=null;
      canvas.style.cursor='';
      photo.clear();
      renderDestinations([]);
    }
    syncLabels();
    if(mode==='walk')canvas.focus({preventScroll:true});
  }
  document.addEventListener('keydown',event=>{
    if(mode!=='walk'||!panorama||event.key!=='Enter'||event.repeat||event.metaKey||event.ctrlKey||event.altKey)return;
    if(document.activeElement?.matches('button, select, input, textarea, a'))return;
    const idx=tourOrder.indexOf(focusRoom?.id);
    if(idx===-1||!tourOrder.length)return;
    event.preventDefault();
    switchRoom(tourOrder[(idx+1)%tourOrder.length]);
  });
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
    gsap.timeline({onComplete:()=>{
      transitioning=false;
      const entry=queuedEntry;
      queuedEntry=null;
      if(entry&&mode==='menu')enter(...entry);
    }})
      .to(ui('fade'),{opacity:1,duration:motion(.17),ease:'power1.in'})
      .call(switchView)
      .to(ui('fade'),{opacity:0,duration:motion(.25),ease:'power2.out'});
  }
  async function enter(room, panoramic=tourArmed){
    if(mode!=='menu')return;
    if(transitioning){queuedEntry=[room,panoramic];return;}
    const spawn=spawns.get(room.id);
    if(!spawn){display.error(`No safe starting point in ${room.name}.`);return;}
    transitioning=true;
    returnFocus=document.activeElement instanceof HTMLElement?document.activeElement:null;
    if(bake&&!bake.ready(room,!panoramic)){
      ui('viewport').setAttribute('aria-busy','true');
      ui('loading').hidden=false;
      loading(undefined,`Preparing ${room.name}`);
      await bake.prepare(room,!panoramic).catch(error=>console.warn('Using the interactive floor.',error));
      ui('loading').hidden=true;
      ui('viewport').setAttribute('aria-busy','false');
    }
    menu.pause();
    fade(()=>{
      mode='walk';
      detail.setOverview(false);
      setArchitecture(true);
      syncLabels();
      display.mode(mode);
      bake.setWalkLighting(!panoramic);
      walker.start(spawn,room);
      if(room.kind==='living'){
        const glazing=outdoorViews.get(room.id)?.find(opening=>opening.kind==='sliding');
        if(glazing)walkCamera.lookAt(glazing.position.clone().setY(spawn.feet.y+1.22));
      }
      if(panoramic)walkCamera.rotation.set(0,0,0);
      setPanorama(panoramic);
      syncLabels();
      resize();
      canvas.focus({preventScroll:true});
    });
  }
  function back(){
    if(mode!=='walk'||transitioning)return;
    transitioning=true;
    vr.exit();
    motionLook.disable();
    walker.stop();
    fade(()=>{
      mode='menu';
      setPanorama(false);
      focusRoom=null;
      bake?.show(null);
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
  if(initialBake)await initialBake;
  setArchitecture(false);
  lights.update('menu');
  detail.setOverview(true);
  applyLighting();
  syncLabels();
  syncChrome();
  resize();
  {
    const hint=ui('rotate-hint'), close=ui('rotate-close');
    const portraitMobile=matchMedia('(pointer: coarse) and (orientation: portrait)');
    let timer=0, dismissed=false;
    const hideHint=()=>{hint.hidden=true;clearTimeout(timer);};
    const syncHint=()=>{
      if(dismissed||!portraitMobile.matches){hideHint();return;}
      hint.hidden=false;
      clearTimeout(timer);
      timer=setTimeout(()=>{dismissed=true;hideHint();},8000);
    };
    close.addEventListener('click',()=>{dismissed=true;hideHint();});
    portraitMobile.addEventListener('change',syncHint);
    syncHint();
  }
  display.mode('menu');
  ui('loading').hidden=true;
  ui('viewport').setAttribute('aria-busy','false');
  const performanceSamples=[];
  const visualCameras={menu:menuCamera,walk:walkCamera};
  const savedPosition=new Vector3(),savedRotation=new Quaternion();
  let previousCamera=null,lastRender=0,renderCount=0,benchmarking=false;
  let actionHint='';
  let frameAverage=16.7,continuousFrames=0,walkScale=nativeScale;
  const stats=ui('viewer-stats');
  const statsButtons=[ui('overview-stats'),ui('walk-stats')];
  for(const button of statsButtons)button.onclick=()=>{
    stats.hidden=!stats.hidden;
    for(const control of statsButtons)control.setAttribute('aria-expanded',String(!stats.hidden));
    dirty=true;
  };
  let statsTime=0;
  renderer.setAnimationLoop(now=>{
    if(benchmarking)return;
    const dt=last?Math.min(.075,(now-last)/1000):0;
    last=now;
    if(mode==='menu')menu.step(now);
    else walker.step(dt);
    const camera=visualCameras[mode];
    const moved=savedPosition.distanceToSquared(camera.position)>1e-8 ||
      Math.abs(savedRotation.dot(camera.quaternion))<1-1e-10;
    if(!stats.hidden&&now-statsTime>300){
      const {calls,triangles}=renderer.info.render;
      const timing=now-lastRender<400&&performanceSamples.length
        ? performanceSamples.reduce((a,b)=>a+b,0)/performanceSamples.length : 0;
      stats.textContent=[
        timing ? `${(1000/timing).toFixed(0)} FPS · ${timing.toFixed(1)} ms` : 'Idle',
        `${canvas.width} × ${canvas.height} · WebGL 2`,
        `${calls} draws · ${triangles.toLocaleString()} triangles`,
        `${renderer.info.memory.textures} textures · ${renderer.info.memory.geometries} geometries`,
      ].join('\n');
      statsTime=now;
    }
    if(vr.active||dirty||moved||camera!==previousCamera){
      const overview=mode==='menu';
      sky.update(!overview?camera:null);
      const action=mode==='walk'&&!panorama&&!vr.active?operable.target(walkCamera,focusRoom,collider):null;
      const hint=action?`${action.open?'Close':'Open'} ${action.sliding?'balcony slider':'door'}`:'';
      if(hint!==actionHint){
        interaction.hidden=!hint;
        if(hint)interaction.lastElementChild.textContent=hint;
        actionHint=hint;
      }
      if(lastRender&&now-lastRender<250){
        performanceSamples.push(now-lastRender);
        if(performanceSamples.length>90)performanceSamples.shift();
      }
      const viewingPhoto=panorama&&photo.roomId;
      if(camera!==previousCamera||viewingPhoto){
        continuousFrames=0;
        frameAverage=16.7;
      } else if(mode==='walk'&&moved&&now-lastRender<180){
        frameAverage+=(Math.min(65,now-lastRender)-frameAverage)*.18;
        if(++continuousFrames===10){
          const next=frameAverage>20?Math.max(nativeScale*.68,walkScale-.14)
            :frameAverage<16?Math.min(nativeScale,walkScale+.05):walkScale;
          walkScale=next;
          continuousFrames=0;
        }
      } else continuousFrames=0;
      const ratio=vr.active&&!panorama?Math.min(walkScale,1):viewingPhoto?photoScale:mode==='walk'?walkScale:(isolation.activeUnit?nativeScale:Math.min(nativeScale,1.25));
      if(!renderer.xr.isPresenting&&renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio);
      if(overview){
        const background=scene.background;
        scene.background=null;
        renderer.render(scene,camera);
        scene.background=background;
      } else if(!panorama||!photo.render(renderer,camera,vr.effect,now,updateVrNavigation)){
        if(vr.active)updateVrNavigation(scene,camera,now);
        if(vr.effect)vr.effect.render(scene,camera);
        else renderer.render(scene,camera);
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
      get bakedZones(){return bake?.loadedZones||[];},
      get photoRoom(){return photo.roomId;},
      get nextScenePreview(){return photo.nextScenePreview;},
      get vrMode(){return vr.mode;},
      get vrNavigation(){return {...vrNavigation.status,walking:vr.active&&!panorama,
        anchors:vr.active&&!panorama&&focusRoom?teleportAnchors(focusRoom).map(spot=>spot.feet.toArray()):[]};},
      aimAtVr(id){
        const direction=vrNavigation.directionTo(id);
        if(!direction)return false;
        walkCamera.lookAt(direction.add(walkCamera.position));
        return true;
      },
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
        sky.update(walkCamera);
        renderer.render(scene,walkCamera);
      },
      endBenchmark(){benchmarking=false;dirty=true;},
    };
  }
  canvas.dataset.ready='true';
  const fromFloor=query.get('fromFloor');
  const fromUnit=query.get('fromUnit');
  const landingHref=`./?skipIntro=1${fromFloor?`&floor=${encodeURIComponent(fromFloor)}`:''}${fromUnit?`&unit=${encodeURIComponent(fromUnit)}`:''}`;
  if(ui('brand-home'))ui('brand-home').href=landingHref;
  if(ui('overview-home'))ui('overview-home').href=landingHref;
  const unitKey=query.get('unit')?.replace(/^unit-/i,'').padStart(2,'0');
  if(unitKey&&index.groups.has(unitKey)){
    const unitId=index.groups.get(unitKey);
    display.setUnitSwitch(unitId,true);
    focusUnit(unitId,false);
  }
  const requestedPhoto=index.byId.get(query.get('pano'));
  if(requestedPhoto){
    await enter(requestedPhoto,true);
    if(query.get('vr')==='1')await vr.enter();
  }
  else if(requestedRoom)enter(requestedRoom);
}
boot().catch(error=>{console.error(error);loadError(error);});
