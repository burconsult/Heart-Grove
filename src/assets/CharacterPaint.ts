import { MeshStandardMaterial } from 'three';
import { actorLight, skinLight } from './ActorLight';

type Finish = 'figure' | 'cloth' | 'face' | 'eyes' | 'hair';
const rest = new Float32Array(10);

/** Soft reflected light on the shadow side keeps the complexion readable
 * beneath the hats. An amber edge separates curls and cloth from the trees. */
export function characterPaint(part: Finish, warmth = { value: .75 }, skinVertices = 0, freckles = skinVertices === 0) {
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: { cloth: .95, face: .79, eyes: .79, figure: .77, hair: .64 }[part] });
  material.userData.finish = part;
  material.customProgramCacheKey = () => 'valley-paint-' + part;
  material.onBeforeCompile = shader => {
    shader.uniforms.mended = warmth;
    const hair = part === 'hair', lids = part === 'eyes';
    const varyings = hair ? 'varying vec2 vComb; varying vec3 vFlow;\n' : 'varying vec3 vPaint;\n';
    const paint = hair ? 'vFlow = mat3(modelViewMatrix)*combFlow; vComb = uv;' :
      lids ? 'vPaint = position + vec3(0.,.204,0.);' : 'vPaint = position;';
    shader.vertexShader = (hair ? 'attribute vec3 combFlow; ' : '') + varyings +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + paint);
    shader.fragmentShader = 'uniform float mended; ' + varyings + shader.fragmentShader;
    if (part === 'face' || hair || lids) {
      // One live set of expressions drives lids, skin and the old keeper's
      // beard. The guide bust shares these materials with the world figure.
      shader.uniforms.actorPose = { value:material.userData.pose ?? rest };
      shader.uniforms.beard = { value:material.userData.elder || (hair && material.userData.pose) ? 1 : 0 };
      shader.vertexShader = 'uniform float actorPose[10]; uniform float beard;\n' +
        shader.vertexShader.replace('#include <morphtarget_vertex>', `
          #include <morphtarget_vertex>
          vec3 anchor = ${lids ? 'position + vec3(0.,.204,0.)' : 'position'};
          float jaw = 1.-smoothstep(.047,.114,anchor.y);
          float whiskers = beard*(1.-smoothstep(.10,.142,anchor.y));
          float moving = ${hair ? 'whiskers' : lids ? 'vLivingSkin * (1.-feature.w)' :
            'max(whiskers,skinVertices == 0 ? 1. : vLivingSkin)'};
          moving *= smoothstep(.009,.085,anchor.z);
          vec2 cheek = (vec2(abs(anchor.x),anchor.y)-vec2(.075,.134))*vec2(20.,19.);
          float apple = exp(-dot(cheek,cheek))*(actorPose[2]+actorPose[9]*.53+.31*sign(position.x)*actorPose[8]);
          float lowerJaw = jaw * (actorPose[1]+.14*actorPose[6]);
          transformed += moving*vec3(sign(position.x)*.0028*apple, .0053*apple-.014*lowerJaw,
            .0036*apple-.0039*lowerJaw);
        `);
    }
    if (part === 'face' || lids) {
      // An indexed head shares a draw call with its headwear. Limit the
      // changing wash to the skin vertices, even when a hood crosses the cheek.
      // The gardener carries her own light and has no variable skin region.
      shader.uniforms.skinVertices = { value:lids ? 1 : skinVertices };
      shader.uniforms.freckles = { value: freckles ? 1 : 0 };
      shader.uniforms.noseBase = { value:.146 + (material.userData.noseHeight ?? 0) };
      shader.uniforms.noseWidth = { value:material.userData.noseWidth ?? 1 };
      shader.vertexShader = 'uniform int skinVertices; varying float vLivingSkin;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', `
          #include <begin_vertex>
          vLivingSkin = ${lids ? 'feature.z == 0. || (feature.z > 2.5 && feature.z < 4.5) || feature.z > 6.5' :
            'gl_VertexID < skinVertices'} ? 1. : 0.;
        `);
      shader.fragmentShader = 'uniform int skinVertices; uniform float noseBase,noseWidth,freckles; varying float vLivingSkin;\n' + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        float pallor = (1. - mended) * vLivingSkin;
        // Keep each complexion's brightness and modelling. A cool, pale wash
        // lifts the shadows a little while the garden is still in frost.
        float luma = dot(diffuseColor.rgb, vec3(.26,.64,.10));
        vec3 frost = luma * vec3(.98,1.04,1.16) + vec3(.012,.013,.019);
        diffuseColor.rgb = mix(diffuseColor.rgb, frost, .38*pallor);
        // Glaze the cheekbones, nose and temples without tinting the hood or hair.
        vec2 faceUV = vec2(abs(vPaint.x),vPaint.y);
        float skinRegion = skinVertices == 0 ? 1. : vLivingSkin;
        float skin = skinRegion*smoothstep(.06,.132,vPaint.z)*(1.-smoothstep(.22,.27,vPaint.y));
        vec2 flush = (faceUV-vec2(.087,.15))*vec2(22.,36.);
        float rouge = exp(-dot(flush,flush));
        vec2 bridge = (faceUV-vec2(0.,noseBase))*vec2(48.,55.);
        rouge += .42*exp(-dot(bridge,bridge));
        rouge *= 1. - .95*pallor;
        diffuseColor.rgb *= mix(vec3(1.),vec3(1.132,.825,.852),rouge*skin);
        // Soft socket shadow and a bounce from the lower eyelid.
        vec2 orbit = (faceUV-vec2(.066,.214))*vec2(21.,34.);
        diffuseColor.rgb *= 1.-skin*.26*exp(-dot(orbit,orbit));
        // Small groups of cinnamon dots painted on the actual cheek. The
        // spacing varies across the bridge, with no floating geometry.
        vec2 seed = vPaint.xy*vec2(67.,84.)+vec2(3.2,1.6);
        vec2 cell = floor(seed);
        float scatter = fract(sin(dot(cell,vec2(35.1,83.9)))*1281.7);
        vec2 dotCenter = vec2(.21+.58*scatter,.49+.29*cos(39.*scatter));
        float spot = length(fract(seed)-dotCenter);
        float grain = max(.025,.38*length(fwidth(seed)));
        float speck = 1.-smoothstep(.068-grain,.148+grain,spot);
        float dust = speck*step(.49,scatter)*(1.-smoothstep(.18,.52,grain));
        vec2 band = (faceUV-vec2(.081,.158))*vec2(20.,54.);
        diffuseColor.rgb *= 1.-dust*exp(-dot(band,band))*skin*freckles*.67;
      `);
    }
    if (part === 'cloth') {
      shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        // Broad shadow between the sewn folds survives at ordinary conversation distance.
        float hem = (1.0 - smoothstep(0.65, 0.96, vPaint.y)) * smoothstep(0.12, 0.19, length(vPaint.xz));
        float bearing = atan(vPaint.x,vPaint.z+1.e-7);
        float crease = cos(bearing * 8.0 + 1.1 - vPaint.y);
        diffuseColor.rgb *= 1.0 - hem * 0.16 * (1.0 - smoothstep(-0.95, 0.1, crease));
        vec2 weave = vec2(vPaint.x * 0.89 + vPaint.z * 0.48, vPaint.y) * 534.0;
        vec2 visibleWeave = 1.0 - smoothstep(vec2(0.5), vec2(3.0), fwidth(weave));
        diffuseColor.rgb *= 1.0 - .22 * smoothstep(1.18,1.32,vPaint.y);
        diffuseColor.rgb *= 1.0 + dot(sin(weave), visibleWeave * vec2(0.033, 0.024));
        // Catch the ochre laid in the actual bias tape and embroidery.
        // A single height stripe also used to paint across split coats,
        // the glider, apron pockets and even the lantern keeper's lining.
        float gilt = smoothstep(.31,.59,diffuseColor.r)*
          smoothstep(.064,.184,diffuseColor.g-diffuseColor.b)*
          smoothstep(.08,.24,diffuseColor.r-diffuseColor.g);
        float value = dot(diffuseColor.rgb,vec3(.25,.64,.11));
        vec3 rain = vec3(.54,.71,.96)*value;
        diffuseColor.rgb = mix(rain,diffuseColor.rgb,.73 + .31*mended);
      `);
    }
    // Spatial roughness is evaluated in the same coordinates as the dye.
    // Set it before Three builds the material and applies its normal filtering.
    const roughnessMap = part === 'face' || lids ? `
      vec2 forehead = (faceUV-vec2(0.,.211))*vec2(25.,29.);
      float moisture = .136*exp(-.64*dot(bridge,bridge)) + .078*exp(-dot(forehead,forehead));
      roughnessFactor = mix(roughnessFactor,.697-moisture-.069*rouge,skin);
    ` : part === 'cloth' ? `
      roughnessFactor = mix(.895,.493,gilt) + dot(cos(weave),visibleWeave*vec2(.026,.017));
    ` : hair ? `
      roughnessFactor = mix(.72,.57,step(.01,vComb.y));
    ` : '';
    if (roughnessMap) shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>',
      '#include <roughnessmap_fragment>\n' + roughnessMap);

    const finish = part === 'face' || lids ? skinLight : hair ? `
      // Reconstruct the bend of each curl from the moving comb coordinates.
      // On pressed flowers and ribbons the comb is zero, leaving plain silk.
      float lock = step(.01,vComb.y);
      float phase = 398.*vComb.x + 1.23*sin(27.*vComb.y+43.*vComb.x);
      float weave = sin(.36*phase+.6*sin(16.*vComb.y));
      float fine = phase*3.39 + 1.92*weave;
      float line = cos(phase) * (1.-smoothstep(.53,3.,fwidth(phase)));
      line += .73 * cos(fine) * (1.-smoothstep(.46,2.9,fwidth(fine)));
      line += .45 * weave * (1.-smoothstep(1.5,6.,fwidth(phase)));
      vec3 tangentFlow = vFlow - normal*dot(normal,vFlow);
      vec3 flow = tangentFlow * inversesqrt(max(1.e-8,dot(tangentFlow,tangentFlow)));
      // The two glints travel along the same comb, one just below the
      // other. The broader, warmer lobe comes from beneath the cuticle.
      float comb = dot(sunHalf,flow);
      float low = comb+.126*shine;
      float high = comb-.073*shine;
      float lit = smoothstep(-.17,.26,sunCos);
      float sheen = exp(-16.*low*low)*shine*lit;
      float glint = exp(-78.*high*high)*shine*shine*lit;
      vec3 chestnut = mix(vec3(.98,.68,.43),sqrt(max(diffuseColor.rgb,vec3(0.))),.66);
      outgoingLight *= 1.+lock*(.124*line-.027);
      outgoingLight += lock*sunFlux*(.47*chestnut*sheen+.22*glint)*(.92+.32*line);
      float sky = dot(flow,actorUp);
      outgoingLight += lock*skyReturn*chestnut*(.16+.25*exp(-6.*sky*sky))*cap;
      outgoingLight += lock*(.29+.54*chestnut)*rim*(.93+.26*line);
    ` : part === 'cloth' ? `
      // Matte nap and metallised bias tape respond to the same light.
      outgoingLight *= mix(vec3(.91,.95,1.06),vec3(1.06,1.03,.985),key);
      float satin = pow(shine,14.);
      outgoingLight += vec3(.38,.25,.078)*gilt*(sunFlux*satin*1.23+.47*skyReturn*cap);
      outgoingLight += rim*(.20+.57*sqrt(max(diffuseColor.rgb,vec3(0.))));
    ` : '';
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      ${actorLight}
      outgoingLight += diffuseColor.rgb*(.109+.095*cap+.069*key)*vec3(1.,.947,.914);
      outgoingLight += rim*.255;
      ${finish}
      #include <opaque_fragment>
    `);
  };
  return material;
}
