import { Box3, Vector3, Raycaster } from 'three';

export function world(x, y, h=0) {
  return new Vector3(x,h,-y);
}

export function project(p, placement) {
  if (!placement) return world(...p);
  const radians = (placement.rotation || 0) * Math.PI / 180;
  const x = placement.mirror ? -p[0] : p[0], y=p[1];
  return world(placement.origin[0]+x*Math.cos(radians)-y*Math.sin(radians),
    placement.origin[1]+x*Math.sin(radians)+y*Math.cos(radians));
}

export function contains(poly, x, z) {
  let inside = false;
  for (let i=0,j=poly.length-1;i<poly.length;j=i++) {
    const a=poly[i], b=poly[j];
    if ((a.z>z)!==(b.z>z) && x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x) inside=!inside;
  }
  return inside;
}

function area(poly) {
  return Math.abs(poly.reduce((s,p,i)=>{const q=poly[(i+1)%poly.length];return s+p.x*q.z-q.x*p.z},0))/2;
}
function topArea(meshes){
  const a=new Vector3(), b=new Vector3(), c=new Vector3();
  let sum=0;
  for(const mesh of meshes){
    const {index,attributes}=mesh.geometry;
    const positions=attributes.position;
    const count=index?.count||positions.count;
    for(let i=0;i+2<count;i+=3){
      for(const [j,v] of [a,b,c].entries()){
        v.fromBufferAttribute(positions,index?index.getX(i+j):i+j).applyMatrix4(mesh.matrixWorld);
      }
      const cross=(b.z-a.z)*(c.x-a.x)-(b.x-a.x)*(c.z-a.z);
      if(cross>0)sum+=cross/2;
    }
  }
  return sum;
}
function title(text) {
  return String(text).replace(/[-_]/g,' ').replace(/(^|\s)\S/g,c=>c.toUpperCase());
}
export function describe(room) {
  return [room.printed || room.dimensions, formatRoomArea(room)].filter(Boolean).join(' · ');
}

export function formatRoomArea(room) {
  if (!(room.area > 0)) return '';
  const sqFt = Math.round(room.area * 10.7639104167).toLocaleString('en-IN');
  const surface = room.unit && room.kind !== 'balcony' ? 'carpet' : 'floor area';
  return `≈ ${sqFt} sq ft ${surface}`;
}

export function indexFloor(plan, scene) {
  const objects=new Map();
  scene.traverse(o=>objects.set(o.userData.id || o.name,o));
  scene.updateMatrixWorld(true);
  const rooms=[], floors=[], openings=[], boundaries=[], ceilings=[], groups=new Map();
  const openingAxis=(wall,placement)=>wall
    ?project(wall.end,placement).sub(project(wall.start,placement)).normalize():null;
  const recordRoom=(raw,id,placement,unit)=>{
    const root=objects.get(id);
    if (!root) return;
    const meshes=[];
    root.traverse(o=>{
      if (o.isMesh) {
        meshes.push(o);
        floors.push(o);
        o.userData.roomId=id;
      }
    });
    if (!meshes.length) return;
    const bound=new Box3().setFromObject(root);
    const measure=(raw.dimension_polygon || raw.polygon || []).map(p=>project(p,placement));
    const polygon=(raw.polygon || []).map(p=>project(p,placement));
    const size=raw.size?.meters;
    const dims=size || (raw.width ? [raw.width] : [bound.max.x-bound.min.x,bound.max.z-bound.min.z]);
    const name=raw.name ? title(raw.name.toLowerCase()) : id;
    rooms.push({id,name,kind:raw.kind || root.userData.kind || 'room', unit,
      dimensions:dims.filter(x=>x>0).map(x=>x.toFixed(2)).join(' × ')+' m',
      printed:raw.size?.printed || raw.printed_width || null,
      area:(polygon.length>=3?area(polygon):0)||topArea(meshes)||raw.area_m2||0,
      raw,polygon,measure,bound,meshes,center:bound.getCenter(new Vector3()),root,
      note:raw.notes || raw.note || null});
    if (unit) groups.set(unit,placement?.id);
  };
  const templates=new Map((plan.unit_types || []).map(x=>[x.id,x]));
  for (const placement of plan.placements || []) {
    const template=templates.get(placement.type);
    if (!template) continue;
    const unit=placement.unit_number || placement.id;
    const mappedId=id=>id==='outside' ? id : id.startsWith('@') ? id.slice(1) : `${placement.id}--${id}`;
    for (const raw of [...(template.rooms || []),...(template.open_floor?[template.open_floor]:[])]) {
      recordRoom({...raw,...placement.overrides?.rooms?.[raw.id]},mappedId(raw.id),placement,unit);
    }
    for (const op of template.openings || []) {
      const raw={...op,...placement.overrides?.openings?.[op.id]};
      const node=objects.get(mappedId(raw.id));
      if (node) openings.push({...raw,id:mappedId(raw.id),connects:(raw.connects || []).map(mappedId),node,
        axis:openingAxis(template.walls?.find(wall=>wall.id===raw.wall),placement),
        hingeAxis:raw.swing?.hinge && ({e:[1,0],w:[-1,0],n:[0,1],s:[0,-1]})[raw.swing.hinge],
        swingRoom:raw.swing?.into?mappedId(raw.swing.into):null,placement,
        position:node.getWorldPosition(new Vector3())});
    }
  }
  const common=plan.common || {};
  for (const raw of [common.passage,...(common.rooms || []),...(plan.rooms || [])].filter(Boolean)) recordRoom(raw,raw.id);
  for (const raw of common.openings || []) {
    const node=objects.get(raw.id);
    if (node) openings.push({...raw,node,axis:openingAxis(common.walls?.find(wall=>wall.id===raw.wall)),
      position:node.getWorldPosition(new Vector3())});
  }
  for (const space of [...(common.stairs || []),...(common.shafts || []),...(common.voids || [])]) {
    if (space.polygon?.length>2) boundaries.push({...space,polygon:space.polygon.map(p=>project(p))});
  }
  scene.traverse(o=>{
    if (['ceiling','ceiling-fixture','cutaway'].includes(o.userData.kind) || o.name.endsWith('--ceiling')) ceilings.push(o);
    if (o.isMesh && !o.userData.collision) {
      o.castShadow=!['opening-glass'].includes(o.userData.kind);
      o.receiveShadow=true;
    }
  });
  const byId=new Map(rooms.map(r=>[r.id,r]));
  const floorRay=new Raycaster();
  const down=new Vector3(0,-1,0);
  function floorAt(x,z,height) {
    floorRay.set(new Vector3(x,height,z),down);
    return floorRay.intersectObjects(floors,false)[0];
  }
  function roomAt(position,previous) {
    if(previous?.polygon.length && contains(previous.polygon,position.x,position.z))return previous;
    const hit=floorAt(position.x,position.z,position.y+.24);
    return byId.get(hit?.object.userData.roomId);
  }
  return {rooms,byId,floors,objects,groups,openings,boundaries,ceilings,roomAt,floorAt};
}

