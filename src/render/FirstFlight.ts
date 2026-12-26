import {
  AdditiveBlending, CatmullRomCurve3, InstancedMesh, MathUtils, Object3D, PlaneGeometry,
  ShaderMaterial, Vector3, type PerspectiveCamera, type Scene,
} from 'three';
import { GROVE_ARRIVAL } from '../content/layout/worldLayout';

const { smoothstep: smooth } = MathUtils;
const wick = new Vector3(...GROVE_ARRIVAL.lantern).setY(1.7);
const active = new WeakMap<Scene, FirstFlight>();

/** During the opening the camera borrows the lantern path's own luna moth.
 * Only the trail belongs to this shot. Blending into the path's live pose
 * lets even a moving wing finish its beat as the player takes control. */
export class FirstFlight {
  private readonly dust = new InstancedMesh(new PlaneGeometry(), new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `
      varying vec2 q;
      varying float seed;
      void main() {
        seed = fract(float(gl_InstanceID)*.618034);
        q = uv*2.-1.;
        vec4 v = modelViewMatrix*vec4(instanceMatrix[3].xyz,1.);
        v.xy += position.xy*instanceMatrix[0].x;
        gl_Position = projectionMatrix*v;
      }
    `,
    fragmentShader: `
      varying vec2 q;
      varying float seed;
      void main() {
        float r = dot(q,q);
        vec2 b = sqrt(abs(q));
        float point = 1.-smoothstep(.48,.98,b.x+b.y);
        vec3 light = mix(vec3(.44,1.32,.94),vec3(1.68,.85,.26),smoothstep(.1,.56,seed));
        gl_FragColor = vec4(light, .3*exp(-r*5.)+point*.9+.47*exp(-r*68.));
        #include <colorspace_fragment>
      }
    `,
  }), 52);
  private readonly pose = new Object3D();
  private readonly trail: CatmullRomCurve3;
  private readonly lift: number;
  private readonly target = new Vector3();
  private readonly curl = new Vector3();
  private age = 0;

  constructor(private readonly scene: Scene, landing: Vector3) {
    const [x,,z] = GROVE_ARRIVAL.arch;
    // A low camera moves the tracking point down with it. Keep the arch
    // over the gardener at roughly the same height for a shorter boom.
    this.lift = .48 + Math.max(0, 3.36 - landing.y) * .84;
    this.trail = new CatmullRomCurve3([
      new Vector3(-4.1, 7.5, z + 12), new Vector3(-1.4, 3.8, z + 7),
      new Vector3(x, 1.8, z + 3), new Vector3(x, 1.52, z), landing.clone(),
    ]);
    this.dust.name = 'Stardust on the lantern path';
    this.dust.frustumCulled = false;
    this.dust.visible = false;
    scene.add(this.dust);
    active.set(scene, this);
  }

  static in(scene: Scene) { return active.get(scene); }

  private fly(t: number, out: Vector3) {
    return this.trail.getPoint(smooth(t, -1.35, 7.46), out);
  }

  private flight(t: number, out: Vector3) {
    this.fly(t + .54, out);
    out.y -= .9 - .52 * smooth(t, 1.3, 2.77);
    out.z -= 3.15;
    out.lerp(wick, smooth(t, 5.35, 8.2));
  }

  private at(t: number, out: Vector3) {
    this.flight(t, out);
    const drift = 1 - smooth(t, 4, 7.8);
    out.x += Math.sin(t * 2.45) * .59 * drift;
    // Fold the zigzag into the center of the arch, clear of its stone intrados.
    const [x,,z] = GROVE_ARRIVAL.arch;
    out.x = MathUtils.lerp(x, out.x, .61 + .39 * smooth(Math.abs(out.z-z), .42, 1.42));
    // Rise above the gardener as we overtake her.
    out.y += Math.sin(t * 3.75) * .21 + this.lift * Math.exp(-((t - 5.66) ** 2) * 2.1);
  }

  trace(camera: PerspectiveCamera, age: number) {
    // The camera follows the glide. Let the moth move freely in frame.
    // Keep a closer bearing on narrow displays so both wingtips stay in view.
    this.age = age;
    this.fly(age, camera.position);
    this.flight(age, this.target);
    const pan = .12 + .23 * (1 - smooth(camera.aspect, .42, 1.1));
    this.target.x += Math.sin(age * 2.45) * pan * (1 - smooth(age, 4, 7.8));
    camera.lookAt(this.target);
  }

  guide(moth: Object3D) {
    const { age, pose, dust } = this;
    const follow = 1 - smooth(age, 4.92, 7.37);
    dust.visible = follow > 0;
    if (!follow) return;

    this.at(age, this.target);
    const size = MathUtils.lerp(1.04, .74, follow);
    moth.scale.setScalar(size);
    moth.rotation.x += (.22 + .14 * Math.sin(age * 3.6)) * follow;
    moth.rotation.z += .19 * Math.cos(age * 2.45) * follow;

    // Arc out from both wings. Keeping the motes in world space gives
    // real parallax as the camera passes through the arch.
    for (let i = 0; i < dust.count; i++) {
      const tail = (1 + (i >> 1)) / (dust.count / 2 + 1);
      const t = Math.max(0, age - tail * .58);
      const side = i % 2 ? 1 : -1;
      if (i % 2 === 0) this.at(t, this.curl);
      pose.position.copy(this.curl);
      pose.position.lerp(moth.position, 1 - follow);
      pose.position.x += side * size * (.29 + .16 * Math.cos(t*5.94)) + .29 * tail * Math.sin(i*51 + age*2);
      pose.position.y += .31 * tail * Math.cos(i*93 - age*2) - .12 * tail;
      pose.position.z += .12 + .09 * Math.sin(i*37);
      pose.scale.setScalar((.135 + .09 * Math.sin(i*67 + age*6)) * (1-tail) * follow);
      pose.updateMatrix();
      dust.setMatrixAt(i, pose.matrix);
    }
    dust.instanceMatrix.needsUpdate = true;
    moth.position.lerp(this.target, follow);
  }

  dispose() {
    active.delete(this.scene);
    this.scene.remove(this.dust);
    this.dust.dispose();
    this.dust.geometry.dispose();
    this.dust.material.dispose();
  }
}
