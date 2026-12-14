import { Color, MOUSE, Raycaster, TOUCH, Vector2, Vector3 } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { gsap } from 'gsap';

export function makeMenu(camera, canvas, index, bounds, handlers, duration) {
  const orbit=new OrbitControls(camera,canvas);
  orbit.enableDamping=true;
  orbit.dampingFactor=.12;
  orbit.enablePan=true;
  orbit.panSpeed=.5;
  orbit.rotateSpeed=.58;
  orbit.zoomSpeed=.7;
  orbit.minPolarAngle=.30;
  orbit.maxPolarAngle=1.12;
  orbit.zoomToCursor=false;
  let activeBounds=bounds, activeZoom=1.06;
  const center=bounds.getCenter(new Vector3());
  center.y=bounds.min.y+.55;
  const size=bounds.getSize(new Vector3());
  const direction=new Vector3(.72,1.17,1.13).normalize();
  const offset=new Vector3(), homeTarget=new Vector3(), homeCamera=new Vector3();
  const targetAnchor=new Vector3(), cameraAnchor=new Vector3(), panLimit=new Vector3(), panMin=new Vector3();
  const right=new Vector3(),up=new Vector3(),worldUp=new Vector3(0,1,0);
  const baseFov=camera.fov, fovState={value:baseFov}, unitCenter=new Vector3(), hoverBearing=new Vector3();
  const ray=new Raycaster(), pointer=new Vector2(), projected=new Vector3();
  const tint=new Color('#94b89d');
  const originals=new Map();
  let highlighted,hoverBase,animation,moved=false,press=null,gesture=false,tapped=null;
  let hoverCooldown=0, pointerCount=0, animationStart=0, pendingHover=null;

  function startCameraGesture() {
    pendingHover=null;
    animation?.kill();
    animation=null;
    hoverBase=null;
    highlight(null);
    hoverCooldown=performance.now()+350;
  }

  canvas.addEventListener('keydown',event=>{
    if(orbit.enabled && event.code.startsWith('Arrow')) startCameraGesture();
  });
  orbit.listenToKeyEvents(canvas);

  function frameDistance(box, target, bearing, margin, fov=baseFov){
    right.crossVectors(worldUp,bearing).normalize();
    up.crossVectors(bearing,right);
    const halfAngle=Math.tan(Math.PI*fov/360);
    let distance=0;
    for(const x of [box.min.x,box.max.x])
      for(const y of [box.min.y,box.max.y])
        for(const z of [box.min.z,box.max.z]){
          offset.set(x-target.x,y-target.y,z-target.z);
          distance=Math.max(distance,offset.dot(bearing)+margin*Math.max(
            Math.abs(offset.dot(right))/(halfAngle*camera.aspect),Math.abs(offset.dot(up))/halfAngle));
        }
    return distance;
  }

  function focusBounds(targetBounds=bounds, immediate=true, zoomFactor=1.06){
    pendingHover=null;
    activeBounds=targetBounds||bounds;
    activeZoom=zoomFactor;
    activeBounds.getCenter(center);
    center.y=activeBounds.min.y+.55;
    activeBounds.getSize(size);

    const needed=frameDistance(activeBounds,center,direction,1.12);
    homeTarget.copy(center);
    homeCamera.copy(center).addScaledVector(direction,needed*activeZoom);
    orbit.minDistance=targetBounds!==bounds ? Math.max(2.5,needed*.52) : 2.5;
    orbit.maxDistance=needed*1.85;
    panLimit.set(size.x*.52,Math.max(.7,size.y*.55),size.z*.52);
    panMin.copy(panLimit).negate();
    if(immediate){
      animation?.kill();
      animation=null;
      hoverBase=null;
      highlight(null);
      camera.fov=baseFov;
      camera.updateProjectionMatrix();
      camera.position.copy(homeCamera);
      orbit.target.copy(homeTarget);
      orbit.update();
    } else {
      hoverBase=null;
      highlight(null);
      tween(homeCamera,homeTarget,duration(.58),'power2.inOut');
    }
  }
  function fit(immediate=true){
    focusBounds(activeBounds,immediate,activeZoom);
  }
  function syncOrbit(){
    const damp=orbit.enableDamping;
    orbit.enableDamping=false;
    orbit.update();
    orbit.enableDamping=damp;
  }

  function tween(position,target,dur=duration(.42),ease='power2.out',onComplete,targetFov=baseFov){
    animation?.kill();
    animation=null;
    if(!dur){
      camera.position.copy(position);
      orbit.target.copy(target);
      if(camera.fov!==targetFov){camera.fov=targetFov;camera.updateProjectionMatrix();}
      syncOrbit();
      handlers.invalidate?.();
      onComplete?.();
      return;
    }
    fovState.value=camera.fov;
    animationStart=0;
    animation=gsap.timeline({paused:true,defaults:{duration:dur,ease},
      onUpdate(){
        camera.lookAt(orbit.target);
        if(Math.abs(camera.fov-fovState.value)>1e-4){
          camera.fov=fovState.value;
          camera.updateProjectionMatrix();
        }
        handlers.invalidate?.();
      },
      onComplete(){
        animation=null;
        syncOrbit();
        onComplete?.();
      }});
    animation.to(camera.position,{x:position.x,y:position.y,z:position.z},0);
    animation.to(orbit.target,{x:target.x,y:target.y,z:target.z},0);
    animation.to(fovState,{value:targetFov},0);
  }
  function clearTint(){
    for(const [mesh,material] of originals){
      for(const m of Array.isArray(mesh.material)?mesh.material:[mesh.material]) m.dispose();
      mesh.material=material;
    }
    originals.clear();
  }
  function tintMesh(mesh, tintAmount, emissiveAmount){
    originals.set(mesh,mesh.material);
    const clone=source=>{
      const m=source.clone();
      m.color?.lerp(tint,tintAmount);
      m.emissive?.set('#497659');
      if('emissiveIntensity' in m) m.emissiveIntensity=emissiveAmount;
      return m;
    };
    mesh.material=Array.isArray(mesh.material)?mesh.material.map(clone):clone(mesh.material);
  }
  function highlight(room, point, touch=false){
    if(room===highlighted) {
      if(room && !touch) handlers.tooltip(room,point);
      return;
    }
    const prevUnit=highlighted?.unit;
    clearTint();
    highlighted=room;
    if(room){
      if(room.unit){
        for(const sibling of index.rooms){
          if(sibling!==room && sibling.unit===room.unit){
            for(const mesh of sibling.meshes) tintMesh(mesh,.15,.055);
          }
        }
      }
      for(const mesh of room.meshes) tintMesh(mesh,.45,.15);
      const hadBase=Boolean(hoverBase);
      if(!hoverBase) hoverBase={camera:camera.position.clone(),target:orbit.target.clone(),fov:camera.fov};
      offset.subVectors(hoverBase.camera,hoverBase.target);
      const baseDist=offset.length();
      const bearing=hoverBearing.copy(offset).normalize();
      const targetFov=touch?baseFov-2.5:baseFov-4;
      const unitBox=room.unit?handlers.getUnitBounds?.(room.unit):null;
      let framedDist=baseDist*(touch?.70:.62);
      if(unitBox){
        unitBox.getCenter(unitCenter);
        unitCenter.y=hoverBase.target.y;
        const unitDist=frameDistance(unitBox,unitCenter,bearing,1.06,targetFov);
        if(unitDist<baseDist*.88){
          targetAnchor.copy(unitCenter).lerp(room.center,.10);
          targetAnchor.y=hoverBase.target.y;
          framedDist=frameDistance(unitBox,targetAnchor,bearing,1.06,targetFov);
        } else {
          targetAnchor.copy(hoverBase.target).lerp(room.center,.55);
          targetAnchor.y=hoverBase.target.y;
          framedDist=baseDist*(touch?.70:.74);
        }
      } else {
        targetAnchor.copy(hoverBase.target).lerp(room.center,.60);
        targetAnchor.y=hoverBase.target.y;
      }
      framedDist=Math.max(orbit.minDistance,Math.min(framedDist,orbit.maxDistance));
      cameraAnchor.copy(targetAnchor).addScaledVector(bearing,framedDist);
      const sameUnit=hadBase && prevUnit && prevUnit===room.unit;
      tween(cameraAnchor,targetAnchor,duration(sameUnit?.55:touch?.85:.95),sameUnit?'power2.out':'power3.out',undefined,targetFov);
    } else if(hoverBase){
      const returnPose=hoverBase;
      tween(returnPose.camera,returnPose.target,duration(.85),'power2.inOut',()=>{hoverBase=null;},returnPose.fov);
    }
    handlers.select(room,touch);
    handlers.tooltip(touch?null:room,point);
  }
  function hit(x,y){
    const rect=canvas.getBoundingClientRect();
    pointer.set((x-rect.left)/rect.width*2-1,1-(y-rect.top)/rect.height*2);
    ray.setFromCamera(pointer,camera);
    const visibleFloors=index.floors.filter(f=>f.visible);
    const floor=ray.intersectObjects(visibleFloors,false)[0]?.object;
    return index.byId.get(floor?.userData.roomId);
  }
  function trackHover(x,y){
    const point=[x,y];
    let room=hit(x,y)||null;
    // An ambiguous edge can delay a handoff, but it cannot hold the zoom indefinitely.
    if(room&&room!==highlighted&&[[-5,0],[5,0],[0,-5],[0,5]].some(([dx,dy])=>hit(x+dx,y+dy)!==room)){
      room=null;
    }
    if(room===highlighted||!hoverBase){
      pendingHover=null;
      highlight(room,point);
    } else if(pendingHover&&pendingHover.room===room){
      pendingHover.point=point;
    } else {
      pendingHover={room,point,until:performance.now()+(room?160:220)};
    }
  }
  function leaveHover(){
    pendingHover=null;
    highlight(null);
    tapped=null;
    handlers.touchPreview(null);
  }

  canvas.addEventListener('pointermove',event=>{
    if(!orbit.enabled) return;
    if(press && Math.hypot(event.clientX-press[0],event.clientY-press[1])>5){
      moved=true;
      if(!gesture){
        gesture=true;
        animation?.kill();
        animation=null;
        hoverBase=null;
        highlight(null);
      }
    }
    if(event.pointerType!=='touch' && !press && performance.now()>=hoverCooldown){
      trackHover(event.clientX,event.clientY);
    }
  });
  canvas.addEventListener('pointerdown',event=>{
    if(!orbit.enabled) return;
    pendingHover=null;
    if(++pointerCount>1){moved=true;return;}
    press=[event.clientX,event.clientY];
    moved=false;
    gesture=false;
  });
  function release(event,cancelled=false){
    pointerCount=Math.max(0,pointerCount-1);
    if(pointerCount) return;
    const isClick=press&&!moved&&!cancelled&&event.button===0;
    press=null;
    if(event.pointerType!=='touch'){
      const rect=canvas.getBoundingClientRect();
      if(cancelled||event.clientX<rect.left||event.clientX>=rect.right||
        event.clientY<rect.top||event.clientY>=rect.bottom){
        leaveHover();
        return;
      }
    }
    if(moved) hoverCooldown=performance.now()+350;
    if(!orbit.enabled||!isClick||event.shiftKey||event.ctrlKey||event.metaKey) return;
    const room=hit(event.clientX,event.clientY);
    if(event.pointerType==='touch'){
      if(room&&tapped===room) handlers.enter(room);
      else {
        tapped=room;
        highlight(room,null,true);
        handlers.touchPreview(room);
      }
    } else if(room) handlers.enter(room);
  }
  canvas.addEventListener('pointerup',release);
  canvas.addEventListener('pointercancel',event=>release(event,true));
  canvas.addEventListener('pointerleave',event=>{
    if(event.pointerType!=='touch'&&orbit.enabled)leaveHover();
  });
  canvas.addEventListener('wheel',()=>{
    if(!orbit.enabled) return;
    startCameraGesture();
  },{passive:true});

  function step(now){
    if(pendingHover&&now>=pendingHover.until){
      const {room,point}=pendingHover;
      pendingHover=null;
      highlight(room,point);
    }
    if(animation){
      if(!animationStart)animationStart=now;
      animation.totalTime((now-animationStart)/1000,false);
      return;
    }
    orbit.update();
    if(hoverBase)return;
    offset.copy(orbit.target).sub(center);
    offset.clamp(panMin,panLimit);
    offset.add(center).sub(orbit.target);
    if(offset.lengthSq()>1e-8){orbit.target.add(offset);camera.position.add(offset);}
  }
  return {
    fit,focusBounds,step,orbit,highlight,clearHover:()=>{pendingHover=null;highlight(null);},
    setPan(enabled){
      orbit.mouseButtons.LEFT=enabled?MOUSE.PAN:MOUSE.ROTATE;
      orbit.touches.ONE=enabled?TOUCH.PAN:TOUCH.ROTATE;
      startCameraGesture();
    },
    reset:()=>{pendingHover=null;tapped=null;handlers.touchPreview(null);highlight(null);hoverBase=null;tween(homeCamera,homeTarget,duration(.58),'power2.inOut',undefined,baseFov);},
    pause:()=>{pendingHover=null;animation?.kill();animation=null;hoverBase=null;highlight(null);tapped=null;camera.fov=baseFov;camera.updateProjectionMatrix();orbit.enabled=false;},
    resume:()=>{orbit.enabled=true;fit();},
    screenPoint(room){
      projected.copy(room.center);projected.y=room.bound.max.y+.015;projected.project(camera);
      const r=canvas.getBoundingClientRect();
      return [r.left+(projected.x+1)*r.width/2,r.top+(1-projected.y)*r.height/2];
    },
    hit,
  };
}
