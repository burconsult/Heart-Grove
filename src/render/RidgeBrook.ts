import { waterSteps } from './WaterSteps';
import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  MathUtils,
  Object3D,
  IcosahedronGeometry,
} from 'three';
import { gardenGeometry } from './BotanicalGeometry';
import { beddedStone, limestoneSurface } from './Limestone';
import { gardenRandom } from './ValleySky';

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

export function ridgeBrook(time: { value: number }) {
  const group = new Group();
  group.name = 'Alpine snowmelt';
  const positions: number[] = [],
    colors: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const columns = [-1, -0.86, -0.55, 0, 0.55, 0.86, 1];
  const waterColors = ['#a9aa88', '#a2b398', '#71aaa8', '#629ea7', '#8bb4b1', '#b1b896', '#aaa487'];
  const tint = new Color(),
    random = gardenRandom(1441);
  for (let row = 0; row <= 104; row++) {
    const z = source + ((outlet - source) * row) / 104;
    const { x, width } = transect(z);
    columns.forEach((across, col) => {
      positions.push(x + width * across, 0.024, z);
      tint.set(waterColors[col]).multiplyScalar(0.97 + random() * 0.06);
      colors.push(tint.r, tint.g, tint.b);
      uv.push(across * 0.5 + 0.5, z);
      if (row && col) {
        const n = row * columns.length + col,
          prev = n - columns.length;
        indices.push(prev - 1, n - 1, prev, prev, n - 1, n);
      }
    });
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
        float current = sin(z*26.0 - snowmeltTime*2.6 + sin(x*12.0+z*2.0)*1.9);
        float gleam = smoothstep(0.71,1.0,current) * smoothstep(0.28,0.9,sin(x*18.0-z*4.0 + sin(z*8.0)));
        diffuseColor.rgb += vec3(0.23,0.27,0.25) * gleam;
        float bank = min(x,1.0-x);
        float detail = 1.-smoothstep(.02,.13,fwidth(z));
        float eddy = sin(z*8. - snowmeltTime*1.55 + current*.32);
        float foam = 1.-smoothstep(.008,.041,abs(bank-.112-eddy*.021));
        diffuseColor.rgb += vec3(.36,.45,.39)*foam*detail*(.57+.4*current);
        diffuseColor.rgb *= mix(vec3(.92,1.02,1.06),vec3(1.08,1.06,.89),1.-smoothstep(.1,.35,bank));
        diffuseColor.a = smoothstep(0.0,0.08,bank) * (0.75 + 0.23*smoothstep(0.03,0.22,bank));`,
      );
  };
  waterSteps(water);
  const waterMesh = new Mesh(surface, water);
  waterMesh.receiveShadow = true;
  group.add(waterMesh);
  // The spring, bridge and two bends share one stream voice along the visible channel.
  for (const depth of [source + 0.5, 0, 6.8, 11, outlet - 0.5]) {
    const riffle = new Object3D();
    riffle.position.set(transect(depth).x, 0.04, depth);
    riffle.userData.soundSite = 'water';
    group.add(riffle);
  }

  // The stream emerges through a fissure in the uphill ledge and drains into a limestone sink.
  const rock = gardenGeometry(), rim = gardenGeometry();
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
    for (let i = 0; i <= 104; i++) {
      const z = source + (outlet - source) * i / 104, { x, width } = transect(z);
      const drift = .5 + .5 * Math.sin(z * 1.1 + side * .8);
      const profile: [number, number, string][] = [[.72, .014, '#8ca69e'], [.97, .045, '#adb9a2'], [1.11, .071 + drift * .037, '#afb39c'], [1.34, .003, '#9da78b']];
      const row = profile.map(([across, y, c]) =>
        rim.vertex(x + side * across * width, y, z, c));
      for (let j = 1; i && j < row.length; j++) {
        const a = last[j - 1], b = last[j], c = row[j - 1], d = row[j];
        if (side > 0) { rim.tri(a, c, b); rim.tri(b, c, d) } else { rim.tri(a, b, c); rim.tri(b, d, c) }
      }
      last = row;
    }
  }
  group.add(limestoneSurface(rock, 'Alpine spring and swallow hole'), limestoneSurface(rim, 'Worn snowmelt banks'));
  // Small gravel bars break up the banks and show the depth of the clear water.
  const pebbles = new InstancedMesh(
    new IcosahedronGeometry(1, 1),
    new MeshStandardMaterial({ flatShading: false, roughness: 0.91 }),
    178,
  );
  const stone = new Object3D();
  const slate = ['#92999a', '#b9b3a5', '#7c8989', '#c5bba8'];
  for (let i = 0; i < pebbles.count; i++) {
    const z = source + random() * (outlet - source);
    const { x, width } = transect(z);
    const across = (i % 2 ? -1 : 1) * (0.61 + random() * 0.46);
    const size = 0.047 + random() ** 2 * 0.14;
    stone.position.set(x + width * across, 0.021, z);
    stone.rotation.set(random() * 0.2, random() * 6, random() * 0.2);
    stone.scale.set(size * 1.55, size * 0.37, size);
    stone.updateMatrix();
    pebbles.setMatrixAt(i, stone.matrix);
    pebbles.setColorAt(i, tint.set(slate[i % slate.length]));
  }
  pebbles.receiveShadow = true;
  group.add(pebbles);
  return group;
}
