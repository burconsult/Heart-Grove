import {
  BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute, Group, InstancedBufferAttribute, InstancedMesh,
  MathUtils, Mesh, MeshBasicMaterial, Object3D, SRGBColorSpace, Vector3,
} from 'three';
import { blossomBreeze, blossomTime } from './HeartFlowers';
import { growHeartWood, heartwoodMaterial } from './HeartWood';
import { sculptDetail } from './SculptDetail';
import { treeSightline } from './TreeSightline';
import { gardenRandom } from './ValleySky';

const tau = Math.PI * 2;

/** One shared cutout. The five petals of a bloom are split at their tips
 * like the ones that will drift from the canopy in the final dance. */
function paintBlossomSpray() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const random = gardenRandom(8159);
  ctx.scale(2, 2);
  ctx.translate(128, 128); ctx.scale(.933, .933); ctx.translate(-128, -128);
  const colors = [
    ['#b5425e', '#e1838e', '#ffb4ab'],
    ['#d85476', '#ffb0af', '#ffdec7'],
    ['#f07489', '#ffcdc2', '#fff6de'],
    ['#ed8494', '#ffdbca', '#fffbe1'],
  ];
  const lobes = [[63, 129, 34], [115, 66, 33], [167, 84, 39], [192, 140, 33],
    [144, 177, 33], [83, 177, 27], [127, 126, 37]];
  const flowers: [number, number, number, number][] = [];
  for (const [x, y, radius] of lobes) {
    // A handful of narrow bronze leaves pick out the edges between buds.
    for (let i = 0; i < 9; i++) {
      const a = tau * i / 9 + random() * .3;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.scale(radius * (1.23 + random() * .38), radius);
      ctx.fillStyle = ['#954560', '#cd6762', '#cc995e', '#a75755'][Math.floor(random()*4)];
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(.55, -.45, 1, .077);
      ctx.quadraticCurveTo(.37, .26, 0, 0);
      ctx.fill();
      ctx.restore();
    }
    for (let j = 0; j < 6; j++) {
      const a = (j+random()*.6) * tau / 6, r = (.44 + random()*.62) * radius;
      flowers.push([x + Math.cos(a)*r, y + Math.sin(a)*r, 11 + random()*7, j % 3]);
    }
    flowers.push([x, y, 19 + random()*4, 2 + Math.floor(2*random())]);
  }
  for (const [x, y, r, shade] of flowers.sort((a,b) => a[3]-b[3])) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(r, r * (.64 + .36*random()));
    ctx.rotate(random()*tau);
    const [root, blush, rim] = colors[shade];
    const wash = ctx.createLinearGradient(0, 0, .96, 0);
    wash.addColorStop(0, root);
    wash.addColorStop(.53, blush);
    wash.addColorStop(1, rim);
    for (let j = 0; j < 5; j++) {
      ctx.rotate(tau/5);
      ctx.fillStyle = wash;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(.4, -.2, .94, -.71, 1, -.11);
      ctx.lineTo(.87, -.025);
      ctx.lineTo(1, .11);
      ctx.bezierCurveTo(.84, .65, .39, .22, 0, 0);
      ctx.fill();
      ctx.strokeStyle = rim;
      ctx.lineWidth = .035;
      ctx.beginPath();
      ctx.moveTo(.06, 0); ctx.quadraticCurveTo(.39, .11, .73, -.08);
      ctx.stroke();
    }
    ctx.fillStyle = '#b74152';
    ctx.beginPath(); ctx.arc(0, 0, .233, 0, tau); ctx.fill();
    ctx.fillStyle = '#ffe184';
    for (let j = 0; j < 6; j++) {
      ctx.rotate(tau/6);
      ctx.beginPath(); ctx.arc(.17, 0, .068, 0, tau); ctx.fill();
    }
    ctx.restore();
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function blossomSpray() {
  // Curve a spray over each tip. A warm, exposed ridge folds down into
  // cooler overhangs, so the clusters stay distinct from directly below.
  const g = new BufferGeometry();
  const pts = [0, .09, 0], uvs = [.5, .5], indices: number[] = [];
  const colors = [1,1,1];
  for (let i = 0; i < 9; i++) {
    const a = i*tau/9, x = Math.cos(a), z = Math.sin(a);
    pts.push(x, -.32+.118*Math.sin(4*a), z*.86);
    uvs.push(.5 + .5*x, .5 + .5*z);
    colors.push(.76 + .18*z, .74 + .19*z, .83 + .13*z);
    indices.push(0, 1+(i+1)%9, i+1);
  }
  g.setAttribute('position', new Float32BufferAttribute(pts,3));
  g.setAttribute('uv', new Float32BufferAttribute(uvs,2));
  g.setAttribute('color', new Float32BufferAttribute(colors,3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

// Interpolate on the actual fan triangle. A flower anchored in the empty
// volume above or below an overhang would appear detached from the side.
function flowerSocket(spray: BufferGeometry, i: number) {
  const vertices = spray.getAttribute('position');
  const count = vertices.count-1;
  const sector = i*2.39996*count/tau, corner = Math.floor(sector);
  const a = new Vector3().fromBufferAttribute(vertices, 1+corner%count);
  const b = new Vector3().fromBufferAttribute(vertices, 1+(corner+1)%count);
  const center = new Vector3().fromBufferAttribute(vertices, 0);
  return center.lerp(a.lerp(b, sector-corner), .4 + .29*Math.sin(i*.89)**2);
}

// Fraction of sky reaching each twig. The upper boughs and those on the
// sunward edge cast a broad, soft shade on their neighbours. Sample once
// per twig rather than per blossom or pixel.
function skyExposure(point: Vector3, tips: Vector3[]) {
  let cover = 0;
  for (const other of tips) {
    const x = other.x - point.x, y = other.y - point.y, z = other.z - point.z;
    const projection = .39*x + .76*y - .52*z;
    if (projection <= .04 || projection >= 4) continue;
    const across = x*x+y*y+z*z-projection*projection;
    cover += Math.max(0, 1 - across*.59) * (1-projection*.25);
  }
  return 1 / (1 + .44*cover);
}

export function createHeartTree() {
  const { geometry, crown } = growHeartWood();
  const progress = {value: 0};
  const bark = new Mesh(geometry, heartwoodMaterial(progress));
  treeSightline(bark.material);
  bark.castShadow = bark.receiveShadow = true;
  bark.name = 'Carved heartwood and buttress roots';
  const group = new Group();
  group.name = 'Heart tree';
  sculptDetail(bark, .10);
  group.add(bark);

  const spray = blossomSpray();
  const map = paintBlossomSpray();
  const material = new MeshBasicMaterial({ map, vertexColors: true, alphaTest: .39, side: DoubleSide });
  const clock = {value: 0};
  material.onBeforeRender = (_renderer, scene) => {
    clock.value = scene.userData.canopyClock?.value ?? 0;
  };
  material.onBeforeCompile = shader => {
    shader.uniforms.clock = clock;
    shader.uniforms.mending = progress;
    shader.vertexShader = 'uniform float clock, mending; attribute float arrival;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      ${blossomBreeze}
      float dusk = smoothstep(.75,1.,mending);
      vec3 p = point;
      float pocket = .65*sin(1.53*p.x + 1.33*p.y) + .58*sin(1.4*p.z - 1.38*p.y);
      float warm = smoothstep(-.89,1.04,pocket + .12*lift);
      vec3 light = mix(vec3(.51,.45,.69),vec3(1.24,1.08,.89),warm);
      // At night it is the gaps between the shadowed tiers that light up.
      vec3 ember = mix(vec3(.42,.34,.58), vec3(2.08,1.19,.72),warm*warm);
      float tide = (mending-.75)*4.;
      float wave = smoothstep(.0,.29,tide-arrival+.13);
      float crest = 4.*wave*(1.-wave);
      vColor.rgb *= mix(light,ember,dusk) * (1.+.067*lift) + vec3(1.27,.71,.26)*crest;
    `);
  };
  treeSightline(material);

  // Interleave branches so the smaller crowns on Low have no missing sectors.
  const random = gardenRandom(4826);
  for (let i = crown.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [crown[i], crown[j]] = [crown[j], crown[i]];
  }
  const flowers = new InstancedMesh(spray, material, crown.length * 4);
  flowers.name = 'Heart oak blossom sprays';
  const pose = new Object3D(), tint = new Color();
  const warm = new Color('#fffedf'), cool = new Color('#c18ab9');
  const exposure = crown.map(p => skyExposure(p, crown));
  const sockets: Vector3[] = [];
  for (let i = 0; i < flowers.count; i++) {
    const p = crown[i % crown.length];
    const a = random() * tau;
    const r = i < crown.length ? .015 : .13 + random() * .47;
    const scale = .66 + random() * .48;
    pose.position.set(p.x + Math.cos(a)*r, p.y + r*(random()-.57), p.z + Math.sin(a)*r);
    pose.rotation.set(.17 + random() * .85, a, (random() - .5) * .9, 'YXZ');
    pose.scale.set(scale, scale, scale * (.74 + random() * .32));
    pose.updateMatrix();
    flowers.setMatrixAt(i, pose.matrix);
    sockets.push(flowerSocket(spray, i).applyMatrix4(pose.matrix));
    const light = exposure[i % crown.length];
    tint.lerpColors(cool, warm, light);
    flowers.setColorAt(i, tint.multiplyScalar(.77 + light*.52 + .33*random()));
  }
  const times = Float32Array.from(sockets, blossomTime);
  spray.setAttribute('arrival', new InstancedBufferAttribute(times,1));
  flowers.castShadow = true;
  flowers.computeBoundingSphere();
  group.add(flowers);
  const full = flowers.instanceMatrix.array.slice();
  const bud = new Color('#ffc9c7').multiplyScalar(1.15), bloom = new Color('#fff7f1').multiplyScalar(1.3);
  return {
    group, crown: sockets,
    setDetail(low: boolean, healing: number) {
      // Gardens open the early, airy tiers. The last quarter is the
      // homecoming shot. Shoots open under the wave before their flowers.
      const layers = .69 + 2.23 * Math.min(.75,healing);
      const tide = 4 * (healing-.75);
      const count = tide > 0 ? crown.length*(low ? 3 : 4) : Math.ceil(crown.length*Math.max(1,layers));
      if (count === flowers.count && progress.value === healing) return;
      progress.value = healing;
      flowers.count = count;
      // Scale around the twig, including in the shadow pass. Matrices only
      // change when restoration or quality changes, never in idle animation.
      const output = flowers.instanceMatrix.array;
      for (let i = 0; i < flowers.count; i++) {
        const seed = i < crown.length ? .17 : 0;
        const base = seed + (.84 - seed) * MathUtils.smoothstep(layers - i/crown.length, 0, 1.16);
        const open = MathUtils.smoothstep(tide, times[i]-.173, times[i]+.016);
        const scale = Math.max(.001, base+(1-base)*open);
        for (let j = i*16; j < i*16 + 12; j++) output[j] = full[j] * scale;
      }
      flowers.instanceMatrix.needsUpdate = true;
      material.color.lerpColors(bud, bloom, healing);
    },
    dispose() {
      bark.geometry.dispose();
      bark.material.dispose();
      flowers.dispose();
      spray.dispose();
      material.dispose();
      map.dispose();
    },
  };
}
