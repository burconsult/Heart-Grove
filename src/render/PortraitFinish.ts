import type { Finish } from './HighFinishes';
import { relief, type Shader } from './FinishTools';

export function portrait(shader: Shader, finish: Finish) {
  if (finish === 'eyes') {
    shader.fragmentShader = shader.fragmentShader.replace('// high_iris', `
      // A warmer inner ring and a second set of uneven iris fibres.
      // Contract the ring with the pupil as the expression changes.
      float hgIris = smoothstep(pupil,pupil+.053,radius)*(1.-smoothstep(.77,.93,radius));
      float hgFleck = sin(angle*52.+1.6*sin(angle*13.)+radius*9.);
      float hgCollar = 1.-smoothstep(.023,.12,abs(radius-pupil-.078-.031*hgFleck));
      glass += (.27+.22*hgFleck)*hgIris*(.26*irisTint + vec3(.064,.037,.012))*detail;
      glass += vec3(.144,.08,.021)*hgCollar*hgIris*(.24+.76*light)*detail;
      float hgWindow = exp(-18.*dot(glintUV,glintUV));
      glass += (vec3(.038,.054,.092)+.21*skyReturn+.095*visibleSun*sunFlux)*hgWindow;
      glass += vec3(.064,.061,.044)*(1.-smoothstep(.0,.11,abs(radius-.79)))*smoothstep(.27,.86,-p.y);
    `);
  }
  if (finish === 'face' || finish === 'eyes') {
    shader.fragmentShader = relief + shader.fragmentShader.replace('#include <normal_fragment_maps>', `
      #include <normal_fragment_maps>
      // One patch of continuous value noise provides both height and
      // analytic slopes. Keep it attached to the resting head through
      // expressions, and fade the detail before it starts to shimmer.
      vec2 hgTintUV = vec2(vPaint.x+.26*vPaint.z,vPaint.y-.11*vPaint.z);
      vec2 hgSpeck = hgTintUV*328.;
      vec2 hgSeed = floor(hgSpeck);
      vec2 hgLocal = fract(hgSpeck);
      vec2 hgBlend = hgLocal*hgLocal*(3.-2.*hgLocal);
      vec4 hgCorners = fract(sin(dot(hgSeed,vec2(15.31,69.17))+vec4(0.,15.31,69.17,84.48))*953.9);
      vec2 hgRow = mix(hgCorners.xz,hgCorners.yw,hgBlend.x);
      float hgGrain = mix(hgRow.x,hgRow.y,hgBlend.y)-.5;
      vec2 hgSlope = 6.*hgLocal*(1.-hgLocal)*vec2(
        mix(hgCorners.y-hgCorners.x,hgCorners.w-hgCorners.z,hgBlend.y), hgRow.y-hgRow.x);
      float hgRes = skin*(1.-smoothstep(.26,.84,length(fwidth(hgSpeck))));
      normal = hgRelief(normal,-vViewPosition,hgTintUV,-.023*hgRes*hgSlope);
      roughnessFactor += .123*hgGrain*hgRes;
      diffuseColor.rgb *= 1.+.061*hgGrain*hgRes;
    `).replace('#include <opaque_fragment>', `
      // Warmth below the cheekbone, cooler sky on the crest. The soft
      // highlight moves independently of the flush that returns on healing.
      vec2 hgCheek = (faceUV-vec2(.079,.166))*vec2(31.,79.);
      float hgCrest = exp(-dot(hgCheek,hgCheek));
      vec3 hgSky = (.081+.207*cap)*skyReturn*vec3(1.,.94,.83);
      vec3 hgGlow = pow(shine,17.)*sunFlux*.148;
      outgoingLight += skin*(.26+.91*hgCrest)*(hgSky+hgGlow);
      outgoingLight += skin*vec3(.061,.013,.026)*rouge;
      outgoingLight *= 1.-skin*.19*smoothstep(.216,.251,vPaint.y);
      #include <opaque_fragment>`);
    return;
  }
  const hair = finish === 'hair';
  const uv = hair ? 'vComb' :
    finish === 'mantle' ? 'vStitch*vec2(2.1,1.25)' : 'vec2(vPaint.x+.61*vPaint.z,vPaint.y)*1.95';
  shader.fragmentShader = relief + shader.fragmentShader.replace('#include <normal_fragment_maps>', `
    #include <normal_fragment_maps>
    vec2 hgThread = ${uv};
    vec3 hgFiber = texture2D(${hair ? 'hg_silk' : 'hg_twill'},hgThread).rgb;
    ${hair ? 'hgFiber = mix(vec3(.5),hgFiber,step(.01,vComb.y));' : ''}
    normal = hgRelief(normal,-vViewPosition,hgThread,(hgFiber.rg-.5)*${hair ? '.47' : '.38'});
    // RG describes the weave. The blue yarn height doubles as a
    // roughness map, with smoother ridges and a matte bed in each fold.
    roughnessFactor += (.5-hgFiber.b)*${hair ? '.23' : '.29'};
    diffuseColor.rgb *= ${hair ? '.78+.44*hgFiber.b' : '.65+.71*hgFiber.b'};
  `).replace('#include <opaque_fragment>', `
    ${hair ? `
      outgoingLight += lock*chestnut*(.09*sheen+.16*glint)*hgFiber.b*sunFlux;
    ` : `
      float hgVelvet = graze*graze*(.28+.82*hgFiber.b);
      outgoingLight += hgVelvet*(.34*skyReturn+.32*sunFlux*key)*vec3(1.,.91,.83);
      outgoingLight *= mix(vec3(.76,.82,.96),vec3(1.13,1.07,1.),smoothstep(-.68,.51,tilt));
    `}
    #include <opaque_fragment>`);
}
