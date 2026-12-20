import {
  BoxGeometry, CylinderGeometry, DoubleSide, Group, MathUtils, Mesh,
  MeshStandardMaterial, TorusGeometry, Vector3,
} from 'three';
import { gardenGeometry } from './BotanicalGeometry';
import { GardenPieces } from './GardenPieces';
import { batchTimber, beam } from './RidgeJoinery';

const cups = [-1.02, -.34, .34, 1.02];
const lipAngle = .84;
const cupHeight = .895, cupDepth = .19;
const lipHeight = cupHeight + .235 * Math.cos(lipAngle);
const lipDepth = cupDepth + .235 * Math.sin(lipAngle);

/** Five lobes of cranberry glass turn over a gilt rim into the nectar well. */
function nectarTrumpet() {
  const glass = gardenGeometry();
  const sections: [number, number, number, string][] = [
    [.022, 0, 0, '#976046'], [.045, .109, 0, '#a74535'], [.099, .172, .12, '#df5346'],
    [.15, .214, .62, '#ff8b65'], [.164, .233, 1, '#ffc985'], [.151, .239, 1, '#fff3b1'],
    [.087, .179, .12, '#df644c'], [.042, .133, 0, '#8f372b'], [0, .122, 0, '#ffcc71'],
  ];
  const sides = 30;
  let last: number[] = [];
  for (const [r, y, flare, tint] of sections) {
    const row: number[] = [];
    for (let i = 0; i < sides; i++) {
      const a = 2 * Math.PI * i / sides;
      const lobe = Math.cos(5 * a);
      const radius = r + flare * .024 * lobe;
      row.push(glass.vertex(Math.sin(a) * radius, y + flare * .014 * lobe, Math.cos(a) * radius, tint));
    }
    for (let i = 0; last.length && i < sides; i++) {
      const next = (i + 1) % sides;
      glass.tri(last[i], last[next], row[i]);
      glass.tri(row[i], last[next], row[next]);
    }
    last = row;
  }
  return glass.finish();
}

/** A larch feeding rail with a hood of overlapping slate and a cup for each bird. */
export function createBirdStation() {
  const group = new Group();
  group.name = 'Windward nectar station';
  const wood = new MeshStandardMaterial({ color: '#816246', roughness: .94 });
  const copper = new MeshStandardMaterial({ color: '#ce8a4d', roughness: .46, metalness: .27 });
  const glass = new MeshStandardMaterial({
    vertexColors: true, emissive: '#ffb85c', emissiveIntensity: .12, side: DoubleSide, roughness: .36,
  });
  const trim = new GardenPieces();
  for (const x of [-.81, .81]) {
    // Leave headroom for the full upward wing stroke underneath the front eave.
    const post = new Mesh(new CylinderGeometry(.066, .088, 2.12, 9), wood);
    post.position.set(x, 1.055, 0);
    group.add(post);
    beam(group, new Vector3(x, 1.32, 0), new Vector3(x * .53, 1.82, 0), .065, .075, wood);
    // Mortised crosspieces support the feeding shelf and the ridge.
    beam(group, new Vector3(x, .85, -.08), new Vector3(x, .85, .29), .094, .089, wood);
    beam(group, new Vector3(x, .62, 0), new Vector3(x, .84, .22), .061, .061, wood);
    for (const side of [-1, 1]) {
      beam(group, new Vector3(x, 2.065, 0), new Vector3(x, 1.85, side * .385), .068, .063, wood);
    }
    for (const y of [.1, 1.68]) {
      trim.spar([x, y, 0], [x, y + .122, 0], .1, '#417375');
      trim.spar([x, y + .122, 0], [x, y + .15, 0], .103, '#d8a257');
    }
  }
  beam(group, new Vector3(-1.19, 1.83, 0), new Vector3(1.19, 1.83, 0), .11, .105, wood);
  beam(group, new Vector3(-1.19, .85, cupDepth), new Vector3(1.19, .85, cupDepth), .09, .105, wood);
  const slate = ['#657286', '#75889a', '#56657d', '#72859b'];
  for (const side of [-1, 1]) {
    const soffit = new Mesh(new BoxGeometry(2.48, .047, .51), wood);
    soffit.rotation.x = side * .51;
    soffit.position.set(0, 1.99, side * .21);
    group.add(soffit);
    for (let course = 0; course < 2; course++) {
      for (let i = 0; i < 10; i++) {
        const x = (i - 4.5) * .251;
        const depth = .31 - .195 * course;
        trim.add(new BoxGeometry(.246, .042, .298), slate[(i * 3 + course) % 4],
          [x, 2.16 - depth * .56 + course * .038, side * depth], [side * .51, 0, 0]);
      }
    }
    trim.spar([-1.27, 1.845, side * .426], [1.27, 1.845, side * .426], .034, '#527c7e');
  }
  trim.spar([-1.27, 2.21, 0], [1.27, 2.21, 0], .061, '#536879');
  for (const x of [-1.22, 1.22]) {
    trim.bead([x, 2.226, 0], [.082, .119, .082], '#d9a257');
    trim.spar([x, 2.28, 0], [x, 2.39, 0], .056, '#f0c880', .008);
  }
  for (const x of cups) {
    const flower = new Mesh(nectarTrumpet(), glass);
    flower.rotation.x = lipAngle;
    flower.position.set(x, cupHeight, cupDepth);
    group.add(flower);
    trim.spar([x, .86, cupDepth], [x, .953, .255], .054, '#bd8750', .039);
    for (const side of [-1, 1]) {
      trim.bead([x + side * .092, .947, .245], [.113, .031, .042], '#528675', [0, 0, side * .35]);
    }
    const perch = new Mesh(new TorusGeometry(.164, .012, 6, 24), copper);
    perch.rotation.x = Math.PI / 2;
    perch.position.set(x, .861, .345);
    group.add(perch);
  }
  batchTimber(group);
  group.add(trim.model('Slate courses and enamel leaves'));
  return { group, glass };
}

/** Hover facing each cup. Draw back from the eaves before lifting and turning into the wind. */
export function guideRidgeBird(
  bird: Group, anchor: Vector3, index: number, radius: number, height: number,
  age: number, time: number, circuit: number, quiet: boolean,
) {
  const t = age - index * .28;
  const drawBack = MathUtils.smoothstep(t, .03, .74);
  const rise = MathUtils.smoothstep(t, .58, 2.18);
  const flight = MathUtils.smoothstep(t, 1.74, 3.36);
  // Stagger the near pair so a three-quarter view keeps all four silhouettes.
  const angle = Math.PI / 2 + (1.5 - index) * .86 + circuit;
  const yaw = Math.PI + (index - 1.5) * .44;
  const sip = quiet ? 0 : .5 + .5 * Math.sin(time * 2.7 + index * 2.1);
  const reach = .353 + .093 * sip;
  const bob = quiet ? 0 : Math.sin(time * 2.7 + index) * .085;
  bird.position.set(
    anchor.x + MathUtils.lerp(cups[index] - Math.sin(yaw) * reach, Math.cos(angle) * radius, flight),
    anchor.y + MathUtils.lerp(lipHeight + .021 + .148 * sip, height + bob, rise),
    anchor.z + MathUtils.lerp(lipDepth - Math.cos(yaw) * reach + .4 * drawBack, Math.sin(angle) * radius * .72, flight),
  );
  const turn = MathUtils.smoothstep(t, .76, 2.48);
  bird.rotation.set((.59 - sip * .21) * (1 - drawBack),
    MathUtils.lerp(yaw, 2 * Math.PI - angle, turn), -.24 * Math.sin(turn * Math.PI), 'YXZ');
}
