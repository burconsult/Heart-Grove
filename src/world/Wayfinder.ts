import {
  Color, Group, InstancedMesh, Matrix4, Mesh, PlaneGeometry, ShaderMaterial, Vector3,
} from 'three';
import type { TraversalCollisionSystem } from '../player/TraversalCollisionSystem';
import { EchoBearing } from './EchoBearing';

const steps = 16;

/** One pool on the ground and one batch of floating lights for the whole trail. */
export class Wayfinder {
  readonly group = new Group();
  private readonly target = new Vector3();
  private readonly pose = new Matrix4();
  private readonly tint = new Color();
  private readonly quad = new PlaneGeometry(1, 1);
  private readonly light = { value: this.tint };
  private readonly flowers = new InstancedMesh(this.quad, new ShaderMaterial({
    uniforms: { tint: this.light }, depthWrite: false, transparent: true,
    vertexShader: `
      varying vec2 p;
      varying float flower;
      void main() {
        vec4 center = modelViewMatrix * vec4(instanceMatrix[3].xyz,1.);
        center.xy += position.xy * instanceMatrix[0].x;
        p = uv*2.-1.;
        flower = instanceMatrix[1].y;
        gl_Position = projectionMatrix * center;
      }`,
    fragmentShader: `
      varying vec2 p;
      varying float flower;
      uniform vec3 tint;
      void main() {
        float r = length(p);
        float aa = max(.008, fwidth(r));
        float petals = .45 + .11 * cos(5. * atan(p.x,p.y));
        float edge = 1.-smoothstep(petals-aa, petals+aa, r);
        float honey = 1.-smoothstep(.145-aa, .145+aa, r);
        vec3 silk = mix(tint, vec3(1.,.96,.63),smoothstep(.17,.44,r));
        vec3 col = mix(silk, vec3(1.,.36,.025),honey);
        vec2 d = abs(p);
        float star = 1. - smoothstep(.0,.9,d.x+d.y+8.*d.x*d.y);
        float alpha = mix(star, edge, flower);
        gl_FragColor = vec4(mix(vec3(1.,.94,.57),col,flower),
          min(1.,alpha+.53*exp(-r*r*4.4)));
        #include <colorspace_fragment>
      }`,
  }), steps + 4);
  private readonly pool = new Mesh(this.quad, new ShaderMaterial({
    uniforms: { tint: this.light }, transparent: true, depthWrite: false,
    vertexShader: `
      varying vec2 p;
      void main() {
        p=uv*2.-1.;
        gl_Position=projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 p;
      uniform vec3 tint;
      void main() {
        float r=length(p);
        float edge=r-.68-.045*cos(8.*atan(p.y,p.x));
        float glint=1.-smoothstep(.012,.03+fwidth(r),abs(edge));
        gl_FragColor=vec4(mix(tint,vec3(1.,.92,.53),glint),.8*glint+.36*exp(-r*r*3.4));
        #include <colorspace_fragment>
      }`,
  }));
  private readonly marks: Vector3[] = [];
  private readonly direction: EchoBearing;
  private endsAt = 0;
  private showTrail = true;
  bearing = 0;
  distance = 0;

  constructor(traversal: TraversalCollisionSystem) {
    this.direction = new EchoBearing(traversal);
    this.flowers.frustumCulled = false;
    this.flowers.name = 'A trail of wayflowers';
    this.flowers.renderOrder = 8;
    this.pool.rotation.x = -Math.PI / 2;
    this.group.add(this.pool, this.flowers);
    this.group.visible = false;
  }

  markStop(index: number, position: Vector3): void {
    this.marks[index] = position;
  }

  pointAt(position: Vector3, accent: string, until = Infinity, showTrail = true): void {
    this.showTrail = showTrail;
    this.target.copy(position);
    this.pool.position.set(position.x, .095, position.z);
    this.tint.set(accent);
    this.endsAt = until;
    this.group.visible = true;
  }

  hide(): void {
    this.group.visible = false;
    this.marks.length = 0;
  }

  update(origin: Vector3, elapsed: number, reduced: boolean, next?: Vector3): void {
    if (!this.group.visible) return;
    if (elapsed > this.endsAt) return this.hide();
    const t = reduced ? 0 : elapsed;
    this.distance = Math.hypot(this.target.x - origin.x, this.target.z - origin.z);
    this.bearing = next ? Math.atan2(next.x - origin.x, origin.z - next.z) : this.direction.toward(origin, this.target);
    const dx = Math.sin(this.bearing), dz = -Math.cos(this.bearing);
    const bob = Math.sin(t * 2.3);
    this.pool.scale.setScalar(2.55 + .09 * bob);
    this.flowers.count = 0;
    const height = this.endsAt === Infinity ? 1.15 : 2.7;
    this.place(this.target.x, height + .12*bob, this.target.z, Math.min(2.0, .85 + this.distance * .038), true);
    for (const mark of this.marks) this.place(mark.x, .25, mark.z, .59, true);

    const reach = Math.min(9, this.distance - .7, next ? Math.hypot(next.x - origin.x, next.z - origin.z) : Infinity);
    if (this.showTrail && reach > 1.5) {
      const n = Math.min(steps, Math.ceil(reach * 2.2));
      for (let i = 0; i < n; i++) {
        const f = ((i + t * .86) % n) / n;
        const lift = Math.sin(f*Math.PI);
        const sway = .37 * lift * Math.sin(7*f + t);
        const x = origin.x + (f*reach + .65)*dx - sway*dz;
        const z = origin.z + (f*reach + .65)*dz + sway*dx;
        this.place(x, .32 + .54*lift + .07*Math.cos(12*f+t), z, (.26 + .16*Math.sin(i*7+t))*lift, i%3===1);
      }
    }
    this.flowers.instanceMatrix.needsUpdate = true;
  }

  private place(x: number, y: number, z: number, size: number, flower: boolean) {
    this.pose.makeScale(size, flower ? 1 : 0, 1).setPosition(x, y, z);
    this.flowers.setMatrixAt(this.flowers.count++, this.pose);
  }

  dispose(): void {
    this.group.removeFromParent();
    this.quad.dispose();
    this.pool.material.dispose();
    this.flowers.material.dispose();
    this.flowers.dispose();
  }
}
