import {
  BufferGeometry, CatmullRomCurve3, Color, DoubleSide, Float32BufferAttribute, Group, LatheGeometry,
  MathUtils, Mesh, MeshStandardMaterial, PlaneGeometry, Points, PointsMaterial,
  TubeGeometry, Vector2, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createForestSpirit } from './ForestSpirit';
import { gardenGeometry } from './BotanicalGeometry';
import { makeMooncaps, makeWoodFern } from './MosslightPlanting';
import { createLitterShadow, createWhisperAlder } from './MosslightWood';
import { treeSightline } from './TreeSightline';
import { gardenRandom } from './ValleySky';

type Point = [number, number, number];
const tau = Math.PI * 2;

function vine(points: Point[], radius: number, material: MeshStandardMaterial) {
  const geometry = new TubeGeometry(new CatmullRomCurve3(points.map(p => new Vector3(...p))), 18, radius, 6, false);
  return new Mesh(geometry, material);
}

function addLeafShadow(group: Group, width: number) {
  const shadow = new Mesh(new PlaneGeometry(width, width), createLitterShadow());
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.028;
  group.add(shadow);
}

function silkPodGeometry() {
  const curve = [[0, 0], [0.09, 0.08], [0.15, 0.22], [0.14, 0.33], [0.05, 0.48], [0, 0.53]];
  return new LatheGeometry(curve.map(([x, y]) => new Vector2(x, y)), 14);
}

export function createMooncapShrine() {
  const group = new Group(); group.name = 'Mooncap colony'; addLeafShadow(group, 3.7);
  group.userData.soundSite = 'hollow';
  // Space each crown separately. All the stalks stay rooted as the caps unfold.
  const jadeCaps = makeMooncaps(false, true), lilacCaps = makeMooncaps(true, true);
  for (const cap of [jadeCaps, lilacCaps]) cap.morphAttributes.position = [cap.getAttribute('budPosition')];
  const fern = makeWoodFern(), foliage = new MeshStandardMaterial({vertexColors: true, side: DoubleSide});
  for (const [x, z, scale] of [[-.61, -.1, .88], [.49, -.29, .93], [.03, .12, .85], [.04, -.54, .71]]) {
    const fronds = new Mesh(fern, foliage);
    fronds.position.set(x, -.008, z);
    fronds.scale.setScalar(scale);
    fronds.rotation.y = x * 4;
    group.add(fronds);
  }
  const specimens = [
    [-.55, .17, 2.18, .9], [.49, .23, 1.92, 2.3], [-.03, -.41, 3.33, 5.4],
    [-.68, -.4, 1.14, .4], [.13, .65, 1.24, 5.7], [.76, -.34, 1.18, 1.8],
    [-.39, .61, .83, 1.61], [.83, .46, .84, 2.45],
  ];
  const lanterns = specimens.map(([x, z, height, yaw], i) => {
    const lilac = i % 3 === 1;
    const material = new MeshStandardMaterial({
      vertexColors: true, roughness: 0.70, side: DoubleSide,
      emissive: lilac ? '#bf9ee6' : '#71f2ce', emissiveIntensity: 0.025,
    });
    // Light comes from the gills and the silver spots. Keep the fluted stems in shade.
    material.onBeforeCompile = shader => {
      shader.vertexShader = 'varying vec3 vCap;\n' + shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nvCap = position;');
      shader.fragmentShader = 'varying vec3 vCap;\n' + shader.fragmentShader.replace('#include <emissivemap_fragment>', `
        #include <emissivemap_fragment>
        float rim = smoothstep(.15, .22, length(vCap.xz));
        float gills = smoothstep(.035, .085, length(vCap.xz)) * (1. - smoothstep(.335, .39, vCap.y));
        float flecks = smoothstep(.46, .74, vColor.r) * smoothstep(.39, .41, vCap.y);
        float spine = cos(14. * atan(vCap.z, vCap.x + .00001));
        totalEmissiveRadiance *= vec3(.18 + rim * .48 + gills * .73 + flecks * 1.7)
          * (.91 + .09 * spine) * smoothstep(.06, .33, vCap.y);
        diffuseColor.rgb *= 1. - .32 * smoothstep(.35, .451, vCap.y) * (1. - flecks);
      `);
    };
    const caps = new Mesh(lilac ? lilacCaps : jadeCaps, material);
    caps.userData.reflectInPond = 'moving';
    caps.name = lilac ? 'Lilac lantern cap' : 'Jade lantern cap';
    caps.position.set(x, 0, z);
    caps.morphTargetInfluences![0] = .24;
    caps.scale.setScalar(height);
    caps.rotation.y = yaw;
    caps.castShadow = caps.receiveShadow = true;
    const fruiting = i >= 5;
    caps.visible = !fruiting;
    group.add(caps);
    return {caps, height, fruiting, delay: i * .22, brightness: lilac ? .66 : .82};
  });
  return {
    group,
    wake(age: number) {
      for (const {caps, height, fruiting, delay, brightness} of lanterns) {
        const open = MathUtils.smoothstep(age, delay, delay + 2.35);
        caps.morphTargetInfluences![0] = .24 * (1 - open);
        caps.material.emissiveIntensity = 0.025 + brightness * open + 0.65 * open * (1 - open);
        if (fruiting) {
          caps.visible = open > 0;
          caps.scale.setScalar(height * open);
        }
      }
    },
  };
}

