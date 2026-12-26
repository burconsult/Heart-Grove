import {
  MathUtils,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  RepeatWrapping,
  SphereGeometry,
  SRGBColorSpace,
  Vector2,
  Vector3,
} from 'three';
import { millCanvas } from './MillCanvas';
import { GardenPieces } from './GardenPieces';
import { beam, batchTimber } from './RidgeJoinery';
import { gardenRandom } from './ValleySky';

function millSurface(roof: boolean) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const random = gardenRandom(roof ? 877 : 361);
  ctx.fillStyle = roof ? '#404157' : '#a29988';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const palette = roof
    ? ['#686c83', '#737788', '#737789', '#808699', '#656b80']
    : ['#e3dcca', '#d6cdbb', '#d9d3c4', '#c9c4b6', '#ddd8cc', '#e5dfcd'];
  const rows = roof ? 8 : 16,
    cols = roof ? 25 : 20;
  const w = canvas.width / cols,
    h = canvas.height / rows;
  for (let row = 0; row < rows; row++) {
    let left = -(row % 2) * w * 0.5;
    const start = left;
    for (let col = 0; col < cols; col++) {
      const right =
        col === cols - 1
          ? start + canvas.width
          : (col + 1) * w + start + (random() - 0.5) * w * 0.4;
      const y = row * h,
        sag = random() * 3,
        skew = (random() - 0.5) * 7;
      const clay = palette[Math.floor(random() * palette.length)];
      const wash = ctx.createLinearGradient(0,y,0,y+h);
      wash.addColorStop(0,roof ? '#37364b' : '#b5a899');
      wash.addColorStop(.29,clay);
      wash.addColorStop(.84,clay);
      wash.addColorStop(1,roof ? '#9591af' : '#f6ecd4');
      ctx.fillStyle = wash;
      for (const shift of [0, canvas.width]) {
        ctx.beginPath();
        ctx.moveTo(left + shift + 2, y + 1 + sag);
        ctx.lineTo(right + shift - 1, y + 1);
        ctx.lineTo(right + shift + skew*.46 - 2, y + h - 4);
        ctx.lineTo(right + shift - 6, y + h - 1);
        if (roof) ctx.quadraticCurveTo(left+shift+w*.52,y+h+5,left+shift+2,y+h-4);
        else ctx.lineTo(left + shift + 3, y + h - 2);
        ctx.lineTo(left + shift + 1, y + h - 7);
        ctx.closePath();
        ctx.fill();
      }
      left = right;
    }
  }
  for (let i = 0; i < 15000; i++) {
    ctx.fillStyle = i % 3 ? '#453a3220' : '#fff6e429';
    ctx.fillRect(random() * 768, random() * 512, 1 + random() * 2.7, 1 + random() * 1.4);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = RepeatWrapping;
  texture.anisotropy = 4;
  const material = new MeshStandardMaterial({
    map:texture, roughness:.94, bumpMap:texture, bumpScale:roof ? .048 : .022,
  });
  material.userData.finish='stone';
  material.addEventListener('dispose', () => texture.dispose());
  return material;
}

