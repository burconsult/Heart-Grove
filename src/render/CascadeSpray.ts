import { BufferGeometry, Float32BufferAttribute, Mesh, ShaderMaterial, Sphere, Vector3 } from 'three';
import { gardenRandom } from './ValleySky';

// Droplets separate from the lip, accelerate into the plunge pool and
// scatter out in short arcs. Larger translucent billows rest over the foam.
export function cascadeSpray(clock: { value: number }, restored: { value: number }) {
  const random = gardenRandom(820);
  const seeds: number[] = [], uv: number[] = [], indices: number[] = [];
  for (let i = 0; i < 118; i++) {
    const age = random(), variation = random(), rank = i / 118;
    for (let v = 0; v < 4; v++) seeds.push(age, variation, rank);
    uv.push(-1, -1, 1, -1, 1, 1, -1, 1);
    const n = i * 4;
    indices.push(n, n+1, n+2, n, n+2, n+3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(seeds, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  // The attributes contain seeds. Include all the billows in culling.
  geometry.boundingSphere = new Sphere(new Vector3(0, 1.56, 0), 2.09);
  const material = new ShaderMaterial({
    uniforms: { clock, restored },
    depthWrite: false,
    transparent: true,
    vertexShader: `
      uniform float clock, restored;
      varying vec2 disk;
      varying float alpha, soft;
      void main() {
        float speed = position.y, rank = position.z;
        float angle = rank * 283.1;
        vec2 axis = vec2(cos(angle),sin(angle));
        float volume = .64 + .36*restored;
        float t = fract(position.x+clock*(1.49+.81*speed));
        vec3 p;
        vec2 size;
        soft = 0.;
        if(rank<.24) {
          // Small runs detach along the two outer edges of the fall.
          t = fract(position.x + clock * (.79+.24*speed));
          p = vec3(sign(axis.x)*(.213+.09*speed+.17*t)*volume, 3.23*(1.-t*t), t*(.27+.13*speed)-.24);
          size = vec2(.006+.005*speed,.011+.047*t);
        } else if(rank<.76) {
          p.xz = axis * (.12 + t*(.29+.31*speed))*volume;
          p.y = 4.*t*(1.-t)*(.075+.255*speed)*volume;
          size = vec2(.007+.009*speed) * vec2(1.,1.45);
        } else {
          t = fract(position.x+clock*(.38+.53*speed));
          p.xz = axis*(.11+t*.38)*vec2(1.2,.91)*volume;
          p.y = t*t*(.09+.205*speed);
          size = vec2(.27,.236)*(.61+t*.73);
          soft = 1.;
        }
        vec4 view = modelViewMatrix*vec4(p,1.);
        alpha = sin(3.14159*t)*volume * mix(.78,.17,soft) * smoothstep(.25,1.6,-view.z);
        disk = uv;
        view.xy += disk*size*volume;
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader: `
      varying vec2 disk;
      varying float alpha, soft;
      void main(){
        float r2=dot(disk,disk);
        float coverage=1.-smoothstep(mix(.31,0.,soft),1.,r2);
        float glow=mix(1.,coverage,soft);
        gl_FragColor=vec4(vec3(.79,.99,.954),coverage*alpha*glow);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const spray = new Mesh(geometry, material);
  spray.name = 'Mist and falling spray';
  spray.userData.cameraPassThrough = true;
  spray.renderOrder = 4;
  return spray;
}
