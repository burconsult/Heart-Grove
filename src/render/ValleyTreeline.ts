import { leafLight } from './LeafLight';
import {
  CanvasTexture,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  InstancedMesh,
  MeshLambertMaterial,
  Object3D,
  SRGBColorSpace,
} from 'three';
import { GROVE_ARRIVAL } from '../content/layout/worldLayout';
import { gardenGeometry } from './BotanicalGeometry';
import { gardenRandom } from './ValleySky';
import { gardenBoundary } from './ValleyTerrain';
import type { GameSceneId } from './regions/types';

const styles = {
  hub: { count: 110, leaf: '#718773', tip: '#aeb180', bark: '#695b50', scale: 1.0, spread: 1.2 },
  sunken_garden: { count: 86, leaf: '#789885', tip: '#adb98d', bark: '#797a66', scale: 0.89, spread: 1.24 },
  cinder_meadow: { count: 70, leaf: '#828a65', tip: '#b9a777', bark: '#7b6853', scale: 0.99, spread: 0.69 },
  mosslight_hollow: {
    count: 148,
    leaf: '#4d7369',
    tip: '#829b8d',
    bark: '#655e52',
    scale: 1.23,
    spread: 0.97,
  },
  cloudmill_ridge: { count: 88, leaf: '#416965', tip: '#99b58d', bark: '#7b7267', scale: 1.02, spread: 1.04 },
};
const tau = Math.PI * 2;