function canvasSail() {
  const positions: number[] = [],
    uv: number[] = [],
    indices: number[] = [],
    colors: number[] = [];
  const dye = new Color();
  // Hem the cloth to both side spars and to the first and ninth crosspieces.
  // Only the belly of the canvas stands proud of the lattice.
  const columns = 8, rows = 32;
  for (let row = 0; row <= rows; row++) {
    const t = row / rows * 8 / 9;
    const border = Math.min(row, rows - row);
    for (let col = 0; col <= columns; col++) {
      const u = col / columns;
      const hem = Math.min(col, columns - col);
      uv.push(u,row/rows);
      positions.push(
        .014 + (.31 + .412 * t) * u,
        .67 + 2.5 * t - .11 * u * t,
        .064 + .082 * Math.sin(Math.PI * u) * Math.sin(Math.PI * row / rows),
      );
      const stripe = border === 3 || border === 4;
      const stitch = border === 1;
      dye.set(stripe ? '#37748c' : stitch ? '#cf9a56' : hem === 0 || !border ? '#beaa79' : '#fff0cf');
      colors.push(dye.r, dye.g, dye.b);
      if (row && col) {
        const n = row * (columns + 1) + col;
        indices.push(n - columns - 2, n - columns - 1, n, n - columns - 2, n, n - 1);
      }
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geo.setAttribute('uv',new Float32BufferAttribute(uv,2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createRidgeMill() {
  const group = new Group(),
    rotor = new Group();
  group.name = 'Cloudmill · limestone tower and linen sails';
  const sound = new Group();
  sound.userData.soundSite = 'windmill';
  sound.visible = false;
  group.add(sound);
  const stone = millSurface(false),
    slate = millSurface(true);
  const wood = new MeshStandardMaterial({ color: '#705847', roughness: 0.94 });
  const coping = new MeshStandardMaterial({ color: '#c7b89d', roughness: 0.91 });
  const frame = new MeshStandardMaterial({ color: '#505458', roughness: 0.84 });
  const blue = new MeshStandardMaterial({ color: '#376c80', roughness: .92 });
  const gilding = new MeshStandardMaterial({ color: '#e7ad57', roughness: .9 });
  const glass = new MeshStandardMaterial({
    color: '#77716a',
    emissive: '#ffd48e',
    emissiveIntensity: 0.13,
    roughness: 0.44,
  });
  const linen = millCanvas();
  function turned(profile: number[][], material: MeshStandardMaterial) {
    const shape = new LatheGeometry(profile.map(([r,y])=> new Vector2(r,y)),40);
    if (material.map) {
      // Equal courses in metres, even across the shorter profile segments
      // at the foot of the tower. A sloping roof runs from eave to cap.
      const y0 = profile[0][1], height = profile[profile.length-1][1]-y0;
      const uv = shape.getAttribute('uv'), position = shape.getAttribute('position');
      for (let i=0;i<uv.count;i++) uv.setY(i,(position.getY(i)-y0)/height);
    }
    group.add(new Mesh(shape,material));
  }
  turned(
    [
      [1.59, 0],
      [1.48, 0.2],
      [1.39, 0.48],
      [1.26, 1.6],
      [1.04, 3.5],
      [0.92, 4.55],
    ],
    stone,
  );
  turned(
    [
      [1.68, 0],
      [1.68, 0.12],
      [1.48, 0.22],
    ],
    coping,
  );
  turned(
    [
      [.93, 4.38],
      [1.3, 4.38],
      [1.38, 4.43],
      [1.39, 4.51],
      [0.9, 4.53],
    ],
    wood,
  );
  turned(
    [
      [.9, 4.87],
      [1.2, 4.87],
      [1.29, 4.99],
      [1.19, 5.14],
      [0.89, 5.51],
      [0.5, 5.92],
      [0.13, 6.12],
      [0.0, 6.19],
    ],
    slate,
  );
  turned(
    [
      [0.92, 4.5],
      [0.93, 4.99],
    ],
    wood,
  );
  // The doorcase clears the splayed mill footing below and beds into the tapered stone above.
  const entrance = new GardenPieces();
  // A pierced copper wind vane picks out the roofline against the hills.
  entrance.spar([0,6.07,0],[0,6.872,0],.052,'#625046',.016);
  entrance.bead([0,6.217,0],[.139,.145,.139],'#ce8548');
  entrance.bead([0,6.852,0],[.067,.084,.067],'#ffd075');
  entrance.spar([-.52,6.53,0],[.65,6.53,0],.023,'#a96138',.017);
  for(const s of [-1,1]) {
    entrance.spar([.29,6.53,0],[.63,6.53+s*.157,0],.08,'#499098',.045);
    entrance.spar([-.59,6.53,0],[-.39,6.53+s*.129,0],.055,'#ebaa5b',.024);
  }
  entrance.bead([0,6.53,0],[.107,.107,.072],'#ffbe56');
  entrance.block(0, .94, 1.39, .83, 1.54, .22, '#564738');
  for (let i = 0; i < 8; i++) {
    entrance.block((i - 3.5) * .101, .94, 1.507, .097, 1.54, .082, i % 2 ? '#627f78' : '#56726e');
  }
  for (const x of [-.45, .45]) {
    for (let i = 0; i < 5; i++) {
      entrance.stone(x, .28 + i * .315, 1.36, .156, .31, .49, i % 2 ? '#c8b99e' : '#dbcbb4');
    }
    entrance.stone(x, 1.62, 1.36, .20, .14, .52, '#a99c83');
  }
  entrance.stone(0, 1.76, 1.36, 1.15, .16, .53, '#c4b9a3');
  for (const y of [.49, 1.32]) {
    entrance.block(-.17, y, 1.557, .42, .052, .02, '#454d4f');
    for (const x of [-.33, -.06]) entrance.bead([x, y, 1.573], [.017, .017, .007], '#bc9b66');
  }
  entrance.bead([.29, .94, 1.573], [.047, .047, .042], '#dcb468');
  // The miller's sign echoes the four sails, picked out in blue and brass.
  entrance.bead([0, 1.76, 1.625], [.155, .155, .035], '#567983');
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + .48;
    entrance.bead([.068 * Math.sin(a), 1.76 + .068 * Math.cos(a), 1.655], [.027, .061, .012],
      '#ffe2a1', [0, 0, -a]);
  }
  entrance.stone(0,.082,1.59,1.01,.145,.47,'#b0a78e');
  entrance.stone(0,.024,1.86,1.20,.075,.34,'#c2b59c');
  group.add(entrance.model('Larch mill door and worn threshold'));
  for (const [a, y, r] of [
    [0.35, 2.54, 1.18],
    [-1.4, 1.48, 1.31],
    [1.8, 3.45, 1.04],
    [3.12, 2.28, 1.19],
  ]) {
    const face = new Group();
    face.position.set(Math.sin(a) * r, y, Math.cos(a) * r);
    face.rotation.y = a;
    for (const [w, h, x, yy, z, material] of [
      [.35, .57, 0, 0, -.067, wood],
      [0.36, 0.58, 0, 0, 0, wood],
      [0.255, 0.47, 0, 0, 0.045, glass],
      [0.031, 0.47, 0, 0, 0.07, frame],
      [0.25, 0.03, 0, 0.025, 0.08, frame],
      [.45, .07, 0, -.32, .03, coping],
      [.41, .045, 0, .30, .02, coping],
    ] as const) {
      const block = new Mesh(new BoxGeometry(w, h, 0.09), material);
      block.position.set(x, yy, z);
      face.add(block);
    }
    // Open shutters and wrought hinges sit proud of the window frame.
    for (const s of [-1,1]) {
      for (let plank=0;plank<3;plank++) {
        const board = new Mesh(new BoxGeometry(.049,.502,.052),blue);
        board.position.set(s*(.219+.051*plank),0,-.02);
        face.add(board);
      }
      for(const dy of [-.168,.168]) {
        const strap = new Mesh(new BoxGeometry(.136,.031,.017),frame);
        strap.position.set(s*.265,dy,.01);
        face.add(strap);
        const catchPin = new Mesh(new SphereGeometry(.017,7,5),gilding);
        catchPin.position.set(s*.305,dy,.024);
        face.add(catchPin);
      }
    }
    group.add(face);
    group.updateMatrixWorld(true);
    for (const part of [...face.children]) group.attach(part);
    group.remove(face);
  }
  // An open maintenance gallery wraps below the cap. Leave clearance for the sails.
  turned([[1.385,4.431],[1.398,4.441],[1.398,4.491],[1.392,4.497]],blue);
  turned([[1.393,4.486],[1.401,4.492],[1.4,4.505]],gilding);
  for (let i = 0; i < 24; i++) {
    const rail = (step: number, y: number) => {
      const a = Math.PI * step / 12;
      return new Vector3(Math.sin(a)*1.31, y, Math.cos(a)*1.31);
    };
    beam(group,rail(i,4.52),rail(i,4.9),.032,.032,wood);
    if (i%2===0) {
      const finial = new Mesh(new SphereGeometry(.049,7,5),gilding);
      finial.position.copy(rail(i,4.91));
      group.add(finial);
    }
    for (const y of [4.68,4.9]) beam(group,rail(i,y),rail(i+1,y),.039,.039,wood);
    if (!(i%2)) beam(group,rail(i,4.406),rail(i,4.06).multiply(new Vector3(.73,1,.73)),.061,.057,wood);
  }
  // The lowest spar swings past the lintel and its projecting miller's sign.
  const axle = new Mesh(new CylinderGeometry(.22, .28, .94, 14), wood);
  axle.rotation.x = Math.PI / 2;
  axle.position.set(0, 4.87, 1.38);
  group.add(axle);
  rotor.position.set(0, 4.87, 1.83);
  for (let k = 0; k < 4; k++) {
    const arm = new Group();
    beam(arm, new Vector3(0, 0.13, 0), new Vector3(0, 3.22, 0), 0.097, 0.11, wood);
    beam(arm, new Vector3(.32, .64, .025), new Vector3(.74, 3.12, .025), .053, .077, wood);
    for (let j = 0; j < 10; j++) {
      const t = j / 9,
        y = 0.67 + 2.5 * t;
      beam(
        arm,
        new Vector3(-0.075, y, 0.04),
        new Vector3(0.37 + 0.42 * t, y - 0.11 * t, 0.04),
        0.042,
        0.042,
        wood,
      );
    }
    for (const j of [0, 4, 8]) {
      const t = j / 9, y = .67 + 2.5 * t;
      for (const [x, h] of [[0, y], [.32 + .42 * t, y - .11 * t]]) {
        const binding = new Mesh(new CylinderGeometry(.07, .07, .05, 8), coping);
        binding.position.set(x, h, .012);
        arm.add(binding);
      }
    }
    arm.add(new Mesh(canvasSail(), linen.material));
    arm.rotation.z = (k * Math.PI) / 2;
    rotor.add(arm);
    rotor.updateMatrixWorld(true);
    for (const part of [...arm.children]) rotor.attach(part);
    rotor.remove(arm);
  }
  const brass = new MeshStandardMaterial({color: '#dca154', metalness: .31, roughness: .45});
  for (const [radius, z, material] of [[.297, .044, brass], [.256, .102, frame]] as const) {
    const hub = new Mesh(new CylinderGeometry(radius, radius, .091, 20), material);
    hub.rotation.x = Math.PI / 2;
    hub.position.z = z;
    rotor.add(hub);
  }
  const pin = new Mesh(new SphereGeometry(.152, 16, 10), brass);
  for(let i=0;i<8;i++) {
    const a = Math.PI*i/4;
    const stud = new Mesh(new SphereGeometry(.023,8,6),brass);
    stud.position.set(.217*Math.sin(a),.217*Math.cos(a),.149);
    rotor.add(stud);
  }
  pin.position.z = .132;
  rotor.add(pin);
  batchTimber(group);
  batchTimber(rotor);
  group.add(rotor);
  group.userData.reflectInPond = 'moving';
  rotor.rotation.z = 0.49;
  rotor.name = 'Wind-driven sails';
  let angle = 0;
  return {
    group,
    update(delta: number, age: number, quiet = false) {
      // Let the stalled cross read before the first gust. Integrate even
      // after the restoration clock settles; a later stage is not a restart.
      const gust = MathUtils.smoothstep(age, .68, 1.93);
      sound.visible = gust > 0;
      if (age < 0) angle = 0;
      else if (quiet) angle = .68;
      else angle += delta * gust * .84;
      rotor.rotation.z = .49 + angle;
      linen.update(angle,gust);
    },
    heal(ratio: number) {
      glass.emissiveIntensity = 0.13 + ratio * 0.62;
    },
  };
}
