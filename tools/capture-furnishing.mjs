import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';
const out=path.resolve('../floor-shell/furnishing/renders');
const plan=JSON.parse(await fs.readFile('public/floor/plan.json','utf8'));
const room=plan.furniture.preview_room;
const bed=plan.furniture.placements.find(item=>item.room_id===room&&item.id.endsWith('--bed'));
const catalog=JSON.parse(await fs.readFile('../floor-shell/furnishing/furniture_catalog.json','utf8'));
const [bedWidth,bedDepth]=catalog.assets[bed.model_id].normalized.dimensions_m;
const view=JSON.parse(await fs.readFile('quality-review/cameras.json','utf8')).bedroom;
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const errors=[];
try{
 const page=await browser.newPage({viewport:{width:1040,height:786},deviceScaleFactor:1,reducedMotion:'reduce'});
 page.on('pageerror',error=>errors.push(error.message));
 page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
 await page.goto((process.env.VIEWER_URL||'http://127.0.0.1:5176')+'/?furnished=preview');
 await page.locator('#scene[data-ready=true]').waitFor({timeout:45000});
 const stats=await page.evaluate(()=>({collision:window.__floorViewer.collision,rooms:window.__floorViewer.rooms.length}));
 assert.equal(stats.collision.furniture,4);
 await page.locator(`.room-button[data-room-id="${room}"]`).click();
 await page.waitForFunction(()=>window.__floorViewer.mode==='walk'&&window.__floorViewer.grounded);
 const [x,y]=bed.position_m;
 const start=await page.evaluate(()=>window.__floorViewer.feet);
 await page.evaluate(([a,b])=>window.__floorViewer.aim(a,1.65,-b),[x,y]);
 const contacts=await page.evaluate(()=>window.__floorViewer.contacts.wallContacts);
 await page.keyboard.down('KeyW');
 await page.waitForFunction(n=>window.__floorViewer.contacts.wallContacts>n+20,contacts,{timeout:15000});
 await page.waitForTimeout(550);
 const stop=await page.evaluate(()=>window.__floorViewer.feet);
 await page.waitForTimeout(600);
 const stop2=await page.evaluate(()=>window.__floorViewer.feet);
 await page.keyboard.up('KeyW');
 const displacement=Math.hypot(stop[0]-stop2[0],stop[2]-stop2[2]);
 assert(Math.abs(stop2[0]-x)>bedWidth/2 || Math.abs(stop2[2]+y)>bedDepth/2,
   `Capsule crossed the bed footprint at ${stop2}, starting at ${start}`);
 assert(Math.abs(stop2[1])<.02,'Capsule left floor');

 const screenshot=async(name,camera,preset)=>{
  await page.locator('#lighting').selectOption(preset);
  await page.evaluate(v=>window.__floorViewer.reviewCamera(v),camera);
  await page.waitForTimeout(450);
  const hide=await page.addStyleTag({content:'#walk-hud{visibility:hidden}'});
  await page.locator('#scene').screenshot({path:path.join(out,name+'.png')});
  await hide.evaluate(el=>el.remove());
 };
 const stagedView={...view,eye:[view.eye[0]-.12,view.eye[1]+.03,1.61],
  target:[view.target[0]+.05,view.target[1]+.43,1.12]};
 await screenshot('eye-directional',stagedView,'iDaylight');
 await screenshot('eye-soft-daylight',stagedView,'iDay');
 await screenshot('eye-evening',stagedView,'iEvening');
 const opposite={eye:[x-bedWidth/2-.47,y-bedDepth/2-.56,1.61],
  target:[x+.19,y+.28,.93],lens:19};
 await screenshot('eye-bedside-layout',opposite,'iDay');
 await page.locator('#ceiling-toggle').click();
 const model=await page.evaluate(id=>window.__floorViewer.rooms.find(r=>r.id===id).center,room);
 const top={eye:[model[0],-model[2],9.5],target:[model[0],-model[2],.4],lens:49,up:[0,0,-1]};
 await screenshot('top-layout',top,'iDay');
 assert.deepEqual(errors,[]);
 await fs.writeFile(path.join(out,'browser-check.json'),JSON.stringify({...stats,bed_stop:stop2,
  start,slide_m:displacement,errors},null,2)+'\n');
 console.log('Furniture colliders verified in the browser.',stats,displacement);
} finally{await browser.close();}
