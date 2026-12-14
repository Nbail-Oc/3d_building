import { Euler, Vector2, Vector3 } from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

const movementKeys=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight','ShiftLeft','ShiftRight']);
const eyeHeight=1.6;
const stepTime=1/120;
export function makeWalk(camera,canvas,joystick,collider,index,onRoom,onExit,onLock,onInteract,motionLook) {
  const lock=new PointerLockControls(camera,canvas);
  const keys=new Set();
  const feet=new Vector3(), lastSafe=new Vector3(), heading=new Vector3(), side=new Vector3(), delta=new Vector3();
  const stick=new Vector2(), lookAngles=new Euler(0,0,0,'YXZ'), zUp=new Vector3(0,1,0);
  let active=false,velocity=0,period=0,tracked=null,stickId=null,lookId=null,lookX=0,lookY=0;
  let sinceGround=0,grounded=false,fallbackRoom=null,panorama=false,vrTeleport=false;
  const counter={wallContacts:0,groundContacts:0};
  const domFocus=()=>document.activeElement?.matches('button, select, input, textarea, a');
  document.addEventListener('keydown',event=>{
    if(!active) return;
    if(event.code==='KeyE'&&!event.repeat&&!panorama&&!vrTeleport&&(!domFocus()||lock.isLocked)){
      event.preventDefault();
      onInteract();
    }
    if(event.code==='Escape'){
      event.preventDefault();
      if(lock.isLocked)lock.unlock();
      else onExit();
    }
    if(movementKeys.has(event.code) && (!domFocus() || lock.isLocked)){
      event.preventDefault();
      keys.add(event.code);
    }
  });
  document.addEventListener('keyup',event=>keys.delete(event.code));
  window.addEventListener('blur',()=>keys.clear());
  lock.addEventListener('lock',()=>onLock(true));
  lock.addEventListener('unlock',()=>{
    onLock(false);
    keys.clear();
  });
  document.addEventListener('pointerlockerror',()=>onLock(false));

  function requestLock(){
    if(!active || vrTeleport || motionLook?.active || lock.isLocked || matchMedia('(pointer:coarse)').matches || !canvas.requestPointerLock) return;
    try{lock.lock();}catch{onLock(false);}
  }

  function axis(event){
    const rect=joystick.getBoundingClientRect();
    const x=(event.clientX-rect.x-rect.width/2)/(rect.width*.36);
    const y=(event.clientY-rect.y-rect.height/2)/(rect.height*.36);
    stick.set(x,y).clampLength(0,1);
    joystick.firstElementChild.style.transform=`translate(${stick.x*31}px,${stick.y*31}px)`;
  }
  joystick.addEventListener('pointerdown',event=>{
    if(!active || stickId!==null) return;
    stickId=event.pointerId;
    joystick.setPointerCapture(stickId);
    axis(event);
  });
  joystick.addEventListener('pointermove',event=>{if(event.pointerId===stickId)axis(event);});
  function clearStick(event){
    if(event.pointerId!==stickId) return;
    stickId=null;
    stick.set(0,0);
    joystick.firstElementChild.style.transform='';
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'])joystick.addEventListener(event,clearStick);
  canvas.addEventListener('pointerdown',event=>{
    if(!active || motionLook?.active || lock.isLocked || lookId!==null) return;
    lookId=event.pointerId;
    lookX=event.clientX;lookY=event.clientY;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove',event=>{
    if(!active || motionLook?.active || event.pointerId!==lookId || lock.isLocked) return;
    lookAngles.setFromQuaternion(camera.quaternion);
    lookAngles.y-=(event.clientX-lookX)*.0045;
    lookAngles.x=Math.max(-1.35,Math.min(1.35,lookAngles.x-(event.clientY-lookY)*.0045));
    camera.quaternion.setFromEuler(lookAngles);
    lookX=event.clientX;lookY=event.clientY;
  });
  for(const event of ['pointerup','pointercancel','lostpointercapture'])
    canvas.addEventListener(event,e=>{if(e.pointerId===lookId) lookId=null;});

  function start(spawn,room){
    feet.copy(spawn.feet);
    lastSafe.copy(feet);
    camera.up.set(0,1,0);
    camera.position.copy(feet);camera.position.y+=eyeHeight;
    camera.lookAt(spawn.looking);
    velocity=0;period=0;sinceGround=0;grounded=false;panorama=false;
    active=true;fallbackRoom=room;tracked=room;
    onRoom(room);
  }
  function stop(){
    active=false;keys.clear();stick.set(0,0);lookId=null;stickId=null;
    joystick.firstElementChild.style.transform='';
    if(lock.isLocked)lock.unlock();
  }
  function step(elapsed){
    if(!active)return;
    motionLook?.step(elapsed);
    const forward=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'))-stick.y;
    const right=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'))+stick.x;
    if(panorama||vrTeleport){
      if(!motionLook?.active && (right||forward)){
        lookAngles.setFromQuaternion(camera.quaternion);
        lookAngles.y-=right*elapsed*1.7;
        lookAngles.x=Math.max(-1.5,Math.min(1.5,lookAngles.x+forward*elapsed*1.3));
        camera.quaternion.setFromEuler(lookAngles);
      }
      return;
    }
    if(grounded&&!forward&&!right){period=0;return;}
    camera.getWorldDirection(heading);
    heading.y=0;heading.normalize();
    side.crossVectors(heading,zUp);
    delta.copy(heading).multiplyScalar(forward).addScaledVector(side,right).clampLength(0,1);
    const speed=keys.has('ShiftLeft')||keys.has('ShiftRight')?3.55:2.02;
    period=Math.min(period+elapsed,.075);
    while(period>=stepTime){
      period-=stepTime;
      feet.addScaledVector(delta,speed*stepTime);
      velocity=Math.max(velocity-14*stepTime,-8);
      feet.y+=velocity*stepTime;
      const result=collider.resolve(feet);
      grounded=result.ground;
      if(result.blocked)counter.wallContacts++;
      if (grounded){
        velocity=0;
        sinceGround=0;
        counter.groundContacts++;
        lastSafe.copy(feet);
      } else{
        sinceGround+=stepTime;
        if(sinceGround>.35 || feet.y<lastSafe.y-.42){
          feet.copy(lastSafe);
          velocity=0;
          sinceGround=0;
        }
      }
    }
    camera.position.copy(feet);
    camera.position.y+=eyeHeight;
    const room=index.roomAt(feet,tracked) || tracked || fallbackRoom;
    if(room!==tracked){tracked=room;onRoom(room);}
  }
  return {start,stop,step,requestLock,feet,counter,setPanorama(value){panorama=value;keys.clear();},
    setVrTeleport(value){vrTeleport=value;keys.clear();if(value&&lock.isLocked)lock.unlock();},
    get locked(){return lock.isLocked;},get grounded(){return grounded;}};
}