/** Paint a whole branching spray so daylight can pass between the leaves, even at the skyline. */
function paintBough(id: GameSceneId) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const brush = canvas.getContext('2d')!,
    random = gardenRandom(90581);
  const needles = id === 'cloudmill_ridge' || id === 'mosslight_hollow',
    willow = id === 'sunken_garden';
  const paints = ['#c4cfbc', '#dae1c5', '#a6baa5', '#d8ddbd', '#f0eac9'];
  function stem(x: number, y: number, dx: number, dy: number, width: number) {
    brush.lineWidth = width;
    brush.strokeStyle = '#a6ac92';
    brush.beginPath();
    brush.moveTo(x, y);
    brush.quadraticCurveTo(x + dx * 0.53 - 3, y + dy * 0.45, x + dx, y + dy);
    brush.stroke();
  }
  function leaf(x: number, y: number, angle: number, length: number, width: number) {
    brush.save();
    brush.translate(x, y);
    brush.rotate(angle);
    brush.fillStyle = paints[Math.floor(random() * paints.length)];
    brush.beginPath();
    brush.moveTo(-1, 0);
    brush.quadraticCurveTo(length * 0.43, -width, length, 0);
    brush.quadraticCurveTo(length * 0.56, width * 0.6, -1, 0);
    brush.fill();
    brush.restore();
  }
  // Keep the longest sprays inside the cutout, including the tips at the top edge.
  brush.save();
  brush.translate(128, 239);
  brush.scale(.82, .84);
  brush.translate(-128, -239);
  for (let layer = 0; layer < 5; layer++) {
    const x = 128 + (random() - 0.5) * 38,
      y = 239 - random() * 32,
      dx = (random() - 0.5) * 42,
      dy = -151 - random() * 38;
    stem(x, y, dx, dy, 2.8);
    for (let i = 0; i < 12; i++)
      for (const side of [-1, 1]) {
        const t = (i + random() * 0.4) / 12,
          length = (0.28 + 0.72 * Math.sin((t * 0.85 + 0.12) * Math.PI)) * (52 + random() * 49);
        const sx = x + dx * t,
          sy = y + dy * t,
          ex = side * length,
          ey = -length * (0.35 + random() * 0.36);
        stem(sx, sy, ex, ey, 1.1);
        for (let j = 0; j < (needles ? 17 : 9); j++) {
          const u = j / (needles ? 17 : 9),
            lx = sx + ex * u,
            ly = sy + ey * u;
          for (const s of [-1, 1]) {
            const angle = Math.atan2(ey, ex) + s * (0.35 + random() * 0.61),
              size = (needles ? 10 : willow ? 16 : 13) * (1.25 - u * 0.4);
            leaf(lx, ly, angle, size * (0.66 + random() * 0.6), needles ? 2.2 : willow ? 3.2 : 5.2);
          }
        }
      }
  }
  brush.restore();
  brush.fillStyle = '#fff';
  brush.fillRect(0, 248, 8, 8);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function copseTree(id: GameSceneId, seed: number) {
  const random = gardenRandom(seed),
    g = gardenGeometry(),
    p = styles[id],
    uv: number[] = [];
  const base = new Color(p.leaf),
    tip = new Color(p.tip),
    tint = new Color();
  const pine = id === 'mosslight_hollow' || id === 'cloudmill_ridge',
    willow = id === 'sunken_garden',
    poplar = id === 'cinder_meadow';
  function vertex(x: number, y: number, z: number, c: Color | string, u = 0.014, v = 0.014) {
    uv.push(u, v);
    return g.vertex(x, y, z, c);
  }
  const height = pine ? 3.31 : poplar ? 3.08 : willow ? 2.26 : 2.37;
  const lean = id === 'cloudmill_ridge' ? .33 : (random()-.5)*.58;
  const curl = .09 + .1*random();

  // The stem, forks and crown share the same curved axis. The terminal
  // narrows inside the upper spray, including on the low willow canopy.
  function axis(y: number) {
    const t = y / height;
    return [t * lean + Math.sin(5*t)*curl, Math.sin(t*6)*curl*.54];
  }

  function branch(x: number, y: number, z: number, tx: number, ty: number, tz: number, width: number, trunk = false) {
    let previous: number[] = [];
    const rings = trunk ? 7 : 2;
    for (let row = 0; row <= rings; row++) {
      const t = row / rings, yy = y+(ty-y)*t;
      const turn = .16*Math.sin(5.1*tx+3*tz)*4*t*(1-t);
      const [cx, cz] = trunk ? axis(yy) : [x+(tx-x)*t-(tz-z)*turn,z+(tz-z)*t+(tx-x)*turn];
      const r = width * (trunk ? 1.28 - 1.16*t : 1-.81*t);
      const ring: number[] = [];
      for (let i = 0; i < 6; i++) {
        const a = (i * tau) / 6 + row*.11;
        tint.set(p.bark).multiplyScalar(.75 + .19*Math.cos(a*3) + .13*Math.sin(a+row));
        ring.push(vertex(cx+Math.cos(a)*r, yy, cz+Math.sin(a)*r, tint));
      }
      if (row) for (let i = 0; i < 6; i++) {
        const j = (i+1)%6;
        g.tri(previous[i], ring[i], previous[j]);
        g.tri(ring[i], ring[j], previous[j]);
      }
      previous = ring;
    }
  }
  // Camber and roll break up the even shelves of a radial canopy.
  function frond(
    x: number, y: number, z: number, a: number,
    reach: number, width: number, rise: number, droop: number, light: number,
  ) {
    const dx = Math.cos(a), dz = Math.sin(a);
    const roll = .42*Math.sin(a*2.41+y*1.9);
    let previous: number[] = [];
    for (let i = 0; i <= 2; i++) {
      const t = i/2, breadth = width * (.36 + .64 * Math.sin((.1+.89*t)*Math.PI));
      const px = x + dx*reach*t, pz = z + dz*reach*t;
      const py = y + rise*t - droop*t*t;
      const row = [-1, 0, 1].map((side) => {
        tint.lerpColors(base, tip, .04 + .38*light + .31*t + (side === 0 ? .17 : 0));
        tint.multiplyScalar(.69 + .41*t + .16*light);
        return vertex(
          px - side * dz * breadth,
          py + (side === 0 ? .17*width : roll*side*breadth),
          pz + side * dx * breadth,
          tint, .5 + side*.455, t,
        );
      });
      if (i) for (let k = 0; k < 2; k++) {
        g.tri(previous[k], row[k], previous[k+1]);
        g.tri(previous[k+1], row[k], row[k+1]);
      }
      previous = row;
    }
  }

  branch(0,-.29,0,0,height,0,pine ? .091 : .132,true);
  if (pine) {
    for (let tier = 0; tier < 10; tier++) {
      const t = tier/10, y = 1.03+t*2.39, spread = 1.31*(1-.79*t);
      const count = 8-Math.floor(t*4), a0 = random()*tau;
      for (let j = 0; j < count; j++) {
        const a = a0 + tau*(j+random()*.29)/count;
        const reach = spread*(.77+random()*.34);
        const h = Math.min(height,y+(random()-.5)*.22);
        const [x,z] = axis(h);
        const rise = -Math.min(h*.47,(.27 + random()*.43)*reach);
        frond(x,h,z,a,reach,reach*.86,rise,.23*reach,.09+t*.76);
        if (tier < 3 && j%2 === 0) {
          branch(x,h,z,x+Math.cos(a)*reach*.61,h+rise*.56,z+Math.sin(a)*reach*.61,.033);
        }
      }
    }
    // Small, overlapping whorls taper around the leader.
    for (let j = 0; j < 10; j++) {
      const t = j/10, y = height - .17 + .15*t, radius = .36 - .25*t;
      const [x,z] = axis(y);
      frond(x,y,z,j*2.4,radius,.69*radius,.37*t-.21,.14,.85);
    }
    const [x,z] = axis(height-.22);
    for (let j = 0; j < 3; j++) frond(x,height-.22,z,j*tau/3,.079,.165,.62-j*.044,.053,.9);
  } else {
    for (let i = 0; i < 11; i++) {
      const t = i/11, a = i*2.399+random()*.45;
      const y = 1.04 + t * (height-.88) + (random()-.5)*.24;
      const radius = (poplar ? .68 : 1.14) * (1-.54*t) * (.76+.34*random());
      const [x,z] = axis(y*.62);
      const bx = x+Math.cos(a)*radius, bz = z+Math.sin(a)*radius;
      branch(x,y*.62,z,bx,y,bz,.065-.034*t);

      for (let j = 0; j < 8; j++) {
        const angle = a + j*tau/8 + random()*.57;
        const span = (poplar ? .58 : .89)*(1.16-.43*t)*(.77+.43*random());
        const rise = (poplar ? 1.25 : willow ? .96 : .83)*(.72+.54*random());
        const droop = poplar ? .29 : willow ? .87 : .43;
        const light = .29 + .52*t + .15*random();
        frond(bx,y,bz,angle,span,span*(poplar ? .77 : .86),rise,droop,light);
        if (willow && j%2 === 0) {
          // Hang narrow trailing shoots from this spray's actual fold.
          const h = y+.5*rise-.25*droop;
          frond(bx+Math.cos(angle)*span*.5,h,bz+Math.sin(angle)*span*.5,
            angle,span*.48,span*.37,-.32-random()*.25,.41,.33+.22*t);
        }
      }
    }
    const [x,z] = axis(height-.13);
    for (let j = 0; j < 8; j++) {
      const rise = (poplar ? 1.14 : .99)*(.76+.35*random());
      frond(x,height-.13,z,j*tau/8,poplar ? .35 : .61,.46,rise,.21,.82);
    }
  }
  const geo = g.finish();
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  return geo;
}

