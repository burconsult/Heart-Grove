import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, MathUtils, Matrix4, Mesh, MeshDepthMaterial, MeshStandardMaterial, Raycaster, RGBADepthPacking, SRGBColorSpace, TextureLoader, Vector3, Vector4,
  type Texture,
  type Object3D,
} from 'three';
import { GroveFigureSculpt, type Point } from './GroveFigureSculpt';
import { createCapeSpark } from './CapeSpark';
import { createBotanistSatchel } from './GardenerSatchel';
import mantlePatternUrl from './GardenerMantle.svg?url';

const saffron = new Color('#d98935');
let mantlePattern: Promise<Texture | null> | undefined;

function loadMantlePattern(): Promise<Texture | null> {
  // All gardeners share the decoded print. A failed request leaves their dyed wool visible.
  mantlePattern ??= new TextureLoader().loadAsync(mantlePatternUrl).then(texture => {
    texture.colorSpace = SRGBColorSpace;
    // V increases from the pinned neckline to the free hem.
    texture.flipY = false;
    return texture;
  }).catch(() => {
    mantlePattern = undefined;
    return null;
  });
  return mantlePattern;
}

const panels = 54, rows = 26;

/** One continuous open-front mantle. Its neckline wraps the clavicles, then the two
 * leading edges sweep around the arms, with a shorter return behind the specimen bag. */
