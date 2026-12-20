/** Browser-only access to the dev game; no test API in dist. Run from the project root. */
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const folder = '.generated/sensemaking';
const gardens = ['sunken_garden','cloudmill_ridge','cinder_meadow','mosslight_hollow'];
const filter = process.argv.slice(2);
const quiet = filter.includes('quiet');
const port = quiet ? 41874 : 41873, origin = `http://127.0.0.1:${port}`;
const output = quiet ? folder+'/quiet' : folder;
await mkdir(output,{recursive:true});
const server = await createServer({ cacheDir:output+'/cache', server:{host:'127.0.0.1',port,strictPort:true,hmr:false,watch:null} });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
  for (const garden of gardens) {
    if (filter.some(x=>gardens.includes(x)) && !filter.includes(garden)) continue;
    const page = await browser.newPage({viewport:quiet?{width:390,height:844}:{width:960,height:640},hasTouch:quiet});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    await page.route('**/*',async route=>{
      const u = new URL(route.request().url());
      if (u.origin !== origin) return route.abort();
      if (u.pathname !== '/src/bootstrap.ts') return route.continue();
      const response = await route.fetch();
      const body = (await response.text()).replace('game.start();','window.auditGame=game;game.start();');
      await route.fulfill({response, body});
    });
    await page.addInitScript(reducedMotion=>{
      localStorage.setItem('bloombound-save', JSON.stringify({version:6,journey:{groveMilestone:'gardens',firstBloomComplete:true}}));
      localStorage.setItem('bloombound-settings',JSON.stringify({quality:'low',muted:true,reducedMotion}));
    },quiet);
    await page.goto(origin);
    await page.getByRole('button',{name:'Continue journey'}).click();
    const tasks = await page.evaluate(setup,garden);
    const frames=[];
    for(const id of tasks){
      const snap = async (label,t=0)=>{
        const info = await page.evaluate(t=>window.shot(t),t);
        const file=`${id}-${label}.png`;
        frames.push({file,...info});
        await page.screenshot({path:`${output}/${file}`});
        console.log(file,info.age,info.x,info.y,info.sail,info.bees,info.padlock);
        return info;
      };
      await page.evaluate(()=>window.walk());
      await snap('approach');
      if(quiet) await page.locator('.mobile-control-button',{hasText:'Use'}).tap({timeout:3000});
      else await page.keyboard.press('e');
      await page.evaluate(id=>window.solve(id),id);
      await page.waitForFunction(id=>window.auditGame.world.isTaskComplete(id),id,{timeout:4000});
      const before=await snap('before',.05);
      if(!quiet){
        const moments = id==='free_pollinators' ? [1.1,1.39,1.6,2.32,2.75,3.47,4.43,5.9]
          : id==='restart_windmill' ? [.6,2,3.2,4] : id==='guide_foxes_home' ? [1.29,2.1,4,6.55]
          : id==='plant_lotus_seeds' ? [2,4.8,6.95] : [1.5,3.5];
        for (const t of moments) {
          const m = await snap(`during-${t}`,t);
          if(id==='free_pollinators') {
            if(t<2.79) assert.equal(m.bees,0);
            if(t<1.97) assert.equal(m.hatch,1.13);
            if(t===1.39) assert(m.padlock<1.1 && m.padlock>.65);
            if(t>3) assert(m.bees>0 && m.hatch>1.84);
          }
          if(id==='restart_windmill') assert(t<.68 ? m.sail===before.sail : m.sail>before.sail);
        }
      }
      const after=await snap('after',quiet?1:8);
      if(id==='free_pollinators') assert.equal(after.bees,6);
      if(id==='restart_windmill'&&!quiet) assert(after.sail>before.sail+4);
      await page.evaluate(()=>window.step(38));
      await page.evaluate(id=>window.replay(id),id);
      await page.waitForFunction(()=>!window.auditGame.fieldSite);
      assert.equal(await page.evaluate(()=>window.completions),tasks.indexOf(id)+1);
      await page.evaluate(()=>window.step(2));
    }
    const revisit=await page.evaluate(scene=>window.revisit(scene),garden);
    assert.deepEqual(revisit,[32,32,32]);
    await writeFile(`${output}/${garden}.json`,JSON.stringify({frames,revisit,errors},null,2)+'\n');
    assert.deepEqual(errors,[]);
    await page.close();
  }
} finally { await browser?.close(); await server.close(); }

