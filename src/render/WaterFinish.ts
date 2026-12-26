import type { Finish } from './HighFinishes';
import { panorama, withWorld, type Shader } from './FinishTools';
import { waterOptics } from './WaterOptics';

const waterLight = `
  vec3 hgWater(vec3 base, vec3 point, float depth, float wet, float bedDepth) {
    vec2 p = point.xz;
    float t = hg_clock;
    vec3 a = texture2D(hg_ripple, p*vec2(.251,.42)+vec2(.009,-.025)*t).rgb;
    vec3 b = texture2D(hg_ripple, p.yx*vec2(.53,.31)+vec2(.036,.007)*t).rgb;
    float footprint = length(fwidth(p));
    float fade = 1.-smoothstep(.028,.135,footprint);
    vec2 slope = (a.rg-.5)*.145 + (b.gr-.5)*.097 + waterSlope(p,t)*(.27*fade);
    // Expanding rings at drifting droplets, faded out before the next cell.
    vec2 cell = p*.42;
    float seed = fract(dot(floor(cell),vec2(.369,.87)));
    float phase = fract(t*(.23+seed*.18) + seed*7.9);
    vec2 q = fract(cell)-.5-.28*(fract(seed*vec2(12.81,8.23))-.5);
    float r = length(q), crest = r-.35*phase;
    float rings = exp(-43.*abs(crest)) * sin(crest*168.) * sin(3.14159*phase)*fade
      * smoothstep(.22,.61,seed) * (1.-smoothstep(.28,.355,r));
    slope += q/max(r,.001)*rings*.14;
    vec3 n = normalize(vec3(slope.x,1.,slope.y));
    vec3 eye = normalize(point-cameraPosition);
    vec3 mirror = reflect(eye,n);
    vec3 beyond = hgVista(atan(mirror.z,-mirror.x)/6.2831853,abs(mirror.y)*.77);
    float shade = texture2D(hg_leaves,(p+mirror.xz*2.3)/7.).r;
    beyond *= mix(vec3(.2,.36,.32),vec3(.94,1.,1.),shade);
    float facing = clamp(dot(n,-eye),0.,1.);
    // Schlick's water/air response, with broad sky fill on the calm surface.
    float fresnel = .021+.979*pow(1.-facing,5.);
    float glass = .11+.21*(1.-facing)+.65*fresnel;

    #ifdef HG_PLANAR
      // Deflect the reflection in *view* space. Fade the distortion at
      // contact and near the edges of the capture so landmarks stay planted.
      vec2 uv = .5+.5*hgScreen.xy/max(.001,hgScreen.w);
      float limit = min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
      vec3 change = mat3(viewMatrix)*vec3(slope.x,0.,slope.y);
      vec2 skew = vec2(change.x,change.y*.6+change.z*.84)*vec2(.095,.176);
      vec2 screen = uv+skew*smoothstep(.002,.045,limit)*smoothstep(.01,.27,wet);
      vec4 bankImage = texture2D(hg_mirror,screen);
      // The transparent black clear already premultiplies the filtered edges.
      float valid = smoothstep(.0,.012,limit);
      beyond = beyond*(1.-valid*bankImage.a) + bankImage.rgb*vec3(.78,.94,.9)*valid;
      glass += (.23-.11*facing)*bankImage.a*valid*(1.-glass);
    #endif

    vec3 ray = refract(eye,n,.751);
    float h = .095+bedDepth*depth;
    vec2 shelf = p + ray.xz*h/max(.22,-ray.y);
    vec3 gravel = texture2D(hg_riverbed,shelf*.52).rgb;
    vec3 bed = gravel*gravel*vec3(.67,1.12,1.03);
    bed = mix(bed,vec3(.014,.143,.162),.76*depth);
    vec3 color = mix(base,bed,.59-.34*depth);
    float lace = waterFocus(shelf,h,t);
    float skyLight = texture2D(hg_leaves,(shelf+waterSun.xz*h)*.27).r;
    vec3 key = waterKey * (.41+.53*shade);
    color += waterKey * (vec3(.21,.47,.39)+bed*.64) * lace *
      (.19+.82*smoothstep(.14,.71,skyLight)) * (1.-.43*depth);
    color = mix(color,beyond,glass);
    // Narrow direct glints die out into a wider lobe as the ripples get small.
    float light = max(.0,dot(mirror,waterSun));
    float glint = pow(light,188.)*fade + .22*pow(light,38.);
    color += key*glint*(.16+.84*smoothstep(.48,.81,a.b));
    color += vec3(.23,.33,.32)*rings*rings;
    // A dark submerged toe, then a thin, intermittent wet meniscus.
    color *= mix(vec3(.42,.59,.54),vec3(1.),smoothstep(.015,.24,wet));
    float edge = 1.-smoothstep(.0,.031+fwidth(wet),abs(wet-.13-.06*a.b));
    return color + vec3(.34,.46,.37)*edge*smoothstep(.33,.73,b.b)*fade;
  }
`;

export function waterFinish(shader: Shader, finish: Finish) {
  let functions = '#define HG_WATER\n' + waterOptics + panorama + waterLight;
  if (shader.uniforms.hg_mirror) {
    functions = '#define HG_PLANAR\nuniform sampler2D hg_mirror; varying vec4 hgScreen;\n' + functions;
    shader.vertexShader = 'varying vec4 hgScreen; uniform float hg_plane;\n' + (finish === 'pond'
      ? shader.vertexShader.replace('gl_Position=', 'hgScreen=gl_Position=')
      : shader.vertexShader.replace('#include <project_vertex>', `
        #include <project_vertex>
        float correction = hg_plane-(modelMatrix * vec4(transformed,1.)).y;
        hgScreen = projectionMatrix * (mvPosition + viewMatrix[1]*correction);
      `));
  }
  if (finish === 'pond') {
    functions = 'uniform sampler2D hg_contact;\n' + functions;
    shader.fragmentShader = shader.fragmentShader.replace('// High pond finish', `
      color = hgWater(color,wPosition,depth,bank,.81);
      color *= 1.-.49*(1.-depth)*texture2D(hg_contact,basin/64.+.5).a;
    `);
  } else {
    withWorld(shader);
    const anchor = shader.uniforms.stepWave ? '// Water finish before the footfall' : '#include <opaque_fragment>';
    shader.fragmentShader = shader.fragmentShader.replace(anchor, `
      #ifdef ALDER_WATER
        outgoingLight = hgWater(outgoingLight,hgWorld,springDepth,vBank,.68);
      #else
        outgoingLight = hgWater(outgoingLight,hgWorld,${finish === 'brook' ? 'smoothstep(.0,.38,bank),bank*2.,.54' : '.63,.7,.47'});
      #endif
      ${anchor}`);
  }
  return functions;
}
