import { Color, MeshLambertMaterial, Source } from 'three';

export function makeDetail(model) {
  const materials=new Map(), images=new WeakMap(), textures=new WeakMap();
  const surfaces=[];
  function smallMap(map) {
    if(!map||!map.image?.width)return null;
    if(textures.has(map))return textures.get(map);
    if(map.isCompressedTexture){
      const mips=map.mipmaps.filter(level=>Math.max(level.width,level.height)<=128);
      if(!mips.length)return map;
      const copy=map.clone();
      copy.source=new Source({width:mips[0].width,height:mips[0].height});
      copy.mipmaps=mips;
      copy.anisotropy=1;
      copy.needsUpdate=true;
      textures.set(map,copy);
      return copy;
    }
    const image=map.image;
    const scale=128/Math.max(image.width,image.height);
    if(scale>=1)return map;
    if(!images.has(image)){
      const canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.round(image.width*scale));
      canvas.height=Math.max(1,Math.round(image.height*scale));
      canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
      images.set(image,new Source(canvas));
    }
    const copy=map.clone();
    copy.source=images.get(image);
    copy.anisotropy=1;
    copy.needsUpdate=true;
    textures.set(map,copy);
    return copy;
  }
  const living=new Color('#ede9e1'), bedroom=new Color('#e7dfd0'), ceiling=new Color('#f5f4f0');
  function material(surface) {
    if(materials.has(surface))return materials.get(surface);
    if(!surface.userData?.unitWallDesign && /^wall_.*(bedroom|living|dining)|^ceiling/.test(surface.name)){
      const tint=surface.name.startsWith('ceiling')?ceiling:surface.name.includes('bedroom')?bedroom:living;
      surface.color?.multiply(tint);
    }
    if(surface.normalMap){
      surface.normalScale.multiplyScalar(1.18);
      surface.normalMap.anisotropy=4;
    }
    if(surface.map)surface.map.anisotropy=4;
    const proxy=new MeshLambertMaterial({
      color:surface.color||0xffffff,
      map:surface.userData?.unitWallDesign?surface.map:smallMap(surface.map),
      side:surface.side,
      opacity:surface.opacity,transparent:surface.transparent,alphaTest:surface.alphaTest,
      depthWrite:surface.depthWrite,vertexColors:surface.vertexColors,
    });
    if(surface.userData?.unitWallDesign&&surface.onBeforeCompile){
      proxy.onBeforeCompile=surface.onBeforeCompile;
      proxy.customProgramCacheKey=surface.customProgramCacheKey;
    }
    materials.set(surface,proxy);
    return proxy;
  }
  model.traverseVisible(mesh=>{
    if(!mesh.isMesh||mesh.userData.replacedOpening)return;
    const detailed=mesh.material;
    const simplified=Array.isArray(detailed)?detailed.map(material):material(detailed);
    surfaces.push({mesh,detailed,simplified});
  });
  let overview=false;
  return {
    setOverview(value){
      if(value===overview)return;
      overview=value;
      for(const {mesh,detailed,simplified} of surfaces)mesh.material=overview?simplified:detailed;
    },
  };
}