async function setup(scene){
  const {fieldwork}=await import('/src/content/fieldwork.ts');
  const {getGardenTaskAge}=await import('/src/render/ValleyLandscape.ts');
  const g=window.auditGame;
  const mount=id=>{
    const previous=g.sceneRuntime;
    g.mountGarden(id,false);
    if(previous!==g.restingGrove?.runtime) previous.dispose();
  };
  mount(scene);
  cancelAnimationFrame(g.rafId);
  // Advance the real loop at its 50ms cap. Skip GPU work between samples.
  g.time.tick=()=>{g.time.delta=g.time.frameSeconds=.05;g.time.elapsed+=.05};
  const render=g.renderer.render.bind(g.renderer);
  g.renderer.render=()=>{};
  window.step=n=>{for(let i=0;i<n;i++){g.loop();cancelAnimationFrame(g.rafId)}};
  window.completions=0;
  g.events.on('taskCompleted',()=>window.completions++);
  window.replay=key=>{
    if(!site.isActive(g.world)||!site.getPrompt(g.world).includes('Replay'))throw Error('Missing replay');
    g.beginFieldwork(site,fieldwork[key]);
    window.solve(key);
  };
  const ids=g.world.getTasksForRegion(scene).map(task=>task.id);
  let id,site,zero;
  function walk(){
    g.toggleWalk();
    for(let i=0;i<500&&g.walking.active;i++)window.step(1);
    if(g.walking.active)throw Error('Walk did not finish');
  }
  window.walk=()=>{site=g.destination;id=site.id;walk();window.step(30);if(g.currentInteractable!==site)throw Error(`Expected ${id}, got ${g.currentInteractable?.id}`)};
  window.solve=key=>{
    if(g.fieldSite?.id!==key) throw Error(`Failed to start ${key}: ${g.fieldSite?.id}`);
    const task=fieldwork[key];
    if(task.kind==='channels'){
      document.querySelector('.fieldwork-help').click();
      for(let i=0;i<30 && !g.fieldPanel.finished;i++)document.querySelector('.fieldwork-tile.is-hint').click();
    }else if(task.kind==='echo'){
      for(const n of task.phrase)document.querySelector(`button[data-pitch="${n}"]`).click();
    }else for(let i=0;i<6&&g.trail;i++)walk();
    zero=g.time.elapsed;
  };
  window.shot=t=>{
    if(t)window.step(Math.max(1,Math.round((zero+t-g.time.elapsed)*20)));
    const {scene}=g.sceneRuntime, cam=g.renderer.camera;
    render(scene,.05);
    const focus=site.getRestorationFocus().clone().project(cam);
    const find=name=>site.object.getObjectByName(name);
    const pos=name=>find(name)?.position.y;
    if(t && Math.abs(focus.x)+Math.abs(focus.y)>.3)throw Error(`Lost focus at ${id}/${t}`);
    if(t && t<=1 && !g.root.classList.contains('watching-repair'))throw Error('Early reward');
    const bees=site.object.children.filter(o=>o.name==='Amber pollinator'&&o.visible).length;
    const pixels=point=>{point.project(cam);return [Math.round((1+point.x)*innerWidth/2),Math.round((1-point.y)*innerHeight/2)]};
    const mark=name=>{const o=find(name);return o&&pixels(o.getWorldPosition(focus.clone()))};
    const flight=site.object.children.filter(o=>o.name==='Amber pollinator'&&o.visible)
      .map(o=>pixels(o.getWorldPosition(focus.clone())));
    return {flight,age:getGardenTaskAge(scene,id),x:+focus.x.toFixed(2),y:+focus.y.toFixed(2),sail:find('Wind-driven sails')?.rotation.z,
      bees,padlock:pos('Honey keyhole'),hatch:pos('Sliding hive hatch'),lockPixel:mark('Honey keyhole'),entrance:mark('Sliding hive hatch'),
      visitor:pixels(g.player.position.clone()),center:pixels(site.object.position.clone()),view:g.cameraRig.shotYaw};
  };
  window.revisit=id=>{mount('hub');mount(id);window.step(2);return ids.map(k=>getGardenTaskAge(g.sceneRuntime.scene,k))};
  return ids;
}
