import { Color, Vector3, type Material } from 'three';

// All water, including the koi, shares the actual key light, tide and time
// source. Read the current scene so sleeping valleys retain no old light rig.
export function waterSun(material: Material) {
  const prepare = material.onBeforeRender, compile = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  const direction = { value: new Vector3(0, 1, 0) };
  const radiance = { value: new Color() };
  material.customProgramCacheKey = () => key + ':water-sun';
  material.onBeforeRender = function(renderer, scene, camera, geometry, object, group) {
    prepare.call(this, renderer, scene, camera, geometry, object, group);
    const sun = scene.userData.lightingRig?.sun;
    if (!sun) return;
    direction.value.subVectors(sun.position, sun.target.position).normalize();
    const dusk = scene.userData.festivalDusk?.value ?? 0;
    radiance.value.copy(sun.color).multiplyScalar(sun.visible ? sun.intensity * (1 - .63 * dusk) / 2.8 : 0);
  };
  material.onBeforeCompile = function(shader, renderer) {
    compile.call(this, shader, renderer);
    shader.uniforms.waterSun = direction;
    shader.uniforms.waterKey = radiance;
  };
}

// Four travelling waves. The slope and its spatial derivatives use the same
// phases, so the ridges gathering light on the bed travel with the surface.
export const waterOptics = `
  uniform vec3 waterSun, waterKey;
  vec4 waterPhases(vec2 p, float t) {
    vec2 w = p + .172*sin(p.yx*vec2(2.3,2.9)+p*vec2(.73,-.96)+t*vec2(.27,-.31));
    w += .041*sin(w*vec2(5.7,-4.8)+w.yx*vec2(3.8,4.3)-t*.44);
    return w.x*vec4(11.19,9.99,-5.039,-23.841) + w.y*vec4(1.573,13.257,21.826,10.12)
      + t*vec4(-1.29,1.72,2.16,-2.43);
  }
  vec2 waterSlope(vec2 p, float t) {
    vec4 s = sin(waterPhases(p,t));
    return vec2(dot(s,vec4(.0604,.0355,-.0117,-.0515)),dot(s,vec4(.0085,.0471,.0507,.0219)));
  }
  // Snell's law near a level surface. q is the horizontal displacement of
  // sunlight per metre of depth. Project the curvature tensor onto the bed.
  // A small Jacobian determinant means a bundle of rays has concentrated.
  float waveLens(vec2 p, float t, mat2 light, float footprint) {
    vec4 k = cos(waterPhases(p,t));
    // Wave number times slope amplitude along each propagation axis.
    vec2 diagonal = vec2(dot(k,vec4(.676,.355,.059,1.229)),dot(k,vec4(.013,.625,1.106,.221)));
    float crossTerm = dot(k,vec4(.095,.471,-.255,-.522));
    mat2 curvature = mat2(diagonal.x,crossTerm,crossTerm,diagonal.y);
    float area = abs(determinant(mat2(1.) - light*curvature));
    float focus = 1.-smoothstep(.015,.203+min(.165,footprint*2.74),area);
    return focus*(1.-smoothstep(.04,.15,footprint));
  }
  float waterFocus(vec2 bed, float h, float t) {
    vec3 ray = refract(-waterSun,vec3(0.,1.,0.),.751);
    vec2 q = ray.xz / max(.4,-ray.y);
    float scale = h*(1.-.751*waterSun.y/max(.4,-ray.y));
    mat2 light = scale*(mat2(1.) + outerProduct(q,q));
    vec2 p = bed-h*q;
    float footprint = length(fwidth(bed));
    // Short capillary waves focus first, on the scales of koi swimming
    // just below the surface. Broader ripples focus farther down on gravel.
    float close = waveLens(p*3.8,t*1.64,light*3.8,footprint*3.8);
    float deep = waveLens(p,t,light,footprint);
    return mix(close,deep,smoothstep(.24,.65,h));
  }
`;
