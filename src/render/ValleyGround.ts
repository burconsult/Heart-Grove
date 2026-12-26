import { planting } from './VisiblePlants';
import { season } from './Season';
import { CanvasTexture, Color, type InstancedMesh, Matrix4, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, Vector2 } from 'three';
import type { GameSceneId } from './regions/types';
import type { GardenRestoration } from './GardenRestoration';
import { paintBankCover } from './BankGroundcover';
import { gardenRandom } from './ValleySky';
import { groveWoodlandStands } from './GroveWoodland';
import { GROVE_ARRIVAL } from '../content/layout/worldLayout';

type Point = [number, number];

const soil: Record<GameSceneId, [string, string, string, string]> = {
  hub: ['#698767', '#a1a871', '#3d6a60', '#c2a179'],
  sunken_garden: ['#638c73', '#9eb382', '#356f69', '#cebd91'],
  cinder_meadow: ['#8a8b5d', '#b6a570', '#68775b', '#d8ad77'],
  mosslight_hollow: ['#375e53', '#658268', '#334d57', '#a2977c'],
  cloudmill_ridge: ['#7c947f', '#abb693', '#5c797c', '#d8c5a0'],
};

// Glaze and reflected light differ even while the gardens are sleeping.
const seedLight = {
  hub: '1.,.61,.19', sunken_garden: '.26,.97,.81', cinder_meadow: '1.,.32,.062',
  mosslight_hollow: '.42,1.,.54', cloudmill_ridge: '.63,.59,1.',
};

const trails: Record<GameSceneId, Point[][]> = {
  hub: [
    [[GROVE_ARRIVAL.arch[0], GROVE_ARRIVAL.arch[2]], [GROVE_ARRIVAL.spawn[0], GROVE_ARRIVAL.spawn[2]], [-0.82, 19.6], [0.04, 16.1], [0.6, 11], [1.2, 7.7], [1.5, 4.4], [-1, 3.1]],
    [[-17.2, 2.8], [-14.1, 3.6], [-11.9, 3.2], [-8.1, 2.5], [-5.8, 3.8], [-2.4, 3.8], [-1, 3.1]],
    [[0, 3], [-3, 5.6], [-7.2, 5.3], [-11.4, 7.8]],
    [[1, 4.3], [4.8, 4], [7.3, 0.7], [11.8, 0.4]],
    [[-1, 3.1], [-2.6, 2.5], [-3.23, 1.05], [-4.2, -1.8], [-4, -5.2], [-6.8, -9.4]],
    [[1.48, 4.36], [2.52, 3.12], [2.72, 1.32], [3.2, -0.55], [4, -2], [4.1, -5.8], [6.8, -9.4]],
    [[5.2, -7.15], [6.9, -6.82], [9.1, -7.8], [9.7, -9.5], [10.0, -11.55], [10.47, -12.82]],
    [[-6.5, 5.4], [-7.85, 6.86], [-8.12, 8.83], [-9.67, 10.50], [-11.62, 10.73], [-13.5, 10.75]],
    [[-11.62, 10.73], [-12.4, 12.3], [-14.72, 14.37], [-17.8, 16.8]],
  ],
  sunken_garden: [
    [[3.0,12.5], [0.7,9.8], [-1.2,8.0], [-3.15,7.25], [-5.2,6.5], [-6.4,4.8], [-7.4,3.05], [-7.0,1.54]],
    [[-6.4,4.8], [-5.7,3.2], [-3.7,2.1], [-1.55,1.2], [0.9,1.09], [3.5,1.17], [5.52,0.38], [7.12,-1.37]],
    [[-5.2,6.5], [-7.45,8.0], [-11.2,9.45], [-13.45,10.48], [-14.92,10.55], [-16.8,11.32], [-17.8,13.2]],
  ],
  cinder_meadow: [
    [[1.9,14], [-0.4,10.6], [-1.8,8.2], [-2.2,6.7], [1,6.65], [3.2,6.9], [5.8,5.6]],
    [[0.8,6.6], [0.2,3.3], [-1.7,0.2], [-2.72,-0.93]],
    [[-1.7,0.2], [0.2,-1.2], [2.73,-4.46]],
    [[0.2,3.3], [-3.6,2.95], [-5.7,2.66]],
    [[-2.72,-0.93], [-4.55,-1.42], [-5.65,-3.38], [-7.81,-4.54], [-8.65,-5.96]],
    [[5.8,5.6], [8.3,8.8], [12.3,10.3], [16.6,14.6]],
  ],
  mosslight_hollow: [
    [[2,14.7], [-0.1,11.4], [-2.6,8.4], [-2.2,6.7], [-2.7,4.6], [-1,2.6], [1.6,1.6], [3.8,0.6]],
    [[-1.0,2.6], [-3.2,1.9], [-3.97,0.50]],
    [[1.6,1.6], [2.3,-0.8], [4.46,-1.86]],
    [[2.3,-0.8], [0,-3.8], [-1.4,-6.3], [-0.25,-8.2]],
    [[-3.8,0.6], [-8.6,-1.8], [-12.7,-4.4], [-18.4,-5.2]],
  ],
  cloudmill_ridge: [
    [[0.5,15], [-2.6,12.3], [-5.8,9.1], [-6.3,6.7], [-6.8,4.7], [-7.23,1.25], [-7.05,-0.52], [-5.45,-1.70], [-2.3,-1.75], [-0.54,-1.68], [0.77,-1.21]],
    [[-6.8,4.7], [-5.2,5.2], [-2.6,5.2], [-0.6,5.2], [2.1,4.4], [5.0,3.56], [7.19,4.09]],
    [[-2.3,-1.75], [1.5,0.1], [4.0,0.6], [6.0,2.42], [7.19,2.59]],
    [[4.0,0.6], [5.18,-0.52], [6.28,-2.05], [6.6,-2.78]],
    [[7.19,4.09], [9.2,6.0], [11.6,10.1], [16.8,13.8]],
  ],
};

