import {
  BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Euler, Float32BufferAttribute, InstancedMesh,
  MathUtils, Matrix4, MeshStandardMaterial, Quaternion, Vector3, type Mesh,
} from 'three';
import type { GardenerGesture } from '../assets/CharacterVisual';

// One cupped petal, also used for the two little leaves and golden centre.
function petal() {
  const vertices: number[] = [], colors: number[] = [], indices: number[] = [];
  for (let i = 0; i <= 7; i++) {
    const t = i / 7;
    for (let j = 0; j <= 4; j++) {
      const u = j * .5 - 1;
      const width = .047 + .343*Math.sin(t*2.58)**.91;
      const height = t*(.47 - .365*t) + .14*u*u*t;
      const light = .66 + .49*t + .19*u*u + (j === 2 ? .14 : 0);
      vertices.push(width*u, height, t - t**5*(.095*u*u + (j === 2 ? .038 : 0)));
      colors.push(light, light*(.68 + .32*t), light*(.46 + .54*t));
      if (!i || !j) continue;
      const k = i*5+j;
      indices.push(k-6,k-1,k-5,k-5,k-1,k);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

const cream = new Color('#ffecd7').multiplyScalar(1.69);
const gold = new Color('#ffac36').multiplyScalar(1.85);
const leaf = new Color('#96cb72');

/** A living flower unfolds on the offered hand. A sweep over a garden
 * or a turning leap shakes off a handful of petals. Store released petals
 * in the world so they do not follow the gardener when she runs away. */
export function createPalmBlossom(hands: Mesh[], accent: string) {
  const loose = Array.from({length: 24}, () => ({
    age: 2, life: 1, origin: new Vector3(), velocity: new Vector3(), seed: 0,
  }));
  const material = new MeshStandardMaterial({
    vertexColors: true, side: DoubleSide, roughness: .62, emissive: '#f9ab41', emissiveIntensity: .14,
  });
  const mesh = new InstancedMesh(petal(), material, loose.length + 20);
  mesh.name = 'A blossom in the gardener’s palm';
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.count = 0;
  const dye = new Color();
  const inverse = new Matrix4(), transform = new Matrix4();
  const rotation = new Euler(0,0,0,'YXZ'), direction = new Quaternion();
  const size = new Vector3(), point = new Vector3(), hand = new Vector3();
  const centre = new Vector3();
  let index = 0, clock = 0, active = 0, offered = false;

  function setAccent(color: string) {
    dye.set(color).lerp(cream, .48).multiplyScalar(1.49);
  }
  setAccent(accent);

  function draw(at: Vector3, yaw: number, rise: number, twist: number, length: number, width: number, color: Color) {
    direction.setFromEuler(rotation.set(-rise, yaw, twist));
    transform.compose(at, direction, size.set(width, length, length)).premultiply(inverse);
    mesh.setMatrixAt(mesh.count, transform);
    mesh.setColorAt(mesh.count++, color);
  }

  function fingertip(i: number) {
    hands[i].updateWorldMatrix(true, false);
    return hand.set(0, -.071, .004).applyMatrix4(hands[i].matrixWorld);
  }

  function offer(age: number) {
    const open = MathUtils.smoothstep(age, .51, 1.06) * (1 - MathUtils.smoothstep(age, 1.57, 2.07));
    if (!open) return;
    const scale = Math.sqrt(open);
    const palm = fingertip(1);
    const bearing = Math.atan2(mesh.matrixWorld.elements[8], mesh.matrixWorld.elements[10]);
    point.copy(palm);
    point.y += .006*scale;
    for (const side of [-1, 1]) draw(point, bearing + side*1.5, .46, side*.28, .054*scale, .036*scale, leaf);
    draw(point, bearing, 1.69, .16, .071*scale, .012*scale, leaf);
    point.y += .061*scale;
    centre.copy(point);
    offered = true;
    for (let i = 0; i < 8; i++) {
      const a = i*.25*Math.PI;
      const tilt = .254 + (1-open)*.89 + .28*Math.cos(a) + .056*(i%2);
      draw(point, bearing+a, tilt, .067*Math.sin(a), (.086-.009*(i%2))*scale, .076*scale, i%2 ? cream : dye);
      draw(point, bearing+a, .64, .14, .029*scale, .026*scale, gold);
    }
  }

  function release(i: number, flip: boolean) {
    const one = loose[index];
    index = (index+1) % loose.length;
    const seed = index * 2.39996;
    one.origin.copy(fingertip(i));
    one.age = 0;
    one.life = .66 + .169*Math.sin(seed*2.4);
    one.seed = seed;
    const bearing = Math.atan2(mesh.matrixWorld.elements[8], mesh.matrixWorld.elements[10]);
    const angle = bearing + (i ? 1 : -1)*.75 + Math.sin(seed)*(flip ? 2.97 : .73);
    one.velocity.set(Math.sin(angle)*.66, (flip ? .54 : 1.13) + .34*Math.cos(seed), Math.cos(angle)*.66);
    active = Math.max(active, one.life);
  }

  function clear() {
    for (const one of loose) one.age = 2;
    offered = false;
    active = clock = mesh.count = 0;
    mesh.visible = false;
  }

  return {
    mesh, clear, setAccent,
    offeredFlower: () => offered ? centre : null,
    update(dt: number, action: GardenerGesture | null, age: number, twirl: number, reduced: boolean) {
      offered = false;
      if (reduced) {
        if (active > 0 || mesh.visible || clock) clear();
        return;
      }
      const flip = twirl > .147;
      const sweep = action === 'bloom' && age > .82 && age < 1.52;
      const brush = action === 'tend' && age > .6 && age < 1.18;
      const held = action === 'offer' && age > .51 && age < 2.07;
      if (!held && !flip && !sweep && !brush && active <= 0) {
        mesh.visible = false;
        mesh.count = clock = 0;
        return;
      }
      mesh.updateWorldMatrix(true, false);
      inverse.copy(mesh.matrixWorld).invert();
      mesh.count = 0;
      if (held) offer(age);
      if (flip || sweep || brush) {
        clock += dt * (brush ? 13 : 26);
        while (clock >= 1) {
          clock--;
          release(brush ? 1 : index%2, flip);
        }
      } else clock = 0;
      active = Math.max(0, active - dt);
      for (const one of loose) {
        if (one.age >= one.life) continue;
        const t = one.age, u = t/one.life, phase = one.seed;
        point.copy(one.origin).addScaledVector(one.velocity, t);
        point.y -= .96*t*t;
        point.x += .084*u*Math.sin(phase+8*t);
        point.z += .113*u*Math.cos(phase+6*t);
        const length = (.092+.026*Math.sin(phase))*Math.max(.001, Math.sin(Math.PI*u))**.56;
        draw(point, phase+t*4.7, .46*Math.sin(phase+7*t), phase+8*t, length, length,
          Math.sin(phase) > .5 ? cream : Math.sin(phase) > -.5 ? dye : gold);
        one.age += dt;
      }
      mesh.visible = mesh.count > 0;
      if (mesh.visible) {
        mesh.instanceMatrix.needsUpdate = true;
        mesh.instanceColor!.needsUpdate = true;
      }
    },
  };
}
