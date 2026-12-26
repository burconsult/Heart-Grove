import { Color, DataTexture, DoubleSide, Float32BufferAttribute, InstancedMesh, LinearFilter, LinearMipmapLinearFilter,
  MeshLambertMaterial, Object3D } from 'three';
import { gardenGeometry } from './BotanicalGeometry';
import { relief } from './FinishTools';
import { leafLight } from './LeafLight';
import { lotusSites, padWidth, waterline } from './LotusPools';
import { season } from './Season';
import { aqueductPiers } from './SunkenWaterworks';

type Botany = ReturnType<typeof gardenGeometry>;
const tau = 2 * Math.PI;
const base = .043;

// The curled rim falls back through the surface. A wedge-shaped notch
// runs right to the stalk, exposing the dark, wet underside of the lip.
function leaf(g: Botany) {
  const center = g.vertex(0, .003, 0, '#355745');
  let last: number[] = [];
  const spokes = 28;
  for (let i = 0; i <= spokes; i++) {
    const a = .125 + i / spokes * (tau - .25);
    const r = padWidth * (.95 + .033 * Math.sin(3 * a) + .018 * Math.cos(8 * a));
    const dx = r * Math.cos(a), dz = r * Math.sin(a) * .93;
    const y = .014 + .008 * Math.sin(a * 3 + 1) + .004 * Math.cos(a * 8);
    const row = [
      center,
      g.vertex(dx * .67, y * .52, dz * .67, i % 3 ? '#548366' : '#74a074'),
      g.vertex(dx, y + .006, dz, i % 4 ? '#90a868' : '#aab377'),
      g.vertex(dx * .974, -.006, dz * .974, '#1f544a'),
    ];
    for (let j = 1; i && j < row.length; j++) {
      if (j > 1) g.tri(last[j - 1], row[j - 1], last[j]);
      g.tri(last[j], row[j - 1], row[j]);
    }
    last = row;
  }
}

// Coordinates follow the petal through both morph targets. Pads and
// stamens use negative tags to keep their finish independent of pigment.
function closeMesh(g: Botany, petals: number[] = []) {
  const geometry = g.finish();
  const veins = new Float32Array(g.vertexCount * 2).fill(-1);
  veins.set(petals, veins.length - petals.length);
  geometry.setAttribute('lilyUV', new Float32BufferAttribute(veins, 2));
  return geometry;
}

export function floatingPad() {
  const g = gardenGeometry();
  leaf(g);
  return closeMesh(g);
}

function pollen(g: Botany, folded: boolean) {
  const stem = g.vertex(0, -.009, 0, '#40734b');
  const center = g.vertex(0, .132, 0, '#ffdd49');
  const point = (a: number, r: number, y: number, color: string) =>
    g.vertex(r * Math.cos(a), y, r * Math.sin(a), color);
  for (let i = 0; i < 13; i++) {
    const a = tau * i / 13, b = tau * (i + 1) / 13;
    const l = point(a, .039, base, '#ae6024'), r = point(b, .039, base, '#ae6024');
    g.tri(stem, l, r);
    g.tri(center, r, l);
    // Small saffron anthers catch light above the darker central cone.
    const spread = folded ? .018 : .061 + .009 * Math.cos(7 * a);
    const h = .163 + .014 * Math.sin(4 * a);
    const outer = point(a+.23, spread+.01, h-.008, '#ffb222');
    const top = point(a+.23, spread, h+.007, '#fff494');
    const left = point(a+.04, spread, h-.009, '#ffe351');
    const right = point(a+.42, spread, h-.009, '#ffcd2b');
    g.tri(l, outer, left); g.tri(r, right, outer);
    g.tri(l, r, outer);
    g.tri(left, outer, top); g.tri(outer, right, top);
    g.tri(left, top, center); g.tri(top, right, center);
  }
}

