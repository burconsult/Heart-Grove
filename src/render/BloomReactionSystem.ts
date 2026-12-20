import {
  AdditiveBlending,
  Box3,
  BufferGeometry,
  CanvasTexture,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  MathUtils,
  type Object3D,
  Points,
  PointsMaterial,
  RingGeometry,
  Scene,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector3,
} from 'three';
import type { ColorRepresentation } from 'three';

interface BloomBurst {
  group: Group;
  ring: Mesh;
  ringMaterial: MeshBasicMaterial;
  points: Points;
  pointsMaterial: PointsMaterial;
  directions: Float32Array;
  duration: number;
  age: number;
  spread: number;
}

/** A little painted reply from a greeted animal, readable even with the sound off. */
function friendshipHeart(): Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const c = canvas.getContext('2d')!;
  const halo = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  halo.addColorStop(.38, '#ffac5ec9');
  halo.addColorStop(1, '#ffda7500');
  c.fillStyle = halo;
  c.fillRect(0, 0, 128, 128);
  const rose = c.createLinearGradient(64, 26, 64, 99);
  rose.addColorStop(0, '#ffb3ac');
  rose.addColorStop(1, '#ed4760');
  c.lineJoin = 'round';
  const heart = new Path2D('M64 99C44 84 24 65 24 46C24 24 51 20 64 43C77 20 104 24 104 46C104 65 84 84 64 99Z');
  c.strokeStyle = '#953f4d';
  c.lineWidth = 10;
  c.stroke(heart);
  c.strokeStyle = '#fff1b8';
  c.lineWidth = 6;
  c.stroke(heart);
  c.fillStyle = rose;
  c.fill(heart);
  c.fillStyle = '#fffadc';
  c.fill(new Path2D('M43 35Q44 48 55 49Q44 51 43 64Q41 51 30 49Q41 48 43 35Z'));
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  const reply = new Sprite(new SpriteMaterial({ map, depthWrite: false, toneMapped: false }));
  reply.name = 'A friendly hello';
  reply.renderOrder = 9;
  return reply;
}

export class BloomReactionSystem {
  private readonly bursts: BloomBurst[] = [];
  private reducedMotion = false;
  private reply?: Sprite;
  private friend?: Object3D;
  private replyAge = 0;
  private replyHeight = 0;

  constructor(private scene: Scene) {}

  attachScene(scene: Scene): void {
    this.clear();
    this.scene = scene;
  }

  clear(): void {
    this.friend = undefined;
    if (this.reply) {
      this.reply.removeFromParent();
      this.reply.material.map?.dispose();
      this.reply.material.dispose();
      this.reply = undefined;
    }
    for (const burst of this.bursts) {
      burst.group.removeFromParent();
      burst.points.geometry.dispose();
      burst.pointsMaterial.dispose();
      burst.ring.geometry.dispose();
      burst.ringMaterial.dispose();
    }
    this.bursts.length = 0;
  }

  greet(friend: Object3D): void {
    if (!this.reply) {
      this.reply = friendshipHeart();
      this.scene.add(this.reply);
    }
    this.friend = friend;
    this.replyAge = 0;
    const feet = friend.getWorldPosition(this.reply.position);
    const bounds = new Box3().setFromObject(friend);
    this.replyHeight = MathUtils.clamp(bounds.max.y - feet.y, .15, 2.1) + .24;
    this.reply.visible = true;
  }

  setReducedMotion(reducedMotion: boolean): void {
    this.reducedMotion = reducedMotion;
    if (reducedMotion) {
      this.clear();
    }
  }

