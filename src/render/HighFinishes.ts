import type { Material } from 'three';

type Shader = Parameters<Material['onBeforeCompile']>[0];
const water = ['vista', 'riverbed', 'ripple', 'leaves'];
export const plates = {
  vista: ['vista'], floor: ['floor', 'leaves', 'shale'],
  petals: ['leaves'], canopy: ['leaves'], shafts: ['leaves'],
  stone: ['shale', 'leaves'], bark: ['shale', 'leaves'], woodland: ['shale', 'leaves'],
  pond: water, spring: water, brook: water,
  mantle: ['twill'], cloth: ['twill'], hair: ['silk'], face: [], eyes: [],
};
export type Finish = keyof typeof plates;

// Packed tangential slopes in RG; B is the height/dye, not the Z normal.
// Build the cotangent frame from the actual projection (many sculptures have
// no UV set). Clamp degenerate derivatives along a fold or a collapsed bud.
const relief = `
  vec3 hgRelief(vec3 n, vec3 p, vec2 uv, vec2 slopes) {
    vec3 a = cross(dFdy(p), n), b = cross(n, dFdx(p));
    vec2 dx = dFdx(uv), dy = dFdy(uv);
    vec3 u = a*dx.x+b*dy.x, v = a*dx.y+b*dy.y;
    float scale = inversesqrt(max(1.e-16, max(dot(u,u),dot(v,v))));
    return normalize(n + (u*slopes.x+v*slopes.y)*scale);
  }
`;

// In the dome and reflected in the brooks, use the same 360 degree bearing.
// The colour plates are stored as raw pigment, converted here to linear light.
const panorama = `
  vec3 hgVista(float bearing, float altitude) {
    vec3 paint = texture2D(hg_vista,vec2(bearing, .055+altitude*1.37)).rgb;
    return paint*paint;
  }
`;

const waterLight = `
  vec3 hgWater(vec3 base, vec3 point, float depth, float wet) {
    vec2 p = point.xz;
    float t = hg_clock;
    vec3 a = texture2D(hg_ripple, p*vec2(.251,.42)+vec2(.009,-.025)*t).rgb;
    vec3 b = texture2D(hg_ripple, p.yx*vec2(.53,.31)+vec2(.036,.007)*t).rgb;
    vec2 slope = (a.rg-.5)*.21 + (b.gr-.5)*.113;
    // Expanding rings at drifting droplets, faded out before the next cell.
    vec2 cell = p*.42;
    float phase = fract(t*.38 + dot(floor(cell),vec2(.369,.87)));
    vec2 q = fract(cell)-.5;
    float r = length(q), crest = r-.425*phase;
    float fade = 1.-smoothstep(.012,.051,length(fwidth(cell)));
    float rings = exp(-42.*abs(crest)) * sin(crest*180.) * sin(3.14159*phase)*fade;
    slope += q/max(r,.001)*rings*.14;
    vec3 n = normalize(vec3(slope.x,1.,slope.y));
    vec3 eye = normalize(point-cameraPosition);
    vec3 mirror = reflect(eye,n);
    vec3 beyond = hgVista(atan(mirror.z,-mirror.x)/6.2831853,abs(mirror.y)*.77);
    float shade = texture2D(hg_leaves,(p+mirror.xz*2.3)/7.).r;
    beyond *= mix(vec3(.14,.34,.29),vec3(.97,1.,1.),shade);
    vec3 ray = refract(eye,n,.751);
    vec2 shelf = p + ray.xz*(.08+.81*depth)/max(.22,-ray.y);
    vec3 gravel = texture2D(hg_riverbed,shelf*.52).rgb;
    float lace = pow(max(0.,1.-abs(a.b+b.b-.98)*5.4),3.)*fade;
    vec3 bed = gravel*gravel*vec3(.72,1.28,1.16)*(1.+.7*lace);
    bed = mix(bed,vec3(.018,.22,.218),.68*depth);
    vec3 color = mix(base,bed,.77-.37*depth);
    float glass = .19+.68*pow(1.-clamp(dot(n,-eye),0.,1.),2.35);
    color = mix(color,beyond,glass);
    float flash = pow(max(0.,dot(mirror, normalize(vec3(-.48,.64,.65)))),85.);
    color += vec3(.94,.8,.49)*flash*(.25+smoothstep(.61,.8,a.b));
    color += vec3(.23,.33,.32)*(rings*rings + .23*lace);
    // A dark submerged toe, then a thin, intermittent wet meniscus.
    color *= mix(vec3(.42,.59,.54),vec3(1.),smoothstep(.015,.24,wet));
    float edge = 1.-smoothstep(.0,.031+fwidth(wet),abs(wet-.13-.06*a.b));
    return color + vec3(.34,.46,.37)*edge*smoothstep(.33,.73,b.b)*fade;
  }
`;

