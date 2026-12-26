import type { Shader } from './FinishTools';

// Keep the glass and its light on the existing pane mesh. A ray through
// the pane finds the closest part of the wick in lamp space, so the fire
// has parallax on an orbit and stays inside the cage from either side.
const panes = `
  uniform float wickTime;
  varying vec3 toEye;
  vec3 glassLight(vec3 tint, vec3 dye, vec3 local) {
    vec3 eye = normalize(toEye);
    float a = atan(local.z,local.x);
    float panel = fract(a*1.273239545);
    float y = local.y;
    float clarity = 1.-smoothstep(.006,.025,fwidth(y)+length(fwidth(local.xz)));
    float fold = .5+.5*cos(8.*a);
    float ripple = sin(39.*y+.68*sin(8.*a))+ .31*sin(27.*a+67.*y);
    float flute = cos(24.*a+.19*ripple);
    float swirl = sin(165.*y+.75*sin(9.*a+23.*y)+.23*flute);
    vec3 n = normalize(vec3(local.x,.48*y+.006*ripple,local.z));
    float facing = clamp(dot(eye,n),0.,1.);
    float rim = .041+.959*pow(1.-facing,5.);
    vec3 reflection = reflect(-eye,n);
    float window = exp(-44.*abs(reflection.x-.46+.04*ripple))*smoothstep(-.2,.54,reflection.y);
    float strength = max(dye.r,max(dye.g,dye.b));
    float lit = smoothstep(.14,.71,strength);
    vec3 wick = mix(vec3(.29,1.,.89), vec3(1.,.56,.128), smoothstep(.33,.86,dye.r));
    float pulse = 1.+.032*sin(3.4*wickTime)+.021*sin(5.37*wickTime+.3);
    vec3 q = local + vec3(.009*sin(2.4*wickTime+23.*y),.025,.006*cos(wickTime*4.1));
    q.y /= 2.17 * pulse;
    vec3 v = normalize(eye*vec3(1.,.46,1.));
    float r = length(q - v*dot(v,q));
    float flame = exp(-476.*r*r) + .56*exp(-1540.*r*r);
    float halo = exp(-76.*r*r);
    vec3 glass = tint*(.29+.18*facing-.087*fold+.041*flute+.023*swirl*clarity);
    glass += lit*wick*(.44*halo+1.65*flame)*pulse;
    glass += lit*vec3(.84,.73,.49)*flame*flame;
    // Cut a tiny cinquefoil in the smoked band below each brass point.
    vec2 p = vec2(panel-.5,(y+.044)*8.55);
    float flower = .178+.055*cos(5.*atan(p.x,p.y+.00001));
    float ink = 1.-smoothstep(.013,.039,abs(length(p)-flower));
    float bead = 1.-smoothstep(.011,.059,length(p));
    glass *= 1.-clarity*(.38*ink+.25*bead);
    glass += wick*lit*(.34*bead+.11*ink)*clarity;
    glass += vec3(.39,.49,.58)*(rim*(.82+.13*swirl*clarity)+.40*window) * (.51+.49*lit);
    return glass;
  }`;

// Warm rolled edges, broken highlights on tarnished metal and longer grain
// down the wooden crook. Worn crests are smoother than recessed brass.
const fittings = `
  vec3 ll = lanternLocal;
  float radius = length(ll.xz);
  float a = atan(ll.z,ll.x+.00001);
  float fine = 1.-smoothstep(.003,.024,length(fwidth(ll)));
  float grain = sin(83.*ll.x+54.*ll.y+39.*ll.z+1.67*sin(17.*a+23.*ll.y));
  float ring = sin(ll.y*361.+.55*grain);
  float turn = .5+.5*cos(8.*a);
  float head = (1.-smoothstep(.16,.19,radius))*(1.-smoothstep(.311,.358,abs(ll.y)));
  float cut = smoothstep(.5,1.,turn)*head;
  float copper = smoothstep(.036,.18,diffuseColor.r-diffuseColor.b);
  float wear = fine*(.5+.29*grain+.21*ring);
  float wood = (1.-head)*(1.-smoothstep(-.28,-.22,ll.x))*(1.-smoothstep(-.09,.09,ll.y));
  float fibre = sin(530.*ll.x + 3.*sin(4.71*ll.y+31.*ll.z)+39.*ll.z);
  diffuseColor.rgb *= mix(vec3(.89,.92,.96),vec3(1.13,1.04,.93),wear+.29*cut);
  diffuseColor.rgb *= 1.+wood*fine*(.144*fibre+.11*grain);
  roughnessFactor = mix(.72-.25*copper-.15*wear, .83+.092*fibre*fine, wood);
  metalnessFactor = mix(.16+.46*copper, .014, wood);
`;

export function finishLamp(shader: Shader, clock: {value: number}, glass: boolean) {
  const common = 'varying vec3 lanternLocal;\n';
  shader.vertexShader = common + (glass ? 'varying vec3 toEye;\n' : '') +
    shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      lanternLocal = position-vec3(.5,1.42,0.);
      ${glass ? 'toEye = -(modelViewMatrix*vec4(position,1.)).xyz * mat3(modelViewMatrix);' : ''}
    `);
  shader.fragmentShader = common + shader.fragmentShader;
  if (glass) {
    shader.uniforms.wickTime = clock;
    shader.fragmentShader = panes + shader.fragmentShader.replace('#include <opaque_fragment>', `
      outgoingLight = glassLight(outgoingLight,diffuse,lanternLocal);
      #include <opaque_fragment>
    `);
  } else {
    shader.fragmentShader = shader.fragmentShader.replace('#include <metalnessmap_fragment>',
      '#include <metalnessmap_fragment>\n'+fittings).replace('#include <opaque_fragment>', `
      float edge = pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
      outgoingLight += vec3(.178,.093,.029)*copper*(.13+edge+.21*wear+.34*cut);
      #include <opaque_fragment>
    `);
  }
}
