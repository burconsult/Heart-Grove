import { Color, Float32BufferAttribute, Group, MathUtils, type Mesh, type MeshStandardMaterial, Vector3 } from 'three';
import { VisitorLook } from './VisitorLook';
import { FaunaSculpt, coatMaterial } from './FaunaSculpt';
import type { Point } from './GroveFigureSculpt';

export type HummingbirdColor = 'jade' | 'rose' | 'gold';
const plumage = {
  jade: { back: '#2b6859', throat: '#32a992', crown: '#599c82', primary: '#485367', vane: '#686078', covert: '#507e75' },
  rose: { back: '#367360', throat: '#c63569', crown: '#458667', primary: '#5b3f67', vane: '#825372', covert: '#576b72' },
  gold: { back: '#71864e', throat: '#dd8a35', crown: '#94a760', primary: '#594e6d', vane: '#81697e', covert: '#777d63' },
};

function birdEye(g: FaunaSculpt, x: number, y: number, z: number, sign: number) {
  g.oval([sign * (x-.002), y-.001, z], [.006, .017, .018], '#c79655');
  g.oval([sign * x, y, z], [0.006, 0.014, 0.016], '#292c35');
  g.oval([sign * (x + 0.005), y + 0.005, z + 0.006], [0.002, 0.004, 0.004], '#fff1d2');
}

/** Let the feather tips follow the wrist. The coordinates run along
 * each curved vane so the fine shaft and barbs stay put through a beat. */
function flightSilk(flex: {value: number}) {
  const material = coatMaterial();
  material.roughness = .52;
  const base = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    base.call(material, shader, renderer);
    shader.uniforms.flex = flex;
    shader.vertexShader = 'uniform float flex; varying vec2 plume;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', `
      #include <begin_vertex>
      plume = uv;
      float farTip = smoothstep(.12,.41,abs(position.x));
      transformed.y -= flex * farTip * (.042-.11*position.z);
      transformed.z += flex * farTip * .013;`);
    shader.fragmentShader = 'varying vec2 plume;\n' + shader.fragmentShader.replace(
      '#include <opaque_fragment>', `
      float width = abs(plume.x);
      float detail = 1. - smoothstep(.23,1.1,length(fwidth(plume)));
      float thread = cos(81.*plume.y - 6.2*width);
      float veil = smoothstep(.44,.97,width);
      float shaft = 1. - smoothstep(.015,.082+fwidth(plume.x),width);
      float gleam = smoothstep(.927,1.,plume.y);
      float flicker = .5 + .5*dot(normal,normalize(vViewPosition));
      outgoingLight *= 1.24 + detail*(.115*thread - .17*veil + .12*plume.x);
      outgoingLight += detail * (vec3(.166,.114,.077)*shaft*(1.-plume.y*.57)
        + vec3(.091,.063,.043)*gleam + vec3(.016,.059,.074)*flicker*veil);
      #include <opaque_fragment>`);
  };
  return material;
}

