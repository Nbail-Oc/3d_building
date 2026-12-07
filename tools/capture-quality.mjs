import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { chromium } from 'playwright';
const view=JSON.parse(await fs.readFile('quality-review/cameras.json','utf8'));
const url=process.env.VIEWER_URL||'http://127.0.0.1:5176';
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const outputs={};
try{
  for(const quality of [false,true]){
    const page=await browser.newPage({viewport:{width:880,height:669},deviceScaleFactor:1,reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text());});
    await page.goto(url+(quality?'/?quality=preview':'/?furnished=off'));
    await page.locator('#scene[data-ready=true]').waitFor({timeout:50000});
    await page.locator('.room-button[data-room-id="unit-01--bedroom-primary"]').click();
    await page.waitForFunction(()=>window.__floorViewer?.mode==='walk');
    if(!quality) await page.locator('#ceiling-toggle').click();
    await page.evaluate(camera=>window.__floorViewer.reviewCamera(camera),view.bedroom);
    for(const preset of ['iDaylight','iDay','iEvening']){
      await page.locator('#lighting').selectOption(preset);
      await page.waitForTimeout(450);
      const cover=await page.addStyleTag({content:'#walk-hud{visibility:hidden}'}); 
      await page.locator('#scene').screenshot({path:`quality-review/${quality?'after':'before'}-${preset}.png`});
      await cover.evaluate(node=>node.remove());
    }
    await page.locator('#lighting').selectOption('iDaylight');
    await page.waitForTimeout(300);
    outputs[quality?'after':'before']=await page.evaluate(async()=>{
      const gl=document.querySelector('canvas').getContext('webgl2');
      const info=gl.getExtension('WEBGL_debug_renderer_info');
      const gpu=info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
      const total=120;
      let first=0,last=0;
      for(let frame=0;frame<=total;frame++){
        last=await new Promise(requestAnimationFrame);
        if(frame===0)first=last;
        window.__floorViewer.benchmarkFrame(frame);
      }
      window.__floorViewer.endBenchmark();
      return {gpu,fps:1000*total/(last-first),resolution:[gl.drawingBufferWidth,gl.drawingBufferHeight]};
    });
    assert.deepEqual(errors,[]);
    if(!quality){
      await page.locator('#back').click();
      await page.waitForFunction(()=>window.__floorViewer?.mode==='menu');
      await page.locator('#lighting').selectOption('iDaylight');
      await page.locator('.room-button[data-room-id="unit-04--dining"]').click();
      await page.waitForFunction(()=>window.__floorViewer?.mode==='walk');
      if(await page.locator('#ceiling-toggle').getAttribute('aria-pressed')==='true') await page.locator('#ceiling-toggle').click();
      await page.evaluate(camera=>window.__floorViewer.reviewCamera(camera),view.dining);
      await page.waitForTimeout(440);
      await page.locator('#scene').screenshot({path:'quality-review/dining-sun-on.png'});
      const probe=await page.evaluate(()=>window.__floorViewer.probeSun(161,230));
      await fs.writeFile('quality-review/dining-probe.json',JSON.stringify(probe,null,2)+'\n');
      await page.evaluate(()=>window.__floorViewer.reviewSun(false));
      await page.waitForTimeout(440);
      await page.locator('#scene').screenshot({path:'quality-review/dining-sun-off.png'});
    }
    await page.close();
  }
  await fs.writeFile('quality-review/benchmark.json',JSON.stringify(outputs,null,2)+'\n');
  console.log(outputs);
} finally {await browser.close();}
