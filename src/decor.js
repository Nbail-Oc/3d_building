import {
  Box3, BoxGeometry, CanvasTexture, CylinderGeometry, Group, Mesh, MeshStandardMaterial,
  PlaneGeometry, SRGBColorSpace, Vector3,
} from 'three';
import { contains } from './plan.js';

export function furnishDetails(model,index,plan,collider) {
  if(!['full','preview'].includes(plan.furniture?.status))return;
  const material=(color,roughness=.72)=>new MeshStandardMaterial({color,roughness});
  const oak=material('#584135'), paper=material('#ded0b9'), sage=material('#7e9180'),
    clay=material('#b37456'), stone=material('#d8cab9'), foliage=material('#64816a'),
    pages=material('#ddd2bd'), blue=material('#526a72');
  const box=new BoxGeometry();
  const cylinder=new CylinderGeometry(.5,.4,1,10);
  const floorPlane=new PlaneGeometry(1,1).rotateX(-Math.PI/2);
  const fabric=document.createElement('canvas');
  fabric.width=fabric.height=256;
  const painter=fabric.getContext('2d');
  const weave=painter.createImageData(256,256);
  let seed=39;
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const edge=Math.min(x,y,255-x,255-y);
    const accents=edge<5?[64,72,65]:edge<14?[130,132,108]:edge<17?[83,93,81]:[166,160,136];
    const thread=((x+y)%2?8:-8)+(seed>>>28)-8;
    const offset=(y*256+x)*4;
    for(let channel=0;channel<3;channel++)weave.data[offset+channel]=accents[channel]+thread;
    weave.data[offset+3]=255;
  }
  painter.putImageData(weave,0,0);
  const wovenMap=new CanvasTexture(fabric);
  wovenMap.colorSpace=SRGBColorSpace;
  const woven=new MeshStandardMaterial({map:wovenMap,bumpMap:wovenMap,bumpScale:.008,roughness:.97});
  function piece(parent,geo,mat,scale,position,angle=0,small=false){
    const mesh=new Mesh(geo,mat);
    mesh.scale.set(...scale);
    mesh.position.set(...position);
    mesh.rotation.z=angle;
    mesh.receiveShadow=true;
    if(small)mesh.userData.smallDetail=true;
    parent.add(mesh);
  }
  const bounds=new Box3(),size=new Vector3(),center=new Vector3();
  const placements=plan.furniture.placements||[];
  for(const room of index.rooms){
    const items=placements.filter(item=>item.room_id===room.id);
    if(!items.some(item=>index.objects.has(item.id)))continue;
    const decor=new Group();
    decor.name=`${room.id}--decor`;
    decor.userData.unitBucket=room.id.split('--')[0];
    model.add(decor);
    const table=items.find(item=>/--(coffee-table|dining-table|nightstand-right)$/.test(item.id));
    const surface=table&&index.objects.get(table.id);
    if(surface){
      bounds.setFromObject(surface).getCenter(center);
      bounds.getSize(size);
      if(size.x>.28&&size.z>.24){
        const x=center.x,z=center.z,y=bounds.max.y;
        piece(decor,box,blue,[.18,.019,.128],[x-.06,y+.009,z],0,true);
        piece(decor,box,pages,[.146,.012,.107],[x-.062,y+.024,z+.015],0,true);
        piece(decor,cylinder,clay,[.1,.129,.1],[x+.095,y+.064,z-.047],0,true);
        for(const lean of [-.42,.15,.53]){
          piece(decor,cylinder,foliage,[.035,.15,.018],[x+.095-lean*.08,y+.15,z-.047],lean,true);
        }
      }
      if(['living','dining'].includes(room.kind)&&!items.some(item=>/rug/.test(item.id))){
        const candidates=[[Math.max(size.x+.94,1.52),Math.max(size.z+.90,1.48)],
          [Math.max(size.x+.48,1.18),Math.max(size.z+.48,1.15)]];
        const footprint=candidates.find(([w,d])=>[-1,1].every(x=>[-1,1].every(z=>
          contains(room.polygon,center.x+x*w/2,center.z+z*d/2))));
        if(footprint){
          const [w,d]=footprint;
          piece(decor,floorPlane,woven,[w,1,d],[center.x,room.bound.max.y+.009,center.z]);
        }
      }
    }
    if(!['bedroom','living','dining'].includes(room.kind)||room.polygon.length<3)continue;
    const art=new Group();
    const origin=room.center.clone().setY(room.bound.max.y+1.6);
    let best=0;
    for(let i=0;i<room.polygon.length;i++){
      const a=room.polygon[i], b=room.polygon[(i+1)%room.polygon.length];
      const edge=b.clone().sub(a);
      const length=edge.length();
      if(length<1.3)continue;
      const midpoint=a.clone().lerp(b,.5).setY(origin.y);
      const normal=new Vector3(-edge.z,0,edge.x).normalize();
      if(normal.dot(origin.clone().sub(midpoint))<0)normal.negate();
      if(index.openings.some(op=>op.connects.includes(room.id)&&op.position.distanceTo(midpoint.clone().setY(op.position.y))<op.width/2+.55))continue;
      const rayOrigin=midpoint.clone().addScaledVector(normal,.42);
      const distance=collider.viewDistance(rayOrigin,midpoint);
      if(distance<.22||distance>.64||length<=best)continue;
      best=length;
      art.position.copy(rayOrigin).addScaledVector(normal,-distance+.045);
      art.rotation.y=Math.atan2(normal.x,normal.z);
    }
    if(!best)continue;
    decor.add(art);
    piece(art,box,oak,[.77,.56,.032],[0,0,0]);
    piece(art,box,paper,[.71,.50,.006],[0,0,.019]);
    piece(art,box,sage,[.44,.13,.006],[.026,-.093,.024],-.08);
    piece(art,box,stone,[.37,.094,.006],[-.035,-.133,.029],.04);
    piece(art,box,clay,[.117,.117,.006],[.107,.07,.024],.14);
  }
}
