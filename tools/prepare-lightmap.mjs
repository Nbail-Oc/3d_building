import fs from 'node:fs/promises';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import codec from 'draco3dgltf';

const [source,target,specPath,room]=process.argv.slice(2);
if(!room) throw new Error('Usage: node tools/prepare-lightmap.mjs SOURCE TARGET SPEC ROOM_ID');
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({'draco3d.decoder':await codec.createDecoderModule()});
const model=await io.read(source);
const file=await fs.readFile(source);
const jsonSize=file.readUInt32LE(12);
const raw=JSON.parse(file.toString('utf8',20,20+jsonSize));
const body=file.subarray(28+jsonSize);
const chunks=[body];
let cursor=body.byteLength;
const size=room==='all'?4096:1024,pad=7;
const charts=new Map(), recipients=[];
const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0);
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const normalize=a=>{const n=Math.hypot(...a);return a.map(x=>x/n);};

const slots=new Set(['wall_'+room,'floor_'+room,'ceiling_'+room]);
for(const mesh of model.getRoot().listMeshes()){
  const meshIndex=raw.meshes.findIndex(m=>m.name===mesh.getName());
  for(const [index,p] of mesh.listPrimitives().entries()){
    const slot=p.getExtras().sourceMaterialSlot;
    const selected=room==='all' ? typeof slot==='string'&&/^(?:wall_|floor_|ceiling_|stair_)/.test(slot) : slots.has(slot);
    if(!selected||!p.getAttribute('TEXCOORD_0'))continue;
    const subset={mesh:mesh.getName(),index,slot:p.getExtras().sourceMaterialSlot,material:p.getMaterial().getName(),
      positions:Array.from(p.getAttribute('POSITION').getArray()),
      normals:Array.from(p.getAttribute('NORMAL').getArray()),
      uv0:Array.from(p.getAttribute('TEXCOORD_0').getArray()),
      triangles:Array.from(p.getIndices().getArray()),
      points:new Map()};
    const vertex=i=>subset.positions.slice(i*3,i*3+3);
    for(let i=0;i<subset.triangles.length;i+=3){
      const face=subset.triangles.slice(i,i+3);
      const [a,b,c]=face.map(vertex);
      const n=normalize(cross(sub(b,a),sub(c,a)));
      if(!Number.isFinite(n[0]))continue;
      const plane=dot(n,a);
      const key=`${subset.slot}:${n.map(x=>Math.round(x*200)).join(',')}:${Math.round(plane*160)}`;
      if(!charts.has(key)){
        const u=Math.abs(n[1])>.8?[1,0,0]:normalize(cross([0,1,0],n));
        charts.set(key,{u,v:cross(n,u),lo:[Infinity,Infinity],hi:[-Infinity,-Infinity]});
      }
      const chart=charts.get(key);
      for(const j of face){
        const xyz=vertex(j);
        const local=[dot(xyz,chart.u),dot(xyz,chart.v)];
        for(let k=0;k<2;k++){
          chart.lo[k]=Math.min(chart.lo[k],local[k]);
          chart.hi[k]=Math.max(chart.hi[k],local[k]);
        }
        const prior=subset.points.get(j);
        if(prior && (Math.abs(prior.local[0]-local[0])>.003 || Math.abs(prior.local[1]-local[1])>.003))
          throw new Error(`Incompatible shared vertices in ${subset.slot}`);
        subset.points.set(j,{chart,local});
      }
    }
    recipients.push({subset,primitive:raw.meshes[meshIndex].primitives[index]});
  }
}
if(!recipients.length)throw new Error(`No materials assigned to ${room}`);
const list=[...charts.values()].sort((a,b)=>(b.hi[1]-b.lo[1])-(a.hi[1]-a.lo[1]));
function pack(scale){
  let x=0,y=0,row=0;
  for(const chart of list){
    const w=Math.ceil((chart.hi[0]-chart.lo[0])*scale)+2*pad;
    const h=Math.ceil((chart.hi[1]-chart.lo[1])*scale)+2*pad;
    if(w>size || h>size)return false;
    if(x+w>size){x=0;y+=row;row=0;}
    if(y+h>size)return false;
    chart.origin=[x+pad,y+pad];
    x+=w;row=Math.max(row,h);
  }
  return true;
}
let lo=0,hi=1024;
for(let i=0;i<18;i++){const mid=(lo+hi)/2;if(pack(mid))lo=mid;else hi=mid;}
if(lo<15 || !pack(lo))throw new Error('Unable to pack a useful lightmap.');
for(const {subset,primitive} of recipients){
  const uv=new Float32Array(subset.positions.length/3*2);
  for(const [j,{chart,local}] of subset.points){
    uv[2*j]=(chart.origin[0]+(local[0]-chart.lo[0])*lo)/size;
    uv[2*j+1]=1-(chart.origin[1]+(local[1]-chart.lo[1])*lo)/size;
  }
  const bytes=Buffer.from(uv.buffer);
  raw.bufferViews.push({buffer:0,byteOffset:cursor,byteLength:bytes.length,target:34962});
  raw.accessors.push({bufferView:raw.bufferViews.length-1,componentType:5126,count:uv.length/2,type:'VEC2'});
  primitive.attributes.TEXCOORD_1=raw.accessors.length-1;
  primitive.extras={...primitive.extras,lightmapRoom:room};
  chunks.push(bytes);cursor+=bytes.length;
  delete subset.points;
  subset.uv1=Array.from(uv);
}
raw.buffers[0].byteLength=cursor;
const j=Buffer.from(JSON.stringify(raw)),padding=(4-j.length%4)%4;
const meta=Buffer.concat([j,Buffer.alloc(padding,32)]);
const header=Buffer.alloc(20),bin=Buffer.alloc(8);
header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(28+meta.length+cursor,8);
header.writeUInt32LE(meta.length,12);header.write('JSON',16);bin.writeUInt32LE(cursor);bin.write('BIN\x00',4);
await fs.writeFile(target,Buffer.concat([header,meta,bin,...chunks]));
await fs.writeFile(specPath,JSON.stringify({room,size,charts:list.length,texelsPerM:lo,receivers:recipients.map(r=>r.subset)}));
console.log(`${room} · ${list.length} charts · ${lo.toFixed(1)} texels/m · ${cursor-body.byteLength} UV bytes`);
