import { waterSteps } from './WaterSteps';
import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Mesh,
  MeshLambertMaterial,
  MeshStandardMaterial,
  MathUtils,
  Object3D,
} from 'three';
import { gardenGeometry } from './BotanicalGeometry';
import { beddedStone, limestoneSurface } from './Limestone';
import { gardenRandom } from './ValleySky';
import { riverFern } from './RiverFerns';

const bridgeX = -5.208;
const bridgeZ = 5.208;
const source = -4.42;
const outlet = 17.6;

// Coordinates follow the water downhill from a little scree spring under the footbridge.
function transect(z: number) {
  const x = 2.13 + z * 0.32 + Math.sin(z * 0.76) * 0.38 + Math.sin(z * 0.34) * 0.75
    + 5.9 * MathUtils.smoothstep(z, 1.4, 10.6);
  const taper = Math.min(1, Math.sqrt(Math.max(0, z - source)), Math.sqrt(Math.max(0, outlet - z)));
  const width = (0.76 + 0.19 * Math.cos(z * 0.87) + 0.14 * Math.sin(z * 1.9)) * taper;
  return { x, width };
}

export const brookFootprints = [source, outlet].flatMap((z, i) => {
  const spread = i ? 1.25 : 0.78, x = bridgeX + transect(z).x;
  return [-1, 1].map(side => ({ x: x + side * .54 * spread, z: bridgeZ + z, radius: .49 * spread }));
});

export function inRidgeBrook(x: number, z: number): boolean {
  const depth = z - bridgeZ;
  if (depth <= source || depth >= outlet) return false;
  const stream = transect(depth);
  return Math.abs(x - bridgeX - stream.x) < stream.width;
}

// A rounded, irregular crown and a dark line at the water. The lower ring
// passes through the brook, even on a stone tipped by the current.
function riverPebble() {
  const surface = gardenGeometry();
  const top = surface.vertex(-.12, .76, .074, '#fff6e3');
  let previous: number[] = [];
  for (const [y, radius, pigment] of [
    [-.73, .81, '#365955'], [-.07, 1, '#597574'], [.12, .984, '#95a69b'], [.51, .73, '#d3d1c2'],
  ] as const) {
    const row = Array.from({length: 9}, (_, i) => {
      const a = i * Math.PI * 2/9;
      const r = radius * (.97 + .08*Math.cos(a*3.1) + .055*Math.sin(a*5.1));
      return surface.vertex(r*Math.cos(a), y+.06*Math.sin(2*a), r*Math.sin(a), pigment);
    });
    if (previous.length) for (let i=0; i<row.length; i++) {
      const j=(i+1)%row.length;
      surface.tri(previous[i],row[i],previous[j]);
      surface.tri(previous[j],row[i],row[j]);
    }
    previous = row;
  }
  previous.forEach((v,i)=>surface.tri(v,top,previous[(i+1)%previous.length]));
  return surface.finish();
}