const ribCount = 12;
const ribOffset = .09 + Math.PI / ribCount;

/** Weave the split reeds alternately inside and outside the willow uprights.
 * The golden binding and the basket floor stay with the base as the ribs open. */
function spiritBasket(willow: MeshStandardMaterial) {
  const basket = new Group();
  const wicker = gardenGeometry(), uprights: BufferGeometry[] = [];
  const profile = [[.27, -.008], [.352, .107], [.45, .227], [.543, .36],
    [.618, .50], [.66, .638], [.648, .75]];
  for (let i = 0; i < ribCount; i++) {
    const a = i * tau / ribCount + ribOffset;
    const spine = profile.map(([r, y]) => new Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
    uprights.push(new TubeGeometry(new CatmullRomCurve3(spine), 13, .026, 6));
  }
  basket.add(new Mesh(mergeGeometries(uprights), willow));
  for (const stem of uprights) stem.dispose();
  const middle = wicker.vertex(0, .09, 0, '#544a3e');
  const strips = 11, steps = ribCount * 4;
  for (let row = 0; row < strips; row++) {
    const lip = row === strips - 1;
    const lower: number[] = [], upper: number[] = [];
    const color = lip || row === 2 ? '#edc273' : row % 2 ? '#a27a54' : '#c39a65';
    for (let k = 0; k < steps; k++) {
      const a = k * tau / steps + ribOffset;
      const weave = .034 * Math.cos(k * Math.PI / 2 + row * Math.PI);
      const point = (edge: number, tint: string) => {
        const t = Math.min(5.99, (row + edge) * 6 / strips), i = Math.floor(t);
        const r = MathUtils.lerp(profile[i][0], profile[i+1][0], t - i) + weave;
        const y = MathUtils.lerp(profile[i][1], profile[i+1][1], t - i);
        return wicker.vertex(Math.cos(a) * r, y, Math.sin(a) * r, tint);
      };
      lower.push(point(.012, lip ? '#a47448' : '#71543f'));
      upper.push(point(.94, color));
    }
    for (let k = 0; k < steps; k++) {
      const next = (k + 1) % steps;
      if (!row) wicker.tri(middle, upper[next], upper[k]);
      wicker.tri(lower[k], upper[k], lower[next]);
      wicker.tri(upper[k], upper[next], lower[next]);
    }
  }
  const braid = new Mesh(wicker.finish(), new MeshStandardMaterial({vertexColors: true, side: DoubleSide, roughness: .86}));
  braid.name = 'Split reed basket';
  braid.castShadow = braid.receiveShadow = true;
  basket.add(braid);
  return basket;
}

export function createSpiritCocoon() {
  const group = new Group(); group.name = 'Woven spirit cocoon'; addLeafShadow(group, 3.55);
  const willow = new MeshStandardMaterial({ color: '#705d54', roughness: 0.91 });
  const reed = new MeshStandardMaterial({ color: '#a38d68', roughness: 0.82 });
  group.add(spiritBasket(willow));
  const ribs: Array<{hinge: Group; seed: Mesh; axis: Vector3; delay: number}> = [];
  const bud = silkPodGeometry();
  for (let i = 0; i < ribCount; i++) {
    const a = i * tau / ribCount + ribOffset;
    const at = (radius: number, y: number, twist: number): Point => [
      Math.cos(a + twist) * radius, y, Math.sin(a + twist) * radius,
    ];
    const heel = at(.648, .75, 0), tip = at(.105, 2.017, .52);
    const rib = vine([heel, at(.701, 1.20, 0), at(.56, 1.62, .16), at(.31, 1.89, .33), tip],
      i % 2 ? .018 : .024, i % 2 ? reed : willow);
    const hinge = new Group();
    hinge.name = 'Willow petal';
    hinge.position.set(...heel);
    rib.position.copy(hinge.position).negate();
    hinge.add(rib);
    const seed = new Mesh(bud, reed);
    seed.scale.set(.24, .25, .24);
    seed.position.set(...tip).sub(hinge.position);
    seed.position.y -= .067;
    seed.rotation.y = Math.PI / 2 - a;
    hinge.add(seed);
    group.add(hinge);
    ribs.push({hinge, seed, axis: new Vector3(Math.sin(a), 0, -Math.cos(a)), delay: .65 + i * .08});
  }
  const spirit = createForestSpirit();
  group.add(spirit.group, spirit.sparks);
  willow.emissive.set('#35cdbc'); reed.emissive.set('#faca64');
  return {
    group,
    animate(time: number, age: number, reducedMotion = false) {
      if (reducedMotion && age >= 0) age = 32;
      for (const {hinge, seed, axis, delay} of ribs) {
        const open = MathUtils.smoothstep(age, delay, delay + 1.85);
        // Curl the upper wicker down to its anchored heel, leaving an open basket beneath the spirit.
        hinge.quaternion.setFromAxisAngle(axis, open * 2.16);
        hinge.scale.setScalar(1 - open * .73);
        // The bright tips plump into seed heads on the empty nest.
        const swell = MathUtils.smoothstep(age, delay + 1.33, delay + 2.79);
        seed.scale.set(.24 + swell * .81, .25 + swell * .74, .24 + swell * .81);
      }
      const flight = spirit.animate(time, age, reducedMotion);
      // Transfer the light to the willow as the spirit leaves.
      const spill = Math.sin(Math.PI * flight);
      willow.emissiveIntensity = .045 + .29*spill + .05*flight;
      reed.emissiveIntensity = .10 + .36*spill + .12*flight;
      return flight;
    },
  };
}

/** A scalloped bracket fungus with concentric sage, umber and ivory growth rings. */
function turkeyTail() {
  const shape = gardenGeometry();
  const rings = [[0.01, '#69584b'], [0.21, '#ae9078'], [0.32, '#826e65'], [0.43, '#b5b69a'],
  [0.58, '#818782'], [0.68, '#b9ba9f'], [0.76, '#96b5a1'], [0.89, '#a5bda4'], [1, '#d5dec2']] as const;
  let previous: number[] = [];
  for (const [radius, tint] of rings) {
    const row: number[] = [];
    for (let i = 0; i <= 22; i++) {
      const a = (i / 22 - 0.5) * Math.PI * 1.06, relief = 1 + 0.09 * Math.sin(a * 7) + 0.03 * Math.sin(a * 13);
      row.push(shape.vertex(Math.sin(a) * radius * relief, 0.11 * Math.sin(radius * Math.PI) + radius * 0.05 * Math.sin(a * 7),
        Math.cos(a) * radius * 0.7 * relief, tint));
    }
    for (let i = 0; previous.length && i < 22; i++) {
      shape.tri(previous[i], row[i], previous[i + 1]); shape.tri(previous[i + 1], row[i], row[i + 1]);
    }
    previous = row;
  }
  return shape.finish();
}

export function createListeningTree() {
  const group = createWhisperAlder();
  addLeafShadow(group, 4.3);
  const strand = new MeshStandardMaterial({ color: '#a39475', roughness: .85 });
  const silk = new MeshStandardMaterial({ color: '#d6d6a7', emissive: '#dab06b', emissiveIntensity: 0.18, roughness: 0.63 });
  silk.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec2 vSilk;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvSilk = uv;');
    shader.fragmentShader = 'varying vec2 vSilk;\n' + shader.fragmentShader.replace('#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      float rib = smoothstep(0.25, 0.91, cos((vSilk.x * 9.0 + vSilk.y * 0.64) * 6.283));
      float body = smoothstep(0.04, 0.49, vSilk.y) * (1.0 - smoothstep(0.78, 0.97, vSilk.y));
      float calyx = smoothstep(.72, .84, vSilk.y + .035 * rib);
      float tip = 1. - smoothstep(.07, .21, vSilk.y);
      diffuseColor.rgb *= mix(vec3(.76 + .24 * rib), vec3(.27, .50, .35), calyx);
      diffuseColor.rgb *= mix(vec3(1.), vec3(.95, .55, .23), tip);
      totalEmissiveRadiance *= (.075 + body * (.46 + .48 * rib)) * (1. - calyx);
    `);
  };
  const thread = new MeshStandardMaterial({ color: '#9bb497', emissive: '#a7ecc3', emissiveIntensity: 0.11, roughness: .83 });
  const bracket = turkeyTail();
  const shelfPigment = new MeshStandardMaterial({ vertexColors: true, roughness: .84, side: DoubleSide });
  // These attachment points sit just inside the three fluted silverwood trunks.
  const shelves = [
    [-.50, .498, .732, .46, -.35], [-.685, .456, .66, .37, -1.04], [-.742, .791, .711, .24, -.87],
    [.707, .748, .425, .34, .4], [.874, .633, .317, .41, 1.12], [1.01, .945, .243, .23, 1.18],
    [-.694, 1.555, -1.05, .36, -2.2], [-.60, 1.616, -.916, .27, -2.35],
  ];
  for (const [x, y, z, scale, yaw] of shelves) {
    const shelf = new Mesh(bracket, shelfPigment);
    shelf.position.set(x, y, z); shelf.rotation.y = yaw; shelf.scale.setScalar(scale); group.add(shelf);
  }
  const drop = silkPodGeometry();
  // Hang each light directly beneath a fork. High, low, middle and low
  // answer across the canopy as the player finishes the four-note phrase.
  const pendants = [
    [-1.237, 3.454, .824, .51, 3.12], [1.453, 3.945, .623, .79, 1.44],
    [.884, 4.524, 1.141, .45, .56], [-1.033, 5.243, -.32, .91, .81],
    [.334, 4.504, -1.456, .88, 2.25], [-.67, 4.297, .878, .77, 2.49],
  ];
  const voices = pendants.map(([x, y, z, length, delay]) => {
    const end = y - length;
    const cord = vine([[x, y, z], [x + .027, y - .12, z + .015], [x, end, z]], .016, strand);
    cord.name = 'Silk pendant cord';
    group.add(cord);
    const material = silk.clone();
    material.onBeforeCompile = silk.onBeforeCompile;
    const pod = new Mesh(drop, material);
    pod.name = 'Whisper pendant';
    pod.scale.set(.90, 1, .90);
    pod.position.set(x, end - 0.49, z);
    group.add(pod);
    return {material, delay};
  });
  // Two root runners meet over the heart. Both ends are fixed to the
  // living frame so the brightest lantern stays legible from either shoulder.
  for (const side of [-1, 1]) group.add(vine([
    [side * .08, .22, .52], [side * .35, .82, .83], [side * .44, 1.53, .96],
    [side * .31, 1.98, .95], [0, 2.24, .93],
  ], .031, thread));
  group.add(vine([[0, 2.24, .93], [0, 1.85, .93]], .023, thread));
  const heart = new Mesh(drop, silk);
  heart.name = 'Whisper heart';
  heart.scale.set(1.49, 1.66, 1.36);
  heart.position.set(0, .995, .93);
  group.add(heart);
  // Pendants hang well away from the trunk. Fade them with the same tree,
  // so neither a floating light nor its thin cord can block the view.
  for (const material of [strand, thread, shelfPigment, silk, ...voices.map(voice => voice.material)]) {
    treeSightline(material, group.position);
  }
  return {
    group,
    listen(age: number) {
      const source = MathUtils.smoothstep(age, 0, 1.45);
      silk.emissiveIntensity = 0.12 + source * 1.11;
      thread.emissiveIntensity = 0.09 + source * 0.83;
      for (const {material, delay} of voices) {
        const note = MathUtils.smoothstep(age, delay, delay + .93);
        material.emissiveIntensity = .12 + 1.18 * note + 3.48 * note * (1 - note);
      }
    },
  };
}

export function createHollowMotes() {
  const positions: number[] = [], colors: number[] = [];
  const random = gardenRandom(10531), tint = new Color();
  for (let i = 0; i < 45; i++) {
    const angle = random() * tau, r = 1.8 + random() * 6.5;
    positions.push(Math.cos(angle) * r, 0.72 + random() * 2.1, Math.sin(angle) * r);
    tint.set(i % 4 === 0 ? '#f5dcad' : '#a2efcf'); colors.push(tint.r, tint.g, tint.b);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3)); geo.setAttribute('color', new Float32BufferAttribute(colors, 3));
  const material = new PointsMaterial({ vertexColors: true, size: 0.042, transparent: true, opacity: 0.85, depthWrite: false });
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float d = length(gl_PointCoord - vec2(0.5));
      diffuseColor.a *= 1.0 - smoothstep(0.15,0.5,d);
      #include <opaque_fragment>
    `);
  };
  const motes = new Points(geo, material); motes.name = 'Freed forest lights';
  return motes;
}
