import { DoubleSide, MeshStandardMaterial, Vector2 } from 'three';

// A small wind rose on each length of linen. The centre of each panel
// fills, with both hems held taut against the laths. The same gust turns
// the rotor and fills the cloth, so a stalled mill never flaps in place.
export function millCanvas() {
  const wind = new Vector2();
  const material = new MeshStandardMaterial({ vertexColors:true, side:DoubleSide, roughness:.94 });
  material.onBeforeCompile = shader => {
    shader.uniforms.millWind = {value:wind};
    const varying = 'varying vec2 vSail;\n';
    shader.vertexShader = varying+'uniform vec2 millWind;\n' +
      shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vSail = uv;
        float billow = sin(uv.x*3.14159) * sin(uv.y*3.14159);
        float breeze = sin(millWind.x*6.3+position.x+uv.y*16.8);
        transformed.z += billow * (.07+.033*breeze) * millWind.y;
      `);
    shader.fragmentShader = varying+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 sail = vSail;
      vec2 p = (sail-vec2(.5,.59))*vec2(1.,3.99);
      float aa = max(.004,length(fwidth(p))*.62);
      float r = length(p);
      float a = atan(p.y,p.x+.0001);
      float lobe = max(.0,cos(a*4.));
      float star = .123+.237*lobe*lobe;
      float print = 1.-smoothstep(star-aa,star+aa,r);
      float circle = 1.-smoothstep(.036,.036+aa,abs(r-.237));
      vec3 pigment = mix(diffuseColor.rgb,vec3(.632,.279,.048),circle);
      pigment = mix(pigment,vec3(.019,.164,.226),print);
      pigment = mix(pigment,vec3(1.,.651,.226),1.-smoothstep(.057,.057+aa,r));
      // The braid, seam and diagonal twill recede before they can shimmer.
      float hem = min(sail.x,1.-sail.x);
      float border = min(sail.y,1.-sail.y);
      float edge = 1.-smoothstep(.015,.015+aa,abs(hem-.083));
      pigment=mix(pigment,vec3(.043,.202,.26),edge*.84);
      float seam = 1.-smoothstep(.003,.003+aa*.28,abs(border-.163));
      float thread = smoothstep(-.31,.31,sin(113.*sail.x));
      float weave = .052*sin(151.*(p.x+p.y))+.026*sin(221.*p.y);
      float detail = 1.-smoothstep(.011,.05,aa);
      diffuseColor.rgb = pigment*(1.+(weave-.64*seam*thread)*detail);
    `);
  };
  return {
    material,
    update(angle:number, gust:number) {
      wind.set(angle,gust);
      material.emissive.setRGB(.062*gust,.041*gust,.021*gust);
    },
  };
}