function hummingbirdWing(sign: number, material: MeshStandardMaterial, color: HummingbirdColor) {
  const g = new FaunaSculpt();
  const pigment = plumage[color];
  const coords: number[] = [];
  // Adjacent flight feathers share their inner edges, opening into round, separate tips at the rim.
  const rim = [[0.046, -0.104], [0.093, -0.143], [0.148, -0.175], [0.204, -0.194],
    [0.26, -0.199], [0.315, -0.183], [0.357, -0.151], [0.389, -0.114], [0.4, -0.079]];
  function point(x: number, z: number, ridge = 0): Point {
    return [sign * x, 0.30 * x + 0.17 * z + 0.016 * Math.sin(x * 9) + ridge, z];
  }
  for (let i = 0; i < rim.length - 1; i++) {
    const [x0, z0] = rim[i], [x1, z1] = rim[i + 1];
    const x = (x0 + x1) / 2, z = (z0 + z1) / 2;
    const rows = [0, 0.25, 0.49, 0.73, 0.92].map(t => {
      const sweep = 0.042 * Math.sin(t * Math.PI);
      const row = (xx: number, zz: number, ridge = 0) => point(
        xx * t + xx * 0.115 * (1 - t) + sweep, zz * t + 0.029 * (1 - t), ridge);
      return [row(x0, z0), row(x, z, 0.004 * Math.sin(t * Math.PI)), row(x1, z1)];
    });
    rows.push([point(x * 0.27 + x0 * 0.73, z * 0.27 + z0 * 0.73),
      point(x + 0.006, z - 0.006), point(x * 0.27 + x1 * 0.73, z * 0.27 + z1 * 0.73)]);
    // The green coverts and dark primaries share the ridge and a common edge through the beat.
    const fabric = (from: number, end: number, tint: string) => {
      g.fabric(rows.slice(from, end), tint);
      for (let side = 0; side < 2; side++) for (let row = from; row < end; row++) {
        const v = row / (rows.length - 1);
        coords.push(-1, v, 0, v, 1, v);
      }
    };
    fabric(0, 3, i % 2 ? pigment.covert : pigment.back);
    fabric(2, rows.length, i % 2 ? pigment.primary : pigment.vane);
  }
  const wing = g.finish('Hummingbird flight feathers', material);
  wing.geometry.setAttribute('uv', new Float32BufferAttribute(coords, 2));
  wing.position.set(sign * 0.053, 0.161, 0.039);
  return wing;
}

