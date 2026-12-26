import { AdditiveBlending, Color, ShaderMaterial } from 'three';
import { Sparkles } from '@pmndrs/vanilla/core/Sparkles.js';
import { gardenRandom } from './ValleySky';

/** Small lights follow the two sides of a door, leaving the view through
 * the center readable. A bounded core is important on floating-point
 * targets where a point sample can land exactly on a star's center. */
export function gateStars(color: string, count: number, span: [number, number, number]) {
  const stars = new Sparkles({ count, color, size: 2.5, speed: .34, opacity: .56 });
  stars.name = 'Glimmers around the arch';
  stars.position.y = 1.72;
  const random = gardenRandom(389 + new Color(color).getHex());
  const points = stars.geometry.getAttribute('position');
  for (let i = 0; i < count; i++) {
    const h = (i + random()) / count;
    const side = i % 2 ? -1 : 1;
    const r = Math.sqrt(1 - Math.max(0, (h - .66) / .34) ** 2);
    points.setXYZ(i,
      side * span[0] * (.28 + .22 * random()) * r,
      (h - .5) * span[1],
      (.15 + .23 * random()) * span[2] * (random() < .35 ? -1 : 1));
  }
  const material = stars.material;
  if (!(material instanceof ShaderMaterial)) throw new Error('Expected a shader for portal glimmers');
  material.blending = AdditiveBlending;
  material.vertexShader = `
    attribute vec3 color;
    attribute float size, speed, opacity;
    uniform float time, pixelRatio;
    varying vec3 tint;
    varying float light;
    void main() {
      float seed = fract(float(gl_VertexID)*.618034);
      float angle = speed*time + seed*18.;
      vec3 pos = position + vec3(.12*sin(angle),.17*cos(angle*1.44),.11*sin(angle*.81));
      vec4 view = modelViewMatrix * vec4(pos,1.);
      float pulse = .5 + .5*sin(angle*3.1);
      gl_Position = projectionMatrix * view;
      gl_PointSize = pixelRatio * clamp(size*(32.+26.*seed)/max(1.,-view.z),2.,48.);
      tint = mix(color,vec3(1.,.78,.38),.24+.28*seed);
      light = opacity*(.37+.9*pulse)*smoothstep(.72,2.38,-view.z);
    }
  `;
  material.fragmentShader = `
    varying vec3 tint;
    varying float light;
    void main() {
      vec2 p = abs(gl_PointCoord*2.-1.);
      float r = dot(p,p);
      float glint = 1.-smoothstep(.14,.91,p.x+p.y+8.*p.x*p.y);
      float glow = .26*exp(-5.8*r) + .94*exp(-74.*r) + glint;
      gl_FragColor = vec4(tint + .42*glint, min(1.,light*glow));
      #include <colorspace_fragment>
    }
  `;
  stars.onBeforeRender = (renderer, scene) => {
    stars.setPixelRatio(renderer.getPixelRatio());
    stars.update(scene.userData.canopyClock?.value ?? 0);
  };
  return stars;
}