export function ridgeBrook(time: { value: number }) {
  const group = new Group();
  group.name = 'Alpine snowmelt';
  const positions: number[] = [],
    colors: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const columns = [-1, -0.86, -0.55, 0, 0.55, 0.86, 1];
  const waterColors = ['#94a681', '#789f8f', '#58969b', '#387e91', '#5e9da6', '#99a994', '#9eaa8c'];
  const tint = new Color(),
    random = gardenRandom(1441);
  const segments = 104;
  let previousRow: number[] = [];
  for (let row = 0; row <= segments; row++) {
    const z = source + ((outlet - source) * row) / segments;
    const { x, width } = transect(z);
    // The channel closes to a single point at each end. A fan keeps the
    // normals finite where a rectangular strip would collapse to zero.
    const endpoint = row === 0 || row === segments;
    const strip: number[] = [];
    columns.forEach((across, col) => {
      const brightness = 0.97 + random() * 0.06;
      if (endpoint && across) return;
      positions.push(x + width * across, 0.024, z);
      tint.set(waterColors[col]).multiplyScalar(brightness);
      colors.push(tint.r, tint.g, tint.b);
      uv.push(across * 0.5 + 0.5, z);
      strip.push(positions.length / 3 - 1);
    });
    for (let i=1; row && i<columns.length; i++) {
      const a = previousRow[i-1] ?? previousRow[0], b = previousRow[i] ?? previousRow[0];
      const c = strip[i-1] ?? strip[0], d = strip[i] ?? strip[0];
      if (a !== b) indices.push(a,c,b);
      if (c !== d) indices.push(b,c,d);
    }
    previousRow = strip;
  }
  const surface = new BufferGeometry();
  surface.setAttribute('position', new Float32BufferAttribute(positions, 3));
  surface.setAttribute('color', new Float32BufferAttribute(colors, 3));
  surface.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  surface.setIndex(indices);
  surface.computeVertexNormals();
  const water = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.33,
    transparent: true,
    depthWrite: false,
  });
  water.userData.finish = 'brook';
  water.onBeforeCompile = (shader) => {
    shader.uniforms.snowmeltTime = time;
    shader.vertexShader =
      'varying vec2 vFlow;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n vFlow = uv;',
      );
    shader.fragmentShader =
      'varying vec2 vFlow;\nuniform float snowmeltTime;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
        #include <color_fragment>
        float x = vFlow.x, z = vFlow.y;
        float billow = sin(x*11.7+z*2.1-snowmeltTime*.74);
        float current = sin(z*23.0 - snowmeltTime*4.1 + billow*2.27);
        float gleam = smoothstep(.79,1.,current) * smoothstep(.36,.94,sin(x*18.-z*4. + sin(z*8.)));
        float bank = min(x,1.0-x);
        float detail = 1.-smoothstep(.028,.13,length(fwidth(vFlow)));
        float eddy = sin(z*7.1 - snowmeltTime*1.91 + current*.34);
        float foam = 1.-smoothstep(.003,.036,abs(bank-.151-eddy*.037));
        #ifndef HG_WATER
        diffuseColor.rgb = shallows(diffuseColor.rgb,vStepWorld,vec2(.46,1.),snowmeltTime,bank*2.);
        #endif
        diffuseColor.rgb *= .91+.063*billow+.072*eddy;
        diffuseColor.a = smoothstep(0.0,0.08,bank) * (0.75 + 0.23*smoothstep(0.03,0.22,bank));`,
      ).replace('#include <opaque_fragment>',`
        #include <opaque_fragment>
        // The wooden deck cuts a cool band across the current. Foam catches
        // at low bars of shingle and bends away again in broken crescents.
        float bridge = smoothstep(.38,.82,abs(z));
        float shallows = smoothstep(.07,.29,bank);
        float side = pow(1.-saturate(abs(dot(normal,normalize(vViewPosition)))),2.);
        vec3 sky=vec3(.49,.77,.94)*(.54+.46*waterAwake);
        #ifndef HG_WATER
        gl_FragColor.rgb = mix(gl_FragColor.rgb,sky,.29*side);
        #endif
        gl_FragColor.rgb *= (.63+.37*bridge)*(.59+.41*shallows);
        float riffle = foam*max(.0,.26+.23*current+.18*billow) + .49*gleam;
        gl_FragColor.rgb += vec3(.33,.56,.53)*detail*riffle*(.69+.31*bridge);
      `);
  };
  waterSteps(water);
  const waterMesh = new Mesh(surface, water);
  waterMesh.receiveShadow = true;
  waterMesh.userData.reflectionPlane = true;
  group.add(waterMesh);
  // The spring, bridge and two bends share one stream voice along the visible channel.
  for (const depth of [source + 0.5, 0, 6.8, 11, outlet - 0.5]) {
    const riffle = new Object3D();
    riffle.position.set(transect(depth).x, 0.04, depth);
    riffle.userData.soundSite = 'water';
    group.add(riffle);
  }

  // The stream emerges through a fissure in the uphill ledge and drains into a limestone sink.
  const rock = gardenGeometry(), rim = gardenGeometry(), herbs = gardenGeometry();
  for (const [depth, height, spread] of [[source, 0.62, 0.78], [outlet, 1.05, 1.25]]) {
    const middle = transect(depth).x;
    for (const side of [-1, 1]) {
      beddedStone(rock, middle + side * 0.54 * spread, depth, .56 * spread, .83 * spread, height,
        side * .34, side > 0 ? '#9ca39a' : '#a5a79a', random);
      beddedStone(rock, middle + side * .81 * spread, depth + (depth === source ? -.41 : .51) * spread,
        .62 * spread, .63 * spread, height * .72, side * .62, '#aaa899', random);
    }
    beddedStone(rock, middle, depth + (depth === source ? -.47 : .66) * spread, .81 * spread, .59 * spread, height * .86,
      -.07, '#999c99', random);
  }
  for (const side of [-1, 1]) {
    let last: number[] = [];
    for (let i = 0; i <= segments; i++) {
      const z = source + (outlet - source) * i / segments, { x, width } = transect(z);
      const drift = .5 + .5 * Math.sin(z * 1.1 + side * .8);
      const cut = .059*Math.cos(z*5.7+side*1.46)+.046*Math.sin(z*9.6);
      const profile: [number, number, string][] = [
        [.68+cut, .009, '#51766f'], [.91+cut, .046, '#829383'],
        [1.07+cut, .057 + drift*.034+cut*.146, '#999b7d'], [1.24+cut, .003, '#74825e'],
      ];
      const row = profile.map(([across, y, c]) =>
        rim.vertex(x + side * across * width, y, z, c));
      if (Math.abs(z) > 1.27 && width>.42 && (i+(side>0?3:1))%7===0) {
        const offset = x + side*width*(1.09+cut);
        riverFern(herbs,offset,.043,z,.23+drift*.22,z,true);
        riverFern(herbs,offset+side*.074,.012,z+.127,.15+drift*.16,z+.43,true);
      }
      for (let j = 1; i && j < row.length; j++) {
        const a = last[j - 1], b = last[j], c = row[j - 1], d = row[j];
        if (side > 0) { rim.tri(a, c, b); rim.tri(b, c, d) } else { rim.tri(a, b, c); rim.tri(b, d, c) }
      }
      last = row;
    }
  }
  const spring = limestoneSurface(rock, 'Alpine spring and swallow hole');
  spring.userData.reflectInPond = true;
  group.add(spring, limestoneSurface(rim, 'Worn snowmelt banks'));
  const ferns = new Mesh(herbs.finish(), new MeshLambertMaterial({side: DoubleSide,vertexColors:true}));
  ferns.name = 'Snowmelt ferns';
  ferns.receiveShadow = true;
  ferns.userData.reflectInPond = true;
  group.add(ferns);
  // Small gravel bars break up the banks and show the depth of the clear water.
  const pebbles = new InstancedMesh(
    riverPebble(),
    new MeshStandardMaterial({ vertexColors: true, roughness: .68 }),
    216,
  );
  const stone = new Object3D();
  const slate = ['#819093', '#b7afa2', '#798383', '#c0b5a6'];
  pebbles.material.userData.finish = 'stone';
  const bars = Array.from({length: 36}, (_,i) => ({
    side:i%2 ? 1 : -1, z:source + .43 + (outlet-source-.86)*(i+.5*random())/36,
  }));
  for (let i = 0; i < pebbles.count; i++) {
    const bar = bars[i%bars.length];
    const z = bar.z + (random()-.5)*.82;
    const { x, width } = transect(z);
    const across = .49 + random() * .61;
    const size = .039 + random() ** 1.62 * .137;
    stone.position.set(x + width * bar.side * across, .026 + .031*MathUtils.smoothstep(across,.75,1.11), z);
    stone.rotation.set(random() * .19, random()*6, random() * .16);
    stone.scale.set(size * 1.35, size * .58, size);
    stone.updateMatrix();
    pebbles.setMatrixAt(i, stone.matrix);
    pebbles.setColorAt(i, tint.set(slate[i % slate.length]));
  }
  pebbles.receiveShadow = true;
  group.add(pebbles);
  return group;
}
