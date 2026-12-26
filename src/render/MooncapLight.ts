import { relief, type Shader } from './FinishTools';

// Diffuse light leaks through the pleated underside and the thin rolled
// edge. Its rhythm, hue and height must agree even in a reflection.
const membrane = `
  vec2 mc = vPetal.xz-vec2(.041,0.);
  float r = length(mc);
  float h = vPetal.y - .113*mc.y;
  float radial = smoothstep(.024,.076,r);
  float cap = smoothstep(.394,.448,h);
  float gills = radial*(1.-smoothstep(.342,.409,h));
  float collar = radial*(1.-smoothstep(.005,.044,abs(h-.389)));
  float glow = .76+.21*cos(vLight.y);
`;

export function reflectedMooncap(shader: Shader) {
  shader.fragmentShader = 'varying vec3 vLight, vPetal;\n' + shader.fragmentShader.replace(
    '#include <opaque_fragment>', `
      ${membrane}
      outgoingLight *= .82 + (cap*.26 + gills*.95 + collar*1.13)*glow;
      outgoingLight += vec3(.08,.21,.23)*collar*glow;
      #include <opaque_fragment>
    `);
}

export function mooncapLight(shader: Shader) {
  shader.fragmentShader = relief + shader.fragmentShader.replace('#include <normal_fragment_maps>', `
    #include <normal_fragment_maps>
    ${membrane}
    float angle = atan(mc.y,mc.x+.00001);
    float seed = vLight.z;
    float aa = length(fwidth(vPetal));
    float fine = (1.-smoothstep(.003,.021,aa))*radial;
    float ripple = sin(5.*angle+seed*23.+r*8.) + .56*cos(9.*angle-r*27.);
    float fan = angle*36.+r*26.+.94*ripple;
    float ribs = cos(fan)*fine;
    float flank = smoothstep(.38,.48,h)*(1.-smoothstep(.51,.62,h));
    // Perturb across each pleat. The local frame follows bent and tilted
    // stems and the subpixel ridges settle to the smooth cap normal.
    vec2 tangent = vec2(-mc.y,mc.x)/max(.001,r);
    vec2 groove = tangent*(sin(fan)*(.186*gills+.048*cap)+.057*sin(13.*angle+24.*h));
    normal = hgRelief(normal,-vViewPosition,mc,groove*fine);
    float glaze = (.057*ribs+.084*ripple*radial)*cap;
    diffuseColor.rgb *= 1.+glaze + .044*ribs*gills;
  `).replace('#include <opaque_fragment>', `
    // Stagger spore clusters along the curved surface. Integer periods keep
    // the band continuous across the atan seam. Fade before undersampling.
    float band = (r+.007*ripple)*17.;
    float row = floor(band+.5);
    float count = 5.+row*3.+floor(5.*seed);
    float phase = (angle*.15915494+.5)*count+row*3.76+seed;
    float fleck = sin(mod(floor(phase),count)*3.16+seed*24.);
    vec2 bead = vec2(fract(phase)-.5,band-row+.18*fleck);
    float radius = .092+.056*fleck;
    float dist = length(bead);
    float spore = (1.-smoothstep(radius,radius+.058+aa*6.,dist))
      * cap*fine*(1.-smoothstep(.153,.231,r));
    float pearl = 1.-smoothstep(.0,.081,length(bead+vec2(.027,.036)));
    float rim = 1.-saturate(abs(dot(normal,geometryViewDir)));
    float ribLight = .43*ribs+.12*sin(17.*angle+8.*h)*fine;
    float veil = (.14+.23*ribs+.068*ripple)*flank*fine;
    vec3 pigment = diffuseColor.rgb;
    outgoingLight = mix(outgoingLight,pigment*.37,cap*.44);
    outgoingLight += (cap*.34 + gills*(.87+ribLight) + 1.19*collar + veil)*pigment*glow;
    outgoingLight += vec3(.42,.93,.86)*((.69+pearl)*spore+.18*collar)*glow;
    outgoingLight += vec3(.092,.106,.18)*(1.-smoothstep(.26,.55,h))*smoothstep(.08,.36,h);
    outgoingLight += vec3(.092,.23,.24)*rim*rim*(.61*cap+.32*collar);
    #if NUM_DIR_LIGHTS > 0 && defined(RE_Direct)
      float polish = saturate(dot(normal,normalize(directLight.direction+geometryViewDir)));
      outgoingLight += directLight.color*(.082*pow(polish,34.)+.046*rim*rim*rim)*cap;
    #endif
    #include <opaque_fragment>
  `);
}
