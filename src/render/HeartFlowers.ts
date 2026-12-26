import { Color, DoubleSide, InstancedBufferAttribute, InstancedMesh, MeshBasicMaterial, Object3D, type Vector3 } from 'three';
import { gardenGeometry } from './BotanicalGeometry';
import { season } from './Season';
import { treeSightline } from './TreeSightline';
import { gardenRandom } from './ValleySky';

const turn = Math.PI * 2 / 5;

/** The last repair travels up the trunk, then out along the boughs. */
export function blossomTime(tip: Vector3) {
  return Math.min(.69, Math.max(.22, (tip.y-3)*.09 + Math.hypot(tip.x,tip.z)*.056));
}

// Sample one field in tree coordinates for the folded sprays and sculpted
// flowers. Transform its offset back through each rotated, nonuniform pose.
// The denominator also eases new shoots into motion as they grow.
export const blossomBreeze = `
  mat3 axes = mat3(instanceMatrix);
  vec3 point = axes*transformed + instanceMatrix[3].xyz;
  float breeze = sin(clock*1.42 + dot(point, vec3(.42,.87,.66)));
  float lift = .69*breeze + .31*sin(clock*2.7 + point.x*3.2);
  vec3 offset = vec3(.042*breeze,.037*lift,.019*breeze);
  vec3 sizeSq = vec3(dot(axes[0],axes[0]), dot(axes[1],axes[1]), dot(axes[2],axes[2]));
  transformed += transpose(axes) * offset / max(vec3(.12),sizeSq);
`;

// Each petal curls round the cup, then splits into two little lobes.
// Gold in the centre is the brightest surface when the flower opens.
function corolla() {
  const g = gardenGeometry();
  const pollen = g.vertex(0, .047, 0, '#ffe196');
  const cup = Array.from({length: 5}, (_, i) =>
    g.vertex(.021*Math.cos(i*turn), .026, .021*Math.sin(i*turn), '#ef795c'));
  for (let i = 0; i < 5; i++) {
    const root = cup[i];
    g.tri(root, pollen, cup[(i+1)%5]);
    const radius = .122 + .009*Math.sin(i*4);
    const petal = (angle: number, distance: number, y: number, tint: string) => {
      const a = (i + .5)*turn + angle, r = radius*distance;
      return g.vertex(r*Math.cos(a), y, r*Math.sin(a), tint);
    };
    const edge = [
      petal(-.6,.42,.018,'#e78090'), petal(-.47,.78,.04,'#ffb3ae'),
      petal(-.24,1,.072,'#ffefe2'), petal(.036,.86,.045,'#ffd6d1'),
      petal(.185,1.02,.066,'#fff9dd'), petal(.46,.77,.045,'#fff0e1'),
      petal(.58,.43,.023,'#ffa69a'),
    ];
    for (let k = 0; k < edge.length-1; k++) g.tri(root, edge[k], edge[k+1]);
  }
  return g.finish();
}

/** One sculpted flower per painted spray. The stagger starts near the
 * trunk and ends at the outermost layer of shoots. */
export function nightBlossoms(clock: {value: number}, sockets: Vector3[]) {
  const material = new MeshBasicMaterial({vertexColors:true,side:DoubleSide});
  const { tide } = season(clock);
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, {tide, clock});
    shader.vertexShader = 'uniform float tide, clock; attribute float arrival;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      vec3 tip = instanceMatrix[3].xyz;
      float seed = fract(float(gl_InstanceID)*.61803);
      float opening = smoothstep(.0,.15,tide-arrival-.072*seed);
      float crest = 4.*opening*(1.-opening);
      float radius = length(position.xz);
      vec3 transformed = position*opening;
      transformed.xz *= .25+.75*opening;
      transformed.y += radius*opening*(.8*(1.-opening)+.075*sin(clock*1.36+tip.x+tip.z*.6));
      ${blossomBreeze}
      float glow = .55+.45*sin(clock*1.46+seed*61.);
      float candle = smoothstep(.49,.91,seed)*(.78+.27*glow);
      vColor.rgb *= .93+.25*seed+1.13*crest + (1.7*glow+.92)*candle;
      vColor.rgb += vec3(1.,.38,.052)*candle*(1.-smoothstep(.02,.118,radius));
      vColor.rgb = mix(vColor.rgb,vec3(2.72,1.61,.27)*(1.+crest+.36*glow),1.-smoothstep(.002,.028,radius));
    `);
  };
  treeSightline(material);
  const geometry = corolla();
  geometry.setAttribute('arrival', new InstancedBufferAttribute(Float32Array.from(sockets, blossomTime), 1));
  const flowers = new InstancedMesh(geometry, material, sockets.length);
  flowers.name = 'Heart blossoms';
  const pose = new Object3D(), tint = new Color(), random = gardenRandom(1304);
  const palette = ['#ff96c4','#fff6ce','#ffbab6','#ffdec7'];
  for (const [i, tip] of sockets.entries()) {
    pose.position.copy(tip);
    pose.rotation.set(.28 + random()*2.65, random()*Math.PI*2, random()*.8);
    pose.scale.setScalar(.96 + .92*random());
    pose.updateMatrix();
    flowers.setMatrixAt(i, pose.matrix);
    flowers.setColorAt(i, tint.set(palette[Math.floor(random()*palette.length)]));
  }
  flowers.computeBoundingSphere();
  return flowers;
}