export function createHummingbird(color: HummingbirdColor, height: number) {
  const group = new Group(),
    g = new FaunaSculpt(),
    pigment = plumage[color];
  group.name = color + ' hummingbird';
  group.userData.soundSite = 'birds';
  const material = coatMaterial();
  material.roughness = 0.65;
  material.metalness = 0.09;
  const gorge = new Color(pigment.throat),
    crown = new Color(pigment.crown);
  g.coat(
    [
      [-0.153, 0.072, 0.004, 0.007],
      [-0.108, 0.085, 0.032, 0.032],
      [-0.068, 0.103, 0.054, 0.055],
      [-0.019, 0.125, 0.066, 0.07],
      [0.024, 0.143, 0.073, 0.08],
      [0.053, 0.166, 0.072, 0.085],
      [0.078, 0.191, 0.068, 0.081],
      [0.104, 0.21, 0.069, 0.074],
      [0.126, 0.218, 0.066, 0.064],
      [0.148, 0.224, 0.053, 0.049],
      [0.168, 0.227, 0.032, 0.029],
      [0.183, 0.228, 0.009, 0.012],
    ],
    pigment.back,
    pigment.crown,
    '#e9dfc7',
    28,
    (tint, z, top) => {
      const face = MathUtils.smoothstep(z, 0.052, 0.113);
      tint.lerp(crown, face);
      const throat = face * (1 - MathUtils.smoothstep(top, -0.04, 0.27));
      tint.lerp(gorge, throat);
    },
  );
  for (const sign of [-1, 1]) {
    birdEye(g, 0.059, 0.238, 0.133, sign);
    g.stroke(
      [
        [sign * 0.058, 0.222, 0.098],
        [sign * 0.066, 0.225, 0.114],
        [sign * 0.064, 0.226, 0.124],
      ],
      0.0026,
      '#b9cbb6',
    );
  }
  g.coat(
    [
      [0.147, 0.228, 0.017, 0.015],
      [0.2, 0.227, 0.011, 0.009],
      [0.314, 0.216, 0.004, 0.003],
      [0.332, 0.211, 0.001, 0.001],
    ],
    '#4c4a50',
    '#585259',
    '#987d72',
    12,
  );
  for (const sign of [-1, 1]) {
    // Tucked feet follow the belly during hovering.
    const x = sign * 0.027;
    g.taper(
      [
        [x, 0.086, 0.035],
        [x + 0.006, 0.066, 0.013],
        [x, 0.068, -0.008],
      ],
      [0.003, 0.004, 0.001],
      '#65515a',
    );
  }
  const tailFans = [-1, 1].map((side) => {
    const fan = new FaunaSculpt();
    for (let feather = 0; feather < 3; feather++) {
      const q = feather / 2;
      const face: Point = [side * 0.57, 0.8, 0.17];
      fan.feather(
        [side * (0.001 + q * 0.012), 0, 0],
        [side * (0.008 + q * 0.023), -0.032 - q * 0.027, -0.087],
        [side * (0.018 + q * 0.061), -0.059 - q * 0.06, -0.152 - q * 0.034],
        0.022, feather === 1 ? pigment.vane : pigment.primary, face,
      );
    }
    const mesh = fan.finish('Steering tail feathers', material);
    mesh.position.set(0, 0.078, -0.059);
    return mesh;
  });
  const flex = {value: 0};
  const silk = flightSilk(flex);
  const left = hummingbirdWing(-1, silk, color),
    right = hummingbirdWing(1, silk, color);
  const breast = g.finish('Iridescent breast', material);
  const flight = new Group();
  group.add(flight);
  flight.add(breast, left, right, ...tailFans);
  flight.name = 'Hummingbird hover';
  flight.rotation.order = 'YXZ';
  let nectar: (() => Readonly<Vector3> | null) | undefined;
  const target = new Vector3(), tip = new Vector3(), local = new Vector3();
  let approach = 0;
  const visitor = new VisitorLook();
  let previous = 0,
    greeting = -9;
  const compile = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    compile.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      float gorget = smoothstep(0.041,0.086,vGroom.z) * (1.0-smoothstep(0.184,0.220,vGroom.y));
      vec2 featherCell = vec2((abs(vGroom.x) - vGroom.z*0.54)/0.020, (vGroom.y - vGroom.z*0.29)/0.016);
      float row = floor(featherCell.y);
      float arc = fract(featherCell.y) - 0.61*pow((fract(featherCell.x+row*0.5)-0.5)*2.0,2.0);
      float featherResolution = 1.0-smoothstep(0.22,0.95,length(fwidth(featherCell)));
      float lip = smoothstep(0.03,0.19,arc) * (1.0-smoothstep(0.2,0.42,arc));
      float shadow = 1.0-smoothstep(0.0,0.17,abs(arc));
      outgoingLight *= 1.0 + gorget * featherResolution * (0.26*lip - 0.35*shadow);
      float crown = smoothstep(.15,.24,vGroom.y)*(1.-smoothstep(.125,.19,vGroom.z));
      float cheek = length((vGroom.yz-vec2(.236,.13))*vec2(1.1,1.));
      float eye = (1. - smoothstep(.014,.026,cheek)) * smoothstep(.05,.058,abs(vGroom.x));
      float light = 1.-smoothstep(.033,.069,cheek);
      outgoingLight *= 1.+(.325*lip-.153*shadow)*crown*featherResolution + .21*light*(1.-eye);
      outgoingLight += (vec3(.02,.068,.071)*lip + vec3(.011,.022,.021))*crown*featherResolution*(1.-eye);
      float velvet = pow(1.0-clamp(dot(normal,normalize(vViewPosition)),0.0,1.0),1.9);
      outgoingLight += gorget * velvet * vec3(0.14,0.16,0.2);
      #include <opaque_fragment>`,
    );
  };
  group.scale.setScalar(height / 0.285);
  return {
    group,
    greet(guest?: Readonly<Vector3>, flower?: () => Readonly<Vector3> | null) {
      nectar = flower;
      greeting = previous;
      visitor.begin(guest);
    },
    update(elapsed: number, reducedMotion = false) {
      const dt = MathUtils.clamp(elapsed-previous, 0, .1);
      previous = elapsed;
      const age = elapsed - greeting;
      const salute = Math.sin(Math.PI * MathUtils.clamp(age / 1.5, 0, 1)) ** 2;
      const calm = reducedMotion ? 0.25 : 1;
      // The tangent of the orbit belongs to the root. Face the visitor
      // inside it and dip toward the offered hand while hovering.
      const near = visitor.update(group, dt, age);
      // The gardener may be on a step or mid-turn. Follow the living
      // flower in the bird's local frame without moving the orbit anchor.
      if (age > 2.35 || reducedMotion || !near) nectar = undefined;
      const flower = nectar?.();
      if (flower && age > .52 && group.worldToLocal(local.copy(flower)).lengthSq() * group.scale.x**2 < 10) {
        target.copy(local);
        approach = MathUtils.smoothstep(age, .52, 1.13) * (1 - MathUtils.smoothstep(age, 1.53, 2.02));
      } else {
        // A step away withdraws the hand. Do not chase it, even if another
        // greeting starts before this one is finished.
        if (age > .72 && age < 1.98) nectar = undefined;
        approach = MathUtils.damp(approach, 0, 8.2, dt);
      }
      let bearing = visitor.angle;
      if (approach > .001) {
        const offset = Math.atan2(target.x, target.z) - bearing;
        bearing += Math.atan2(Math.sin(offset), Math.cos(offset)) * approach;
      }
      const hold = 1 - MathUtils.smoothstep(age, nectar ? 1.65 : .95, nectar ? 2.09 : 1.56);
      flight.rotation.y = MathUtils.damp(flight.rotation.y, near ? bearing*hold : 0, 11, dt);
      const advance = .213 * salute * calm;
      flight.position.set(advance*Math.sin(flight.rotation.y), -.082*salute*calm, advance*Math.cos(flight.rotation.y));
      flight.rotation.x = (.052*Math.sin(elapsed*2.65) + salute*.328)*calm;
      flight.rotation.z = (0.045 * Math.sin(elapsed * 2.1) + salute * 0.12) * calm;
      if (approach > .001) {
        // Two small dips into the flower. Match the vertex at the very
        // end of the bill, then lift away before the palm draws back.
        const lift = Math.sin((age - 1.17) * Math.PI / .32) ** 2;
        flight.rotation.x = MathUtils.lerp(flight.rotation.x, .84 - .175*lift, approach);
        tip.set(0, .211, .332).applyQuaternion(flight.quaternion);
        tip.subVectors(target, tip);
        tip.y += (.017 + .044*lift) / group.scale.x;
        flight.position.lerp(tip, approach);
      }
      for (const [i, fan] of tailFans.entries()) {
        fan.rotation.y = (i === 0 ? 1 : -1) * (0.06 + Math.sin(elapsed * 3.4) * 0.06 + salute * 0.51) * calm;
      }
      // Wings trace figure eights. A gentler arc keeps them readable in reduced motion.
      const phase = elapsed * (reducedMotion ? 11 : 46);
      flex.value = Math.cos(phase)*calm;
      const rise = 0.53 + Math.sin(phase) * (reducedMotion ? 0.15 : 0.79);
      left.rotation.z = -rise;
      right.rotation.z = rise;
      left.rotation.y = Math.cos(phase) * 0.43 * calm;
      right.rotation.y = -left.rotation.y;
      // Hover for the greeting, then ease back onto the same flight path.
      return calm * MathUtils.smoothstep(age, nectar ? 1.78 : 1.03, nectar ? 2.35 : 1.65);
    },
  };
}

