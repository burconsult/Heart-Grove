import {
  AdditiveBlending, BufferGeometry, Float32BufferAttribute, MathUtils, Mesh, ShaderMaterial, Vector3,
} from 'three';

/** A single draw for the travelling seed, its tail and the small golden
 * flecks that lift off the mantle. The wick stays fixed in world space,
 * while the landing point follows the actual moving cloth. */
export function createCapeSpark(garment: BufferGeometry, stitch: number) {
  const position = garment.getAttribute('position');
  const uv = garment.getAttribute('uv');
  const pin = new Vector3().fromBufferAttribute(position, stitch);
  const u = uv.getX(stitch), v = uv.getY(stitch);
  const loose = garment.getAttribute('looseCloth').getX(stitch);
  const wick = { value: new Vector3() }, time = { value: 0 }, flight = { value: 1 };
  const heat = { value: 0 }, motion = { value: 1 }, breath = { value: 0 };
  const vertices: number[] = [], indices: number[] = [];
  for (let i=0; i<17; i++) {
    vertices.push(-1,-1,i, 1,-1,i, 1,1,i, -1,1,i);
    const a = i*4;
    indices.push(a,a+1,a+2, a,a+2,a+3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(vertices,3));
  geometry.setIndex(indices);
  const material = new ShaderMaterial({
    uniforms: { wick, time, flight, heat, motion, breath },
    transparent: true, depthWrite: false, blending: AdditiveBlending, premultipliedAlpha: true,
    vertexShader: `
      uniform vec3 wick;
      uniform float time, flight, heat, motion, breath;
      varying vec2 vPoint;
      varying float vWeight, vSeed;
      void main() {
        float i = position.z;
        vPoint = position.xy;
        vSeed = 1.-step(.5,i);
        float tail = (1. - step(10.,i))*(1.-vSeed);
        float t = smoothstep(0.,1.,flight-tail*i*.034);
        vec3 pin = modelMatrix[3].xyz;
        vec3 travel = mix(wick,pin,t);
        float arc = sin(t*3.141593);
        travel.y += arc*(.82 + .17*cos(t*5.));
        vec3 side = normalize(modelMatrix[0].xyz);
        travel += arc*(.56+.14*sin(time*4.))*side;
        float size = .052;
        vWeight = 1.-t;
        if (i < .5) {
          size = .131 + .067*breath - .032*heat;
          vWeight = .43 + .35*breath;
        } else if (i >= 10.) {
          float rise = fract(time*(.32+fract(i*.72)*.25)+i*.619);
          float angle = i*2.39+time*1.42;
          vec3 local = vec3(sin(angle)*(.086 + .39*rise), rise*.66, cos(angle)*rise*.18-.04);
          travel = pin + mat3(modelMatrix)*local;
          size = .022 + .017*fract(i*.79);
          vWeight = motion * heat * sin(rise*3.141593)*(.41+breath*.61);
        }
        vec4 mv = viewMatrix * vec4(travel,1.);
        mv.xy += vPoint * size;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying vec2 vPoint;
      varying float vWeight, vSeed;
      void main() {
        vec2 p = abs(vPoint);
        float r = length(p);
        float point = 1.-smoothstep(.085,.23,r);
        float star = (1.-smoothstep(.004,.027,p.x*p.y)) * (1.-smoothstep(.04,.67,r));
        float halo = pow(max(0.,1.-r),3.);
        vec3 light = vec3(1.,.52,.067)*halo*.86 + vec3(.94,.67,.28)*star*.46;
        light += vec3(1.,.80,.47)*point*(1.-vSeed*.79);
        gl_FragColor = vec4(light,vWeight);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        // Also draw on a transparent portrait. Only luminous pixels
        // contribute coverage, even at the corners of a billboard.
        gl_FragColor.rgb *= vWeight;
        gl_FragColor.a = max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b));
      }`,
  });
  const seed = new Mesh(geometry,material);
  seed.name = 'Spark from the lantern path';
  seed.frustumCulled = false;
  seed.visible = false;
  seed.renderOrder = 9;
  let age = 0, flourish = 0;
  return {
    seed, heat, breath, u, v,
    setSpark(lit: boolean, from?: Vector3) {
      if (lit === seed.visible && !from) return;
      seed.visible = lit;
      age = from ? 0 : 4;
      if (from) wick.value.copy(from);
      flight.value = from ? 0 : 2;
      heat.value = lit && !from ? 1 : 0;
      flourish = 0;
    },
    brighten() { flourish = 1; },
    update(dt: number, elapsed: number, stride: number, reduced: boolean) {
      if (!seed.visible) return;
      age = reduced ? 4 : age + dt;
      flight.value = Math.min(2, age/1.26);
      motion.value = reduced ? 0 : 1;
      time.value = elapsed;
      heat.value = MathUtils.smoothstep(age, .9, 1.3);
      flourish *= Math.exp(-dt*2);
      const catchLight = Math.exp(-(((age-1.28)/.36)**2));
      breath.value = reduced ? .32 : .26+.17*Math.sin(elapsed*2.8)+catchLight+flourish;
      // Same displacement as the pinned centre stitch in the wool shader.
      const gust = Math.sin(elapsed*1.1+v*2);
      const ripple = Math.sin(u*6.8+v*3.3-elapsed*2.4);
      seed.position.set(pin.x-loose*(gust*.048+.24*stride), pin.y+loose*(.036*gust+.135*stride),
        pin.z-.018+loose*(ripple*(.032+.066*stride)-.205*stride));
    },
  };
}
