import { MeshStandardMaterial } from 'three';

type Finish = 'figure' | 'cloth' | 'face' | 'hair';

/** Soft reflected light on the shadow side keeps the complexion readable
 * beneath the hats. An amber edge separates curls and cloth from the trees. */
export function characterPaint(part: Finish, warmth = { value: .75 }, skinVertices = 0) {
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: { cloth: .95, face: .79, figure: .77, hair: .64 }[part] });
  material.userData.finish = part;
  material.customProgramCacheKey = () => 'valley-paint-' + part;
  material.onBeforeCompile = shader => {
    shader.uniforms.mended = warmth;
    shader.vertexShader = 'varying vec3 vPaint;\n' + shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nvPaint = position;');
    shader.fragmentShader = 'uniform float mended; varying vec3 vPaint;\n' + shader.fragmentShader;
    if (part === 'face') {
      // An indexed head shares a draw call with its headwear. Limit the
      // changing wash to the skin vertices, even when a hood crosses the cheek.
      // The gardener carries her own light and has no variable skin region.
      shader.uniforms.skinVertices = { value: skinVertices };
      shader.vertexShader = 'uniform int skinVertices; varying float vLivingSkin;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', `
          #include <begin_vertex>
          vLivingSkin = gl_VertexID < skinVertices ? 1. : 0.;
        `);
      shader.fragmentShader = 'uniform int skinVertices; varying float vLivingSkin;\n' + shader.fragmentShader;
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
        vec2 flush = (faceUV-vec2(.086,.149))*vec2(17.,30.);
        float rouge = exp(-dot(flush,flush));
        vec2 bridge = (faceUV-vec2(0.,.151))*vec2(39.,46.);
        rouge += .58*exp(-dot(bridge,bridge));
        rouge *= 1. - .95*pallor;
        diffuseColor.rgb *= mix(vec3(1.),vec3(1.16,.68,.76),rouge*skin);
        // Soft socket shadow and a bounce from the lower eyelid.
        vec2 orbit = (faceUV-vec2(.066,.214))*vec2(21.,34.);
        diffuseColor.rgb *= 1.-skin*.26*exp(-dot(orbit,orbit));
      `);
    }
    if (part === 'cloth') {
      shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        // Broad shadow between the sewn folds survives at ordinary conversation distance.
        float hem = (1.0 - smoothstep(0.65, 0.96, vPaint.y)) * smoothstep(0.12, 0.19, length(vPaint.xz));
        float crease = cos(atan(vPaint.x, vPaint.z) * 8.0 + 1.1 - vPaint.y);
        diffuseColor.rgb *= 1.0 - hem * 0.16 * (1.0 - smoothstep(-0.95, 0.1, crease));
        vec2 weave = vec2(vPaint.x * 0.82 + vPaint.z * 0.44, vPaint.y) * 470.0;
        vec2 visibleWeave = 1.0 - smoothstep(vec2(0.5), vec2(3.0), fwidth(weave));
        diffuseColor.rgb *= 1.0 - .22 * smoothstep(1.18,1.32,vPaint.y);
        diffuseColor.rgb *= 1.0 + dot(sin(weave), visibleWeave * vec2(0.031, 0.020));
        float value = dot(diffuseColor.rgb,vec3(.25,.64,.11));
        vec3 rain = vec3(.54,.71,.96)*value;
        // Scalloped satin braid above the keeper's hem. Attenuate at distance.
        float hemLine = vPaint.y + .017*cos(12.*atan(vPaint.x,vPaint.z));
        float aa = max(.002, fwidth(hemLine));
        float gilt = (1.-smoothstep(.005,.005+aa,abs(hemLine-.56))) * hem;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.94,.57,.17),gilt*.78*(1.-smoothstep(.014,.048,aa)));
        diffuseColor.rgb = mix(rain,diffuseColor.rgb,.73 + .31*mended);
      `);
    }
    const finish = part === 'face' ? `
      float front = smoothstep(.035,.14,vPaint.z);
      float cheeks = 1. - smoothstep(.08,.145,abs(vPaint.y-.15));
      float soft = skinRegion*front*cheeks;
      outgoingLight = mix(outgoingLight, diffuseColor.rgb*(.55+.49*key), soft*.21);
      outgoingLight += diffuseColor.rgb * soft * vec3(.19,.14,.13);
      float wrap = smoothstep(-.35, .97, dot(normal, normalize(vec3(-.74,.72,.44))));
      outgoingLight *= 1. - .18 * (1. - wrap) * soft;
      outgoingLight += diffuseColor.rgb * soft * wrap * vec3(.35,.26,.20);
      // Pale sky under the lower lids and a warm bounce from the collar.
      vec2 lowerLid = (faceUV-vec2(.067,.183))*vec2(24.,79.);
      outgoingLight += skin * vec3(.097,.073,.062) * exp(-dot(lowerLid,lowerLid));
      outgoingLight += soft * diffuseColor.rgb * vec3(.132,.068,.039) * max(0.,-normal.y);
      outgoingLight += vec3(.29,.111,.054) * soft * edge;
      outgoingLight += vec3(.044,.049,.078)*soft*(1.-wrap)*(.48+.52*edge);
      outgoingLight *= mix(vec3(1.), vec3(.95,1.02,1.07), pallor);
      outgoingLight += skin*rouge*vLivingSkin*vec3(.048,.009,.009);
    ` : part === 'hair' ? `
      // Broken, directional specular ribbons along the swept locks.
      float lock=vPaint.x*243.+vPaint.z*192.+2.3*sin(23.*vPaint.y+14.*vPaint.x);
      float fibers=(.5+.5*cos(lock))*(1.-smoothstep(.55,2.8,fwidth(lock)));
      float foil=pow(max(0.,1.-abs(normal.y+.22*normal.x-.32-.1*sin(lock*.057))),10.);
      outgoingLight+=vec3(.21,.12,.071)*foil*(.35+.9*fibers)*(.3+.7*key);
      outgoingLight+=vec3(.057,.072,.108)*edge*(1.-key);
      float gloss = pow(max(0., dot(normal, normalize(vec3(-.42,.59,.67)))), 6.);
      outgoingLight += diffuseColor.rgb*(.23*key + gloss*.33) + vec3(.038,.022,.014)*gloss;
      float sheen = smoothstep(.25,.62,normal.y)*(1.-smoothstep(.62,.87,normal.y));
      outgoingLight += vec3(.066,.039,.023)*sheen*(.3+.7*key);
      // A narrow band within the broad highlight picks out individual curls.
      float ribbon = 1.-smoothstep(.0,.12,abs(normal.y-.52-.12*normal.x));
      outgoingLight += tint*ribbon*key*.085;
      outgoingLight += vec3(.48,.23,.083)*edge*cap;
    ` : part === 'cloth' ? `
      // A dyed shadow, a brighter grazing nap and a narrow reflected gold edge.
      outgoingLight *= mix(vec3(.86,.91,1.07),vec3(1.12,1.06,.99),smoothstep(.18,.56,key));
      // The gold thread catches the key separately from the matte cloth.
      float satin = pow(max(0.,dot(normal,normalize(vec3(-.41,.56,.71)))),8.);
      outgoingLight += vec3(.47,.29,.075) * gilt * satin * (1.-smoothstep(.014,.048,aa));
      outgoingLight += edge * (.26*sqrt(max(diffuseColor.rgb,vec3(0.))) + .13*tint*cap);
    ` : '';
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float edge = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 2.65);
      float cap = smoothstep(-.32,.64,normal.y + .32*normal.x);
      float key = max(0.,dot(normal, normalize(vec3(-.55,.74,.64))));
      vec3 tint = mix(vec3(.68,.78,1.),vec3(1.,.67,.32),mended);
      outgoingLight += diffuseColor.rgb * (.115 + .13*key + .22*edge) * vec3(1.,.93,.89);
      outgoingLight += (.068 + .18*mended) * tint*edge*cap;
      ${finish}
      // Thin ink contour at the terminator. Leave the sun-facing edge luminous.
      outgoingLight *= 1.-.46*(1.-cap)*smoothstep(.22,.8,edge);
      #include <opaque_fragment>
    `);
  };
  return material;
}
