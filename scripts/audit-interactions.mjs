/** Run with node scripts/audit-interactions.mjs from the project root.
 * This is a geometry / selection sweep, not a substitute for playing the desks.
 * No hooks are exposed by the shipped game. */
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const output = process.argv.includes('--sensemaking') ? '.generated/sensemaking/sites' : '.generated/polish';
const port = 41983;
const origin = `http://127.0.0.1:${port}`;
await mkdir(output, { recursive: true });
const server = await createServer({
  cacheDir: `${output}/cache`,
  server: { host: '127.0.0.1', port, strictPort: true, hmr: false, watch: null },
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({args: ['--disable-background-networking', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
  const page = await browser.newPage({viewport: {width: 960, height: 640}});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname !== '/src/bootstrap.ts') return route.continue();
    const response = await route.fetch();
    const body = (await response.text()).replace('game.start();', 'window.auditGame = game; game.start();');
    return route.fulfill({response, body});
  });
  await page.addInitScript(() => {
    localStorage.setItem('bloombound-save', JSON.stringify({version: 6, journey: {groveMilestone: 'trail'}}));
    localStorage.setItem('bloombound-settings', JSON.stringify({quality: 'low', muted: true}));
  });
  await page.goto(origin);
  await page.waitForFunction(() => window.auditGame);
  await page.getByRole('button', {name: 'Continue journey'}).click();
  const stages = await page.evaluate(sweep);
  await writeFile(`${output}/matrix.json`, JSON.stringify(stages, null, 2) + '\n');
  const rows = stages.flatMap(s => s.rows.filter(row => !row.inactive));
  for (const stage of stages) {
    const tag = `${stage.scene}/${stage.stage}`;
    if (stage.conflicts || !stage.destination) errors.push(`${tag}: ${stage.conflicts} conflicts, goal ${stage.destination}`);
    for (const row of stage.rows) {
      if (row.inactive) continue;
      if (!row.route || !row.walk || !row.facing || row.stops?.includes(false) || !row.prompt ||
          (stage.destination === row.id && row.approach !== row.id)) errors.push(`${tag}: ${JSON.stringify(row)}`);
    }
  }
  const count = new Set(rows.map(row => row.id)).size;
  console.log(`${stages.length} stages, ${count} distinct sites, ${rows.length} active cases,`,
    `${stages.reduce((n,s) => n+s.samples,0)} moving overlap probes.`);
  if (count < 77) errors.push('Missing sites from the five-area roster');
  if (errors.length) throw new Error(errors.join('\n'));
} finally {
  await browser?.close();
  await server.close();
}

async function sweep() {
  const { gardenRoute } = await import('/src/player/GardenWalk.ts');
  const { fieldwork } = await import('/src/content/fieldwork.ts');
  const game = window.auditGame;
  const { world, interactionSensor: sensor, traversal } = game;
  const stages = [];
  const distance = (a,b) => Math.hypot(a.x-b.x, a.z-b.z);
  const route = (from,to,r) => gardenRoute(traversal,from,to,r).at(-1);
  const anchor = site => site.object.getWorldPosition(game.player.position.clone());
  const tick = () => game.sceneRuntime.tick(.05, game.time.elapsed += .05, game.renderer.camera, game.audio, game.player.position);
  function enter(scene) {
    const old = game.sceneRuntime;
    game.mountGarden(scene,false);
    if (old !== game.restingGrove?.runtime) old.dispose?.();
  }
  function check(stage) {
    game.syncGroveStory();
    game.syncHud();
    tick();
    const { sceneRuntime, destination } = game;
    const { interactables: sites, spawnPoint: spawn } = sceneRuntime;
    const rows = sites.map(site => {
      const {id} = site;
      if (!site.isActive(world)) return {id, inactive:true};
      const p = anchor(site), reach = sensor.reach(site, world);
      const end = route(spawn,p,Math.min(2.25,reach-.6)) ?? route(spawn,p,reach-.12);
      const row = {id, position:p.toArray().map(n => +n.toFixed(2)), prompt:site.getPrompt(world), reach,
        route:!!end && distance(p,end)<reach, free:0, facing:0, rivals:{}};
      if (end) {
        const yaw = Math.atan2(end.x-p.x,end.z-p.z);
        sensor.clear();
        row.approach = sensor.resolve(end,sites,world,yaw,destination)?.id;
        row.walk = sensor.resolve(end,sites,world,yaw,destination,site) === site;
      }
      // Stand at collision-clear radial samples, looking directly at the site.
      for (const r of [.85,1.45,1.95,2.45,2.95]) {
        if (r >= reach) continue;
        for (let j=0; j<16; j++) {
          const yaw = j*Math.PI/8, feet = p.clone();
          feet.x += Math.sin(yaw)*r;
          feet.z += Math.cos(yaw)*r;
          if (distance(traversal.move(feet,feet.clone().set(.0001,0,0)),feet)>.003) continue;
          row.free++;
          sensor.clear();
          const pick = sensor.resolve(feet,sites,world,yaw,destination);
          if (pick === site) row.facing++;
          else row.rivals[pick?.id] = (row.rivals[pick?.id] ?? 0)+1;
        }
      }
      const activity = fieldwork[id];
      if (activity?.kind === 'trail' && end && !world.isTaskComplete(id)) {
        let from = end;
        row.stops = [];
        for (const [x,z] of activity.stops) {
          const stop = p.clone();
          stop.x += x;
          stop.z += z;
          from = route(from,stop,1.15);
          row.stops.push(!!from && distance(from,stop)<1.4);
          if (!from) break;
        }
      }
      return row;
    });
    const protectedSites = sites.filter(site => site.isActive(world) &&
      (site.kind === 'gate' || (site.kind === 'task' && !world.isTaskComplete(site.id))));
    let conflicts = 0, samples = 0;
    for (let k=0; k<400; k++) {
      tick();
      if (k%10) continue;
      for (const site of protectedSites) {
        for (let j=0; j<8; j++) {
          const yaw = j*Math.PI/4, feet = anchor(site);
          feet.x += Math.sin(yaw)*2.3;
          feet.z += Math.cos(yaw)*2.3;
          sensor.clear();
          const pick = sensor.resolve(feet,sites,world,yaw,destination);
          samples++;
          if (pick?.kind === 'animal') conflicts++;
        }
      }
    }
    stages.push({scene:sceneRuntime.id,stage,chapter:game.chapter,destination:destination?.id,rows,samples,conflicts});
  }
  const advance = chapter => { world.advanceGroveStory(chapter); check(chapter); };
  check('trail');
  advance('lantern');
  advance('gardens');
  for (const id of ['sunken_garden','cinder_meadow','mosslight_hollow','cloudmill_ridge']) {
    enter(id);
    check('fresh');
    for (const task of world.getTasksForRegion(id)) {
      world.completeTask(task.id);
      check(task.id);
      // Greetings are intentionally inactive while the cubs run home.
      if (task.id === 'guide_foxes_home') check('foxes settled');
    }
    enter('hub');
    check(id+' restored');
  }
  advance('celebrated');
  advance('farewell');
  return stages;
}