// A cupped cross-section and a turned tip in two staggered whorls.
// Keep both targets indexed identically, including the tiny rolled edges.
export function lilyHead(folded = false, withLeaf = false) {
  const g = gardenGeometry(), uv: number[] = [];
  if (withLeaf) leaf(g);
  pollen(g, folded);
  for (const [ring, count] of [9, 7].entries()) {
    for (let i = 0; i < count; i++) {
      const a = tau * i / count + .32 * ring + .034*Math.cos(3.2*i);
      const reach = .253 - .085 * ring + .012*Math.cos(5.1*i);
      const height = .102 + .077 * ring + .021 * Math.sin(i * 9.7);
      const dx = Math.cos(a), dz = Math.sin(a), bend = .013 * Math.sin(4.1*i + .3);
      const p = (t: number, w: number, width: number, lift: number, pigment: string) => {
        const r = folded ? .072 * Math.sin(2.91*t) + .014 : reach*t;
        const offset = (width * w + bend*t*t) * (folded ? .465 : 1 - .22*ring);
        const y = base + (folded ? t * (.267 - .07 * ring) : lift * height);
        uv.push(t, w);
        return g.vertex(dx*r - dz*offset, y, dz*r + dx*offset, pigment);
      };
      const root = p(.038, 0, 0, 0, '#b95247');
      let last: number[] = [];
      for (const [t, width, lift, rim, core, edge] of [
        [.32, .066, .128, .195, '#ffb168', '#ec7f78'],
        [.59, .083, .308, .252, '#fff0c8', ring ? '#ffdcca' : '#ffa5ae'],
        [.806,.064, .621, .189, '#fff8dc', ring ? '#ffefdc' : '#ffb0c2'],
        [.93, .035, .887, .077, '#fff2e1', ring ? '#fff7ed' : '#ff99b7'],
      ] as const) {
        const row = [-1, -.52, 0, .52, 1].map(w =>
          p(t - .05*w*w, w, width, lift + rim*w*w + .027*w, Math.abs(w) === 1 ? edge : core));
        for (let j = 1; j < row.length; j++) {
          if (last.length) {
            g.tri(last[j-1], last[j], row[j-1]);
            g.tri(last[j], row[j], row[j-1]);
          } else g.tri(root, row[j], row[j-1]);
        }
        last = row;
      }
      const tip = p(1, 0, 0, 1, ring ? '#fff9eb' : '#ff87a7');
      for (let j = 1; j < last.length; j++) g.tri(last[j-1], last[j], tip);
    }
  }
  return closeMesh(g, uv);
}

export function lilyMaterial(clock: {value: number}, late = false) {
  const material = new MeshLambertMaterial({ side: DoubleSide, vertexColors: true });
  material.customProgramCacheKey = () => late ? 'late-lilies' : 'lotus-bed';
  material.onBeforeCompile = shader => {
    shader.uniforms.lilyClock = clock;
    shader.uniforms.surge = season(clock).tide;
    shader.vertexShader = 'attribute vec2 lilyUV; varying vec2 veinUV; varying vec4 lily; uniform float lilyClock, surge;\n' +
      shader.vertexShader.replace('#include <project_vertex>', `
        vec2 root = instanceMatrix[3].xz;
        float seed = fract(dot(root, vec2(2.81, 1.93)));
        float breath = .005 * sin(lilyClock * 1.83 + .81 * root.x + root.y);
        float petal = step(.039, position.y);
        float dye = step(0., lilyUV.x);
        float pulse = 0.;
        ${late ? `
          float age = surge - (root.x + 18.) * .021 - .059*seed;
          float pad = smoothstep(.0, .074, age);
          float head = smoothstep(.036, .148, age);
          pulse = 4. * head * (1.-head);
          breath *= pad;
          transformed.xz *= pad * mix(1., .18 + .82*head, petal);
          transformed.y *= pad * (1. + petal*.32*pulse);
        ` : ''}
        vColor.rgb = color * mix(vec3(.76 + .28*seed), instanceColor, dye);
        transformed.y += breath * dot(position.xz,vec2(1.1,.7));
        transformed.xz += vec2(1.4, .74) * breath * position.y * 4.;
        lily = vec4(position.xz, pulse, petal);
        veinUV = lilyUV;
        #include <project_vertex>
      `);
    shader.fragmentShader = relief + 'varying vec2 veinUV; varying vec4 lily;\n' +
      shader.fragmentShader.replace('#include <normal_fragment_maps>', `
        #include <normal_fragment_maps>
        // The silk ribs spread with the opening bud. Fade subpixel threads
        // before their colour or highlights can sparkle in a distant bed.
        float silk = step(0.,veinUV.x);
        float blade = 1. - lily.w;
        float t = max(0.,veinUV.x);
        float roll = veinUV.y*(.82+.22*t);
        float rib = 19.*roll + .6*sin(6.*t + roll);
        float thread = (1.-smoothstep(.07,.23,fwidth(roll))) * silk;
        normal = hgRelief(normal,-vViewPosition,veinUV,
          vec2(-.036*roll,.096*sin(rib)+.127*roll)*thread);
        float flute = .5+.5*cos(rib);
        diffuseColor.rgb *= 1.-silk*(.36*(1.-smoothstep(.09,.71,t))+.097*flute*thread);
      `).replace('#include <opaque_fragment>', `
        float r = length(lily.xy);
        float fine = 1. - smoothstep(.01, .049, length(fwidth(lily.xy)));
        float spoke = 6.*atan(lily.y,lily.x+.00001) + .84*sin(7.*r);
        float vein = abs(sin(spoke));
        float width = min(.97, .15+.45*fwidth(vein));
        float stem = (1.-smoothstep(.02,width,vein))*(.15/width);
        float branches = 1.-smoothstep(.04,.46,abs(sin(81.*r - 2.4*vein)));
        vec3 view = normalize(vViewPosition);
        float edge = pow(1. - saturate(abs(dot(normal,view))), 2.);
        outgoingLight += vec3(.10,.108,.048)*(stem+.19*branches)
          * smoothstep(.026,.12,r)*fine*blade;
        vec2 bead = (lily.xy-vec2(.141,.19)) * vec2(1.,1.2);
        float wet = (1.-smoothstep(.009,.023,length(bead)))*blade*fine;
        outgoingLight += wet * (vec3(.029,.123,.118) +
          vec3(.55,.72,.63)*(1.-smoothstep(.0,.011,length(bead+vec2(.003,.004)))));
        outgoingLight += vec3(.019,.065,.052)*blade*(.44+edge);
        outgoingLight += lily.w * (diffuseColor.rgb * (.22+.23*edge) +
          vec3(.082,.024,.013) + vec3(.69,.43,.14)*lily.z);
        ${leafLight('blade*.43+silk*(.24+.65*t*t)', 'silk')}
        #if NUM_DIR_LIGHTS > 0 && defined(RE_Direct)
          // The wet cuticle has a tighter sun reflection than the petals.
          float sun = saturate(dot(normal,normalize(directLight.direction+view)));
          float spec = .073*pow(sun,88.)*blade + .039*pow(sun,25.)*silk;
          outgoingLight += directLight.color * spec * (.38 + .62*fine);
        #endif
        #include <opaque_fragment>
      `);
  };
  return material;
}

