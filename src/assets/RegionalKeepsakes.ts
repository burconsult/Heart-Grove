import {
  BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, ExtrudeGeometry,
  Float32BufferAttribute, Group, LatheGeometry, Mesh, MeshStandardMaterial, Path,
  Shape, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3,
} from 'three';

import { GroveFigureSculpt } from './GroveFigureSculpt';
import { BLOOM_CHARM_RECIPE } from './PropRecipes';

type Point = [number, number, number];
type Pigment = MeshStandardMaterial;

function brass(color = '#d6ae66') {
  const metal = new MeshStandardMaterial({ color, metalness: 0.34, roughness: 0.37 });
  metal.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 vCasting;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvCasting = position;');
    shader.fragmentShader = 'varying vec3 vCasting;\n' + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec3 p = vCasting * 65.0;
      float stain = sin(p.y + 0.6 * cos(p.x)) * sin(p.x * 1.27 + 0.4 * sin(p.z)) * cos(p.z + 0.21 * p.y);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.64, 0.78, 0.79), 0.75 * smoothstep(0.31, 0.88, stain));
    `);
  };
  return metal;
}

function place(group: Group, geometry: BufferGeometry, material: Pigment, x = 0, y = 0, z = 0) {
  const mesh = new Mesh(geometry, material);
  mesh.position.set(x, y, z);
  group.add(mesh);
  return mesh;
}

function lathe(profile: [number, number][]) {
  return new LatheGeometry(profile.map(([radius, height]) => new Vector2(radius, height)), 28);
}

function thread(points: Point[], thickness = 0.012) {
  return new TubeGeometry(new CatmullRomCurve3(points.map(p => new Vector3(...p))), 20, thickness, 6, false);
}

function cutMetal(shape: Shape, depth = 0.032) {
  const geometry = new ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelThickness: 0.007, bevelSize: 0.007,
    bevelSegments: 2, curveSegments: 12, steps: 1,
  });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}

function siltKey() {
  const key = new Group();
  key.name = 'Silt Key';
  const metal = brass('#d5ac61'), raised = brass('#f3d68b');
  const enamel = new MeshStandardMaterial({ color: '#5d9f98', roughness: 0.3, emissive: '#497f73', emissiveIntensity: 0.16 });

  // The bow is pierced with a quatrefoil. Its opening is visible from either face.
  const bow = new Shape(), cutout = new Path();
  function quatrefoil(contour: Path, radius: number, lobes: number) {
    for (let i = 0; i < 80; i++) {
      const a = i * Math.PI / 40;
      const r = radius * (1 + lobes * Math.cos(a * 4));
      const x = r * Math.cos(a), y = 0.20 + r * Math.sin(a);
      if (i === 0) contour.moveTo(x, y);
      else contour.lineTo(x, y);
    }
    contour.closePath();
  }
  quatrefoil(bow, 0.113, 0.22);
  quatrefoil(cutout, 0.069, 0.27);
  bow.holes.push(cutout);
  place(key, cutMetal(bow), raised);
  const beadLine: Point[] = [];
  for (let i = 0; i <= 80; i++) {
    const a = i * Math.PI / 40, r = 0.096 * (1 + 0.22 * Math.cos(a * 4));
    beadLine.push([r * Math.cos(a), 0.20 + r * Math.sin(a), 0]);
  }
  const beading = new TubeGeometry(new CatmullRomCurve3(beadLine.map(p => new Vector3(...p))), 80, 0.004, 5);
  for (const face of [-1, 1]) place(key, beading, metal, 0, 0, 0.024 * face);

  place(key, new CylinderGeometry(0.023, 0.021, 0.37, 12), metal, 0, -0.09);
  for (const [y, radius, width] of [[0.068, 0.040, 0.033], [0.033, 0.035, 0.014], [-0.144, 0.03, 0.016]]) {
    place(key, new CylinderGeometry(radius, radius, width, 14), raised, 0, y);
  }
  const wards = new Shape();
  wards.moveTo(-0.005, -0.18); wards.lineTo(0.138, -0.18); wards.lineTo(0.138, -0.245);
  wards.lineTo(0.109, -0.245); wards.lineTo(0.109, -0.217); wards.lineTo(0.081, -0.217);
  wards.lineTo(0.081, -0.26); wards.lineTo(0.051, -0.26); wards.lineTo(0.051, -0.225);
  wards.lineTo(-0.005, -0.225); wards.closePath();
  place(key, cutMetal(wards, 0.027), metal);
  const gem = new SphereGeometry(0.019, 12, 8);
  for (const face of [-1, 1]) place(key, gem, enamel, 0, 0.088, face * 0.022).scale.set(1, 1.24, 0.47);
  key.rotation.z = -0.39;
  key.scale.setScalar(1.22);
  return key;
}

function foxBell() {
  const bell = new Group();
  bell.name = 'Fox Bell';
  const bronze = brass('#b37e55'), rim = brass('#f0c37c'), dark = brass('#755143');
  const cord = new MeshStandardMaterial({ color: '#87514b', roughness: 0.87 });
  // The profile returns up the inside of the skirt, leaving the clapper exposed.
  const profile: [number, number][] = [
    [0.057, 0.19], [0.084, 0.175], [0.106, 0.144], [0.12, 0.101], [0.137, -0.03],
    [0.177, -0.118], [0.202, -0.143], [0.205, -0.16], [0.193, -0.171], [0.18, -0.154],
    [0.149, -0.106], [0.11, -0.008], [0.089, 0.128], [0, 0.135],
  ];
  place(bell, lathe(profile.reverse()), bronze);
  for (const [radius, thickness, y] of [[0.198, 0.009, -0.152], [0.173, 0.0038, -0.108], [0.101, 0.0038, 0.148]]) {
    const bead = place(bell, new TorusGeometry(radius, thickness, 8, 32), rim, 0, y);
    bead.rotation.x = Math.PI / 2;
  }
  place(bell, new CylinderGeometry(0.011, 0.012, 0.20, 8), dark, 0, -0.072);
  place(bell, new SphereGeometry(0.046, 14, 10), dark, 0, -0.183);
  place(bell, new TorusGeometry(0.040, 0.011, 8, 20), rim, 0, 0.216);
  place(bell, thread([[-0.014, 0.236, 0.007], [-0.067, 0.258, 0.038], [-0.11, 0.184, 0.074], [-0.148, 0.173, 0.061]], 0.011), cord);

  const foxHead = new Shape();
  foxHead.moveTo(0, -0.088); foxHead.quadraticCurveTo(0.034, -0.054, 0.068, -0.043);
  foxHead.lineTo(0.064, 0.044); foxHead.lineTo(0.027, 0.012); foxHead.quadraticCurveTo(0, 0.022, -0.027, 0.012);
  foxHead.lineTo(-0.064, 0.044); foxHead.lineTo(-0.068, -0.043); foxHead.quadraticCurveTo(-0.034, -0.054, 0, -0.088);
  const stamp = cutMetal(foxHead, 0.009);
  for (const side of [-1, 1]) {
    const relief = place(bell, stamp, rim, 0, -0.002, side * 0.139);
    relief.rotation.set(side * -0.25, side === -1 ? Math.PI : 0, 0);
    for (const eye of [-1, 1]) {
      const almond = place(bell, new SphereGeometry(0.009, 10, 6), dark, eye * 0.028, -0.029, side * 0.154);
      almond.scale.set(1.34, 0.50, 0.6);
      almond.rotation.z = eye * 0.34;
    }
  }
  bell.rotation.z = -0.14;
  bell.scale.setScalar(1.34);
  return bell;
}

function mooncapVial() {
  const vial = new Group();
  vial.name = 'Mooncap Vial';
  const jade = new MeshStandardMaterial({ color: '#a0dfc6', transparent: true, opacity: 0.28, depthWrite: false, roughness: 0.21 });
  const draught = new MeshStandardMaterial({ color: '#64bfa9', emissive: '#408668', emissiveIntensity: 0.33, roughness: 0.31 });
  const cork = new MeshStandardMaterial({ color: '#a77654', roughness: 0.93 });
  const spores = new MeshStandardMaterial({ color: '#f2e5a7', emissive: '#c4d579', emissiveIntensity: 0.54, roughness: 0.5 });
  const copper = brass('#d1a175');
  const outline: [number, number][] = [
    [0, -0.225], [0.096, -0.219], [0.125, -0.185], [0.139, -0.096], [0.137, 0.04],
    [0.124, 0.085], [0.077, 0.128], [0.063, 0.146], [0.063, 0.208], [0.074, 0.215], [0.073, 0.23], [0.056, 0.23],
  ];
  place(vial, lathe(outline), jade).renderOrder = 1;
  const glint = new MeshStandardMaterial({ color: '#dff4db', transparent: true, opacity: 0.64, depthWrite: false, roughness: 0.25 });
  place(vial, thread([[-0.090, 0.095, 0.072], [-0.103, 0.061, 0.083], [-0.111, 0.024, 0.083]], 0.004), glint).renderOrder = 2;
  place(vial, lathe([[0, -0.211], [0.087, -0.206], [0.117, -0.165], [0.125, -0.070], [0.123, -0.044], [0, -0.052]]), draught);
  place(vial, new CylinderGeometry(0.063, 0.055, 0.080, 14), cork, 0, 0.245);
  for (const [y, radius] of [[0.153, 0.064], [0.176, 0.064], [-0.202, 0.108]]) {
    const ring = place(vial, new TorusGeometry(radius, 0.008, 7, 24), copper, 0, y);
    ring.rotation.x = Math.PI / 2;
  }
  const bead = new SphereGeometry(0.013, 10, 6);
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4, r = 0.082 - i * 0.003;
    const seed = place(vial, bead, spores, r * Math.cos(a), -0.084 + i * 0.013, r * Math.sin(a));
    seed.scale.setScalar(0.65 + 0.35 * Math.sin(i * 1.1) ** 2);
  }
  place(vial, thread([[0.043, 0.169, 0.04], [0.098, 0.172, 0.034], [0.137, 0.106, 0.061], [0.151, 0.064, 0.053]], 0.006), cork);
  place(vial, bead, copper, 0.151, 0.051, 0.053).scale.set(0.94, 1.62, 0.65);
  vial.rotation.z = 0.12;
  vial.scale.setScalar(1.35);
  return vial;
}

function bluePennant() {
  const pennant = new Group();
  pennant.name = 'Blue Pennant';
  const cloth = new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, roughness: 0.92 });
  const spar = new MeshStandardMaterial({ color: '#97714f', roughness: 0.81 });
  const flax = brass('#ebcd8d');
  const geometry = new BufferGeometry(), positions: number[] = [], colors: number[] = [], indices: number[] = [];
  const tint = new Color(), sunlitCloth = new Color('#a6d5e2');
  const position = (t: number, v: number): Point => {
    const fork = t * t * Math.max(0, 1 - Math.abs(v * 2 - 1));
    return [-0.245 + t * 0.55 - fork * 0.12, 0.16 - v * (0.27 - 0.07 * t) - 0.11 * t + 0.018 * Math.sin(t * 5),
      t * (0.048 * Math.sin(t * 7.4 + v * 1.45) + 0.021 * Math.sin(t * 11.5))];
  };
  const bands = [0, 0.035, 0.07, 0.29, 0.49, 0.72, 0.935, 0.97, 1];
  for (let col = 0; col <= 20; col++) {
    for (const v of bands) {
      const t = col / 20;
      positions.push(...position(t, v));
      tint.set('#568ccd').lerp(sunlitCloth, 0.24 + 0.31 * Math.cos(t * 6 + v * 1.7));
      if (v <= 0.035 || v >= 0.97 || col === 0) tint.set('#ead39b');
      colors.push(tint.r, tint.g, tint.b);
    }
    if (!col) continue;
    for (let row = 0; row < bands.length - 1; row++) {
      const a = (col - 1) * bands.length + row, b = a + bands.length;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  place(pennant, geometry, cloth);
  // The little windrose follows both faces of the sail.
  const rose = new Shape();
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8, r = i % 2 ? 0.014 : i % 4 ? 0.037 : 0.064;
    if (i === 0) rose.moveTo(r, 0); else rose.lineTo(r * Math.cos(a), r * Math.sin(a));
  }
  rose.closePath();
  const emblem = cutMetal(rose, 0.001);
  for (const side of [-1, 1]) {
    const [x, y, z] = position(0.27, 0.47);
    const mark = place(pennant, emblem, flax, x, y, z + side * 0.009);
    mark.scale.z = 0.4;
  }
  place(pennant, new CylinderGeometry(0.014, 0.017, 0.59, 10), spar, -0.25, -0.043);
  for (const y of [0.159, -0.101]) {
    const knot = place(pennant, new TorusGeometry(0.017, 0.006, 6, 12), flax, -0.25, y);
    knot.rotation.x = Math.PI / 2;
  }
  place(pennant, new SphereGeometry(0.027, 12, 8), flax, -0.25, 0.25);
  pennant.rotation.z = 0.15;
  return pennant;
}

/** A heart-shaped enamel seed in a rolled brass bezel. Its inlay is legible on both faces. */
export function createBloomCharm(accent: string) {
  const charm = new Group();
  charm.name = 'Bloom Charm';
  const heart = new Shape();
  heart.moveTo(0, 0.09);
  heart.bezierCurveTo(-0.083, 0.215, -0.229, 0.147, -0.214, 0.038);
  heart.bezierCurveTo(-0.206, -0.05, -0.091, -0.133, 0, -0.209);
  heart.bezierCurveTo(0.087, -0.137, 0.209, -0.049, 0.214, 0.038);
  heart.bezierCurveTo(0.229, 0.147, 0.083, 0.215, 0, 0.09);
  const bezel = brass(BLOOM_CHARM_RECIPE.palette.trim);
  const medallion = place(charm, cutMetal(heart, 0.060), bezel);
  medallion.name = 'Heart-shaped brass setting';
  const enamel = new MeshStandardMaterial({color: accent, emissive: accent,
    emissiveIntensity: BLOOM_CHARM_RECIPE.glowIntensity, metalness: 0.08, roughness: 0.28});
  // A shallow gradient under the glaze, with a glint along the top of each lobe.
  enamel.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec2 vGlaze;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvGlaze = position.xy;');
    shader.fragmentShader = 'varying vec2 vGlaze;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec2 p = vec2(abs(vGlaze.x), vGlaze.y);
      float arc = length((p - vec2(.111,.043)) * vec2(1.,.91));
      float shine = (1. - smoothstep(.001,.009,abs(arc-.077))) * smoothstep(.068,.118,p.y);
      outgoingLight *= mix(vec3(.54,.38,.32), vec3(1.,.94,.85), smoothstep(-.21,.12,p.y));
      outgoingLight += vec3(.62,.56,.42)*shine;
      #include <opaque_fragment>
    `);
  };
  place(charm, cutMetal(heart, 0.080), enamel).scale.set(0.88, 0.86, 1);
  place(charm, new TorusGeometry(0.029, 0.008, 7, 20), bezel, 0, 0.142);
  const sprig = new GroveFigureSculpt();
  const rim = heart.getSpacedPoints(40);
  for (const face of [-1, 1]) {
    const z = face * 0.05;
    sprig.stroke(rim.map(({x,y}) => [x * .948, y * .944, face * .037]), .005, '#ffde8c');
    sprig.stroke([[0, -0.142, z], [-0.014, -0.082, z], [0.016, -0.015, z], [0.027, 0.044, z]], 0.005, '#366453');
    sprig.oval([-0.046, -0.043, z], [0.021, 0.053, 0.008], '#268376', [0, 0, 0.79]);
    sprig.oval([0.049, -0.014, z], [0.017, 0.044, 0.008], '#3d9172', [0, 0, -0.92]);
    for (let i = 0; i < 6; i++) {
      const angle = i * Math.PI / 3;
      sprig.oval([0.026 + Math.sin(angle) * 0.027, 0.037 + Math.cos(angle) * 0.027, z],
        [0.015, 0.025, 0.009], i % 2 ? '#ae3359' : '#e64d5b', [0, 0, -angle]);
    }
    sprig.oval([0.026, 0.037, z + face * 0.009], [0.015, 0.015, 0.009], '#ffcf60');
    for (const side of [-1, 1]) {
      sprig.oval([side * .126, .013, z], [.009,.016,.007], '#ffe7a1');
      sprig.oval([side * .102, -.026, z], [.006,.006,.006], '#fff0c2');
    }
  }
  const inlay = new MeshStandardMaterial({vertexColors: true, roughness: 0.43});
  inlay.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>',
      'outgoingLight += diffuseColor.rgb * .39;\n#include <opaque_fragment>');
  };
  charm.add(sprig.finish('Pressed flower inlay', inlay));
  return charm;
}

