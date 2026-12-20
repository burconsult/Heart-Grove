import { Color, CylinderGeometry, DoubleSide, Group, MathUtils, Mesh, MeshLambertMaterial, TorusGeometry } from 'three';
import { gardenGeometry } from './BotanicalGeometry';
import { cedarGrain, Inlay, type Point } from './SunkenCraft';
import { openingCorolla } from './SunkenBotany';
import { settledAge } from './GardenRestoration';

const tau = Math.PI * 2;
const cedar = '#934d32', juniper = '#236460', verdigris = '#33847a', brass = '#e6a048', gold = '#ffda7b';
const umber = '#582d27', shadow = '#342033';
const smooth = MathUtils.smoothstep;

/** Six bound bundles of rye straw. Both the reed stitches and the straw follow
 * one continuous profile, including the underside of the overhanging eave. */
function wovenSkep() {
  const surface = gardenGeometry();
  const straw = new Color(), stitch = new Color();
  const hoops = [1.62, 1.8, 1.98, 2.16, 2.34, 2.52, 2.7];
  const radius = [.944, .938, .895, .836, .733, .587, .342];
  const count = 48;
  let last: number[] = [];
  const ties: number[][] = [];
  for (let i = 0; i < 6; i++) {
    for (let j = 0; j <= 8; j++) {
      if (j === 0 && i) continue;
      const t = j / 8, bulge = Math.sin(Math.PI * t);
      const r = MathUtils.lerp(radius[i], radius[i + 1], t) + .079 * Math.pow(bulge, .64);
      const h = MathUtils.lerp(hoops[i], hoops[i + 1], t);
      const point = (a: number, offset: number): Point => {
        const irregular = .006 * Math.sin(7 * a + i * .7) + .004 * Math.cos(13 * a - j * .03);
        const xz = r + offset + irregular;
        return [Math.sin(a) * xz, h + .008 * Math.sin(4 * a + h), Math.cos(a) * xz * .81];
      };
      const row = Array.from({ length: count }, (_, k) => {
        const a = k * tau / count;
        straw.set(i % 2 ? '#ec9e3b' : '#f2af48').multiplyScalar(
          (.56 + .43 * bulge + .12 * t) * (.98 + .043 * Math.sin(8 * a + 3 * t) + .04 * Math.cos(17 * a)),
        );
        return surface.vertex(...point(a, 0), straw);
      });
      if (last.length) {
        for (let k = 0; k < count; k++) {
          const n = (k + 1) % count;
          surface.tri(last[k], last[n], row[k]);
          surface.tri(last[n], row[n], row[k]);
        }
      }
      last = row;
      for (let k = 0; k < 14; k++) {
        const a = tau * (k + .5) / 14 + .036 * (i + t) + .006 * Math.sin(7 * h + k);
        const thread = [-1, 0, 1].map((side) => {
          stitch.set(side === 0 ? '#fff1ae' : '#ac632f').multiplyScalar(.62 + .39 * bulge);
          return surface.vertex(...point(a + side * .018 / r, side ? .001 : .016), stitch);
        });
        if (ties[k]) {
          for (let s = 0; s < 2; s++) {
            surface.tri(ties[k][s], ties[k][s + 1], thread[s]);
            surface.tri(ties[k][s + 1], thread[s + 1], thread[s]);
          }
        }
        ties[k] = thread;
      }
    }
  }
  const mesh = new Mesh(surface.finish(), new MeshLambertMaterial({ side: DoubleSide, vertexColors: true }));
  mesh.name = 'Stitched rye skep';
  mesh.receiveShadow = mesh.castShadow = true;
  mesh.material.onBeforeCompile = (shader) => {
    shader.vertexShader = 'varying vec3 strawPoint;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n strawPoint=position;',
    );
    shader.fragmentShader = 'varying vec3 strawPoint;\n' + shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
      #include <color_fragment>
      vec3 p = strawPoint;
      float reed = p.y*327. + 6.*sin(3.*p.x+4.*p.z) + 1.55*sin(p.x*11.-p.z*8.);
      float sheen = .118*sin(reed) + .059*sin(reed*1.72 + 4.*p.x);
      diffuseColor.rgb *= 1. + sheen*(1.-smoothstep(.74,3.4,fwidth(reed)));
    `,
    );
  };
  return mesh;
}

function skepBase() {
  const wood = new Inlay();
  // The back is a continuous cedar panel. Its inner lining closes the passage.
  wood.block(0, 1.13, -.77, 1.91, .66, .166, cedar);
  wood.block(0, 1.13, -.661, .802, .66, .058, shadow);
  for (let i = -1; i <= 1; i++) {
    for (let j = -1; j <= 1; j++) {
      const x = i * .204 + (j % 2) * .1, y = 1.13 + j * .175;
      wood.disc([x, y, -.63], .111, .024, '#a35b32', 6);
      wood.disc([x, y, -.617], .093, .008, (i + j) % 3 ? '#5b3026' : '#d68c3c', 6);
    }
  }
  // The sole opening faces +Z, .80 by .66. Recessed jambs shade the inside.
  wood.block(0, .62, 0, 1.95, .36, 1.72, cedar);
  wood.block(0, 1.546, 0, 1.95, .172, 1.72, cedar);
  for (const y of [.49, .746, 1.502, 1.608]) {
    wood.stone(0, y, 0, 2.04, .073, 1.79, y < .7 || y > 1.56 ? umber : '#b96d39');
  }
  for (const y of [.557, 1.568]) wood.block(0, y, 0, 1.999, .03, 1.766, brass);
  for (const s of [-1, 1]) {
    wood.block(s * .45, 1.13, .087, .1, .66, 1.54, umber);
    for (let j = 0; j < 3; j++) {
      wood.block(s * .726, .911 + .22 * j, .089, .487, .217, 1.53, ['#c77c42', '#e39c50', '#d48b4c'][j]);
    }
    for (const z of [-.789, .793]) {
      wood.stone(s * .914, 1.13, z, .157, .703, .16, juniper);
      for (const y of [.873, 1.38]) wood.stud([s * .914, y, Math.sign(z) * .878], [.024, .024, .012], gold);
    }
    // A rosette of six wax cells on each side of the super.
    for (let i = 0; i < 7; i++) {
      const a = i * tau / 6, r = i === 6 ? 0 : .201;
      const y = 1.125 + Math.sin(a) * r, z = Math.cos(a) * r;
      wood.disc([s * .973, y, z], .111, .037, umber, 6, Math.PI / 2);
      wood.disc([s * .995, y, z], .095, .019, i === 6 ? verdigris : brass, 6, Math.PI / 2);
      wood.disc([s * 1.008, y, z], .074, .012, i === 6 ? gold : '#a1562b', 6, Math.PI / 2);
    }
    // Brass and enamel sprays on the cheeks and the back of the box.
    for (const face of [-1, 1]) {
      const x = s * (face === 1 ? .707 : .552);
      const z = face * .859;
      wood.spar([x, .866, z], [x, 1.205, z], .012, face === 1 ? juniper : brass);
      for (let j = 0; j < 4; j++) {
        const side = j % 2 ? 1 : -1;
        wood.stud([x + side * .039, .918 + .062 * j, z], [.027, .077, .019], j % 2 ? juniper : verdigris, [
          0,
          0,
          -side * .71,
        ]);
      }
      wood.disc([x, 1.262, z], .098, .027, umber, 6);
      wood.disc([x, 1.262, z + face * .02], .076, .033, gold, 6);
      wood.stud([x, 1.262, z + face * .037], [.041, .044, .021], brass);
    }
    // Each brass-lined guide has a cheek, a front lip and a boot in the sill.
    const x = s * .483;
    wood.stone(x, 1.481, .908, .10, 1.598, .139, juniper);
    wood.block(s * .447, 1.47, .996, .064, 1.541, .043, verdigris);
    wood.block(s * .425, 1.47, 1.021, .013, 1.522, .015, brass);
    for (const y of [.737, 1.475, 2.196]) {
      wood.stud([s * .463, y, 1.016], [.035, .035, .022], gold);
    }
    wood.spar([x, 1.58, .762], [x, 2.216, .913], .037, umber);
  }
  // A winged amber seal at the back, and the carrying ring seated in a brass ferrule.
  wood.disc([0, 1.13, -.859], .288, .039, umber, 6);
  wood.disc([0, 1.13, -.881], .262, .018, brass, 6);
  wood.disc([0, 1.13, -.898], .236, .022, juniper, 6);
  for (const s of [-1, 1]) wood.bead([s * .109, 1.178, -.92], [.125, .059, .024], '#f6dda3', [0, 0, s * .58]);
  wood.bead([0, 1.073, -.93], [.069, .132, .041], brass);
  for (const y of [1.037, 1.112]) wood.stud([0, y, -.947], [.069, .02, .035], umber);
  wood.stud([0, 1.191, -.927], [.063, .067, .041], gold);
  wood.stone(0, 2.306, .905, 1.11, .07, .189, umber);
  wood.block(0, 2.323, 1.009, 1.02, .022, .034, brass);
  wood.add(new CylinderGeometry(.232, .447, .107, 32), brass, [0, 2.705, 0], [0, 0, 0], [1, 1, .84]);
  wood.bead([0, 2.75, 0], [.241, .072, .204], juniper);
  wood.add(new TorusGeometry(.143, .036, 7, 23), gold, [0, 2.879, 0]);
  for (const s of [-1, 1]) wood.stud([s * .115, 2.796, 0], [.066, .056, .064], brass);
  const base = wood.model('Coiled straw and cedar');
  cedarGrain(base.material);
  return base;
}

/** The lock hangs from a sliding pin on the hatch itself. The pin seats
 * flush, then travels up with the planks, leaving the whole tunnel clear. */
function hardware() {
  const panel = new Inlay(), clasp = new Inlay(), bow = new Inlay(), bolt = new Inlay();
  panel.stone(0, 0, 0, .855, .74, .09, juniper);
  for (let j = -2; j <= 2; j++) panel.block(j * .152, 0, .046, .147, .575, .018, j % 2 ? '#297469' : '#2e7b70');
  for (const sign of [-1, 1]) {
    panel.stone(0, sign * .314, .063, .812, .063, .048, '#c48a48');
    panel.block(0, sign * .31, .089, .744, .013, .012, gold);
    for (const s of [-1, 1]) {
      panel.stud([sign * .358, s * .314, .09], [.019, .019, .013], umber);
      panel.stud([sign * .257, s * .139, .056], [.036, .114, .012], brass, [0, 0, -sign * s * .88]);
    }
    panel.bead([sign * .139, .056, .062], [.122, .056, .018], '#efd293', [0, 0, sign * .45]);
  }
  panel.disc([0, 0, .065], .16, .037, umber, 6);
  panel.disc([0, 0, .086], .14, .022, brass, 6);
  panel.disc([0, 0, .103], .106, .018, '#ffdf80', 6);
  panel.disc([0, .262, .08], .066, .045, umber);
  panel.disc([0, .262, .108], .048, .019, brass);
  const hatch = panel.model('Sliding hive hatch');
  hatch.position.set(0, 1.13, .933);
  bolt.spar([0, 0, 0], [0, 0, .17], .037, gold);
  const pin = bolt.model('Song bolt');
  pin.position.set(0, .262, .111);
  hatch.add(pin);
  clasp.stone(0, 0, 0, .534, .386, .139, '#b96c27');
  clasp.stone(0, 0, .056, .513, .36, .073, '#ffca51');
  clasp.disc([0, 0, .09], .172, .017, '#d98225', 6);
  clasp.disc([0, 0, .1], .155, .018, gold, 6);
  for (const side of [-1, 1]) {
    for (const y of [-.12, .12]) clasp.stud([side * .2, y, .095], [.022, .022, .012], '#aa6124');
    clasp.add(new CylinderGeometry(.047, .054, .025, 10), brass, [side * .139, .197, 0]);
    bow.spar([side * .139, side === 1 ? .025 : .164, 0], [side * .139, .257, 0], .037, '#f0c888');
  }
  clasp.disc([0, .033, .109], .062, .013, shadow, 18);
  clasp.block(0, -.055, .113, .064, .099, .012, shadow);
  bow.add(new TorusGeometry(.139, .037, 8, 20, Math.PI), '#ffe5a3', [0, .257, 0]);
  const lock = clasp.model('Honey keyhole'), shackle = bow.model('Lifting shackle');
  lock.add(shackle);
  return {
    hatch,
    lock,
    update(age: number) {
      const lift = smooth(age, .62, 1.01), free = smooth(age, .92, 1.12);
      shackle.position.set(0, .126 * lift, .025 * lift);
      shackle.rotation.y = .178 * lift;
      pin.scale.z = 1 - .958 * free;
      lock.material.emissive.setRGB(.081, .024, .002).multiplyScalar(lift * (1 - smooth(age, 1.22, 1.79)));
      const fall = MathUtils.clamp((age - 1.12) / .48, 0, 1);
      // Ballistic release. After impact pivot about the same lower bevel until
      // the lock is resting on its side, entirely beyond the doorway.
      const turn = smooth(age, 1.6, 1.955);
      const angle = .61 * fall * fall + (Math.PI / 2 - .61) * turn + .098 * Math.sin(Math.PI * turn);
      const sin = Math.sin(angle), cos = Math.cos(angle);
      const contact = .454 + .255 * sin + .181 * cos;
      const impact = .454 + .255 * Math.sin(.61) + .181 * Math.cos(.61);
      const pivot = .35 + .255 * Math.cos(.61) - .181 * Math.sin(.61);
      lock.position.set(
        fall < 1 ? .35 * fall : pivot - .255 * cos + .181 * sin,
        fall < 1 ? 1.069 - (1.069 - impact) * fall * fall : contact + .016 * Math.sin(turn * Math.PI),
        1.137 + .028 * free,
      );
      lock.rotation.z = -angle;
      hatch.position.y = 1.13 + .765 * smooth(age, 1.97, 2.69);
    },
  };
}

/** Draw both poses into one geometry. The only moving vertices are the two
 * pairs of wings, hinged at the shoulders. Six visitors can share this mesh. */
function pollinator() {
  const fur = '#563036', eye = '#271623';
  const geometry = openingCorolla((raised) => {
    const bee = new Inlay();
    // One continuous tapered abdomen. Adjacent bands meet at the same radius.
    const rings = [[-.175, .003], [-.132, .069], [-.088, .091], [-.044, .099], [.008, .096], [.061, .074], [.091, .031]];
    const dyes = [fur, '#f6a82b', fur, '#ffbe3d', fur, '#f6a129'];
    for (let j = 0; j < rings.length - 1; j++) {
      const [x, r] = rings[j], [nx, nr] = rings[j + 1];
      bee.add(new CylinderGeometry(nr, r, nx - x, 12, 1, true), dyes[j], [(x + nx) * .5, 0, 0], [0, 0, -Math.PI / 2]);
    }
    bee.bead([.089, .012, 0], [.087, .086, .089], fur);
    bee.bead([.137, .012, 0], [.051, .074, .08], '#f9b443');
    bee.stud([.188, -.008, 0], [.006, .008, .014], eye);
    for (const s of [-1, 1]) {
      bee.stud([.165, .025, s * .052], [.026, .034, .024], eye);
      bee.stud([.174, -.008, s * .044], [.009, .009, .014], '#e68047');
      bee.stud([.185, .038, s * .056], [.008, .009, .009], '#fffde7');
      bee.spar([.109, .074, s * .029], [.142, .14, s * .069], .008, fur, .005);
      bee.stud([.143, .14, s * .069], [.016, .016, .016], '#f4a83e');
      for (const x of [-.084, -.02, .044]) bee.spar([x, -.05, s * .046], [x - .022, -.107, s * .079], .012, fur, .008);
      for (const fore of [false, true]) {
        const vane = gardenGeometry();
        const hinge = (radial: number, x: number, camber = 0) => {
          const angle = (raised ? 1.08 : -.065) + (fore ? .125 : 0);
          return vane.vertex(x, .073 + radial * Math.sin(angle) + camber, s * (.04 + radial * Math.cos(angle)), '#fff');
        };
        const base = fore ? .03 : -.027, span = fore ? .202 : .151;
        const mid = hinge(.47 * span, base - (fore ? .013 : .046), .017);
        const rim = Array.from({ length: 14 }, (_, k) => {
          const angle = tau * k / 14, t = (1 - Math.cos(angle)) * .5;
          const x = base - (fore ? .011 : .098) * t + Math.sin(angle) * (fore ? .059 : .039);
          return hinge(span * t, x);
        });
        rim.forEach((v, k) => vane.tri(mid, v, rim[(k + 1) % rim.length]));
        bee.add(vane.finish(), fore ? '#fff7d5' : '#d2ede1');
      }
    }
    const body = bee.model('Pollinator pose');
    body.material.dispose();
    return body.geometry;
  });
  const bee = new Mesh(geometry, new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }));
  bee.name = 'Amber pollinator';
  bee.userData.soundSite = 'bees';
  bee.material.emissive.setRGB(.028, .009, .001);
  bee.castShadow = true;
  return bee;
}

/** Curved stems with folded blades, warm centres and two staggered whorls. */
function nectarBorder() {
  const bed = gardenGeometry(), stems = new Inlay();
  const flowers = Array.from({ length: 6 }, (_, i) => {
    const side = i % 2 ? -1 : 1, row = Math.floor(i / 2);
    const x = side * [1.437, 1.904, 2.399][row], y = [.756, 1.185, .915][row] + .052 * side;
    const z = [1.585, 1.268, .78][row] + side * .069;
    const center: Point = [x - side * .087, y * .55, z - .05];
    stems.spar([x, -.028, z - .13], center, .027, '#387456', .022);
    stems.spar(center, [x, y, z], .023, '#659354', .016);
    for (let j = 0; j < 7; j++) {
      const a = j * 2.39 + i, dx = Math.sin(a), dz = Math.cos(a);
      const h = .076 + y * .1 * j;
      const r = .295 - .017 * j;
      const originX = x - side * .087 * (1 - Math.abs(.55 - h / y) * 1.82);
      const originZ = z - .13 * (1 - h / y);
      const base = bed.vertex(originX, h, originZ, '#32664d');
      const mid = bed.vertex(originX + dx * r * .56, h + .098, originZ + dz * r * .56, '#a7c861');
      const end = bed.vertex(originX + dx * r, h + .127 + .055 * Math.sin(a), originZ + dz * r, '#72a858');
      for (const s of [-1, 1]) {
        const edge = bed.vertex(
          originX + dx * r * .59 + dz * .074 * s,
          h + .052,
          originZ + dz * r * .59 - dx * .074 * s,
          '#408661',
        );
        bed.tri(base, mid, edge);
        bed.tri(mid, end, edge);
      }
    }
    const dye = row === 1 ? ['#bf4966', '#fb8b95', '#ffced1'] : ['#ed8c49', '#ffdf90', '#fff4d7'];
    for (let j = 0; j < 16; j++) {
      const a = (j + .31 * side) * tau / 16, dx = Math.cos(a), dz = Math.sin(a);
      const radius = (j % 2 ? .236 : .274) + .011 * Math.sin(a * 3);
      let prev: number[] = [];
      for (let k = 0; k <= 4; k++) {
        const t = k * .25, r = .048 + t * (radius - .048);
        const h = .016 + .036 * Math.sin(t * Math.PI) + ((j % 2) * .073 - .034) * t - .056 * dz * t;
        const line = [-1, 0, 1].map((s) => {
          const width = .061 * s * Math.pow(Math.sin(Math.PI * t), .48);
          return bed.vertex(
            x + dx * r - dz * width,
            y + h + Math.abs(width) * .26,
            z + dz * r + dx * width,
            dye[k === 0 ? 0 : k < 3 ? 1 : 2],
          );
        });
        if (prev.length) {
          for (let s = 0; s < 2; s++) {
            bed.tri(prev[s], line[s], prev[s + 1]);
            bed.tri(prev[s + 1], line[s], line[s + 1]);
          }
        }
        prev = line;
      }
    }
    stems.bead([x, y + .038, z], [.113, .069, .113], '#e48823');
    for (let j = 0; j < 8; j++) {
      stems.stud(
        [x + .068 * Math.sin(j * tau / 8), y + .085, z + .068 * Math.cos(j * tau / 8)],
        [.023, .022, .023],
        '#ffd34a',
      );
    }
    return { x, y, z, side };
  });
  const petals = new Mesh(bed.finish(), new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }));
  petals.castShadow = petals.receiveShadow = true;
  petals.name = 'Nectar border';
  return { petals, stems: stems.model('Nectar stems and pollen'), flowers };
}

export function createPollinatorHall() {
  const group = new Group(), stool = new Inlay();
  group.name = 'Songlock hive';
  stool.stone(0, .107, .12, 2.34, .238, 2.101, '#a89e82');
  stool.stone(0, .264, .115, 2.258, .102, 2.03, '#90826d');
  stool.stone(0, .375, .172, 2.366, .13, 2.274, '#ddc08d');
  const plinth = stool.model('Skep plinth', true);
  plinth.material.userData.finish = 'stone';
  const gear = hardware(), border = nectarBorder(), model = pollinator();
  // Individual flower heads must not collapse the orbit while walking by.
  border.stems.userData.cameraPassThrough = border.petals.userData.cameraPassThrough = true;
  group.add(plinth, skepBase(), wovenSkep(), gear.hatch, gear.lock, border.stems, border.petals);
  const bees = border.flowers.map((_, i) => {
    const bee = i ? model.clone() : model;
    if (i) bee.material = model.material.clone();
    group.add(bee);
    return bee;
  });
  let previous = NaN;
  function update(age: number, time: number, quiet = false) {
    if (quiet && age >= 0) age = settledAge;
    if (age < 0 && age === previous) return;
    if (age !== previous) gear.update(age);
    previous = age;
    bees.forEach((bee, i) => {
      const t = age - 2.79 - .316 * i;
      bee.visible = t >= 0;
      if (!bee.visible) return;
      const { x, y, z, side } = border.flowers[i];
      const phase = quiet ? 0 : 2.24 * time + 2.43 * i;
      // A visitor tucked against the back comb starts in shade.
      const sun = .081 + .919 * smooth(t, 0, .36);
      bee.material.color.setRGB(sun, sun, sun);
      // Keep both wings within the jambs until the tail has left the tunnel.
      const exit = smooth(t, 0, 1.064), bank = smooth(t, .806, 1.994);
      const spread = smooth(t, 1.08, 2.18), settle = smooth(t, 1.48, 2.215);
      const bob = quiet ? 0 : .5 + .5 * Math.sin(phase * .73);
      const explore = bob * settle;
      bee.position.set(
        side * .114 + (x - side * .114) * bank + .14 * explore * Math.sin(phase),
        1.12 + .31 * smooth(exit, .7, 1) + (.265 + .064 * i) * Math.sin(bank * Math.PI) +
          (y + .214 - 1.43) * settle + explore * (.21 + .048 * Math.sin(phase * 1.64)),
        -.404 + 2.105 * exit + (z - 1.701) * spread + .088 * explore * Math.cos(phase),
      );
      bee.rotation.set(
        -side * .37 * Math.sin(bank * Math.PI),
        -Math.PI / 2 + side * (1.57 * bank - .492 * settle) + .41 * explore * Math.sin(phase),
        .147 * Math.sin(exit * Math.PI) - .16 * settle,
        'YXZ',
      );
      bee.morphTargetInfluences![0] = quiet
        ? .82
        : .54 + .46 * Math.sin(time * (56 + i * .67) + i * 1.53) * (1 - .69 * settle * (1 - bob));
    });
  }
  update(-1, 0);
  return { group, update };
}