export function buildSpawn(room, index, collider) {
  const {bound,measure}=room;
  const seeds=[room.center.clone()];
  if (measure.length) seeds.unshift(measure.reduce((p,q)=>p.add(q),new Vector3()).divideScalar(measure.length));
  const size=bound.getSize(new Vector3());
  for(let i=1;i<12;i++) for(let j=1;j<12;j++){
    seeds.push(new Vector3(bound.min.x+i*size.x/12,0,bound.min.z+j*size.z/12));
  }
  seeds.sort((a,b)=>a.distanceToSquared(room.center)-b.distanceToSquared(room.center));
  for (const seed of seeds) {
    const hit=index.floorAt(seed.x,seed.z,bound.max.y+2.5);
    if (hit?.object.userData.roomId!==room.id) continue;
    const feet=hit.point.clone().add(new Vector3(0,.015,0));
    if (!collider.canStand(feet)) continue;
    if (room.polygon.length && !contains(room.polygon,feet.x,feet.z)) continue;
    const eye=feet.clone();eye.y+=1.6;
    const atEye=op=>op.position.clone().setY(eye.y);
    const doors=index.openings.filter(o=>['door','opening'].includes(o.kind) && o.connects.includes(room.id))
      .sort((a,b)=>a.position.distanceToSquared(feet)-b.position.distanceToSquared(feet));
    const door=doors.find(op=>{
      const p=atEye(op);
      return collider.viewDistance(eye,p)>eye.distanceTo(p)+.055;
    });
    const axis=size.x>=size.z?new Vector3(1,0,0):new Vector3(0,0,1);
    const sights=[eye.clone().addScaledVector(axis,4),eye.clone().addScaledVector(axis,-4)];
    const windows=index.openings.filter(op=>['window','sliding'].includes(op.kind)&&op.connects.includes(room.id));
    const openView=windows.map(atEye).find(p=>collider.viewDistance(eye,p)>eye.distanceTo(p)-.11);
    sights.sort((a,b)=>collider.viewDistance(eye,b)-collider.viewDistance(eye,a));
    const features={living:['coffee-table','sofa'],bedroom:['bed'],dining:['dining-table'],
      kitchen:['base-cabinet','counter'],balcony:['chair']};
    const feature=(features[room.kind]||[]).map(key=>index.objects.get(`${room.id}--${key}`))
      .filter(Boolean).map(object=>object.getWorldPosition(new Vector3()).setY(feet.y+1.12))
      .find(point=>point.distanceToSquared(eye)>1.2);
    const looking=feature||openView||(door?atEye(door):sights[0]);
    if(!feature)looking.y=feet.y+1.34;
    return {feet,looking,door:door?.id};
  }
  return null;
}