function lostRibbon() {
  const ribbon = new GroveFigureSculpt();
  for (const side of [-1, 1]) {
    const loop: Point[][] = [], band: Point[][] = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16, arch = Math.sin(Math.PI * t);
      const x = side * (0.023 + arch * 0.19);
      const y = 0.064 + arch * 0.066 + Math.sin(t * Math.PI * 2) * 0.043;
      const z = 0.004 + 0.086 * Math.sin(t * Math.PI * 2);
      const w = 0.015 + arch * 0.019;
      loop.push([[x, y - w, z], [x, y + w, z]]);
      band.push([[x, y + w * 0.62, z + 0.002], [x, y + w * 0.8, z + 0.002]]);
    }
    ribbon.fabric(loop, '#da897c');
    ribbon.fabric(band, '#f0c193');
    const tail: Point[][] = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8, x = side * (0.011 + 0.095 * t + 0.033 * Math.sin(t * 3.8));
      const y = 0.052 - t * (side === 1 ? 0.28 : 0.215);
      const z = 0.026 * Math.sin(t * 5.1 + side);
      tail.push([[x - 0.028, y, z], [x, y + (i === 8 ? 0.034 : 0), z + 0.011], [x + 0.028, y - 0.006, z]]);
    }
    ribbon.fabric(tail, side === 1 ? '#cc7d74' : '#c3897a');
  }
  ribbon.oval([0, 0.066, 0], [0.033, 0.042, 0.038], '#d7ab78', [0, 0, 0.22]);
  const group = new Group();
  group.name = 'Lost Ribbon';
  group.add(ribbon.finish('Woven festival bow', new MeshStandardMaterial({vertexColors: true, roughness: 0.88})));
  return group;
}

export function createRegionalKeepsake(id: string): Group | undefined {
  switch (id) {
    case 'echo-heart-lost-ribbon': return lostRibbon();
    case 'echo-sunken-brass-key': return siltKey();
    case 'echo-cinder-fox-bell': return foxBell();
    case 'echo-hollow-mooncap-vial': return mooncapVial();
    case 'echo-cloudmill-blue-pennant': return bluePennant();
  }
}