export function createTreeline(
  id: GameSceneId,
  heightAt: (x: number, z: number) => number,
  shadeRoots: (x: number, z: number, rx: number, rz: number, opacity: number) => void,
) {
  const p = styles[id],
    random = gardenRandom(7834 + id.length * 29),
    pose = new Object3D(),
    tint = new Color();
  const map = paintBough(id);
  const material = new MeshLambertMaterial({
    map,
    alphaTest: 0.27,
    vertexColors: true,
    side: DoubleSide,
    transparent: true,
  });
  // Depth writes and cutouts already resolve the near and far surfaces.
  // Draw both orientations together, including for the distant faded trees.
  material.forceSinglePass = true;
  material.addEventListener('dispose', () => map.dispose());
  material.userData.finish = 'canopy';
  const breeze = {value: 0};
  material.onBeforeRender = (_renderer, scene) => {
    breeze.value = scene.userData.canopyClock?.value ?? 0;
  };
  material.onBeforeCompile = (s) => {
    s.uniforms.breeze = breeze;
    s.vertexShader =
      'varying float vCopseDepth; uniform float breeze;\n' +
      s.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        float gust = sin(dot(instanceMatrix[3].xz,vec2(.41,.27))+breeze*1.17+.56*position.y);
        transformed.xz += gust*vec2(.83,.4)*(.004*position.y*position.y+.021*uv.y);
        vColor.rgb *= .92 + .14*sin(1.6*position.x + 1.24*position.z + .32*gust + 2.8*position.y);
      `).replace(
        '#include <project_vertex>',
        `#include <project_vertex>
      vCopseDepth=length(instanceMatrix[3].xz);`,
      );
    s.fragmentShader =
      'varying float vCopseDepth;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      float leaflet = step(.05,vMapUv.x+vMapUv.y);
      outgoingLight += diffuseColor.rgb*vec3(.158,.19,.15)*leaflet;
      ${leafLight('leaflet*.67')}
      diffuseColor.a*=1.0-smoothstep(47.0,78.0,vCopseDepth);
      #include <opaque_fragment>`,
      );
  };
  const meshes = [0, 1].map(
    (i) => new InstancedMesh(copseTree(id, 3425 + i * 926), material, Math.ceil(p.count / 2)),
  );
  const centers = Array.from({ length: 15 }, (_, i) => ((i + 0.65 * random()) * tau) / 15);
  for (let i = 0; i < p.count; i++) {
    const a = centers[i % centers.length] + (random() + random() - 1) * 0.19;
    const r = gardenBoundary(id, a) + 1.9 + random() ** 1.7 * 34;
    const z = Math.sin(a) * r;
    let x = Math.cos(a) * r;
    const size = (0.56 + random() * 1.01) * p.scale,
      width = size * p.spread * (0.87 + random() * 0.26);
    // The opening flight starts beyond the walkable grove. Frame that
    // approach with trees on either bank, without flying through a crown.
    // Move the root before painting its shade and sampling the hillside.
    if (id === 'hub') {
      const [archX, , archZ] = GROVE_ARRIVAL.arch;
      const approach = z - archZ;
      if (approach > -2 && approach < 17) {
        const path = archX - Math.max(0, approach - 3) * .42;
        const clearance = 1.75 + width * 2.55;
        const gap = x - path;
        if (Math.abs(gap) < clearance) x += gap < 0 ? -clearance : clearance;
      }
    }
    shadeRoots(x, z, width * 1.54, width * 1.33, 0.87);
    shadeRoots(x - 0.13 * size, z - 0.18 * size, width * 2.89, width * 2.24, 0.55);
    pose.position.set(x, heightAt(x, z) - 0.06, z);
    pose.rotation.set(0, random() * tau, (random() - 0.5) * 0.08);
    pose.scale.set(width, size, width);
    pose.updateMatrix();
    const tree = meshes[i % 2],
      index = Math.floor(i / 2);
    tree.setMatrixAt(index, pose.matrix);
    tint.setScalar(0.87 + random() * 0.25);
    tree.setColorAt(index, tint);
  }
  for (const mesh of meshes) {
    mesh.computeBoundingSphere();
    mesh.name = 'Hillside copse';
    mesh.renderOrder = -2;
  }
  return meshes;
}
