import { describe } from './plan.js';
export const ui=id=>document.getElementById(id);

export function makeUi(plan,index,actions){
  const title=plan.meta?.title || plan.meta?.source?.title || plan.name || 'Floor plan';
  ui('project').textContent=title;
  document.title=`${title} · Floor Explorer`;
  ui('retry').addEventListener('click',()=>location.reload());
  ui('look').addEventListener('click',actions.lock);
  ui('back').addEventListener('click',actions.back);
  ui('reset').addEventListener('click',actions.reset);
  const sidebar=ui('sidebar'), sidebarToggle=ui('sidebar-toggle');
  sidebarToggle.addEventListener('click',()=>{
    sidebar.hidden=!sidebar.hidden;
    const label=sidebar.hidden?'Show rooms':'Hide rooms';
    sidebarToggle.setAttribute('aria-expanded',String(!sidebar.hidden));
    sidebarToggle.setAttribute('aria-label',label);
    sidebarToggle.title=label;
    sidebarToggle.lastElementChild.textContent=label;
  });

  const walkLoc=ui('walk-location');
  const locGroups=new Map();
  for(const room of index.rooms){
    const label=room.unit?`Unit ${room.unit}`:'Shared spaces';
    if(!locGroups.has(label)){
      const g=document.createElement('optgroup');
      g.label=label;
      locGroups.set(label,g);
      walkLoc.append(g);
    }
    locGroups.get(label).append(new Option(room.name,room.id));
  }
  walkLoc.addEventListener('change',()=>actions.switchRoom?.(walkLoc.value));

  const units=ui('units'), list=ui('room-list'), unitSwitch=ui('unit-switch');
  units.add(new Option('All spaces',''));
  for(const key of index.groups.keys()) units.add(new Option(`Unit ${key}`,key));
  if(index.rooms.some(room=>!room.unit)) units.add(new Option('Common spaces','@common'));

  let activeUnitId='';
  const unitButtons=[];
  function addSwitchButton(label, unitId, unitKey){
    const btn=document.createElement('button');
    btn.type='button';
    btn.dataset.unit=unitId;
    btn.dataset.unitKey=unitKey;
    btn.textContent=label;
    btn.setAttribute('aria-pressed',String(activeUnitId===unitId));
    btn.addEventListener('click',()=>{
      const next=unitId && activeUnitId===unitId ? '' : unitId;
      setUnitSwitch(next, true);
    });
    unitSwitch.append(btn);
    unitButtons.push(btn);
  }
  addSwitchButton('Entire floor','','');
  for(const [key, id] of index.groups.entries()){
    addSwitchButton(`Unit ${key}`, id, key);
  }
  function setUnitSwitch(unitId, notify=false){
    activeUnitId=unitId||'';
    for(const btn of unitButtons) btn.setAttribute('aria-pressed',String(btn.dataset.unit===activeUnitId));
    const match=unitButtons.find(b=>b.dataset.unit===activeUnitId);
    const viewIndex=ui('view-index');
    const dot=viewIndex.querySelector('i');
    viewIndex.replaceChildren(dot, document.createTextNode(activeUnitId ? ` ${match?.textContent.toUpperCase()} · OVERVIEW` : ' OVERVIEW'));
    if(notify){
      units.value=match?.dataset.unitKey||'';
      showList();
      actions.focusUnit?.(activeUnitId||null);
    }
  }

  let selected=null;
  function showList(){
    const filter=units.value;
    const visible=index.rooms.filter(room=>!filter || filter===(room.unit||'@common'));
    list.replaceChildren();
    ui('room-count').textContent=visible.length;
    for(const room of visible){
      const button=document.createElement('button');
      const name=document.createElement('strong');
      const detail=document.createElement('small');
      const arrow=document.createElement('span');
      button.type='button';
      button.className='room-button';
      button.dataset.roomId=room.id;
      button.setAttribute('aria-current',String(selected===room.id));
      name.textContent=room.name;
      detail.textContent=[room.unit?`Unit ${room.unit}`:'Common',describe(room)].filter(Boolean).join(' · ');
      arrow.className='arrow';
      arrow.setAttribute('aria-hidden','true');
      arrow.textContent='→';
      button.append(name,detail,arrow);
      button.addEventListener('click',()=>actions.enter(room));
      list.append(button);
    }
  }
  units.addEventListener('change',showList);
  showList();

  const tooltip=ui('tooltip'), touch=ui('touch-preview');
  function facts(el,room){
    const name=document.createElement('strong');
    name.textContent=room.name;
    const line=document.createElement('span');
    line.textContent=describe(room);
    const extra=document.createElement('small');
    extra.textContent=[room.unit&&`Unit ${room.unit}`,typeof room.note==='string'?room.note:null].filter(Boolean).join(' · ');
    el.append(name,line,extra);
  }
  return {
    tooltip(room,point){
      tooltip.hidden=!room;
      if(!room)return;
      if(tooltip.dataset.room!==room.id){tooltip.replaceChildren();facts(tooltip,room);}
      tooltip.dataset.room=room.id;
      const rect=ui('viewport').getBoundingClientRect();
      const x=point[0]-rect.left+14,y=point[1]-rect.top+16;
      tooltip.style.left=`${Math.max(8,Math.min(x,rect.width-tooltip.offsetWidth-8))}px`;
      tooltip.style.top=`${Math.max(8,Math.min(y,rect.height-tooltip.offsetHeight-8))}px`;
    },
    touchPreview(room){
      touch.hidden=!room;
      if(!room)return;
      touch.replaceChildren();
      const button=document.createElement('button');
      button.type='button';button.textContent='Enter room';
      button.addEventListener('click',()=>actions.enter(room));
      touch.append(button);facts(touch,room);
    },
    select(room){
      const prev=selected;
      selected=room?.id||null;
      if(prev===selected)return;
      for(const node of list.children) if(node.dataset.roomId===selected||node.dataset.roomId===prev)
        node.setAttribute('aria-current',String(node.dataset.roomId===selected));
    },
    walk(room){
      ui('location').textContent=room.name;
      ui('location-unit').textContent=room.unit?`Unit ${room.unit}`:'Common floor';
      ui('location-details').textContent=describe(room);
      walkLoc.value=room.id;
      ui('announcement').textContent=`Entered ${room.name}${room.unit?`, unit ${room.unit}`:''}`;
    },
    mode(mode){
      const walking=mode==='walk';
      ui('layout').classList.toggle('walking',walking);
      ui('walk-hud').hidden=!walking;
      ui('menu-tools').hidden=walking;
      ui('back').hidden=!walking;
      ui('walk-location-wrap').hidden=!walking;
      ui('mode-switch').hidden=!walking;
      ui('motion-toggle').hidden=!walking;
      if(!walking)ui('recenter-view').hidden=true;
      ui('unit-switch').hidden=walking;
      ui('tour-toggle').hidden=walking;
      tooltip.hidden=true;touch.hidden=true;
    },
    error(message){
      ui('announcement').textContent=message;
      touch.hidden=false;
      touch.textContent=message;
    },
    setUnitSwitch,
  };
}

export function loading(percent,message){
  const progress=ui('progress');
  if(!Number.isFinite(percent))progress.removeAttribute('value');
  else progress.value=Math.min(100,Math.round(percent));
  ui('load-copy').textContent=message;
}
export function loadError(error){
  ui('viewport').setAttribute('aria-busy','false');
  ui('load-title').textContent='Could not open the floor';
  ui('load-copy').textContent=error.message;
  ui('progress').hidden=true;
  ui('retry').hidden=false;
  ui('retry').addEventListener('click',()=>location.reload(),{once:true});
}
