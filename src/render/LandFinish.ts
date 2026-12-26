import type { Finish } from './HighFinishes';
import { relief, withWorld, type Shader } from './FinishTools';
import { leafLight } from './LeafLight';

// A low-frequency, continuous weathering field in world space. Fade to its
// mean before the lattice becomes subpixel. The paint and relief plates
// handle the finer scales with their own mip chains.
const weather = `
  vec4 hgCorners(vec3 p) {
    vec4 h = fract((dot(p, vec3(1., 37., 123.)) + vec4(0.,1.,37.,38.)) * .1031);
    h *= h+33.33;
    return fract(h*(h+h));
  }
  float hgWeather(vec3 p) {
    vec3 cell = floor(p), f = fract(p), dp = fwidth(p);
    f = f*f*(3.-2.*f);
    vec4 corners = mix(hgCorners(cell),hgCorners(cell+vec3(0.,0.,1.)),f.z);
    vec2 rows = mix(corners.xz,corners.yw,f.x);
    return mix(mix(rows.x,rows.y,f.y),.5,smoothstep(.29,.83,max(dp.x,max(dp.y,dp.z))));
  }
  // Packed RG slopes are signed in the plane of each projection. Blend
  // gradients, never absolute normals, so a flat texel preserves any bevel.
  vec3 hgBump(vec3 n, vec3 worldSlope) {
    vec3 g = mat3(viewMatrix) * worldSlope;
    return normalize(n + g - n*dot(n,g));
  }
`;

const stone = `
  // The oblique single projection collapsed into stripes on the waygates.
  vec3 hgW = abs(transformNormalByInverseViewMatrix(normal, viewMatrix));
  hgW *= hgW;
  hgW *= hgW;
  hgW /= max(.001, dot(hgW,vec3(1.)));
  float hgAge = hgWeather(hgWorld*2.53);
  vec3 hgP = hgWorld*.59 + .037*hgAge;
  vec3 hgX = texture2D(hg_shale,hgP.zy).rgb;
  vec3 hgY = texture2D(hg_shale,hgP.xz).rgb;
  vec3 hgZ = texture2D(hg_shale,hgP.xy).rgb;
  float hgHeight = dot(vec3(hgX.b,hgY.b,hgZ.b),hgW);
  vec3 hgSlope = vec3(0.,hgX.g-.5,hgX.r-.5)*hgW.x
               + vec3(hgY.r-.5,0.,hgY.g-.5)*hgW.y
               + vec3(hgZ.r-.5,hgZ.g-.5,0.)*hgW.z;
  normal = hgBump(normal,hgSlope*hgDetail*(.66+.58*hgAge));
  float hgMoss = smoothstep(.62,.85,hgAge+.53*(hgHeight-.45))*(1.-smoothstep(.12,1.21,hgWorld.y));
  diffuseColor.rgb *= 1. + hgDetail*(.81*(hgHeight-.5)+.19*(hgAge-.5));
  diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.08,.16,.043),hgMoss*hgDetail*.56);
  #ifdef STANDARD
    // Polished mineral crests catch the sky. Pits and lichen stay matte.
    float hgWear = smoothstep(.31,.72,hgHeight+.21*(hgAge-.5));
    roughnessFactor = clamp(roughnessFactor+(.024-.27*hgWear*(1.-hgMoss))*hgDetail,.55,1.);
  #endif
`;

