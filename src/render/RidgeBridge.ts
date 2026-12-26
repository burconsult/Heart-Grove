import {
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  MathUtils,
  TubeGeometry,
  Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { GardenPieces } from './GardenPieces';
import { ridgeBrook } from './RidgeBrook';

export const ridgeDeck = { midspan: 2.22, halfX: 2.29, halfZ: 0.575, top: 0.1725 };

/** The low sill and the upper course sit at different heights. Share the
 * profiles between the stonework and the feet that climb it. */
export const ridgeSteps = [-.12, 4.55].flatMap(x => [
  { x, y: .048, width: .56, height: .14, blockDepth: .48, offsets: [-.50, 0, .50], color: '#aaa89a' },
  { x: x + (x < 0 ? -.32 : .32), y: .014, width: .38, height: .092, blockDepth: 1.24, offsets: [0], color: '#beb8a6' },
]).map(step => ({ ...step, halfDepth: Math.max(...step.offsets) + step.blockDepth * .5 }));

function ropeSpan(x: number, z: number, sag: number) {
  return new TubeGeometry(
    new CatmullRomCurve3([
      new Vector3(x, 0.83, z),
      new Vector3(x + 1.11, 0.83 - sag, z),
      new Vector3(x + 2.22, 0.83, z),
    ]),
    12,
    0.024,
    6,
    false,
  );
}

/** Wind the loose end back under the last turn, just below the iron cap. */
function postKnot() {
  const cord = [new Vector3(0, -.085, 0)];
  for (let j = 0; j <= 40; j++) {
    const a = j * Math.PI / 5;
    cord.push(new Vector3(Math.sin(a) * .083, -.079 + .004 * j, Math.cos(a) * .083));
  }
  cord.push(new Vector3(-.056, .084, .069), new Vector3(-.069, -.045, .098),
    new Vector3(.032, -.078, .113), new Vector3(0, -.031, 0));
  return new TubeGeometry(new CatmullRomCurve3(cord), 84, .021, 6);
}

const raisedBoards = [4, 7, 8];
const plankWidth = .326, thickness = .059, bevel = .009;
const stringerTop = ridgeDeck.top - thickness;

export function createRidgeBridge(repaired: boolean) {
  const group = new Group();
  group.name = 'Ridge rope crossing';
  const time = { value: 0 };
  group.add(ridgeBrook(time));
  const masonry = new GardenPieces(), timbers = new GardenPieces();
  for (const {x, y, width, height, offsets, blockDepth, color} of ridgeSteps) {
    for (const z of offsets) masonry.stone(x, y, z, width, height, blockDepth, color);
  }
  for (const z of [-.44, .44]) {
    timbers.block(2.20, stringerTop - .064, z, 4.62, .128, .14, '#685740');
    for (let i = 0; i < 13; i++) {
      if (raisedBoards.includes(i)) continue;
      timbers.bead([.12 + i * .35, ridgeDeck.top, z], [.019, .008, .019], '#5b554f');
    }
  }
  const abutments = masonry.model('Bridge abutments', true);
  abutments.userData.reflectInPond = true;
  group.add(abutments);
  const pine = new MeshStandardMaterial({ color: '#a4815e', roughness: 0.94 });
  pine.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 vBoard;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n vBoard = position;',
      );
    shader.fragmentShader =
      'varying vec3 vBoard;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      float grain = sin(vBoard.x * 195.0 + 2.7*sin(vBoard.z*4.1 + vBoard.x*9.0));
      diffuseColor.rgb *= 0.96 + 0.085 * grain/(1.0+fwidth(vBoard.x*195.0)) + 0.04 * sin(vBoard.x*311.0-vBoard.z*1.7)/(1.0+fwidth(vBoard.x*311.0));`,
      );
  };
  const endGrain = new MeshStandardMaterial({ color: '#755f4b', roughness: 0.97 });
  const hemp = new MeshStandardMaterial({ color: '#b9a783', roughness: 1 });
  const pin = new MeshStandardMaterial({
    color: new Color('#615e56'),
    metalness: 0.18,
    roughness: 0.73,
  });
  const wood: Mesh[] = [],
    lines: Mesh[] = [];
  const plankBase = new RoundedBoxGeometry(plankWidth, thickness, 1.15, 1, bevel);
  const darkPine = pine.clone();
  darkPine.onBeforeCompile = pine.onBeforeCompile;
  darkPine.color.set('#967252');
  for (let i = 0; i < 13; i++) {
    const plank = new Mesh(plankBase, i % 3 === 1 ? darkPine : pine);
    plank.position.set(.12 + i * .35, ridgeDeck.top - thickness / 2, Math.sin(i * 5) * .016);
    plank.rotation.y = Math.sin(i * 2.8) * .012;
    plank.rotation.order = 'YXZ';
    if (raisedBoards.includes(i)) {
      plank.name = 'Loose larch board';
      const pins = new GardenPieces();
      for (const z of [-.44, .44]) pins.bead([0, thickness / 2, z], [.019, .008, .019], '#5b554f');
      plank.add(pins.model('Iron pins'));
    }
    plank.castShadow = plank.receiveShadow = true;
    plank.userData.reflectInPond = 'moving';
    group.add(plank);
    wood.push(plank);
  }
  const wraps: Mesh[] = [];
  const pole = new CylinderGeometry(0.057, 0.089, 0.98, 8);
  const binding = postKnot();
  const cap = new CylinderGeometry(0.063, 0.058, 0.04, 8);
  for (const side of [-1, 1]) {
    const z = side * 0.64;
    for (const x of [0, 2.22, 4.44]) {
      const post = new Mesh(pole, endGrain);
      post.position.set(x, 0.46, z);
      post.castShadow = true;
      for (const y of [.16, .61]) {
        timbers.spar([x, y, z], [x, y + .067, z], y < .3 ? .094 : .081, '#4a777b');
        timbers.spar([x, y + .067, z], [x, y + .082, z], y < .3 ? .096 : .083, '#c39558');
      }
      timbers.bead([x, .976, z], [.067, .042, .067], '#bd8d52');
      const wrap = new Mesh(binding, hemp);
      wrap.name = 'Hemp hitch';
      wrap.rotation.y = side < 0 ? Math.PI : 0;
      wrap.position.set(x, .82, z);
      const peg = new Mesh(cap, pin);
      peg.position.set(x, 0.96, z);
      wraps.push(wrap);
      post.userData.reflectInPond = true;
      group.add(post, wrap, peg);
    }
    for (const x of [0, 2.22]) {
      const rope = ropeSpan(x, z, 0.37);
      const taut = ropeSpan(x, z, 0.085);
      rope.morphAttributes.position = [taut.getAttribute('position')];
      rope.morphAttributes.normal = [taut.getAttribute('normal')];
      taut.dispose();
      const line = new Mesh(rope, hemp);
      line.castShadow = true;
      line.userData.reflectInPond = 'moving';
      group.add(line);
      lines.push(line);
    }
  }

  const stringers = timbers.model('Load-bearing larch stringers');
  stringers.userData.reflectInPond = true;
  group.add(stringers);

  function update(age: number, delta: number) {
    time.value += delta;
    wraps.forEach((wrap,i) => {
      const knot = MathUtils.smoothstep(age - (i%3)*.68, .27, .98);
      wrap.visible = knot > 0;
      wrap.scale.set(1, knot, 1);
    });
    for (const i of raisedBoards) {
      const delay = .73 + (i - 4) * .43;
      // A board tips down onto its two supports and makes one small rebound.
      // Keep its lowest edge on the stringers throughout the motion.
      const fall = MathUtils.clamp((age - delay) / .95, 0, 1);
      const bounce = MathUtils.clamp((age - delay - .95) / .32, 0, 1);
      const tilt = (i % 2 ? -.72 : .54) * (1 - fall * fall + .32 * bounce * (1 - bounce));
      wood[i].rotation.z = tilt;
      wood[i].position.y = stringerTop + bevel +
        (plankWidth / 2 - bevel) * Math.abs(Math.sin(tilt)) + (thickness / 2 - bevel) * Math.cos(tilt);
    }
    for (const [i, line] of lines.entries()) {
      const delay = .36 + (i % 2) * 0.72;
      line.morphTargetInfluences![0] = MathUtils.smoothstep(age, delay, delay + 2.9);
    }
  }
  update(repaired ? 5 : -1, 0);
  return { group, update };
}