function cutTravellersCape() {
  const positions: number[] = [], colors: number[] = [], triangles: number[] = [];
  const loose: number[] = [], stitches: number[] = [], shoulders: number[] = [];
  const color = new Color();

  for (let r = 0; r <= rows + 1; r++) {
    const t = Math.min(1, r / rows);
    const roll = r > rows ? 0.0045 : 0;
    const shoulder = 1 - Math.exp(-18 * t);
    const open = Math.min(1, Math.max(0, (t - 0.07) / 0.49));
    const skirt = open * open * (3 - 2 * open);
    // The leading edges cross at the upper chest before falling to either side of the arms.
    const opening = Math.min(1, t / 0.53);
    const drape = opening * opening * (3 - 2 * opening);
    const startAngle = -3.57 + 1.74 * drape;
    const endAngle = 3.74 - 2.36 * drape;

    for (let i = 0; i <= panels; i++) {
      const u = i / panels;
      const angle = startAngle + u * (endAngle - startAngle);
      const wing = (1 - u) ** 1.4;
      const back = (Math.cos(angle) + 1) * 0.5;
      const bagSide = Math.max(0, (u - 0.56) / 0.44);
      const cutaway = bagSide * bagSide * (3 - 2 * bagSide) * skirt;
      const fold = Math.cos(u * 33 + 1.9 * t + 0.72 * Math.sin(8.7 * u - 2.2 * t));
      // A broad diagonal fold runs down from the fastened shoulder into the free skirt.
      const bias = (u - (0.62 - 0.38 * t)) / 0.112;
      const biasFold = Math.exp(-bias * bias) - 0.55 * Math.exp(-((bias + 0.92) ** 2) * 2.6);
      const relief = fold * (0.006 * shoulder + 0.037 * t * t) + biasFold * 0.10 * shoulder * t;

      const hem = 0.913 - 0.056 * wing - 0.080 * bagSide + 0.058 * Math.cos(u * 22 - 0.58) + 0.026 * Math.cos(u * 38 + 0.7);
      const width = 0.102 + 0.169 * shoulder + 0.073 * t + relief - roll;
      // The outer lap travels in front of the buttoned underlap where the two panels cross.
      const upperLap = Math.max(0, 1 - 4 * t) * u ** 8;
      const depth = 0.089 + 0.076 * shoulder + 0.083 * t + relief - roll + 0.023 * upperLap;
      const flaredSkirt = Math.max(0, (t - 0.56) / 0.44) ** 2;
      let x = Math.sin(angle) * width - wing * 0.164 * t * t - cutaway * 0.153 + bagSide * flaredSkirt * 0.21;
      const backOfBag = Math.min(1, Math.max(0, (x + 0.02) / 0.14));
      const bagContact = skirt * Math.min(1, Math.max(0, (0.91 - t) / 0.18)) * backOfBag * backOfBag;
      const freeZ = -Math.cos(angle) * depth - back * (0.023 * shoulder + 0.156 * t * t) - wing * 0.059 * t + 0.055 * cutaway;
      // At the hip the bag hangs on the outside, pressing this side of the fabric towards the coat.
      let z = freeZ + Math.max(0, -0.098 - freeZ) * bagContact;
      const y = 0.049 - hem * t - 0.021 * shoulder * Math.sin(angle) ** 2 + 0.018 * t * fold + roll;
      // Fit the outside of the cloth along rays from the spine. Adjacent threads keep the
      // same outward direction even when the leading edge passes over the centre of the arm.
      const armY = -0.055 - y;
      if (armY > -0.040 && armY < 0.40) {
        const centre = 0.175 + 0.20 * MathUtils.clamp(armY, 0, 0.29);
        const taper = 1 - MathUtils.smoothstep(armY, 0.23, 0.40);
        const radius = 0.098 * taper * Math.min(1, 0.59 + (armY + 0.04) * 6.4);
        const distance = Math.hypot(x, z - 0.012);
        const nx = x / distance, nz = (z - 0.012) / distance;
        const chord = radius * radius - (centre * nz) ** 2;
        if (chord > 0) {
          const outer = centre * Math.abs(nx) + Math.sqrt(chord);
          const pull = Math.max(0, outer - distance) * MathUtils.smoothstep(chord, 0, 0.0012);
          x += nx * pull;
          z += nz * pull;
        }
      }
      positions.push(x, y, z);
      // Fabric on the upper sleeve follows the rotating arm, fading back into the anchored
      // neckline, body and free hem. This also keeps the cuff clear during a wave.
      const xFromArm = Math.abs(x) - 0.175 - MathUtils.clamp(armY, 0, 0.32) * 0.18;
      const nearArm = 1 - MathUtils.smoothstep(Math.hypot(xFromArm, z - 0.005), 0.108, 0.22);
      const weight = nearArm * MathUtils.smoothstep(armY, -0.035, 0.045)
        * (1 - MathUtils.smoothstep(armY, 0.265, 0.57));
      shoulders.push(x < 0 ? weight : 0, x > 0 ? weight : 0);
      loose.push(t * t * (0.26 + 0.74 * wing));
      stitches.push(u, r > rows ? 0.993 : t);
      const occlusion = (r > rows ? 0.64 : 0.81) + 0.14 * fold * (0.26 + 0.74 * t) + 0.055 * wing;
      color.setRGB(occlusion, occlusion * (0.96 + 0.04 * t), occlusion * (0.88 + 0.09 * t));
      colors.push(color.r, color.g, color.b);
      if (r && i) {
        const d = r * (panels + 1) + i, b = d - panels - 1;
        triangles.push(b - 1, b, d - 1, b, d, d - 1);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setAttribute('looseCloth', new Float32BufferAttribute(loose, 1));
  geometry.setAttribute('shoulderWeights', new Float32BufferAttribute(shoulders, 2));
  geometry.setAttribute('uv', new Float32BufferAttribute(stitches, 2));
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  geometry.boundingSphere!.radius += 0.29;
  return geometry;
}

/** Sew the hood rolled down, with a dark lining and two offset folds across the back. */
function foldedHood(material: MeshStandardMaterial, cloth: Mesh) {
  const cowl = new GroveFigureSculpt(), sides = 36;
  const folds: Point[][] = Array.from({ length: 8 }, () => []);
  for (let i = 0; i <= sides; i++) {
    const a = i * Math.PI * 2 / sides, back = (1 - Math.cos(a)) / 2;
    const twist = Math.sin(a) * 0.021;
    const front = 1 - back;
    const side = Math.abs(Math.sin(a));
    const gathers = Math.cos(a * 3.0 - 0.8) + 0.35 * Math.cos(a * 6.0);
    for (const [r, [x, z, y, drop]] of [
      [0.081, 0.078, 0.027, 0.022], [0.106, 0.10, 0.078, 0.01],
      [0.135, 0.129, 0.088, -0.025], [0.15, 0.157, 0.049, 0.01],
      [0.145, 0.141, 0.024, 0.048], [0.184, 0.178, -0.007, 0.083],
      [0.173, 0.157, -0.016, 0.12], [0.195, 0.197, -0.027, 0.2],
    ].entries()) {
      const hem = r / 7;
      const fall = 0.037 * front ** 3 + 0.028 * side ** 2 * hem + 0.012 * gathers * hem;
      const frontTuck = 0.044 * front ** 3 * hem ** 2;
      folds[r].push([Math.sin(a) * (x + hem * 0.009 * gathers), y - drop * back ** 3 + twist - fall,
      Math.cos(a) * (z + 0.011 * hem * gathers) - 0.02 * back - frontTuck]);
    }
  }
  const colors = ['#55361f', '#97602f', '#c79551', '#aa7035', '#82522a', '#c68a43', '#94602f', '#bb7d36'];
  const panel = new BufferGeometry(), positions: number[] = [], tint: number[] = [], indices: number[] = [];
  for (const [r, fold] of folds.entries()) {
    const shade = new Color(colors[r]);
    for (let i = 0; i < sides; i++) {
      positions.push(...fold[i]);
      const dye = 0.94 + 0.055 * Math.cos(4 * i * Math.PI / sides + r * 0.7);
      tint.push(shade.r * dye, shade.g * dye, shade.b * dye);
      if (r) {
        const a = (r - 1) * sides + i, b = (r - 1) * sides + (i + 1) % sides;
        indices.push(a, a + sides, b, b, a + sides, b + sides);
      }
    }
  }
  panel.setAttribute('position', new Float32BufferAttribute(positions, 3));
  panel.setAttribute('color', new Float32BufferAttribute(tint, 3));
  panel.setIndex(indices);
  panel.computeVertexNormals();
  cowl.append(panel, '#ffffff');
  const boundEdge = folds[7].map(([x, y, z]): Point => [x * 1.003, y + 0.003, z * 1.005]);
  cowl.stroke(boundEdge.slice(sides / 4, 3 * sides / 4 + 1), 0.0032, '#dfab60');
  // The triangular hood bag lies over the shoulders with a scooped opening and a centre seam.
  const hoodBack: Point[][] = [
    [[-0.14, 0.021, -0.087], [-0.074, 0.017, -0.144], [0.004, -0.022, -0.186], [0.082, 0.009, -0.144], [0.145, 0.014, -0.09]],
    [[-0.153, -0.012, -0.109], [-0.083, -0.046, -0.185], [0.008, -0.079, -0.218], [0.086, -0.042, -0.181], [0.157, -0.021, -0.112]],
    [[-0.114, -0.086, -0.17], [-0.057, -0.116, -0.207], [0.016, -0.143, -0.234], [0.066, -0.111, -0.208], [0.127, -0.09, -0.163]],
    [[-0.112, -0.108, -0.175], [-0.056, -0.143, -0.214], [0.015, -0.164, -0.234], [0.061, -0.148, -0.212], [0.101, -0.112, -0.181]],
    [[-0.085, -0.127, -0.186], [-0.043, -0.163, -0.214], [0.013, -0.183, -0.231], [0.055, -0.163, -0.212], [0.086, -0.137, -0.187]],
  ];
  for (const [i, row] of hoodBack.entries()) {
    const t = i / (hoodBack.length - 1);
    for (const point of row) point[2] -= 0.031 + 0.042 * t;
  }
  // The folded sides connect the outer bag of the hood to the neckline and shoulder cloth.
  for (const last of [0, 4]) {
    cowl.fabric(hoodBack.map(row => {
      const [x, y, z] = row[last];
      return [[x, y, z], [x * 0.85, y + 0.016, z + 0.064]];
    }), '#986535');
  }
  const hoodShades = ['#b67a3b', '#c38a46', '#a76e35', '#bc8140'];
  for (const [i, shade] of hoodShades.entries()) cowl.fabric([hoodBack[i], hoodBack[i + 1]], shade);
  cowl.stroke(hoodBack[0], 0.0055, '#e2aa58');
  cowl.stroke(hoodBack[4], 0.0027, '#cc9350');
  // Sample the actual crossed chest panels to seat both hammered brass fasteners flush with the wool.
  const claspSeat = new Vector3();
  for (const x of [-0.104, 0.103]) {
    const ray = new Raycaster(new Vector3(x, -0.038, 1), new Vector3(0, 0, -1));
    const hit = ray.intersectObject(cloth, false)[0];
    if (!hit?.face) continue;
    const normal = hit.face.normal.clone();
    if (normal.z < 0) normal.negate();
    const along = new Vector3(0, 1, 0).cross(normal).normalize();
    const up = normal.clone().cross(along);
    const p = hit.point.clone().addScaledVector(normal, 0.0014);
    const point = (dx: number, dy: number, height: number): Point => p.clone()
      .addScaledVector(along, dx).addScaledVector(up, dy).addScaledVector(normal, height).toArray();
    const buttonRows = [[0.029, 0], [0.029, 0.0035], [0.025, 0.007], [0.021, 0.0075],
      [0.019, 0.0045], [0.002, 0.0055]].map(([radius, height]) => Array.from({ length: 25 }, (_, i) => {
      const a = i * Math.PI / 12;
      return point(radius * Math.cos(a), radius * Math.sin(a), height);
    }));
    for (const [i, metal] of ['#86572b', '#c4934a', '#dbae65', '#97662f', '#b88648'].entries()) {
      cowl.fabric([buttonRows[i], buttonRows[i + 1]], metal);
    }
    if (x > 0) claspSeat.copy(p).addScaledVector(normal, 0.0075);
    else cowl.stroke([point(-0.005, -0.008, 0.006), point(-0.010, 0.002, 0.007),
      point(0.005, 0.010, 0.007), point(0.008, 0.002, 0.007), point(-0.005, -0.008, 0.006)], 0.0018, '#e0ad62');
  }
  return { hood: cowl.finish('Folded travel hood', material), claspSeat };

}

export function createGardenerOutfit(accent: string) {
  const root = new Group();
  root.name = 'gardener-travelling-mantle';
  const fabric = new MeshStandardMaterial({ color: saffron, vertexColors: true, side: DoubleSide, roughness: 0.97 });
  const gardenFlowers = { value: new Vector4(0,0,0,0) }, time = { value: 0 }, stride = { value: 0 };
  const blossomTargets = new Vector4(0,0,0,0);
  const cloth = new Mesh(cutTravellersCape(), fabric);
  const spark = createCapeSpark(cloth.geometry, 12*(panels+1)+panels/2);
  const embroidery = { value: new Color(accent) };
  const leftArm = { value: new Matrix4() }, rightArm = { value: new Matrix4() };
  const rotateArm = new Matrix4();
  const shoulders: { arm: Object3D; pose: Matrix4; pivot: Matrix4; inverse: Matrix4; }[] = [];
  const animateCloth: MeshStandardMaterial['onBeforeCompile'] = shader => {
    shader.uniforms.coatLeftArm = leftArm;
    shader.uniforms.coatRightArm = rightArm;
    shader.uniforms.mantleTime = time;
    shader.uniforms.mantleStride = stride;
    shader.vertexShader = 'varying vec2 vStitch; attribute float looseCloth; attribute vec2 shoulderWeights; uniform mat4 coatLeftArm, coatRightArm; uniform float mantleTime, mantleStride;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vStitch = uv;
        transformed += ((coatLeftArm * vec4(position, 1.0)).xyz - position) * shoulderWeights.x
          + ((coatRightArm * vec4(position, 1.0)).xyz - position) * shoulderWeights.y;
        // A narrow travelling crease chases the broad swing of the cloth.
        float flutter = sin(23.*uv.x - 7.*mantleTime + 5.*uv.y);
        transformed.y += looseCloth * flutter * (.008 + mantleStride*.025);
        float ripple = sin(uv.x * 6.8 + uv.y * 3.3 - mantleTime * 2.4);
        float gust = sin(mantleTime * 1.1 + uv.y * 2.0);
        transformed.x -= looseCloth * (gust * 0.048 + 0.24 * mantleStride);
        transformed.z += looseCloth * (ripple * (0.032 + 0.066 * mantleStride) - 0.205 * mantleStride);
        transformed.y += looseCloth * (0.044 * gust + 0.135 * mantleStride);
      `);
    shader.vertexShader = shader.vertexShader.replace('#include <beginnormal_vertex>', `
      #include <beginnormal_vertex>
      objectNormal += (mat3(coatLeftArm) * normal - normal) * shoulderWeights.x
        + (mat3(coatRightArm) * normal - normal) * shoulderWeights.y;
    `);
  };
  fabric.userData.finish = 'mantle';
  fabric.onBeforeCompile = (shader, renderer) => {
    animateCloth(shader, renderer);
    shader.uniforms.mantleBlooms = gardenFlowers;
    shader.uniforms.sparkHeat = spark.heat;
    shader.uniforms.sparkBreath = spark.breath;
    shader.uniforms.threadColor = embroidery;
    shader.fragmentShader = 'varying vec2 vStitch; uniform vec4 mantleBlooms; uniform vec3 threadColor; uniform float sparkHeat, sparkBreath;\n' +
      shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        float u = vStitch.x, v = vStitch.y;
        // The front edges fold back into a wider facing at the shoulder pin and taper below the wrist.
        float selvage = min(u, 1.0 - u);
        float facingWidth = mix(0.074, 0.016, smoothstep(0.11, 0.54, v));
        float facing = 1.0 - smoothstep(facingWidth - 0.003, facingWidth + 0.002, selvage);
        float foldShade = smoothstep(0.0, 0.006, selvage-facingWidth) * (1.0-smoothstep(0.006,0.025,selvage-facingWidth));
        // Keep the grain and the pale sprig printed on the wool, with a deeper
        // dip-dyed hem and matching lapels for the gardener's chosen glow.
        float dye = smoothstep(.04,.55,length(threadColor - vec3(.913,.658,.258)));
        float thread = max(facing,smoothstep(.82,.92,v));
        float lightness = dot(diffuseColor.rgb, vec3(.48,.43,.09));
        vec3 wool = mix(vec3(.024,.048,.048),threadColor,.9) * (lightness * 1.42);
        float preservePrint = 1.0 - smoothstep(.39,.68,diffuseColor.b);
        diffuseColor.rgb = mix(diffuseColor.rgb,wool,dye * preservePrint * (.81 + .17*thread));
        diffuseColor.rgb *= mix(vec3(1.0), vec3(1.18, 1.12, 0.99), facing) * (1.0 - 0.21 * foldShade);
        float edgeStitch = 1.0 - smoothstep(0.001, 0.0035 + fwidth(u), abs(selvage - facingWidth));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.69, 0.56 * edgeStitch);
        // The lining is a deeper madder wool. The earned garden flowers sit above the woven hem.
        if (!gl_FrontFacing) diffuseColor.rgb *= vec3(0.78, 0.64, 0.55);
        // A short garland across the back keeps even the last flower
        // clear of the satchel on the folded right-hand panel.
        int index = int(clamp(floor((u-.302)/.094),0.,3.));
        float opened = mantleBlooms[index];
        float center = float(index)*.094+.349;
        float drop = .82 - 1.18 * (center-.486) * (center-.486);
        vec2 bud = vec2((u-center)*12.2,(v-drop)*11.6) / max(.18,opened);
        float radius = length(bud);
        float blur = min(.18,.028 + fwidth(radius)*.41);
        float lobes = index == 0 ? 7. : index == 1 ? 5. : index == 2 ? 4. : 6.;
        float petal = radius - .094*cos((atan(bud.y,bud.x)+1.57)*lobes);
        float flower = (1.-smoothstep(.40-blur,.40+blur,petal))*opened;
        vec3 petals = index == 0 ? vec3(.022,.68,.63) : index == 1 ? vec3(.98,.055,.036) :
                      index == 2 ? vec3(.49,.08,.94) : vec3(.042,.34,.94);
        vec3 silk = mix(petals,vec3(1.,.8,.28),1.-smoothstep(.082,.154+blur,radius));
        silk = mix(silk,vec3(1.,.88,.54),.83*smoothstep(.28,.4,petal));
        float piping = (1.-smoothstep(.40,.49+blur,petal))*opened;
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.21,.058,.017),piping);
        float warp = sin(v*1400.0)*sin(u*1300.0);
        diffuseColor.rgb *= 1.0 + 0.025*warp/(1.0+fwidth(u*1300.0)+fwidth(v*1400.0));
      `).replace('#include <opaque_fragment>', `
        // Sunlight catches the nap at grazing angles. Keep the chosen thread
        // colour visible from behind, even before earning a garden flower.
        float nap = pow(1. - abs(dot(normal,normalize(vViewPosition))), 2.6);
        float edge = smoothstep(.948,.956,v) * (1.-smoothstep(.977,.988,v));
        outgoingLight += diffuseColor.rgb * vec3(.36,.31,.25);
        outgoingLight += mix(threadColor,vec3(1.,.67,.24),.6)*nap*.58;
        float seam = 1. - smoothstep(.002,.008+fwidth(u),abs(selvage - facingWidth*.57));
        outgoingLight += threadColor*(edge*.82 + seam*.46);
        outgoingLight = mix(outgoingLight,silk*(1.42 + .3*nap + 2.*(1.-opened)),flower);
        vec2 leaf = (vStitch-vec2(.5, .46154))*vec2(8.6,6.);
        // A heart-shaped seed sewn in raised gilt thread, even before the lantern lights.
        vec2 emblem = leaf * vec2(1.05,1.0);
        emblem.y += .19 - .48 * sqrt(abs(emblem.x));
        float border = length(emblem);
        float aa = max(.016, fwidth(border));
        float stitch = 1. - smoothstep(.04,.04+aa,abs(border-.45));
        outgoingLight += stitch * mix(threadColor,vec3(1.,.72,.3),.48) * .87;
        float heart = length(leaf);
        float point = 1.-smoothstep(.22,.28+fwidth(heart),abs(leaf.x)+abs(.70*leaf.y));
        float aureole = 1. - smoothstep(0., 1., heart);
        outgoingLight += sparkHeat*(vec3(1.,.51,.11)*aureole*aureole + vec3(2.,1.3,.35)*point) * (.85+sparkBreath);
        outgoingLight += sparkHeat * threadColor*edge*(.3+sparkBreath);
        #include <opaque_fragment>
      `);
  };
  cloth.name = 'Wind-caught ochre cape';
  cloth.castShadow = cloth.receiveShadow = true;
  const stitchedShadow = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: DoubleSide });
  stitchedShadow.onBeforeCompile = animateCloth;
  cloth.customDepthMaterial = stitchedShadow;
  let disposed = false;
  fabric.addEventListener('dispose', () => {
    disposed = true;
    stitchedShadow.dispose();
  });
  const pigment = new MeshStandardMaterial({ vertexColors: true, roughness: 0.88 });
  const { bag, animate, setBloomCount: setBouquet } = createBotanistSatchel(pigment);
  const { hood, claspSeat } = foldedHood(pigment, cloth);
  root.add(cloth, hood, spark.seed);
  function dyeWool() {
    fabric.color.set(fabric.map ? '#ffffff' : saffron).lerp(embroidery.value, 0.085);
  }
  function setAccent(color: string) {
    embroidery.value.set(color);
    dyeWool();
  }
  setAccent(accent);
  if (typeof document !== 'undefined') {
    void loadMantlePattern().then(print => {
      if (disposed || !print) return;
      fabric.map = print;
      fabric.needsUpdate = true;
      dyeWool();
    });
  }
  return {
    attachClasp(clasp: Object3D) {
      clasp.position.copy(claspSeat);
      root.add(clasp);
    },
    attach(chest: Object3D, limbs: ReadonlyArray<{ side: number; arm: Object3D; }>) {
      root.position.set(0, 0.48, 0);
      chest.add(root, bag);
      shoulders.length = 0;
      for (const { side, arm } of limbs) {
        const pivot = new Matrix4().makeTranslation(arm.position.x, arm.position.y - root.position.y, arm.position.z);
        shoulders.push({ arm, pose: side < 0 ? leftArm.value : rightArm.value, pivot, inverse: pivot.clone().invert() });
      }
    },
    setAccent,
    setSpark: spark.setSpark,
    sparkPosition: () => spark.seed.getWorldPosition(new Vector3()),
    brighten: spark.brighten,
    setBloomCount(count: number, mask?: number) {
      const earned = MathUtils.clamp(Math.floor(count) || 0, 0, 4);
      const blooms = mask ?? (1 << earned) - 1;
      for (let i=0; i<4; i++) blossomTargets.setComponent(i,(blooms >> i) & 1);
      if (time.value === 0 || !earned) gardenFlowers.value.copy(blossomTargets);
      setBouquet(earned);
    },
    update(elapsed: number, movement: number, step = 0, dt = 0, reduced = false) {
      spark.update(dt, elapsed, movement, reduced);
      gardenFlowers.value.lerp(blossomTargets, reduced ? 1 : 1 - Math.exp(-3.3 * dt));
      for (const { arm, pose, pivot, inverse } of shoulders) {
        pose.copy(pivot).multiply(rotateArm.makeRotationFromQuaternion(arm.quaternion)).multiply(inverse);
      }
      time.value = elapsed;
      stride.value = movement;
      animate(elapsed, movement, step);
    },
  };
}