function withWorld(shader: Shader) {
  shader.vertexShader = 'varying vec3 hgWorld;\n' + shader.vertexShader.replace('#include <project_vertex>', `
    #include <project_vertex>
    vec4 hgPoint = vec4(transformed,1.);
    #ifdef USE_INSTANCING
      hgPoint = instanceMatrix * hgPoint;
    #endif
    hgWorld = (modelMatrix * hgPoint).xyz;
  `);
  shader.fragmentShader = 'varying vec3 hgWorld;\n' + shader.fragmentShader;
}

function scenery(shader: Shader, finish: Finish) {
  withWorld(shader);
  const floor = finish === 'floor';
  const plants = finish === 'petals' || finish === 'canopy';
  const bark = finish === 'bark' || finish === 'woodland';
  const mask = finish === 'woodland' ? '1.-leafMask' : '1.';
  const surface = plants ? '' : `
    vec2 hgUV = ${floor ? 'hgWorld.xz*.39' : bark ? 'vec2(hgWorld.x*.72+hgWorld.z*.65,hgWorld.y*.19)' :
      'hgWorld.xz*.62+hgWorld.y*vec2(.38,.53)'};
    vec3 hgRock = texture2D(hg_shale,hgUV).rgb;
    float hgAmount = (${mask})*(1.-smoothstep(9.,29.,length(vViewPosition)));
    normal = hgRelief(normal,-vViewPosition,hgUV,(hgRock.rg-.5)*hgAmount*${floor ? '.71' : '1.18'});
    diffuseColor.rgb *= 1.+hgAmount*(hgRock.b-.55)*${floor ? '.65' : '1.06'};
    ${floor ? `
      // A second, rotated scale breaks up repeats without losing the painted paths.
      vec2 hgLand = land*.212;
      vec3 hgHerbs = texture2D(hg_floor,hgLand).rgb;
      vec3 hgUnder = texture2D(hg_floor,hgLand.yx*vec2(-.56,.56)).rgb;
      float hgGrass = smoothstep(-.04,.085,meadow.g-meadow.r);
      vec3 hgDye = mix(hgHerbs,hgUnder,.27);
      float hgFine = dot(hgDye,vec3(.3,.58,.12));
      diffuseColor.rgb *= clamp(.11+1.82*hgFine,.6,1.58);
      diffuseColor.rgb = mix(diffuseColor.rgb,hgDye*hgDye*(.65+.42*dapple),
        (.15+.26*hgGrass)*(.58+.42*spring));
    ` : `
      float hgMoss = smoothstep(.58,.76,hgRock.b)*(1.-smoothstep(.11,1.1,hgWorld.y));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.082,.172,.046),hgMoss*hgAmount*.58);
    `}
  `;
  shader.fragmentShader = relief + shader.fragmentShader.replace('#include <normal_fragment_maps>', `
    #include <normal_fragment_maps>
    ${surface}
  `).replace('#include <opaque_fragment>', `
    // Share the same leaf openings across stone, flowers and earth. The garden
    // clock stops in reduced motion and stays local to a dormant scene.
    vec2 hgShadeUV = (hgWorld.xz+hgWorld.y*vec2(.37,-.52))/8.7;
    hgShadeUV += .009*sin(hg_clock*.57+hgShadeUV.yx*7.);
    float hgLight = texture2D(hg_leaves,hgShadeUV).r;
    float hgGap = smoothstep(.14,.77,hgLight);
    vec3 hgFilter = mix(vec3(.75,.81,.94),vec3(1.38,1.24,1.06),hgGap);
    ${floor ? `outgoingLight *= 1.-.54*texture2D(hg_contact,land/64.+.5).a;` : ''}
    outgoingLight *= mix(vec3(1.),hgFilter,1.-smoothstep(9.,32.,length(vViewPosition)));
    ${plants || finish === 'woodland' ? `
      float hgRim = 1.-saturate(abs(dot(normal,normalize(vViewPosition))));
      float hgTop = smoothstep(.025,.41,hgWorld.y);
      outgoingLight *= .56+.49*hgTop;
      outgoingLight += sqrt(max(vec3(0.),diffuseColor.rgb))*vec3(.28,.24,.094)*hgGap*(.22+hgRim*hgRim);
    ` : ''}
    #include <opaque_fragment>
  `);
}

