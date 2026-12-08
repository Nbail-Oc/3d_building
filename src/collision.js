import { Box3, BoxGeometry, DoubleSide, Line3, Matrix4, Mesh, Ray, Vector3 } from 'three';
import { MeshBVH, StaticGeometryGenerator } from 'three-mesh-bvh';

export const radius=.235;
export const bodyHeight=1.72;
const skin=.003;
export function makeCollision(model,index,openings) {
  const tagged=[], fallback=[], panes=[], furniture=[], furnitureBounds=[], hidden=new Set();
  model.traverse(o=>{
    if(o.userData.overviewOnly)return;
    const dimensions=o.userData.furniture_collider_m;
    if(Array.isArray(dimensions)&&dimensions.length===3&&dimensions.every(x=>Number.isFinite(x)&&x>0)){
      const shape=new Mesh(new BoxGeometry(...dimensions));
      shape.matrixAutoUpdate=false;
      shape.matrix.copy(o.matrixWorld).multiply(new Matrix4().makeTranslation(0,dimensions[1]/2,0));
      shape.updateMatrixWorld(true);
      furniture.push(shape);
      furnitureBounds.push({local:o.matrixWorld.clone().invert(),size:dimensions});
    }
    if(!o.isMesh) return;
    const chain=[o,...ancestors(o)];
    const collision=chain.find(n=>n.userData.collision===true || /^collision(?:--|\.|_)/i.test(n.name));
    if(collision) {
      hidden.add(collision);
      if(!/stair/i.test(collision.name)) tagged.push(o);
      return;
    }
    if(o.userData.kind==='opening-glass'||o.userData.wallCollider){
      if(o.visible)panes.push(o);
    }
    else if(o.castShadow && !chain.some(n=>n.userData.furniture_collider_m) &&
        !/ceiling|fixture/i.test(o.userData.kind||o.name)) fallback.push(o);
  });
  const bumpers=[];
  for (const {polygon} of index.boundaries) {
    for(let i=0;i<polygon.length;i++){
      const p=polygon[i],q=polygon[(i+1)%polygon.length];
      const mesh=new Mesh(new BoxGeometry(p.distanceTo(q)+.04,2.26,.05));
      mesh.position.copy(p).lerp(q,.5);
      mesh.position.y+=1.03;
      mesh.rotation.y=-Math.atan2(q.z-p.z,q.x-p.x);
      mesh.updateMatrixWorld();
      bumpers.push(mesh);
    }
  }
  const groups=[...(tagged.length?tagged:fallback),...panes,...bumpers,...furniture];
  if (!groups.length) throw new Error('The model contains no collision or architectural meshes.');
  const generator=new StaticGeometryGenerator(groups);
  generator.attributes=['position'];
  generator.useGroups=false;
  const geo=generator.generate();
  for(const object of hidden) object.visible=false;
  [...bumpers,...furniture].forEach(mesh=>mesh.geometry.dispose());
  const bvh=new MeshBVH(geo);
  const segment=new Line3(), box=new Box3(), a=new Vector3(), b=new Vector3(), normal=new Vector3();
  const start=new Vector3(), support=new Vector3();
  function resolve(feet) {
    segment.start.copy(feet); segment.start.y+=radius;
    segment.end.copy(feet); segment.end.y+=bodyHeight-radius;
    let ground=false,blocked=false;
    for(let i=0;i<3;i++){
      let touched=false;
      box.makeEmpty().expandByPoint(segment.start).expandByPoint(segment.end).expandByScalar(radius+skin);
      bvh.shapecast({
        intersectsBounds:bounds=>bounds.intersectsBox(box),
        intersectsTriangle:tri=>{
          const distance=tri.closestPointToSegment(segment,a,b);
          if(distance>=radius+skin) return false;
          if(distance<1e-7) {
            tri.getNormal(normal);
            support.copy(segment.start).add(segment.end).multiplyScalar(.5).sub(tri.a);
            if(normal.dot(support)<0) normal.negate();
          } else normal.subVectors(b,a).divideScalar(distance);
          const amount=radius+skin-distance;
          segment.start.addScaledVector(normal,amount);
          segment.end.addScaledVector(normal,amount);
          ground ||= normal.y>.52;
          blocked ||= Math.abs(normal.y)<.52;
          touched=true;
          return false;
        },
      });
      for(const contact of openings?.contacts(segment.start,radius,bodyHeight) || []){
        segment.start.add(contact);
        segment.end.add(contact);
        blocked=true;
        touched=true;
      }
      if(!touched) break;
    }
    feet.copy(segment.start); feet.y-=radius;
    return {ground,blocked};
  }
  function canStand(feet) {
    for(const {local,size} of furnitureBounds){
      support.copy(feet).applyMatrix4(local);
      if(Math.abs(support.x)<size[0]/2+radius && Math.abs(support.z)<size[2]/2+radius &&
          support.y< size[1]+skin && support.y> -bodyHeight)return false;
    }
    start.copy(feet);
    const hit=resolve(start);
    return !hit.blocked && start.distanceToSquared(feet)<.0225;
  }
  const sight=new Ray();
  function viewDistance(origin,target){
    sight.origin.copy(origin);
    sight.direction.subVectors(target,origin).normalize();
    return bvh.raycastFirst(sight,DoubleSide,.012,25)?.distance??25;
  }
  return {resolve,canStand,viewDistance,source:tagged.length?'model':'visual fallback',
    glassMeshes:panes.length, barriers:bumpers.length,furnitureCount:furniture.length};
}

function* ancestors(node) { while(node.parent){node=node.parent;yield node;} }
