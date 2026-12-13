import { BoxGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { gsap } from 'gsap';
import { radius as playerRadius, bodyHeight as playerHeight } from './collision.js';

export async function makeOpenings(model, index, plan, duration, invalidate) {
  const doorGltf = await new GLTFLoader().loadAsync(new URL('models/door.glb', new URL(import.meta.env.BASE_URL, document.baseURI)).href);
  const frameSrc = doorGltf.scene.getObjectByName('DoorFrame');
  const leafSrc = doorGltf.scene.getObjectByName('Door');
  leafSrc.removeFromParent();
  frameSrc.geometry.translate(0, 0, 0.0133);
  leafSrc.geometry.translate(0, 0, 0.017);
  for (const child of leafSrc.children) child.position.z += 0.017;
  const glass = new MeshStandardMaterial({
    color: '#b4ced1', roughness: .16, metalness: .28, transparent: true,
    opacity: .22, depthWrite: false, side: DoubleSide, envMapIntensity: 1.6,
  });
  const obscureGlass = glass.clone();
  obscureGlass.opacity = .64;
  obscureGlass.roughness = .62;
  model.traverse(mesh => {
    if (mesh.userData.kind === 'opening-glass') {
      mesh.material = /toilet/.test(mesh.name) ? obscureGlass : glass;
    }
  });
  const wood = new MeshStandardMaterial({color: '#825c40', roughness: .46});
  const frameWood = new MeshStandardMaterial({color: '#6b4933', roughness: .48});
  let oakMap;
  model.traverse(object => {
    if (!oakMap && /oak-floor/i.test(object.material?.name || '')) oakMap=object.material.map;
  });
  const unitDoor=wood.clone();
  const unitDoorFrame=frameWood.clone();
  for(const surface of [unitDoor,unitDoorFrame]){
    surface.map=oakMap||null;
    surface.color.set(oakMap?'#c49a72':'#906344');
    surface.roughness=.54;
  }
  const metal = new MeshStandardMaterial({color: '#b59e7a', metalness: .84, roughness: .26});
  const aluminum = new MeshStandardMaterial({color: '#394543', metalness: .55, roughness: .38});
  const parts = [];
  const byRoom = new Map();
  const collisionCells = new Map();
  const cellSize = 2;
  const cell = (x,z) => `${Math.floor(x/cellSize)},${Math.floor(z/cellSize)}`;
  function box(parent, material, w, h, d, x, y, z=0) {
    const mesh = new Mesh(new BoxGeometry(w,h,d),material);
    mesh.position.set(x,y,z);
    mesh.castShadow = !material.transparent;
    mesh.receiveShadow = true;
    parent.add(mesh);
  }
  function batch(parent) {
    const groups=new Map();
    for(const mesh of [...parent.children]){
      if(!mesh.isMesh)continue;
      if(!groups.has(mesh.material))groups.set(mesh.material,[]);
      groups.get(mesh.material).push(mesh);
    }
    for(const [material,meshes] of groups){
      if(meshes.length<2)continue;
      const geometry=mergeGeometries(meshes.map(mesh=>mesh.geometry.translate(...mesh.position)));
      const mesh=new Mesh(geometry,material);
      mesh.castShadow=!material.transparent;
      mesh.receiveShadow=true;
      for(const piece of meshes){piece.removeFromParent();piece.geometry.dispose();}
      parent.add(mesh);
    }
  }
  for (const opening of index.openings) {
    const {axis,node,kind,position,width,height} = opening;
    if (!axis || !['door','sliding'].includes(kind) || width<=.1 || height<=.1) continue;
    const sliding=kind==='sliding';
    const profile=plan.opening_assemblies?.profiles?.[kind];
    const face=plan.opening_assemblies?.overrides?.[opening.id]?.face_m??profile?.face_m??.04;
    const root=new Group();
    root.rotation.y=-Math.atan2(axis.z,axis.x);
    root.name=`${opening.id}--operable`;
    node.add(root);
    const leaf=new Group();
    leaf.name=`${opening.id}--leaf`;
    root.add(leaf);
    const inner=width-2*face;
    const leafHeight=height-face-.022;
    const centerY=leafHeight/2+.017;
    const direction=new Vector3(-axis.z,0,axis.x);
    let origin=0,localCenter=0,travel=0,swing=0,leafWidth=inner-.016,depth=.044;
    if(sliding){
      for(const child of node.children){
        if(['opening-frame','opening-glass'].includes(child.userData.kind)){
          child.visible=false;
          child.userData.replacedOpening=true;
        }
      }
      box(root,aluminum,width,face,.105,0,height-face/2);
      box(root,aluminum,width,.019,.105,0,.01);
      for(const side of [-1,1])box(root,aluminum,face,height,.105,side*(width-face)/2,height/2);
      leafWidth=inner/2+.009;
      origin=-inner/4;
      travel=inner/2-.015;
      depth=.025;
      const panel=(parent,x,z)=>{
        const rail=.031;
        box(parent,glass,leafWidth-rail,leafHeight-rail, .009,x,centerY,z);
        for(const side of [-1,1]){
          box(parent,aluminum,rail,leafHeight,depth,x+side*(leafWidth-rail)/2,centerY,z);
          box(parent,aluminum,leafWidth,rail,depth,x,centerY+side*(leafHeight-rail)/2,z);
        }
      };
      panel(root,inner/4,-.024);
      panel(leaf,0,.024);
      box(leaf,metal,.026,.16,.025,leafWidth/2-.062,1.01,.045);
    } else {
      for(const child of node.children){
        if(child.userData.kind==='opening-frame'){
          child.visible=false;
          child.userData.replacedOpening=true;
        }
      }
      const frame=frameSrc.clone();
      const upgraded=opening.id.startsWith('unit-01--');
      frame.material=upgraded?unitDoorFrame:frameWood;
      frame.scale.set(width,height/2.1,((profile?.depth_m??.112)+.012)/.08);
      frame.castShadow=true;
      frame.receiveShadow=true;
      root.add(frame);
      const hinge=new Vector3();
      if(opening.hingeAxis){
        const [x,y]=opening.hingeAxis;
        const angle=(opening.placement?.rotation||0)*Math.PI/180;
        const sideX=opening.placement?.mirror?-x:x;
        hinge.set(sideX*Math.cos(angle)-y*Math.sin(angle),0,-sideX*Math.sin(angle)-y*Math.cos(angle));
      }
      const side=hinge.dot(axis)>.1?1:-1;
      const frameInner=width*.836;
      leafWidth=frameInner;
      depth=.034;
      origin=side*frameInner/2;
      localCenter=-side*(leafWidth/2);
      const doorHeight=height*(2.01/2.1);
      const toward=index.byId.get(opening.swingRoom)?.center;
      const swingSide=toward && toward.clone().sub(position).dot(direction)<0?-1:1;
      swing=side*swingSide*Math.PI*.53;
      const door=leafSrc.clone(true);
      const sx=leafWidth/.836, sy=doorHeight/2.01;
      door.material=upgraded?unitDoor:wood;
      door.castShadow=true;
      door.receiveShadow=true;
      door.scale.set(sx,sy,1);
      door.position.set(0,1.05*(height/2.1),0);
      for(const handle of door.children){
        handle.material=metal;
        handle.castShadow=true;
        handle.receiveShadow=true;
        handle.scale.set(1/sx,1/sy,1);
        handle.position.x=-.836+.072/sx;
      }
      const pivot=new Group();
      if(side<0)pivot.rotation.y=Math.PI;
      pivot.add(door);
      if(upgraded){
        for(const side of [-1,1]){
          for(const y of [doorHeight*.29,doorHeight*.73]){
            const rail=leafWidth*.79;
            for(const offset of [-1,1]){
              box(pivot,unitDoorFrame,rail,.021,.008,-leafWidth*.5,y+offset*doorHeight*.16,side*.023);
              box(pivot,unitDoorFrame,.021,doorHeight*.32,.008,-leafWidth*.5+offset*rail*.5,y,side*.023);
            }
          }
        }
        batch(pivot);
      }
      leaf.add(pivot);
    }
    leaf.position.x=origin;
    if(sliding){batch(root);batch(leaf);}
    const part={opening,direction,leaf,origin,travel,swing,localCenter,leafWidth,depth,
      height:sliding?leafHeight:height*(2.01/2.1),sliding,open:false,progress:{value:0},animation:null};
    parts.push(part);
    for(const room of opening.connects){
      if(!byRoom.has(room))byRoom.set(room,[]);
      byRoom.get(room).push(part);
    }
    const extent=width+playerRadius;
    for(let x=Math.floor((position.x-extent)/cellSize);x<=Math.floor((position.x+extent)/cellSize);x++){
      for(let z=Math.floor((position.z-extent)/cellSize);z<=Math.floor((position.z+extent)/cellSize);z++){
        const key=`${x},${z}`;
        if(!collisionCells.has(key))collisionCells.set(key,[]);
        collisionCells.get(key).push(part);
      }
    }
  }
  model.updateMatrixWorld(true);
  const forward=new Vector3(), delta=new Vector3(), point=new Vector3();
  function target(camera,room,collider){
    camera.getWorldDirection(forward);
    let nearest=null,best=Infinity;
    for(const part of byRoom.get(room?.id)||[]){
      const {opening}=part;
      point.copy(opening.position).setY(Math.min(camera.position.y,opening.position.y+opening.height-.13));
      delta.subVectors(point,camera.position);
      const distance=delta.length();
      if(distance>2.35||distance>.05&&delta.dot(forward)/distance<.77||distance>=best)continue;
      if(collider.viewDistance(camera.position,point)<distance-.14)continue;
      nearest=part;
      best=distance;
    }
    return nearest;
  }
  const push=new Vector3();
  function contact(axis,direction,localX,localZ,halfWidth,halfDepth,cos,sin,radius){
    const offsetX=localX-Math.max(-halfWidth,Math.min(halfWidth,localX));
    const offsetZ=localZ-Math.max(-halfDepth,Math.min(halfDepth,localZ));
    const distance=Math.hypot(offsetX,offsetZ);
    if(distance>=radius)return null;
    const amount=radius-distance+.002;
    const px=distance?offsetX/distance*amount:0;
    const pz=distance?offsetZ/distance*amount:Math.sign(localZ||1)*(amount+halfDepth-Math.abs(localZ));
    return push.copy(axis).multiplyScalar(cos*px+sin*pz).addScaledVector(direction,-sin*px+cos*pz);
  }
  function* partContacts(part,center,radius,bodyHeight,movingOnly=false){
      const {opening,direction,leaf,localCenter,leafWidth,depth,sliding,height}=part;
      const {position,axis,width}=opening;
      if(Math.abs(center.x-position.x)>width+radius||Math.abs(center.z-position.z)>width+radius||
        center.y-radius>position.y+height||center.y+bodyHeight<position.y)return;
      const dx=center.x-position.x,dz=center.z-position.z;
      const along=dx*axis.x+dz*axis.z;
      const across=dx*direction.x+dz*direction.z;
      const x=along-leaf.position.x;
      const z=across-(sliding?.024:0);
      const cos=Math.cos(leaf.rotation.y),sin=Math.sin(leaf.rotation.y);
      const localX=cos*x-sin*z-localCenter,localZ=sin*x+cos*z;
      const moving=contact(axis,direction,localX,localZ,leafWidth/2,depth/2,cos,sin,radius);
      if(moving)yield moving;
      else if(sliding&&!movingOnly){
        const fixed=contact(axis,direction,along+part.origin,across+.024,leafWidth/2,depth/2,1,0,radius);
        if(fixed)yield fixed;
      }
  }
  function* contacts(center,radius,bodyHeight){
    for(const part of collisionCells.get(cell(center.x,center.z))||[]){
      yield* partContacts(part,center,radius,bodyHeight);
    }
  }
  const clearanceCenter=new Vector3();
  function pose(part,progress){
    part.leaf.position.x=part.origin+progress*part.travel;
    part.leaf.rotation.y=progress*part.swing;
  }
  function animate(part,open,feet){
    part.animation?.kill();
    part.open=open;
    const goal=Number(open), start=part.progress.value;
    let previous=start;
    const length=(part.sliding?.64:open?.58:.72)*Math.abs(goal-start);
    part.animation=gsap.to(part.progress,{
      value:goal,duration:duration(length),ease:'sine.inOut',
      onUpdate(){
        pose(part,part.progress.value);
        if(!open){
          clearanceCenter.copy(feet);
          clearanceCenter.y+=playerRadius;
          if(!partContacts(part,clearanceCenter,playerRadius,playerHeight,true).next().done){
            part.progress.value=previous;
            pose(part,previous);
            animate(part,true,feet);
            return;
          }
        }
        previous=part.progress.value;
        invalidate();
      },
      onComplete(){part.animation=null;invalidate();},
    });
  }
  return {
    target,contacts,
    toggle(part,feet){
      if(!part)return;
      animate(part,!part.open,feet);
    },
    get states(){return parts.map(part=>({
      id:part.opening.id,open:part.open,progress:part.progress.value,
    }));},
  };
}