const rosettes = new WeakMap<object, InstancedMesh>();

// One small, scene-owned field under the pads. R marks the permanent beds,
// GB hold the late flowers and their draw order so switching quality can't
// leave a shadow where a flower vanished. A seats the stone piers.
export function poolContacts(clock: { value: number }) {
  const n = 512, pixels = new Uint8Array(n*n*4);
  function stamp(x: number, z: number, radius: number, channel: number, order = 0) {
    const u = (x+20)*n/36-.5, v = (z+17)*n/28-.5;
    for (let j = Math.max(0, Math.floor(v-radius*n/28)); j <= Math.min(n-1, v+radius*n/28); j++) {
      for (let i = Math.max(0, Math.floor(u-radius*n/36)); i <= Math.min(n-1, u+radius*n/36); i++) {
        const d = Math.hypot((u-i)*36/n,(v-j)*28/n) / radius;
        const a = Math.round(255*Math.max(0, 1-d*d));
        const k = 4*(i+n*j)+channel;
        if (a <= pixels[k]) continue;
        pixels[k] = a;
        if (channel === 1) pixels[k+1] = Math.round(a*order);
      }
    }
  }
  const {initial, final} = lotusSites();
  for (const p of initial) stamp(p.x, p.z, p.size*.45, 0);
  for (const [i, p] of final.entries()) stamp(p.x, p.z, p.size*.45, 1, (i+.5)/final.length);
  for (const p of aqueductPiers) stamp(p.x, p.z, .94, 3);
  const map = new DataTexture(pixels, n, n);
  map.generateMipmaps = true;
  map.magFilter = LinearFilter;
  map.minFilter = LinearMipmapLinearFilter;
  map.needsUpdate = true;
  return {
    map,
    density: { get value() { return (rosettes.get(clock)?.count ?? 0) / final.length; } },
  };
}

export function cascadingLilies(clock: { value: number }) {
  const sites = lotusSites().final;
  const flowers = new InstancedMesh(lilyHead(false, true), lilyMaterial(clock, true), sites.length);
  flowers.name = 'Cascading waterlilies';
  flowers.receiveShadow = true;
  const palette = ['#ff81a5', '#ffc4c2', '#fff4de', '#ff9bb6', '#ffc6e4'];
  const pose = new Object3D(), tint = new Color();
  for (const [i, site] of sites.entries()) {
    pose.position.set(site.x, waterline, site.z);
    pose.rotation.y = site.turn;
    pose.scale.setScalar(site.size);
    pose.updateMatrix();
    flowers.setMatrixAt(i, pose.matrix);
    flowers.setColorAt(i, tint.set(palette[i % palette.length]));
  }
  flowers.computeBoundingSphere();
  rosettes.set(clock, flowers);
  return flowers;
}