const coverage = 62;

/** Fine, tileable dry-brush strokes stay legible between the modeled plants. */
function paintGroundGrain(): CanvasTexture {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 256;
  const brush = tile.getContext('2d')!;
  const random = gardenRandom(9411);
  brush.fillStyle = '#808080';
  brush.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) {
    const x = random() * 256, y = random() * 256;
    const length = 1 + random() * random() * 7;
    const dy = (random() - 0.75) * length;
    brush.strokeStyle = i % 3 ? '#595959' : '#c6c6c6';
    brush.lineWidth = 0.5 + random();
    brush.beginPath();
    for (const offset of [0, -256, 256]) {
      brush.moveTo(x + offset, y);
      brush.lineTo(x + offset + length, y + dy);
      // Repeat strokes that straddle the top and bottom texture boundaries.
      if (y < 8 || y > 248) {
        const wrapped = y < 8 ? 256 : -256;
        brush.moveTo(x + offset, y + wrapped);
        brush.lineTo(x + offset + length, y + dy + wrapped);
      }
    }
    brush.stroke();
  }
  const texture = new CanvasTexture(tile);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

export function paintValleyGround(id: GameSceneId, center: Vector2) {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const [base, gold, moss, dirt] = soil[id];
  const random = gardenRandom(2311);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  // Scumbled washes break up the large flat surfaces under the modeled foliage.
  for (let i = 0; i < 1300; i++) {
    const x = random() * size;
    const y = random() * size;
    const w = 4 + random() * 53;
    const h = w * (0.24 + random() * 0.52);
    ctx.globalAlpha = 0.045 + random() * 0.14;
    ctx.fillStyle = i % 3 === 0 ? moss : gold;
    ctx.beginPath();
    ctx.ellipse(x, y, w, h, -0.48 + random() * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }

  const project = ([x, z]: Point): Point => [(x / coverage + 0.5) * size, (0.5 - z / coverage) * size];
  if (id === 'hub') {
    for (const [x, z, height] of groveWoodlandStands) {
      const [px, py] = project([x, z]);
      const radius = height * 0.75 * size / coverage;
      ctx.save();
      ctx.translate(px, py);
      ctx.scale(1.35, 0.78);
      const wash = ctx.createRadialGradient(0, 0, radius * 0.05, 0, 0, radius);
      wash.addColorStop(0, '#385746');
      wash.addColorStop(0.48, '#4a6851');
      wash.addColorStop(1, '#4a685100');
      ctx.globalAlpha = 0.63;
      ctx.fillStyle = wash;
      ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
      ctx.restore();
    }
  }
  const path = new Path2D();
  for (const route of trails[id]) {
    const points = route.map(project);
    path.moveTo(...points[0]);
    for (let i = 1; i < points.length - 1; i++) {
      const a = points[i], b = points[i + 1];
      path.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    }
    path.lineTo(...points[points.length - 1]);
  }
  ctx.lineJoin = ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    ctx.lineWidth = ((id === 'hub' ? 2.1 : 2.65) - i * 0.22) * size / coverage;
    ctx.strokeStyle = dirt;
    ctx.globalAlpha = (id === 'hub' ? 0.19 : 0.20) + i * 0.025;
    ctx.stroke(path);
  }

  ctx.lineWidth = size / coverage * (id === 'hub' ? 1.5 : 2.45);
  // Rasterise the path once. Pebbles, grass and planting beds make tens of
  // thousands of membership tests on each crossing. Only the antialiased
  // fringe needs an exact stroke test.
  const paths = document.createElement('canvas');
  const width = size / 2;
  paths.width = paths.height = width;
  const mask = paths.getContext('2d', { willReadFrequently: true })!;
  mask.scale(.5, .5);
  mask.lineCap = mask.lineJoin = 'round';
  mask.lineWidth = ctx.lineWidth;
  mask.strokeStyle='#ff0000';
  mask.stroke(path);
  const trailMask = new CanvasTexture(paths);
  const pixels = mask.getImageData(0, 0, width, width).data;
  // Preserve the exact CPU stroke above. On the GPU red carries the
  // trail, leaving green and blue for the two tones of mushroom light.
  mask.globalCompositeOperation = 'destination-over';
  mask.fillStyle = '#000';
  mask.fillRect(0,0,size,size);
  const inPath = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return false;
    const alpha = pixels[4 * (Math.floor(y / 2) * width + Math.floor(x / 2)) + 3];
    return alpha === 255 || (alpha > 0 && ctx.isPointInStroke(path, x, y));
  };
  for (let i = 0; i < 29000; i++) {
    const x = random() * size;
    const y = random() * size;
    const onPath = inPath(x, y);
    ctx.fillStyle = onPath ? (i % 3 === 0 ? '#ede1ae' : '#82785f') : (i % 3 === 0 ? moss : gold);
    ctx.globalAlpha = 0.24 + random() * 0.33;
    ctx.beginPath();
    ctx.ellipse(x, y, 0.8 + random() * (onPath ? 2.3 : 4.3), 0.4 + random() * 0.6, -0.6 + random() * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }

  if (id === 'hub') {
    // Fallen petals gather beneath the crown and trail away on the wind.
    for (let i = 0; i < 2400; i++) {
      const angle = random() * Math.PI * 2, distance = random() ** 0.79 * 6;
      const [x, y] = project([Math.cos(angle) * distance * 1.18 + 0.45, Math.sin(angle) * distance]);
      ctx.globalAlpha = 0.32 + random() * 0.48;
      ctx.fillStyle = i % 3 === 0 ? '#f7c6bb' : '#d89e9e';
      ctx.beginPath(); ctx.ellipse(x, y, 0.61 + random() * 0.75, 0.4 + random() * 0.4, angle, 0, Math.PI * 2); ctx.fill();
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  const grain = paintGroundGrain();
  const cover = paintBankCover(id);
  // Bake contact shade into the same texture as the distant banks. It survives
  // when adaptive quality turns off the realtime shadow map.
  if (id === 'hub') {
    for (const [x,z,height] of groveWoodlandStands) {
      cover.shadeRoots(x,z,height*.34,height*.29,1);
      cover.shadeRoots(x+.78,z-.86,height*.59,height*.48,.51);
    }
    cover.shadeRoots(0,0,3.2,2.7,1);
    cover.shadeRoots(12.1,-13.8,3.5,3.2,1);
  }
  if (id === 'cloudmill_ridge') {
    // The mill's round foundation and the stone footings of the bothy.
    cover.shadeRoots(0.99, -2.98, 2.85, 2.55, 1);
    cover.shadeRoots(7.19, -4.09, 3.1, 2.3, 1);
  }
  if (id === 'cinder_meadow') cover.shadeRoots(-8.65,-6.95,3.3,2.3,1);
  texture.addEventListener('dispose', () => {
    grain.dispose(); trailMask.dispose(); cover.texture.dispose(); cover.shade.dispose();
  });
  let beds: GardenRestoration | undefined;
  const warmth = {value: 0};
  let wind = {value: 0};
  return {
    warmth,
    follow(clock: {value: number}, restoration?: GardenRestoration) { wind = clock; beds = restoration; },
    texture,
    shadeRoots: cover.shadeRoots,
    lightCaps(caps: InstancedMesh) {
      // Repaint only when the planting density changes. The mesh's live
      // instance buffer may have already been compacted by the camera.
      const roots = planting(caps), placement = new Matrix4();
      const capColor = new Color();
      mask.save();
      mask.globalCompositeOperation = 'source-over';
      mask.fillStyle = '#000';
      mask.fillRect(0,0,size,size);
      mask.stroke(path);
      mask.globalCompositeOperation = 'lighter';
      for (let i=0; i<caps.count; i++) {
        roots.getMatrixAt(i,placement);
        const m = placement.elements;
        const [x,y] = project([m[12],m[14]]);
        const r = (.29 + placement.getMaxScaleOnAxis()*.46)*size/coverage;
        const glow = mask.createRadialGradient(x,y,0,x,y,r);
        const lilac = roots.getColorAt(i,capColor).r > .6;
        glow.addColorStop(0,lilac ? '#0000ffa7' : '#00ff00ba');
        glow.addColorStop(.4,lilac ? '#0000ff5a' : '#00ff005c');
        glow.addColorStop(1,'#00000000');
        mask.fillStyle=glow;
        mask.fillRect(x-r,y-r,2*r,2*r);
      }
      // Spend the unused alpha channel on contact directly under the
      // stipe, slightly offset from the glowing bell. Keep RGB intact.
      mask.globalCompositeOperation = 'destination-out';
      for (let i=0; i<caps.count; i++) {
        roots.getMatrixAt(i,placement);
        const m = placement.elements;
        const [x,y] = project([m[12]-.042*m[0],m[14]-.042*m[2]]);
        const r = Math.max(2.8, .205*placement.getMaxScaleOnAxis()*size/coverage);
        const foot = mask.createRadialGradient(x,y,0,x,y,r);
        foot.addColorStop(0,'#000000e6');
        foot.addColorStop(.42,'#00000099');
        foot.addColorStop(1,'#00000000');
        mask.fillStyle=foot;
        mask.fillRect(x-r,y-r,2*r,2*r);
      }
      mask.restore();
      trailMask.needsUpdate = true;
    },
    routes: trails[id],
    nearPath(x: number, z: number) {
      return inPath(...project([x, z]));
    },
    apply(material: MeshStandardMaterial, distant: boolean) {
      material.userData.finish = 'floor';
      material.vertexColors = true;
      material.onBeforeCompile = (shader) => {
        shader.uniforms.warmth = warmth;
        shader.uniforms.wind = wind;
        shader.uniforms.tide = season(wind).tide;
        if (beds) {
          shader.uniforms.sites = { value: beds.centers };
          shader.uniforms.fronts = { value: beds.fronts };
          shader.fragmentShader = 'uniform vec2 sites[3]; uniform vec3 fronts[3];\n' + shader.fragmentShader;
        }
        shader.uniforms.trailMask = {value:trailMask};
        shader.uniforms.bankCover = {value:cover.texture};
        shader.uniforms.bankShade = {value:cover.shade};
        shader.uniforms.valleyPaint = { value: texture };
        shader.uniforms.valleyOrigin = { value: center };
        shader.vertexShader = 'varying vec2 vMeadowUv; varying float vBank, vEdge; attribute float bankBlend, edgeDistance;\nuniform vec2 valleyOrigin;\n' + shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `
          #include <project_vertex>
          vBank = bankBlend; vEdge = edgeDistance;
          vMeadowUv = ((modelMatrix * vec4(transformed, 1.0)).xz - valleyOrigin) / ${coverage.toFixed(1)} + 0.5;
        `);
        shader.fragmentShader = 'uniform float warmth, wind, tide; varying vec2 vMeadowUv; varying float vBank, vEdge;\nuniform sampler2D valleyPaint, bankCover, bankShade, trailMask;\n' + shader.fragmentShader;
        shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
          #include <color_fragment>
          vec3 meadow = texture2D(valleyPaint, vMeadowUv).rgb;
          vec2 land = (vMeadowUv - 0.5) * ${coverage.toFixed(1)};
          float wash = texture2D(bankCover, land / 19.0).r;
          float scatter = texture2D(bankCover, land / 3.7 + wash * 0.34).r;
          // Sample the same swept path that keeps planting off the trail.
          // The crumbled shoulder is intentionally softer than its center.
          vec2 crumble = (vec2(wash,scatter)-.54)*.019;
          float path = texture2D(trailMask,vMeadowUv+crumble,1.6).r;
          float sweep = sin(land.x*0.27+land.y*0.11+1.8*sin(land.y*0.14)+wash*1.36);
          vec3 cover = vColor.rgb * (0.48 + 0.47*wash + 0.43*scatter + 0.07*sweep);
          ${id === 'cinder_meadow' ? `float fallow=smoothstep(-0.57,0.3,sweep+wash*0.5);
            cover=mix(cover*vec3(.87,1.02,.83),cover*vec3(1.19,1.07,.91),fallow);` : ''}
          ${id === 'mosslight_hollow' ? `cover*=mix(vec3(.83,.91,.88),vec3(1.11,1.09,.94),smoothstep(.37,.72,wash+0.08*sweep));` : ''}
          // Break up the flat meadow with warm gaps in cool canopy shade, using existing samples.
          // The same painted mask at two scales projects soft leaf shadows, even
          // when shadow maps are off. Wind only rocks the edge of each opening.
          vec2 shadeUV = land*vec2(.158,.191) + vec2(.11*wash,.021*sin(wind*.63+land.x*.38));
          float shade = texture2D(bankCover,shadeUV).r;
          float dapple = smoothstep(.47,.73, wash*.29 + scatter*.21 + shade*.50 + .14*sweep);
          float gap = smoothstep(.62,.74, shade*.78 + scatter*.22);
          meadow *= mix(vec3(.73,.83,.97),vec3(1.48,1.29,1.05),dapple);
          float roots = texture2D(bankShade,land/180.0+0.5).r;
          diffuseColor.rgb = mix(meadow * (0.89 + diffuse * 0.75), cover, vBank) * (0.50+0.50*roots);
          diffuseColor.rgb *= mix(vec3(.89,.94,.915),vec3(1.08,1.025,.94),path);
          diffuseColor.rgb *= 1.-.165*path*(1.-path)*4.;
          float spring = warmth;
          float glint = .0;
          ${beds ? `
          // The roots draw the same moving boundary as the live flower beds.
          // Crossfade the nearest patches so there is no line between them.
          float coverWeight = .0, revived = .0;
          for (int site = 0; site < 3; site++) {
            vec3 front = fronts[site];
            float lag = distance(land,front.xy)/1.95;
            float since = front.z - lag - .32*scatter;
            float glow = 1.-smoothstep(.09,.72,abs(since-.36));
            float d = distance(land,sites[site]);
            float weight = 1./(1.+d*d);
            coverWeight += weight;
            revived += weight * smoothstep(.0,1.35,since);
            glint = max(glint, glow*(1.-smoothstep(7.,18.,d)));
          }
          spring = .44*warmth+.56*revived/coverWeight;` : `
          spring = .34+.66*warmth;`}
          float grey = dot(diffuseColor.rgb, vec3(.26,.64,.1));
          vec3 resting = mix(vec3(.71,.80,.99)*grey,diffuseColor.rgb,.51);
          diffuseColor.rgb = mix(resting,diffuseColor.rgb,spring);
          diffuseColor.rgb *= 1. + gap * vec3(.31,.23,.099);
          vec3 returnedLight = vec3(${seedLight[id]})*glint*(.21+scatter)*(.64+dapple);
          diffuseColor.rgb += returnedLight*.28;
          float haze = smoothstep(10.,55.,length(vViewPosition));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(${ {'hub':'.42,.34,.45','sunken_garden':'.22,.51,.47','cinder_meadow':'.56,.34,.22','mosslight_hollow':'.15,.31,.45','cloudmill_ridge':'.41,.46,.63'}[id] }),haze*.22);
          ${id==='cinder_meadow'?`
          float advance = tide-(land.x+20.)*.016-.045*sin(land.y*.68)-scatter*.046;
          float leaf = smoothstep(.0,.105,advance)*step(.001,tide);
          vec3 velvet = mix(vec3(.059,.175,.042),vec3(.214,.323,.069),smoothstep(-.75,1.1,sweep));
          velvet *= (.38 + wash*.5 + scatter*.51) * (.67+.61*dapple) * (.36+.64*roots);
          diffuseColor.rgb=mix(diffuseColor.rgb,velvet,leaf*(.76+.2*gap)*(1.-.938*path));
          diffuseColor.rgb+=vec3(.61,.85,.14)*leaf*(1.-leaf);`:''}
          ${id==='cloudmill_ridge'?`
          float rush = tide-(land.x+20.)*.018-.04*sin(land.y*.53);
          diffuseColor.rgb+=vec3(.28,.23,.083)*(1.-smoothstep(.01,.099,abs(rush)))*step(.001,tide)*(1.-step(.999,tide));`:''}
        `);
        shader.uniforms.meadowGrain = { value: grain };
        shader.fragmentShader = 'uniform sampler2D meadowGrain;\n' + shader.fragmentShader.replace(
            '#include <roughnessmap_fragment>', `
            float straw = texture2D(meadowGrain,vMeadowUv*24.).r;
            diffuseColor.rgb *= .64+.72*straw;
            #include <roughnessmap_fragment>
            // Finer grains on the walked trail are burnished, while grass
            // and the raised shoulder break up its broad reflection.
            float tread = path*(1.-vBank)*(.89+.21*(wash-.5)+.16*(scatter-.5));
            roughnessFactor = clamp(roughnessFactor-.23*tread+.32*(.5-straw),.59,1.);
            `);
        if (beds) shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
          outgoingLight += returnedLight * (.24+.21*gap);
          ${id === 'mosslight_hollow' ? `
          vec3 choir = texture2D(trailMask,vMeadowUv).gba;
          float fromPool = length(land);
          float awake = smoothstep(.015,.175,tide-.032*fromPool);
          float pulse = .73+.24*cos(wind*1.45-fromPool+.16);
          vec3 glow = choir.x*vec3(.018,.35,.305) + choir.y*vec3(.235,.081,.31);
          outgoingLight += glow * awake * pulse * (.64+scatter);
          outgoingLight *= 1.-.82*(1.-choir.z)*awake;
          ` : ''}
          #include <opaque_fragment>`);
        if (distant) {
          shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
            diffuseColor.a *= 1.0 - smoothstep(20.0, 63.0, vEdge);
            #include <opaque_fragment>`);
        }
      };
      material.customProgramCacheKey = () => id + (distant ? '-horizon' : '-floor');
    },
  };
}