function portrait(shader: Shader, finish: Finish) {
  if (finish === 'eyes') {
    shader.fragmentShader = shader.fragmentShader.replace('vec3 white =', `
      float hgAngle = atan(p.y,p.x);
      float hgIris = smoothstep(.48,.66,radius)*(1.-smoothstep(.77,.95,radius));
      float hgFleck = sin(hgAngle*39.+sin(hgAngle*11.)+radius*9.);
      glass += (.52+.48*hgFleck)*hgIris*vec3(.31,.19,.064)*(1.-smoothstep(.06,.21,soft));
      float hgWindow = exp(-16.*dot(h-vec2(-.18,.33),h-vec2(-.18,.33)));
      glass += vec3(.17,.32,.48)*hgWindow;
      glass += vec3(.22,.185,.094)*(1.-smoothstep(.0,.15,abs(radius-.81)))*smoothstep(.27,.86,-p.y);
      vec3 white =`);
    return;
  }
  if (finish === 'face') {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      // Tiny cinnamon freckles live on the cheek glaze, not the morphing eye mesh.
      vec2 hgSeed = vPaint.xy*95.;
      vec2 hgCell = floor(hgSeed);
      float hgRand = fract(sin(dot(hgCell,vec2(35.1,83.9)))*1281.7);
      float hgSpot = length(fract(hgSeed)-vec2(.22+.53*hgRand,.51+.2*cos(39.*hgRand)));
      float hgFreckles = (1.-smoothstep(.07,.22+fwidth(hgSeed.x)*.2,hgSpot))*step(.65,hgRand);
      outgoingLight *= 1.-.43*hgFreckles*skin*rouge*(1.-smoothstep(.25,.86,fwidth(hgSeed.x)));
      float hgGlow = pow(saturate(dot(normal,normalize(vec3(-.32,.54,.79)))),18.);
      outgoingLight += skin*(vec3(.128,.077,.045)*hgGlow+vec3(.139,.038,.024)*rouge);
      outgoingLight *= 1.-skin*.19*smoothstep(.216,.251,vPaint.y);
      #include <opaque_fragment>`);
    return;
  }
  const hair = finish === 'hair';
  const uv = hair ? 'vec2(vPaint.x+vPaint.z*.64,vPaint.y)*1.47' :
    finish === 'mantle' ? 'vStitch*vec2(2.1,1.25)' : 'vec2(vPaint.x+.61*vPaint.z,vPaint.y)*1.95';
  shader.fragmentShader = relief + shader.fragmentShader.replace('#include <normal_fragment_maps>', `
    #include <normal_fragment_maps>
    vec2 hgThread = ${uv};
    vec3 hgFiber = texture2D(${hair ? 'hg_silk' : 'hg_twill'},hgThread).rgb;
    normal = hgRelief(normal,-vViewPosition,hgThread,(hgFiber.rg-.5)*${hair ? '.71' : '.46'});
    diffuseColor.rgb *= .56+.9*hgFiber.b;
  `).replace('#include <opaque_fragment>', `
    ${hair ? `
      float hgBand = 1.-smoothstep(.0,.34,abs(normal.y+.28*normal.x-.44+.12*sin(vPaint.x*35.)));
      outgoingLight += vec3(.225,.139,.081)*hgBand*hgFiber.b;
      outgoingLight *= .65+.64*hgFiber.b;
    ` : `
      float hgVelvet = pow(1.-saturate(abs(dot(normal,normalize(vViewPosition)))),2.);
      outgoingLight += vec3(.21,.18,.152)*hgVelvet*(.28+.82*hgFiber.b);
      outgoingLight *= mix(vec3(.76,.82,.96),vec3(1.13,1.07,1.),smoothstep(-.68,.51,normal.y));
    `}
    #include <opaque_fragment>`);
}

