// Run against a local Vite dev server. Expose the real game only inside the
// intercepted test page; no test API, query flags or extra routes ship.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
const port=Number(process.argv[2]||45981);
const origin=`http://127.0.0.1:${port}`;
const folder='.generated/worlds';
await mkdir(folder,{recursive:true});
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors=[];
try {
 const page=await browser.newPage({viewport:{width:880,height:560},hasTouch:true});
 page.on('pageerror',e=>{console.error(e);errors.push(e.message);});
 page.on('console',msg=>{if(msg.type()==='error'){console.error(msg.text().slice(0,1200));errors.push(msg.text());}});
 await page.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(url.origin!==origin)return route.abort();
   if(url.pathname==='/src/bootstrap.ts') {
     const resp=await route.fetch();
     const body=(await resp.text()).replace('game.start();','window.game=game;game.start();');
     return route.fulfill({response:resp,body});
   }
   return route.continue();
 });
 const shot=async name=>{
   await page.screenshot({path:`${folder}/${name}.png`,timeout:30000});
   console.log(name,await page.evaluate(()=>[game.sceneRuntime.id,game.shot?.id,game.shot?.age.toFixed(2),game.sceneRuntime.scene.userData.season.tide.value.toFixed(2)]));
   assert.equal(errors.length,0);
 };
 async function boot() {
   await page.goto(origin); await page.waitForFunction(()=>window.game!==undefined,null,{timeout:90000});
   await page.locator('.start-story .start-enter').click();
 }
 const locals=['juniper','mira','rowan','sable'];
 const visitors=['ferrin','ember','lumen','tavi'];
 async function roster(expected) {
   const {id,people,invalid}=await page.evaluate(()=>{
     const {id,npcs,scene,interactables,colliders}=game.sceneRuntime;
     const invalid=npcs.filter(n=>{
       const {x,z}=n.object.position;
       return !n.object.visible || !scene.getObjectById(n.object.id) ||
         interactables.filter(site=>site===n).length!==1 ||
         !colliders.some(c=>c.kind==='circle' && Math.hypot(c.x-x,c.z-z)<.001);
     }).map(n=>n.id);
     return {id, people:npcs.map(n=>n.id).sort(), invalid};
   });
   assert.deepEqual(people,[...expected].sort(),id+' keeper roster');
   assert.deepEqual(invalid,[],id+' keeper visibility, prompt and footing');
 }
 const until=async fn=>page.waitForFunction(fn,null,{timeout:90000});
 const age=async n=>page.waitForFunction(n=>game.shot?.age>=n,n,{timeout:90000});
 if(process.argv[3]==='residents') {
   await page.addInitScript(()=>{
     localStorage.setItem('bloombound-settings',JSON.stringify({quality:'economy',muted:true}));
     localStorage.setItem('bloombound-save',JSON.stringify({version:6,journey:{groveMilestone:'gardens',firstBloomComplete:true}}));
   });
   await boot();
   await page.evaluate(()=>{
     for(const t of game.world.getTasksForRegion('sunken_garden'))game.world.completeTask(t.id);
     game.repairReply=undefined;
     game.beginSceneTransition('sunken_garden');
   });
   await until(()=>!game.passage && game.sceneRuntime.id==='sunken_garden');
   const idle=await page.evaluate(()=>{
     const rt=game.sceneRuntime, keeper=rt.npcs[0], home=keeper.object.position.clone();
     const feeds=new Set();let walk=0,aligned=true;
     const deer=rt.interactables.find(i=>i.id==='sunken_garden_deer');
     const birds=rt.scene.getObjectByName('Seed gleaners');
     const near=game.player.position.clone();
     const far=near.clone();far.x+=12;
     const tick=(pos)=>{
       game.time.elapsed+=.05;keeper.setSpeaking(false,pos,false,false);keeper.update(game.time.elapsed);
       rt.tick(.05,game.time.elapsed,game.renderer.camera,game.audio,pos);
     };
     for(let i=0;i<600;i++) {
       tick(far);
       for (const it of rt.interactables) if(it.object.userData.drinking)feeds.add(it.id);
       const at=keeper.object.position;
       walk=Math.max(walk,home.distanceTo(at));
       aligned&&=rt.colliders.some(c=>c.kind==='circle'&&c.x===at.x&&c.z===at.z);
     }
     const at=keeper.object.position.clone();at.x+=2;
     for(let i=0;i<14;i++)tick(at);
     const wave=keeper.greeting;
     // Recover the patch from a resting instance, approach, then withdraw.
     const mat=birds.matrix.clone();birds.getMatrixAt(0,mat);
     const patch=near.clone().setFromMatrixPosition(mat);
     for(let i=0;i<24;i++)tick(patch);
     birds.getMatrixAt(0,mat);const rise=mat.elements[13];
     for(let i=0;i<210;i++)tick(far);
     birds.getMatrixAt(0,mat);
     const spot=deer.object.position.clone();spot.x+=2.15;spot.y=1.1;spot.z+=2.2;
     game.player.teleport(spot,-2.36);game.cameraRig.arrive(spot,-2.36);
     return {walk,aligned,drinks:[...feeds],rise,land:mat.elements[13],wave};
   });
   console.log('30 simulated idle seconds',idle);
   assert.ok(idle.walk>.8&&idle.aligned&&idle.drinks.length===2&&idle.rise>1&&idle.land<.35&&idle.wave>.3);
   await shot('80-reed-bank');
   for (const quality of ['economy','low','high','auto']) {
     await page.evaluate(quality=>game.settingsStore.update({quality}),quality);
     await page.waitForTimeout(700);
     const sample=await page.evaluate(async()=>{
       const frames=[];
       for(let i=0;i<12;i++) {
         await new Promise(requestAnimationFrame);
         frames.push(game.time.frameSeconds*1000);
       }
       const renderer=game.renderer.renderer;
       return {
         medianMs:Math.round(frames.sort((a,b)=>a-b)[6]),
         autoDetail:game.renderer.autoQuality.detail,
         shadows:renderer.shadowMap.enabled,
         pixelRatio:renderer.getPixelRatio(),
         direct:game.renderer.directRendering,
       };
     });
     console.log(quality,sample);
     // Auto selects a tier for this device. Hardware can retain the full
     // scene, while software WebGL normally uses the economy path.
     const mode=quality==='auto' ? sample.autoDetail : quality==='high' ? 'full' : quality;
     assert.ok(['full','low','economy'].includes(mode));
     assert.equal(sample.shadows,mode==='full');
     assert.equal(sample.direct,mode==='economy');
     await shot(`81-${quality}`);
   }
   await page.evaluate(()=>game.settingsStore.update({quality:'economy',reducedMotion:true}));
   await page.evaluate(()=>game.resetGame());
   await shot('82-quiet-opening');
   await page.locator('.garden-shot button').tap();
   assert.equal(await page.locator('.garden-shot').count(),0);
   assert.equal(errors.length,0);
 } else {
 await boot(); await age(1.3); await shot('01-first-light');await age(4);await shot('02-juniper');await age(7.2);await shot('03-landing');
 await until(()=>!game.shot);await shot('04-path');await roster(locals);
 assert.equal(await page.locator('.hud-objective-title').innerText(),'Wake the path lantern');
 await boot();assert.equal(await page.locator('.garden-shot').count(),0);
 console.log('Continue bypasses the opening');
 await page.evaluate(()=>{game.world.advanceGroveStory('lantern');game.world.advanceGroveStory('gardens');game.syncGroveStory();game.settingsStore.update({muted:true,quality:'economy'});});
 const visit=async id=>{
   await page.evaluate(id=>game.beginSceneTransition(id),id);
   await page.waitForFunction(id=>!game.passage&&game.sceneRuntime.id===id,id,{timeout:90000});
 };
 const route=['sunken_garden','cinder_meadow','mosslight_hollow','cloudmill_ridge'];
 for(const [i,id] of route.entries()) {
   await visit(id);
   await roster([visitors[i]]);
   await page.evaluate(()=>{
     const tasks=game.world.getTasksForRegion(game.sceneRuntime.id);
     for (const t of tasks.slice(0,2)) {game.world.completeTask(t.id);game.presentRepair();}
     const target=game.sceneRuntime.interactables.find(s=>s.id===tasks[2].id);
     game.fieldSite=target;game.endFieldwork(true);
   });
   await shot(`${i+1}0-${id}-repair`);
   // Seek to the last beat of the pre-existing local animation in slow software GL.
   await page.evaluate(()=>game.repairReply.at=game.time.elapsed+.1);
   await until(()=>!!game.shot);
   await age(2.8);await shot(`${i+1}1-${id}-wave`);
   await age(5.53);await shot(`${i+1}2-${id}-restored`);
   if(i===1)await page.keyboard.press('Escape');
   await until(()=>!game.shot);
   assert.deepEqual(await page.evaluate(()=>[game.sceneRuntime.scene.userData.season.tide.value,game.world.getRegionSnapshot(game.sceneRuntime.id).completedTasks.length,!!game.repairReply]),[1,3,false]);
   await visit('hub');
   await roster([...locals,...visitors.slice(0,i+1)]);
   if(i===3) {
     await age(3);await shot('51-heart-bloom');await age(5.55);await shot('52-heart-crown');
     await until(()=>!game.shot);await shot('53-festival');
   }
 }
 for (const [i,id] of route.entries()) {
   await visit(id);
   await roster([visitors[i]]);
   assert.deepEqual(await page.evaluate(()=>[!!game.shot,game.sceneRuntime.scene.userData.season.tide.value]),[false,1]);
   await shot(`60-revisit-${id}`);
   await visit('hub');await roster([...locals,...visitors]);assert.equal(await page.locator('.garden-shot').count(),0);
 }
 await boot();
 await page.locator('.start-departure').waitFor({state:'detached'});
 await shot('70-continue');await roster([...locals,...visitors]);
 assert.deepEqual(await page.evaluate(()=>[!!game.shot,game.chapter,game.sceneRuntime.scene.userData.season.tide.value]),[false,'homecoming',1]);
 console.log('Full journey saved; all visits settled');
 assert.equal(errors.length,0);
 }
} finally {await browser.close();}
