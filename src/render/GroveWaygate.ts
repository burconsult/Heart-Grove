import { gateRoses } from './ClimbingRose';
import {
  BufferGeometry, Color, ExtrudeGeometry, Float32BufferAttribute, Mesh,
  MeshStandardMaterial, Shape,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { gardenRandom } from './ValleySky';

type Point = [number, number];

const spring = 1.63;
const opening = 0.874;

function archPoint(angle: number, radius: number): Point {
  return [Math.cos(angle) * radius, spring + Math.sin(angle) * radius];
}

/** Two dressed piers support a ring of individual wedge stones around the portal painting. */
export function createGroveWaygate(accent: string, height: number): Mesh {
  const random = gardenRandom(parseInt(accent.slice(1), 16));
  const parts: BufferGeometry[] = [];
  const sandstones = ['#bbb09c', '#c6b7a0', '#a6998b', '#bcac99', '#b7a791'];
  const shade = new Color();
  const tint = new Color();
  function block(outline: Point[], depth: number, z: number, bevel: number, color: string) {
    const shape = new Shape();
    shape.moveTo(...outline[0]);
    for (const point of outline.slice(1)) shape.lineTo(...point);
    shape.closePath();
    const geometry = new ExtrudeGeometry(shape, {
      depth, bevelEnabled: true, bevelSegments: 1, steps: 1, bevelSize: bevel, bevelThickness: bevel,
    });
    geometry.translate(0, 0, z);
    geometry.deleteAttribute('uv');
    const pos = geometry.getAttribute('position');
    const normal = geometry.getAttribute('normal');
    const colors: number[] = [];
    tint.set(color);
    for (let i = 0; i < pos.count; i++) {
      const grain = Math.sin(pos.getX(i) * 19 + pos.getY(i) * 27) * 0.035;
      shade.copy(tint).multiplyScalar(0.95 + normal.getY(i) * 0.09 + grain);
      colors.push(shade.r, shade.g, shade.b);
    }
    geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
    parts.push(geometry);
  }
  const stoneColor = () => sandstones[Math.floor(random() * sandstones.length)];
  for (const side of [-1, 1]) {
    const cuts = [0.035, 0.28, 0.71 + random() * 0.15, 1.25, spring];
    for (let i = 1; i < cuts.length; i++) {
      const foot = i === 1;
      const inner = (opening - (foot ? 0.06 : 0)) * side;
      const outer = (foot ? 1.51 : 1.31 + random() * 0.09) * side;
      const bottom = cuts[i - 1] + (foot ? 0 : 0.034);
      const top = cuts[i] - 0.025;
      const depth = (foot ? 0.89 : 0.65) + random() * 0.06;
      block([[inner, bottom], [outer, bottom], [outer - side * 0.035, top - 0.058],
        [outer - side * 0.085, top], [inner, top]], depth, -depth / 2, 0.022, stoneColor());
    }
  }
  // The projecting impost and the smaller bead beneath it mark the spring of the arch.
  for (const side of [-1, 1]) {
    for (const [y,w,h,d] of [[1.54,.278,.039,.39],[1.607,.318,.076,.423],[.31,.298,.048,.406]]) {
      const x = 1.102 * side;
      block([[x-w,y],[x+w,y],[x+w,y+h],[x-w,y+h]], d*2,-d,.009,'#c8bca4');
    }
  }
  const segments = 9;
  const outerRadii = Array.from({length: segments + 1}, () => 1.31 + random() * 0.09);
  for (let i = 0; i < segments; i++) {
    const left = (i + 0.033) * Math.PI / segments;
    const right = (i + 0.967) * Math.PI / segments;
    const mid = (left + right) / 2;
    const key = i === Math.floor(segments / 2);
    const inner = opening - (key ? 0.064 : 0);
    const radius = key ? height - spring : (outerRadii[i] + outerRadii[i + 1]) * 0.5;
    const depth = (key ? 0.81 : 0.67) + random() * 0.045;
    block([archPoint(left, inner), archPoint(mid, inner), archPoint(right, inner),
      archPoint(right, outerRadii[i + 1]), archPoint(mid, radius), archPoint(left, outerRadii[i])],
      depth, -depth / 2, 0.022, key ? '#d1c0a4' : stoneColor());
    if (key) {
      const cy = spring + (inner + radius) * 0.5;
      const leaf: Point[] = [[0, cy - 0.116], [-0.072, cy - 0.018], [-0.053, cy + 0.06],
        [0.058, cy + 0.14], [0.071, cy + 0.043], [0.05, cy - 0.047]];
      const enamel = new Color(accent).lerp(new Color('#809277'), 0.55).getStyle();
      for (const face of [-1, 1]) block(leaf, 0.007, face * (depth / 2 + 0.025), 0.004, enamel);
    }
  }

  const geometry = mergeGeometries(parts)!;
  for (const part of parts) part.dispose();
  const mesh = new Mesh(geometry, dressedLimestone());
  mesh.name = 'Carved limestone waygate';
  mesh.add(gateRoses(accent));
  return mesh;
}

/** Weathered calcite and lichen shared by gate blocks, low walls and their paving. */
export function dressedLimestone(): MeshStandardMaterial {
  const material = new MeshStandardMaterial({vertexColors: true, roughness: 0.95});
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 vStone; varying float vUp;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vStone = position; vUp = normal.y;');
    shader.fragmentShader = `
      varying vec3 vStone; varying float vUp;
      float stoneHash(vec3 p) { return fract(sin(dot(p, vec3(37.7, 73.5, 11.97))) * 38574.3); }
      float stoneNoise(vec3 p) {
        vec3 i = floor(p), f = fract(p);
        f = f*f*(3.0-2.0*f);
        return mix(mix(mix(stoneHash(i), stoneHash(i+vec3(1,0,0)),f.x),
                       mix(stoneHash(i+vec3(0,1,0)),stoneHash(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(stoneHash(i+vec3(0,0,1)),stoneHash(i+vec3(1,0,1)),f.x),
                       mix(stoneHash(i+vec3(0,1,1)),stoneHash(i+vec3(1,1,1)),f.x),f.y),f.z);
      }
    ` + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      float strata = sin(vStone.y * 36.0 + vStone.x * 3.7 + 2.7 * sin(vStone.x * 2.1 + vStone.z * 5.4));
      float width = fwidth(strata);
      float seam = smoothstep(0.79 - width, 0.96 + width, strata);
      float veins = stoneNoise(vStone * vec3(4.0,11.0,4.0));
      float grain = stoneNoise(vStone*31.0);
      diffuseColor.rgb *= 0.82 + 0.25 * veins + 0.10 * grain - 0.045 * seam;
      float weathered = stoneNoise(vStone * 2.1) + 0.37 * veins + 0.12 * grain;
      float lichen = smoothstep(0.74, 0.98, weathered + 0.23 * vUp);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17,0.22,0.105) * (0.6 + 0.7 * veins), lichen * 0.72);
    `);
  };
  return material;
}