export function finishShader(shader: Shader, finish: Finish) {
  const declarations = plates[finish].map(name => `uniform sampler2D hg_${name};`).join('\n');
  let functions = finish === 'floor' ? 'uniform sampler2D hg_contact;' : '';
  if (finish === 'vista') {
    functions = panorama;
    shader.fragmentShader = shader.fragmentShader.replace('float luminance =', `
      float hgAltitude = normalize(vDirection).y;
      vec3 hgHills = hgVista((vMapUv.x+.37)*.5,hgAltitude);
      diffuseColor.rgb = mix(diffuseColor.rgb,hgHills,(1.-smoothstep(.45,.73,hgAltitude))*.89);
      float luminance =`);
  } else if (finish === 'pond' || finish === 'spring' || finish === 'brook') {
    functions = panorama + waterLight;
    if (finish === 'pond') {
      // Project the same image as the mirrored landmarks; the water normal
      // perturbs it after projection, so the masonry stays seated at the bank.
      functions = `uniform sampler2D hg_contact, hg_mirror;
        varying vec4 hgScreen;\n` + functions.replace('float glass =', `
        vec2 screen = .5+.5*hgScreen.xy/hgScreen.w + slope*vec2(.049,.22);
        vec4 bankImage = texture2D(hg_mirror,screen);
        float valid = smoothstep(.0,.035,min(min(screen.x,1.-screen.x),min(screen.y,1.-screen.y)));
        beyond = mix(beyond,bankImage.rgb,valid*bankImage.a*.94);
        float glass =`);
      shader.vertexShader = 'varying vec4 hgScreen;\n'+shader.vertexShader.replace('gl_Position=', 'hgScreen=gl_Position=');
      shader.fragmentShader = shader.fragmentShader.replace('float distanceToFall=', `
        color = hgWater(color,wPosition,depth,bank);
        color *= 1.-.59*texture2D(hg_contact,basin/64.+.5).a;
        float distanceToFall=`);
    } else {
      withWorld(shader);
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
        outgoingLight = hgWater(outgoingLight,hgWorld,${finish === 'brook' ? 'smoothstep(.0,.38,bank),bank*2.' : '.63,.7'});
        #include <opaque_fragment>`);
    }
  } else if (finish === 'shafts') {
    shader.fragmentShader = shader.fragmentShader.replace('gl_FragColor =', `
      float hgVeil = texture2D(hg_leaves,vec2(local.x*.53+.008*sin(clock*.63),local.y*.12),2.).r;
      alpha *= .8 + .55*hgVeil;
      gl_FragColor =`);
  } else if (['cloth','hair','mantle','face','eyes'].includes(finish)) {
    portrait(shader,finish);
  } else {
    scenery(shader,finish);
  }
  shader.fragmentShader = `${declarations}\nuniform float hg_clock;\n${functions}\n` + shader.fragmentShader;
}