export function createPerchedCrow(height: number) {
  const group = new Group(),
    body = new FaunaSculpt(),
    head = new FaunaSculpt();
  group.name = 'Perched crow';
  const material = coatMaterial();
  body.coat(
    [
      [-0.23, 0.115, 0.007, 0.016],
      [-0.148, 0.158, 0.064, 0.077],
      [-0.035, 0.182, 0.089, 0.105],
      [0.082, 0.204, 0.092, 0.111],
      [0.12, 0.236, 0.073, 0.09],
      [0.144, 0.285, 0.037, 0.034],
    ],
    '#434952',
    '#4c5361',
    '#586170',
  );
  const wings: Mesh[] = [];
  for (const sign of [-1, 1]) {
    const x = sign * 0.043;
    body.limb([x, 0.129, 0.037], [x, 0.027, 0.031], 0.009, 0.006, '#403c40');
    for (let toe = -1; toe <= 1; toe++) {
      body.stroke(
        [
          [x, 0.028, 0.028],
          [x + toe * 0.018, 0.015, 0.058],
          [x + toe * 0.029, 0.004, 0.079],
        ],
        0.005,
        '#3b393d',
      );
    }
    body.stroke(
      [
        [x, 0.025, 0.03],
        [x, 0.016, 0],
        [x - sign * 0.006, 0.007, -0.024],
      ],
      0.005,
      '#3b393d',
    );
    const wing = new FaunaSculpt();
    wing.oval([sign * 0.071, 0.19, -0.033], [0.034, 0.073, 0.153], '#3f4652', [-0.23, sign * 0.05, 0]);
    for (let i = 0; i < 6; i++) {
      const xx = sign * (0.095 - i * 0.009),
        z = -0.089 - i * 0.012;
      const start: Point = [xx, 0.217 + i * 0.002, 0.035];
      wing.feather(
        start,
        [xx, 0.182 - i * 0.005, z],
        [xx - sign * 0.025, 0.109 - i * 0.006, -0.211 - i * 0.008],
        0.017,
        i % 2 === 0 ? '#536373' : '#383d52', [sign, 0.19, 0],
      );
    }
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 4; i++) {
        const x = sign * (0.092 + row * 0.011),
          y = 0.249 - row * 0.027,
          z = 0.045 - i * 0.04;
        wing.taper(
          [
            [x * 0.88, y + 0.009, z + 0.024],
            [x, y, z],
            [x * 1.02, y - 0.017, z - 0.029],
          ],
          [0.002, 0.006, 0.001],
          row === 0 ? '#536474' : '#465866',
        );
      }
    }
    const mantle = wing.finish('Folded indigo primaries', material);
    mantle.geometry.translate(-sign * 0.065, -0.226, -0.044);
    mantle.position.set(sign * 0.065, 0.226, 0.044);
    wings.push(mantle);
  }
  for (let i = -2; i <= 2; i++) {
    body.feather(
      [i * 0.01, 0.153, -0.11],
      [i * 0.021, 0.105 - Math.abs(i) * 0.008, -0.202],
      [i * 0.028, 0.066 - Math.abs(i) * 0.018, -0.332 + Math.abs(i) * 0.017],
      0.021,
      i % 2 ? '#3e4754' : '#515b6a', [i * 0.24, 0.9, 0.1],
    );
  }
  head.coat(
    [
      [-0.088, -0.012, 0.007, 0.016],
      [-0.074, -0.002, 0.044, 0.055],
      [-0.028, 0.007, 0.075, 0.078],
      [0.018, 0.008, 0.08, 0.073],
      [0.055, 0.01, 0.063, 0.055],
      [0.085, 0.004, 0.037, 0.033],
      [0.1, -0.001, 0.02, 0.023],
    ],
    '#414e5c',
    '#44505c',
    '#525c63',
    24,
  );
  const lowerBill = new FaunaSculpt();
  lowerBill.coat(
    [
      [-0.007, 0.001, 0.025, 0.012],
      [0.037, 0.001, 0.028, 0.013],
      [0.09, -0.004, 0.017, 0.01],
      [0.143, -0.012, 0.002, 0.003],
    ],
    '#61525e',
    '#484851',
    '#43444b',
    16,
  );
  const beak = lowerBill.finish('Lower bill', material);
  beak.position.set(0, -0.015, 0.06);
  head.coat(
    [
      [0.057, -0.004, 0.039, 0.026],
      [0.104, -0.001, 0.032, 0.023],
      [0.17, -0.011, 0.016, 0.013],
      [0.209, -0.023, 0.002, 0.003],
    ],
    '#4c4b50',
    '#39393d',
    '#2d2d32',
    14,
  );
  for (const sign of [-1, 1]) {
    head.oval([sign * 0.069, 0.025, 0.035], [0.009, 0.016, 0.019], '#778a88');
    birdEye(head, 0.073, 0.024, 0.035, sign);
    for (let i = 0; i < 3; i++) {
      const y = -0.009 - i * 0.012;
      head.taper(
        [
          [sign * 0.069, y, 0.017],
          [sign * 0.074, y - 0.005, -0.026],
          [sign * 0.062, y - 0.012, -0.052],
        ],
        [0.002, 0.004, 0.001],
        i === 1 ? '#536472' : '#445461',
      );
    }
    head.stroke(
      [
        [sign * 0.036, 0.036, 0.069],
        [sign * 0.054, 0.042, 0.062],
        [sign * 0.063, 0.041, 0.04],
      ],
      0.005,
      '#576173',
    );
  }
  const brow = head.finish('Crow head and bill', material);
  brow.position.set(0, 0.315, 0.119);
  brow.add(beak);
  const perch = new Group();
  perch.add(body.finish('Crow mantle, toes and primaries', material), brow, ...wings);
  group.add(perch);
  const visitor = new VisitorLook();
  let previous = 0,
    greeting = -9;
  const variation = Math.random() * 6;
  group.scale.setScalar(height / 0.4);
  return {
    group,
    greet(guest?: Readonly<Vector3>) {
      greeting = previous;
      visitor.begin(guest);
    },
    update(elapsed: number, reducedMotion = false) {
      const dt = MathUtils.clamp(elapsed-previous, 0, .1);
      previous = elapsed;
      const calm = reducedMotion ? 0.26 : 1;
      const t = elapsed + variation,
        age = elapsed - greeting;
      const call =
        Math.sin(Math.PI * MathUtils.clamp(age / 0.62, 0, 1)) ** 2 +
        0.67 * Math.sin(Math.PI * MathUtils.clamp((age - 0.78) / 0.52, 0, 1)) ** 2;
      const settle = Math.max(0, 1 - ((t + 0.8) % 7.8) / 1.3);
      const hop = Math.sin(Math.PI * MathUtils.clamp((age - 1.4) / 0.39, 0, 1)) ** 2 * calm;
      const guest = visitor.update(group, dt, age);
      const watch = guest ? 1 - MathUtils.smoothstep(age, 1.39, 1.84) : 0;
      const pose = visitor.angle * watch;
      const pivot = MathUtils.smoothstep(age, .12, .374) * .7;
      perch.position.y = .08*hop + .04*watch*call*calm;
      perch.rotation.y = MathUtils.damp(perch.rotation.y, pose*pivot, 18, dt);
      const idle = (.285*Math.tanh(2.65*Math.sin(t*.68)) + .06*Math.sin(t*2.07))*calm;
      brow.rotation.y = MathUtils.damp(brow.rotation.y,
        MathUtils.clamp(pose - perch.rotation.y, -1.23, 1.23) + idle*(1-watch), 15, dt);
      brow.rotation.z = (0.13 * Math.sin(t * 1.12) + call * 0.11) * calm;
      brow.rotation.x = (0.08 * Math.sin(t * 0.78) - call * 0.29) * calm;
      beak.rotation.x = call * 0.47 * calm;
      for (const [i, wing] of wings.entries()) {
        const sign = i === 0 ? -1 : 1;
        wing.rotation.z =
          sign * calm * (0.035 + settle * (0.16 + 0.073 * Math.sin(t * 18)) + call * 0.18 + hop * 0.48);
        wing.rotation.y = sign * (call * 0.14 + hop * 0.2) * calm;
      }
    },
  };
}
