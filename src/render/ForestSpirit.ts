import {
  AdditiveBlending, BufferGeometry, Color, Float32BufferAttribute, Group, MathUtils,
  Mesh, MeshBasicMaterial, PlaneGeometry, Points, PointsMaterial, ShaderMaterial, Vector3,
} from 'three';
import { gardenGeometry } from './BotanicalGeometry';

const ease = MathUtils.smoothstep;

/** Seconds on the restoration clock, not the scene clock. The last wicker tip
 * clears the centre before the crown reaches the mouth. Hold for a little bow
 * towards the last light, then take a rising bank into the canopy. */
export function spiritPath(age: number, point: Vector3) {
  const rise = ease(age, 1.65, 4.05), bow = Math.sin(Math.PI * ease(age, 3.8, 5.15));
  const leave = ease(age, 4.65, 7.95);
  return point.set(-.33 * rise + 1.98 * leave,
    1.12 + 1.05 * rise - .18 * bow + 2.48 * leave ** 1.55,
    .35 * rise + .19 * bow - 1.62 * leave);
}

/** The Hollow's little lantern keeper. A single painted surface for the hood,
 * face, floating seed coat and gilt leaf crown, with a luminous wake behind it. */
export function createForestSpirit() {
  const group = new Group();
  group.name = 'Forest spirit · seed of moonlight';
  const paint = gardenGeometry();
  const ring = 20;
  // Stack elliptical rings; each can lean away from the one below it.
  type Section = [y: number, radius: number, color: string, x?: number, z?: number];
  function sculpt(rows: Section[], depth = 1) {
    const first = paint.vertexCount;
    for (const [y, r, c, x = 0, z = 0] of rows) {
      const start = paint.vertexCount;
      for (let i = 0; i < ring; i++) {
        const a = Math.PI * 2 * i / ring;
        paint.vertex(x + r * Math.sin(a), y, z + depth * r * Math.cos(a), c);
      }
      if (start === first) continue;
      for (let i = 0; i < ring; i++) {
        const a = start + i, b = start + (i + 1) % ring;
        paint.tri(a - ring, b - ring, a); paint.tri(a, b - ring, b);
      }
    }
  }
  sculpt([[-.5,0,'#9891fa',-.09,-.12],[-.36,.065,'#7473f7',-.015,-.086],
    [-.24,.14,'#45cecc',.02],[-.13,.179,'#82ffe7'],[-.05,.115,'#fff5ac'],[.02,0,'#fffde4']]);
  sculpt([[-.102,0,'#b8ffff'],[-.074,.16,'#62e2ce'],[.01,.226,'#abffef'],[.13,.222,'#ffffeb'],
    [.21,.173,'#d2ffed'],[.27,.075,'#81dfcd'],[.34,0,'#ffdc81']],.91);
  sculpt([[-.054,0,'#054958',0,.156],[.006,.151,'#115058',0,.145],
    [.113,.161,'#173857',0,.144],[.165,.099,'#195967',0,.144],[.18,0,'#64eace',0,.134]],.48);
  for (const s of [-1,1]) {
    const x = s * .067;
    sculpt([[.011,0,'#ffdd81',x,.214],[.046,.021,'#fff7bc',x,.216],
      [.089,.019,'#fffcec',x,.218],[.11,0,'#ffffff',x,.215]],.7);
    sculpt([[.16,0,'#44b9ae',s*.093],[.254,.058,'#59cdb1',s*.136],
      [.343,.046,'#bcffc0',s*.195],[.43,0,'#ffdb67',s*.199]],.56);
    sculpt([[-.34,0,'#6476db',s*.26],[-.235,.045,'#81f3de',s*.197],
      [-.13,.052,'#c0ffdb',s*.146],[-.065,0,'#fffadd',s*.11]],.69);
  }
  sculpt([[-.237,0,'#ff9934',0,.16],[-.138,.057,'#fff3a0',0,.177],[-.066,0,'#fff',0,.152]],.45);
  // A moonlit edge and a soft, lagging curl in the lower train. Deform only
  // below the clasp so the face and leaf crown keep their painted silhouettes.
  const coat = new MeshBasicMaterial({vertexColors: true});
  const sway = {value: 0};
  coat.onBeforeCompile = shader => {
    shader.uniforms.sway = sway;
    shader.vertexShader = 'uniform float sway; varying float rimLight;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', `
        #include <begin_vertex>
        float tail = smoothstep(.17,.5,-position.y);
        transformed.x += .11*tail*sway;
        rimLight = 1.-abs(normalize(normalMatrix*normal).z);
      `);
    shader.fragmentShader = 'varying float rimLight;\n' + shader.fragmentShader.replace(
      '#include <opaque_fragment>', `
        outgoingLight += vec3(.23,.53,.47)*rimLight*rimLight;
        #include <opaque_fragment>
      `);
  };
  const body = new Mesh(paint.finish(), coat);
  group.add(body);

  // A depth-tested halo instead of another dynamic light / shadow pass.
  const light = new ShaderMaterial({
    uniforms: { power: {value: 0} }, transparent: true, blending: AdditiveBlending, depthWrite: false,
    vertexShader: `varying vec2 disk;
      void main(){ disk=uv*2.-1.; vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
        p.xy+=position.xy; gl_Position=projectionMatrix*p; }`,
    fragmentShader: `varying vec2 disk; uniform float power;
      void main(){ float r=dot(disk,disk);
        vec3 color=mix(vec3(1.,.78,.24),vec3(.11,1.,.83),smoothstep(.01,.15,r));
        gl_FragColor=vec4(color,power*exp(-5.8*r));
        #include <colorspace_fragment>
      }`,
  });
  const halo = new Mesh(new PlaneGeometry(2.15,2.15), light);
  group.add(halo);
  const wake = new BufferGeometry(), count = 32;
  const positions = new Float32BufferAttribute(new Float32Array(3*count), 3);
  wake.setAttribute('position',positions);
  const colors = new Float32BufferAttribute(new Float32Array(3*count), 3);
  const tint = new Color();
  for (let i=0; i<count; i++) {
    tint.set(i%3 ? '#7bfaff' : '#ffdc79'); colors.setXYZ(i,tint.r,tint.g,tint.b);
  }
  wake.setAttribute('color',colors);
  const sparks = new Points(wake,new PointsMaterial({size:.045,vertexColors:true,depthWrite:false,
    transparent:true,blending:AdditiveBlending}));
  sparks.frustumCulled = false;
  const past = new Vector3();
  return {
    group, sparks,
    animate(time: number, age: number, quiet: boolean) {
      if (quiet && age >= 0) age = 32;
      const release = ease(age, .6, 3.8);
      const fade = 1 - ease(age, 6.25, 7.6);
      group.visible = fade > 0;
      sparks.visible = !quiet && age > 1.6 && age < 8.25;
      if (!group.visible && !sparks.visible) return release;
      const breathe = quiet ? 0 : Math.sin(1.72*time);
      const bow = Math.sin(Math.PI*ease(age,3.8,5.15));
      const turn = ease(age,4.54,6.5);
      sway.value = quiet ? 0 : Math.sin(1.72*time - .85);
      spiritPath(age, group.position).y += breathe * .036;
      body.rotation.set(.28*bow - .13*turn, -.41 + .18*breathe + 2.28*turn, -.25*turn + .06*breathe);
      body.scale.setScalar((.82 + .42*release + .028*breathe) * fade);
      light.uniforms.power.value = (.31 + .07*breathe + .31*release) * fade;
      if (sparks.visible) {
        for (let i=0;i<count;i++) {
          const delay = (i+1)/count, angle = i*2.4+age*1.4;
          spiritPath(age-delay*1.28,past);
          const r = .13 + .23*delay;
          positions.setXYZ(i,past.x+Math.cos(angle)*r,past.y-.22-delay*.26,past.z+Math.sin(angle)*r);
        }
        positions.needsUpdate=true;
        sparks.material.opacity = release*(1-ease(age,6.9,8.25));
      }
      return release;
    },
  };
}