  spawnBurst(position: Vector3, color: ColorRepresentation, spread = 1, kind: 'bloom' | 'pulse' | 'arrival' = 'bloom'): void {
    const group = new Group();
    group.position.copy(position);
    group.position.y += 0.05;

    const ringMaterial = new MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    const pulse = kind === 'pulse';
    const inner = pulse ? 0.68 : 0.72, outer = 0.82;
    const ring = new Mesh(new RingGeometry(inner, outer, 96, 5), ringMaterial);
    const vertices = ring.geometry.getAttribute('position');
    const edge = new Float32Array(vertices.count);
    for (let i = 0; i < vertices.count; i++) {
      const x = vertices.getX(i), y = vertices.getY(i);
      edge[i] = (Math.hypot(x, y) - inner) / (outer - inner);
      const petal = 1 + (pulse ? 0.075 : 0.135) * Math.cos(Math.atan2(y, x) * 8);
      vertices.setXY(i, x * petal, y * petal);
    }
    ring.geometry.setAttribute('edge', new Float32BufferAttribute(edge, 1));
    ringMaterial.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
        diffuseColor.a *= smoothstep(.0, .88, vBloomEdge) * (1. - smoothstep(.83, 1., vBloomEdge));
        #include <opaque_fragment>
      `);
      shader.vertexShader = 'attribute float edge; varying float vBloomEdge;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>', `#include <begin_vertex>
        vBloomEdge = edge;`);
      shader.fragmentShader = 'varying float vBloomEdge;\n' + shader.fragmentShader;
    };
    ring.rotation.x = -Math.PI / 2;

    const arrival = kind === 'arrival';
    const pointCount = this.reducedMotion ? 8 : arrival ? 16 : 28;
    const positions = new Float32Array(pointCount * 3);
    const directions = new Float32Array(pointCount * 3);

    for (let index = 0; index < pointCount; index += 1) {
      const stride = index * 3;
      // The last flecks of the eight-petal iris fall around the boots.
      const angle = arrival ? index * Math.PI / 8 : Math.random() * Math.PI * 2;
      const lift = arrival ? .13 + .35 * Math.random() : Math.random() * 0.7 + 0.25;
      const radius = arrival ? .84 + .29 * (index % 2) : Math.random() * 0.8 + 0.35;
      directions[stride] = Math.cos(angle) * radius;
      directions[stride + 1] = lift;
      directions[stride + 2] = Math.sin(angle) * radius;
    }

    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));

    const pointsMaterial = new PointsMaterial({
      color,
      size: arrival ? .25 : pulse ? 0.34 : 0.43,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    pointsMaterial.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_particle_fragment>', `
          #include <map_particle_fragment>
          vec2 p = abs(gl_PointCoord - .5)*2.;
          diffuseColor.a *= .3*exp(-dot(p,p)*6.) + 1.3*(1.-smoothstep(.12, .96, p.x+p.y+6.*p.x*p.y));
        `);
    };
    const points = new Points(geometry, pointsMaterial);

    group.add(ring, points);
    this.scene.add(group);

    this.bursts.push({
      group,
      ring,
      ringMaterial,
      points,
      pointsMaterial,
      directions,
      duration: this.reducedMotion ? 0.35 : 1.15,
      age: 0,
      spread: this.reducedMotion ? Math.min(spread, 0.45) : spread,
    });
  }

  update(delta: number): void {
    if (this.friend && this.reply) {
      this.replyAge += delta;
      const age = this.replyAge;
      this.friend.getWorldPosition(this.reply.position);
      this.reply.position.y += this.replyHeight + (this.reducedMotion ? 0 : .24 * age);
      const size = this.reducedMotion ? 1 : MathUtils.smoothstep(age, 0, .19) * (1 + .1 * Math.sin(age * 10));
      this.reply.scale.setScalar(.54 * size);
      this.reply.material.opacity = 1 - MathUtils.smoothstep(age, 1.15, 1.78);
      if (age >= 1.78 || !this.friend.visible) {
        this.reply.visible = false;
        this.friend = undefined;
      }
    }
    for (let index = this.bursts.length - 1; index >= 0; index -= 1) {
      const burst = this.bursts[index];
      burst.age += delta;

      const progress = burst.age / burst.duration;
      if (progress >= 1) {
        burst.group.removeFromParent();
        burst.points.geometry.dispose();
        burst.pointsMaterial.dispose();
        burst.ring.geometry.dispose();
        burst.ringMaterial.dispose();
        this.bursts.splice(index, 1);
        continue;
      }

      burst.ring.scale.setScalar(0.42 + (1 - (1 - progress) ** 2) * 2.48 * burst.spread);
      burst.ringMaterial.opacity = 0.8 * (1 - progress) ** 1.8;

      const positions = burst.points.geometry.getAttribute(
        'position',
      ) as Float32BufferAttribute;

      for (let pointIndex = 0; pointIndex < positions.count; pointIndex += 1) {
        const stride = pointIndex * 3;
        const drift = 0.17 + (1 - (1 - progress) ** 2) * burst.spread * 1.48;
        positions.array[stride] = burst.directions[stride] * drift;
        positions.array[stride + 1] =
          burst.directions[stride + 1] * drift + progress * 0.38 - progress ** 2 * 0.46;
        positions.array[stride + 2] = burst.directions[stride + 2] * drift;
      }

      positions.needsUpdate = true;
      burst.pointsMaterial.opacity = 1 - progress;
    }
  }
}
