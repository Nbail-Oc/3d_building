import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { chromium, devices } from 'playwright';

const origin=process.env.VIEWER_URL || 'http://127.0.0.1:5176';
const via=(page,operation,arg)=>page.evaluate(async({operation,arg})=>{
  const diagnostics=window.__floorViewer;
  const key=diagnostics[operation];
  return typeof key==='function'?key(...(arg||[])):key;
},{operation,arg});
const waitFor=(page,key,value)=>page.waitForFunction(async({key,value})=>
  window.__floorViewer?.[key]===value,
{key,value},{timeout:25000});
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
const shots=new URL('../test-results/',import.meta.url);
const errors=[];
let server,browser;
try{
  let running;
  try{running=(await fetch(origin)).ok;}catch{}
  if(!running && !process.env.VIEWER_URL){
    server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','5176','--strictPort'],{stdio:'ignore'});
    for(let i=0;i<50&&!running;i++){
      await new Promise(resolve=>setTimeout(resolve,150));
      try{running=(await fetch(origin)).ok;}catch{}
    }
  }
  await mkdir(shots,{recursive:true});
  browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL || 'chrome', headless:true,
    args:['--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:1200,height:780},deviceScaleFactor:1,reducedMotion:'reduce'});
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',message=>{
    if(message.text().includes('Could not load the GPU texture variant'))errors.push(message.text());
  });
  page.on('response',response=>{if(response.status()>=400)errors.push(`${response.status()} ${response.url()}`);});
  const shot=async name=>page.screenshot({path:new URL(name+'.png',shots).pathname.replace(/^\/(?=[A-Za-z]:)/,'')});
  await page.goto(origin+'/?furnished=off');
  await page.locator('#scene[data-ready=true]').waitFor({timeout:45000});
  assert.equal(await via(page,'mode'),'menu');
  assert.equal(await page.locator('#lighting').inputValue(),'iEvening');
  assert.equal((await via(page,'collision')).source,'model');
  const rooms=await via(page,'rooms');
  assert(rooms.every(room=>room.spawn));
  const ids=['unit-01--bedroom-primary','unit-01--bedroom-inner','unit-03--living'];
  await shot('01-overview');

  for(const [i,id] of ids.entries()){
    await page.locator('#reset').click();
    const point=await via(page,'screen',[id]);
    assert.equal(await via(page,'hit',point),id);
    const before=await via(page,'menuPose');
    await page.mouse.move(...point);
    await page.locator(`#tooltip[data-room="${id}"]`).waitFor();
    await page.waitForFunction(async({before})=>
      window.__floorViewer.menuPose.camera
        .some((n,i)=>Math.abs(n-before.camera[i])>.01),{before});
    await shot(`02-hover-${i+1}`);
    await page.mouse.move(105,72);
    await page.locator('#tooltip').waitFor({state:'hidden'});
    await page.waitForFunction(async({before})=>
      window.__floorViewer.menuPose.camera
        .every((n,i)=>Math.abs(n-before.camera[i])<.025),{before});
  }

  for(const [i,id] of ids.entries()){
    if(i===0){
      const point=await via(page,'screen',[id]);
      await page.mouse.click(...point);
    } else await page.locator(`.room-button[data-room-id="${id}"]`).click();
    await waitFor(page,'currentRoom',id);
    await waitFor(page,'grounded',true);
    if(i===0){
      await page.locator('#label-toggle').click();
      await page.locator('#walk-label').waitFor();
      await page.locator('#fixture-toggle').click();
      assert.equal(await page.locator('#fixture-toggle').getAttribute('aria-pressed'),'false');
      await page.locator('#fixture-toggle').click();
      await page.locator('#pano-toggle').click();
      assert.equal(await page.locator('#pano-toggle').getAttribute('aria-pressed'),'true');
      const stationary=await via(page,'feet');
      await page.keyboard.press('ArrowRight',{delay:250});
      assert(distance(stationary,await via(page,'feet'))<.01);
      await page.locator('#pano-toggle').click();
      await page.locator('#label-toggle').click();
    }
    await shot(`03-enter-${i+1}`);
    if(i===0){
      const opening=await via(page,'openingPositions');
      const window=opening.find(o=>o.id==='unit-01--bedroom-primary-window');
      const room=rooms.find(r=>r.id===id);
      const tick=async (key,ms)=>{await page.keyboard.down(key);await page.waitForTimeout(ms);await page.keyboard.up(key);};
      const [x,,z]=await via(page,'feet');
      await via(page,'aim',[x,1.62,z+15]);
      const contacts=await via(page,'contacts');
      await page.keyboard.down('KeyW');
      await page.waitForFunction(async count=>
        window.__floorViewer.contacts.wallContacts>count+8,
      contacts.wallContacts,{timeout:22000});
      await page.waitForTimeout(1200);
      const wall=await via(page,'feet');
      await page.waitForTimeout(700);
      const wall2=await via(page,'feet');
      await page.keyboard.up('KeyW');
      assert(distance(wall,wall2)<.15,`Wall penetration or drift: ${distance(wall,wall2)}`);
      assert.equal(await via(page,'currentRoom'),id);
      assert(Math.abs(wall2[1])<.035);
      await shot('04-wall-stop');
      await page.locator('#back').click();
      await waitFor(page,'mode','menu');

      await page.locator(`.room-button[data-room-id="${id}"]`).click();
      await waitFor(page,'currentRoom',id);
      await via(page,'aim',[window.point[0],1.62,window.point[2]]);
      await page.keyboard.down('KeyW');
      await page.waitForFunction(target=>{
        const p=window.__floorViewer.feet;
        return Math.hypot(p[0]-target[0],p[2]-target[2])<.55;
      },window.point,{timeout:22000});
      const paneFirst=await via(page,'feet');
      await page.waitForTimeout(1250);
      const paneStop=await via(page,'feet');
      await page.keyboard.up('KeyW');
      assert(distance(paneFirst,paneStop)<.4,'Player crossed the glass plane');
      assert(distance(room.spawn,paneStop)>.45);
      assert(distance(window.point,paneStop)<.55);
      assert.equal(await via(page,'currentRoom'),id);
      await shot('05-glass-stop');
    }
    if(i===1){
      const openings=await via(page,'openingPositions');
      const door=openings.find(o=>o.id==='unit-01--bedroom-inner-door');
      const feet=await via(page,'feet');
      await via(page,'aim',[door.point[0],1.61,door.point[2]]);
      await page.keyboard.down('KeyW');
      await page.locator('#interact').waitFor();
      await page.waitForFunction(target=>{
        const p=window.__floorViewer.feet;
        return Math.hypot(p[0]-target[0],p[2]-target[2])<.54;
      },door.point,{timeout:18000});
      await page.keyboard.up('KeyW');
      assert.equal(await via(page,'currentRoom'),id);
      await page.keyboard.press('KeyE');
      await page.waitForFunction(id=>window.__floorViewer.openings.some(o=>o.id===id&&o.progress===1),door.id);
      await page.keyboard.down('KeyW');
      await waitFor(page,'currentRoom','unit-01--circulation');
      await page.waitForFunction(({start,entry})=>{
        const current=window.__floorViewer.feet;
        const x=entry[0]-start[0],z=entry[2]-start[2];
        return ((current[0]-entry[0])*x+(current[2]-entry[2])*z)/Math.hypot(x,z)>.26;
      },{start:feet,entry:door.point},{timeout:12000});
      await page.keyboard.up('KeyW');
      assert(Math.abs((await via(page,'feet'))[1])<.035);
      await shot('06-door-passage');
      await page.locator('#look').click();
      await waitFor(page,'locked',true);
      await page.mouse.move(680,430);
      await page.evaluate(()=>document.exitPointerLock());
      await waitFor(page,'locked',false);
      assert.equal(await via(page,'mode'),'walk');
      await page.locator('#back').click();
      await waitFor(page,'mode','menu');
    } else {
      await page.locator('#back').click();
      await waitFor(page,'mode','menu');
    }
  }

  await page.locator('#lighting').selectOption('iEvening');
  await page.locator('.room-button[data-room-id="unit-01--bedroom-primary"]').click();
  await waitFor(page,'mode','walk');
  await shot('07-evening');
  await page.keyboard.press('Escape');
  await waitFor(page,'mode','menu');
  await shot('08-return');

  const mobile=await browser.newContext({...devices['iPhone 13'],deviceScaleFactor:1,reducedMotion:'reduce'});
  const touch=await mobile.newPage();
  touch.on('pageerror',error=>errors.push(error.message));
  await touch.goto(origin+'/?furnished=off');
  await touch.locator('#scene[data-ready=true]').waitFor({timeout:45000});
  const xy=await via(touch,'screen',['unit-01--bedroom-primary']);
  await touch.touchscreen.tap(...xy);
  await touch.getByRole('button',{name:'Enter room'}).waitFor();
  await touch.getByRole('button',{name:'Enter room'}).tap();
  await waitFor(touch,'mode','walk');
  await touch.locator('#joystick').waitFor();
  const starting=await via(touch,'feet');
  const box=await touch.locator('#joystick').boundingBox();
  const device=await mobile.newCDPSession(touch);
  await device.send('Input.dispatchTouchEvent',{type:'touchStart',
    touchPoints:[{x:box.x+box.width/2,y:box.y+box.height*.16}]});
  await touch.waitForFunction(async before=>{
    const pos=window.__floorViewer.feet;
    return Math.hypot(pos[0]-before[0],pos[2]-before[2])>.16;
  },starting,{timeout:18000});
  await device.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  const mobileShot=new URL('09-mobile-walk.png',shots).pathname.replace(/^\/(?=[A-Za-z]:)/,'');
  await touch.screenshot({path:mobileShot});
  await touch.getByRole('button',{name:'Back to floor'}).tap();
  await waitFor(touch,'mode','menu');

  await page.goto(origin);
  await page.locator('#scene[data-ready=true]').waitFor({timeout:45000});
  await page.getByRole('button',{name:'Unit 01',exact:true}).click();
  assert.equal(await via(page,'activeUnit'),'unit-01');
  await page.locator('.room-button[data-room-id="unit-01--living"]').click();
  await waitFor(page,'currentRoom','unit-01--living');
  await waitFor(page,'grounded',true);
  await shot('10-furnished-evening');
  const slider=(await via(page,'openingPositions')).find(o=>o.id==='unit-01--balcony-living-door');
  await via(page,'aim',[slider.point[0],1.61,slider.point[2]]);
  await page.keyboard.down('KeyW');
  await page.waitForFunction(target=>{
    const p=window.__floorViewer.feet;
    return Math.hypot(p[0]-target[0],p[2]-target[2])<1.8;
  },slider.point,{timeout:18000});
  await page.keyboard.up('KeyW');
  await page.locator('#interact').waitFor();
  await page.keyboard.press('KeyE');
  await page.waitForFunction(id=>window.__floorViewer.openings.some(o=>o.id===id&&o.progress===1),slider.id);
  await shot('11-balcony-slider');
  const [x,,z]=slider.point;
  const [dx,,dz]=slider.axis;
  await via(page,'aim',[x-dx*slider.width*.22,1.61,z-dz*slider.width*.22]);
  await page.keyboard.down('KeyW');
  await page.waitForFunction(target=>{
    const p=window.__floorViewer.feet;
    return Math.hypot(p[0]-target[0],p[2]-target[1])<.18;
  },[x-dx*slider.width*.22,z-dz*slider.width*.22],{timeout:18000});
  await page.keyboard.up('KeyW');
  assert.deepEqual(errors,[]);
  console.log(`Browser checks passed. ${rooms.length} safe spawns, room entry, wall and pane stops, door and balcony slider interaction, evening and fixture control, 360° and labels, Pointer Lock, and touch navigation.`);
} finally {
  await browser?.close();
  server?.kill();
}



