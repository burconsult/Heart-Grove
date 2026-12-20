import { treeSightline } from './TreeSightline';
import type { MeshLambertMaterial, MeshStandardMaterial } from 'three';

/** Share the garden clock with the flower beds, including when reduced motion freezes it.
 * Only the cutout foliage moves. Anchors on the willow's single trunk/leaf atlas stay put. */
export function canopyWind(material: MeshLambertMaterial | MeshStandardMaterial, species: 'willow' | 'alder' | 'cypress') {
  material.userData.finish = 'canopy';
  const base = material.onBeforeCompile;
  const time = { value: 0 };
  const weight = {
    willow: 'smoothstep(.035,.11,uv.x)*.068',
    alder: '.039',
    cypress: '.012 * smoothstep(.12,.97,position.y)',
  }[species];
  material.customProgramCacheKey = () => 'canopy-' + species;
  material.onBeforeRender = (_renderer, scene) => {
    time.value = scene.userData.canopyClock?.value ?? 0;
  };
  material.onBeforeCompile = (shader, renderer) => {
    base.call(material, shader, renderer);
    shader.uniforms.canopyTime = time;
    shader.vertexShader = 'varying float vClearing; uniform float canopyTime;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vec3 field = (modelMatrix * vec4(position,1.)).xyz;
      float breath = sin(dot(field,vec3(.43,.88,.31))+canopyTime*1.35);
      float gust = sin(field.z*1.61+field.y*.9+canopyTime*2.06);
      // Broad bands of sky light cross several crowns, with a little moving leaf shadow.
      float gap = sin(field.x*1.64+field.z*.84+field.y*.66+.29*breath);
      vClearing = smoothstep(-.67,.98,gap+.45*gust);
      float ripple=sin(dot(field,vec3(3.48,2.73,-1.2))+canopyTime*3.84);
      float swell=smoothstep(-.64,.81,sin(canopyTime*.52-field.x*.21-field.z*.17));
      transformed.y += ripple * (${weight}) * (.28+.35*swell);
      transformed.xz += vec2(1.,.39)*(.67+.88*swell) * (breath + gust * .42) * (${weight});
    `);
    shader.fragmentShader = 'varying float vClearing;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
      float velvet = 1. - abs(dot(normal, normalize(vViewPosition)));
      // Thin leaves warm where the sun shines through the reverse face.
      vec3 lightDir=normalize(mat3(viewMatrix)*vec3(-.55,.84,.53));
      float back=max(0.,dot(-normal,lightDir));
      float leaf=smoothstep(.0,.14,diffuseColor.g-diffuseColor.r*.7);
      outgoingLight += leaf*back*back*(.22+.67*vClearing)*vec3(.6,.76,.12)*sqrt(max(vec3(0.),diffuseColor.rgb));
      outgoingLight *= mix(vec3(.78,.87,.98),vec3(1.22,1.12,1.01),vClearing);
      outgoingLight += diffuseColor.rgb * (.085 + .24*velvet*velvet) * vec3(1.,1.,.72);
      #include <opaque_fragment>
    `);
  };
  treeSightline(material);
}
