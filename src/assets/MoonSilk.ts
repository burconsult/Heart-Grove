import { relief, type Shader } from '../render/FinishTools';

// Follow the coordinates of the game's four curved wing plates. Each
// pair of lobes shares its watercolour, so the root has a different Y
// on the long forewing and the tailed hindwing.
export function moonSilk(shader: Shader) {
  shader.vertexShader = 'varying vec2 wingPrint;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
    #include <begin_vertex>
    wingPrint = uv*vec2(540.,1080.);
  `);
  shader.fragmentShader = 'varying vec2 wingPrint;\n' + relief + shader.fragmentShader
    .replace('#include <normal_fragment_maps>', `
      #include <normal_fragment_maps>
      vec2 q = wingPrint-vec2(0.,mix(543.,724.,step(642.,wingPrint.y)));
      float span = length(q);
      float vein = atan(q.y,q.x+.001);
      float fluting = 46.*vein+.014*span+.47*sin(13.*vein);
      float flute = sin(fluting);
      float crest = pow(.5+.5*flute,6.);
      float fold = (1.-smoothstep(.52,2.53,fwidth(fluting)))*smoothstep(9.,68.,span);
      float ink = smoothstep(.036,.465,dot(vec3(.21,.69,.1),diffuseColor.rgb));
      // Rows of overlapping teardrops. Vary each scale's tilt and sheen,
      // then integrate to the pigment before the pattern is subpixel.
      vec2 row = vec2(span*.148,vein*43.);
      float detail = (1.-smoothstep(.29,1.07,length(fwidth(row))))*fold;
      row.y += .5*mod(floor(row.x),2.);
      vec2 spot = fract(row)-.5;
      float seed = fract(2843.*sin(dot(floor(row),vec2(57.93,111.47))));
      float crown = spot.x+.99*spot.y*spot.y;
      float ridge = smoothstep(.15,.34,crown)*(1.-smoothstep(.33,.46,crown));
      float scale = detail*(seed-.5+.7*ridge);
      float rib = fold*(.104*cos(fluting)+.08*crest);
      vec2 slope = vec2(-sin(vein),cos(vein))*rib + detail*vec2(.13*crown,-.19*spot.y)*seed;
      normal = hgRelief(normal,-vViewPosition,wingPrint,slope);
      roughnessFactor = clamp(.62-.126*crest*fold-.28*scale,.26,.85);
      diffuseColor.rgb *= (.67+.33*smoothstep(3.,142.,span)) * (1.+.28*scale+.094*flute*fold);
    `)
    .replace('#include <opaque_fragment>', `
      float facing = abs(dot(normal,geometryViewDir));
      float rim = pow(1.-saturate(facing),3.);
      vec3 flux = vec3(0.);
      #if NUM_DIR_LIGHTS == 1
        // The upper and lower lobes are double sided. Warm light comes
        // through the far side, with very little transmission at the ink.
        float through = smoothstep(-.06,.86,-dot(normal,directLight.direction));
        flux = directLight.color*RECIPROCAL_PI*(.12+.85*through);
      #endif
      vec3 nacre = mix(vec3(.31,1.,.87),vec3(.99,.84,.36),smoothstep(.22,.89,1.-facing+rib));
      float gleam = crest*fold*.122 + (.39+rim*.41) + scale*.35;
      outgoingLight += diffuseColor.rgb*(vec3(.22,.34,.34)+ink*gleam*(nacre+.77*flux));
      outgoingLight += ink*(rim*.29+.055*crest*fold)*nacre;
      #include <opaque_fragment>
    `);
}

export function moonVelvet(shader: Shader) {
  shader.vertexShader = 'varying vec3 downPos;\n' + shader.vertexShader.replace(
    '#include <begin_vertex>', '#include <begin_vertex>\n downPos = position;');
  shader.fragmentShader = 'varying vec3 downPos;\n' + shader.fragmentShader.replace('#include <color_fragment>', `
    #include <color_fragment>
    float fur = smoothstep(.14,.5,diffuseColor.g);
    float band = downPos.y*317. + cos(41.*downPos.x);
    float tuft = sin(downPos.x*1054.+132.*downPos.y+3.*sin(downPos.z*171.+83.*downPos.y));
    float hairs = tuft*(1.-smoothstep(.001,.007,length(fwidth(downPos))));
    float abdomen = 1.-smoothstep(-.084,-.031,downPos.y);
    float collar = exp(-12200.*pow(abs(downPos.y-.068),2.));
    diffuseColor.rgb *= mix(vec3(1.),vec3(.56,.41,.37),collar*fur);
    diffuseColor.rgb *= 1.+.109*hairs-.26*abdomen*smoothstep(.2,.98,sin(band));
  `).replace('#include <roughnessmap_fragment>', `
    #include <roughnessmap_fragment>
    roughnessFactor = mix(.21,.84+.086*hairs,fur);
  `).replace('#include <opaque_fragment>', `
    float rim = pow(1.-saturate(dot(normal,geometryViewDir)),2.);
    outgoingLight += diffuseColor.rgb*vec3(.46,.41,.26)*(.56+.56*rim)*fur;
    outgoingLight += vec3(.33,.29,.18)*rim*fur;
    #include <opaque_fragment>
  `);
}