const bark = `
  // Lengthen the packed fibres along the bole and let weathering bend
  // them. A second plane prevents the grain stretching round the sides.
  vec3 hgN = abs(transformNormalByInverseViewMatrix(normal,viewMatrix));
  float hgAge = hgWeather(hgWorld*vec3(5.6,1.17,5.6));
  vec3 hgP = hgWorld*vec3(.91,.104,.91) + vec3(.042,.016,.03)*hgAge;
  vec3 hgX = texture2D(hg_shale,hgP.zy).rgb;
  vec3 hgZ = texture2D(hg_shale,hgP.xy).rgb;
  float hgSide = hgN.x*hgN.x/max(.001,dot(hgN.xz,hgN.xz));
  float hgHeight = mix(hgZ.b,hgX.b,hgSide);
  vec3 hgSlope = mix(vec3(hgZ.r-.5,(hgZ.g-.5)*.12,0.), vec3(0.,(hgX.g-.5)*.12,hgX.r-.5), hgSide);
  float hgBole = hgDetail*(1.-.79*hgN.y);
  #ifdef HG_HEARTWOOD
    hgBole *= scale*(1.-.89*surround);
  #endif
  normal = hgBump(normal, hgSlope*hgBole*.84);
  diffuseColor.rgb *= 1.+hgBole*(.61*(hgHeight-.5)+.21*(hgAge-.5));
  float hgMoss = smoothstep(.57,.83,hgAge+.59*(hgHeight-.5))*(1.-smoothstep(.1,.84,hgWorld.y));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.079,.139,.038),hgMoss*hgBole*.55);
  #ifdef STANDARD
    roughnessFactor = mix(roughnessFactor,.98-.19*smoothstep(.35,.69,hgHeight)*(1.-hgMoss),hgBole);
  #endif
`;

const floor = `
  // The same bank washes that feather the path also turn the small
  // herbs and grit, so repeats don't line up with the trail heading.
  vec2 hgWarp = vec2(wash,scatter)-.5;
  vec2 hgUV = land*.39+hgWarp*.13;
  vec3 hgRock = texture2D(hg_shale,hgUV).rgb;
  float hgGrit = hgDetail*(.36+.55*path);
  normal = hgRelief(normal,-vViewPosition,hgUV,(hgRock.rg-.5)*hgGrit);
  diffuseColor.rgb *= 1.+hgGrit*(hgRock.b-.51)*.69;
  roughnessFactor = clamp(roughnessFactor+(.48-hgRock.b)*.53*hgGrit,.53,1.);
  vec2 hgLand = land*.212+hgWarp*.081;
  vec3 hgHerbs = texture2D(hg_floor,hgLand).rgb;
  vec3 hgUnder = texture2D(hg_floor,hgLand.yx*vec2(-.56,.56)).rgb;
  float hgGrass = smoothstep(-.04,.085,meadow.g-meadow.r);
  vec3 hgDye = mix(hgHerbs,hgUnder,.21+.16*wash);
  float hgFine = dot(hgDye,vec3(.3,.58,.12));
  diffuseColor.rgb *= clamp(.11+1.82*hgFine,.6,1.58);
  diffuseColor.rgb = mix(diffuseColor.rgb,hgDye*hgDye*(.65+.42*dapple),
    (.15+.26*hgGrass)*(.58+.42*spring));
`;

export function scenery(shader: Shader, finish: Finish) {
  withWorld(shader);
  const plants = finish === 'petals' || finish === 'canopy';
  const woodland = finish === 'woodland';
  if (!plants) {
    const ground = finish === 'floor';
    const surface = ground ? floor : finish === 'stone' ? stone : bark;
    shader.fragmentShader = (ground ? relief : weather) + shader.fragmentShader.replace('#include <normal_fragment_maps>', `
      #include <normal_fragment_maps>
      float hgDetail = 1.-smoothstep(9.,29.,length(vViewPosition));
      ${woodland ? 'hgDetail *= 1.-leafMask;' : ''}
      ${surface}
    `);
  }
  shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
    ${finish === 'floor' ? `outgoingLight *= 1.-.54*texture2D(hg_contact,land/64.+.5).a;` : ''}
    ${plants || woodland ? `
      float hgTop = smoothstep(.025,.41,hgWorld.y);
      ${plants ? leafLight('.83') : ''}
      outgoingLight *= mix(1., .56+.49*hgTop, ${woodland ? 'leafMask' : '1.'});
    ` : ''}
    #include <opaque_fragment>
  `);
}
