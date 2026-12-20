import { season } from './Season';
import type { GardenRestoration } from './GardenRestoration';
import { DoubleSide, MeshLambertMaterial } from 'three';

export function windMaterial(clock: { value: number }, restoration?: GardenRestoration) {
  const material = new MeshLambertMaterial({ side: DoubleSide, vertexColors: true });
  material.userData.finish = 'petals';
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, season(clock));
    shader.uniforms.uGardenTime = clock;
    shader.vertexShader = 'uniform vec2 visitor; uniform float uGardenTime,tide,ridge;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      vec2 bed = instanceMatrix[3].xz;
      float wind = sin(uGardenTime * 1.3 + dot(bed, vec2(0.57, 0.38))) + 0.32 * sin(uGardenTime * 2.3 - bed.y);
    `,
    );
    if (restoration) {
      shader.uniforms.uRootSites = {value: restoration.centers};
      shader.uniforms.uBloomFront = {value: restoration.fronts};
      shader.vertexShader = `
        attribute vec3 budPosition;
        uniform vec2 uRootSites[3];
        uniform vec3 uBloomFront[3];
        varying float vOpened, vFlare;
      ` + shader.vertexShader.replace('vec2 bed = instanceMatrix[3].xz;', `
        vec2 bed = instanceMatrix[3].xz;
        float seed = fract(sin(dot(bed, vec2(13.81, 59.24))) * 3741.26);
        int owner = 0;
        float nearest = distance(bed, uRootSites[0]);
        for (int i = 1; i < 3; i++) {
          float d = distance(bed, uRootSites[i]);
          if (d < nearest) { nearest = d; owner = i; }
        }
        vec3 front = uBloomFront[owner];
        float arrival = min(21.0, distance(bed, front.xy) / 1.95) + seed * 0.65;
        float open = smoothstep(0.0, 1.85, front.z - arrival);
        // A few early flowers guide the visitor even in an unrestored bed.
        float early = smoothstep(0.71, 0.98, seed);
        vOpened = mix(early, 1.0, open);
        vFlare = 4. * open * (1.-open) * (1.-early);
        transformed = mix(budPosition, position, vOpened);
        transformed.x += (1.-vOpened)*transformed.y*transformed.y*(seed-.5)*.94;
        transformed.y *= mix(0.40 + seed*0.16, 1.0, vOpened) + .17*vFlare;
        transformed.xz += (bed-front.xy)*(.012*vFlare*position.y);
        transformed.xz *= mix(0.76, 1.0, vOpened);
      `);
      shader.fragmentShader = 'varying float vOpened, vFlare;\n' + shader.fragmentShader.replace(
        '#include <color_fragment>', `
          #include <color_fragment>
          float luma = dot(diffuseColor.rgb, vec3(0.25, 0.60, 0.15));
          vec3 dormant = mix(vec3(luma) * vec3(.68,.75,.84), diffuseColor.rgb, .24);
          diffuseColor.rgb = mix(dormant, diffuseColor.rgb, vOpened);
        `);
    }
    // Bend after unfolding: the bud morph used to overwrite the entire breeze.
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `
      vec2 away = bed-visitor;
      float gust = ridge*(1.-smoothstep(.01,.14,abs(tide-(bed.x+20.)*.018-.062)))*step(.001,tide)*(1.-step(.99,tide));
      vec2 brush = (1.-smoothstep(.15,1.04,length(away)))*away*2.8;
      transformed.xz += (vec2(.23,.08)*wind + vec2(1.,.26)*gust + brush)*transformed.y*transformed.y;
      transformed.y *= 1.-.16*gust-.12*length(brush);
      #include <project_vertex>
    `);
    // Thin pale and red-violet petals transmit light through their folded edges.
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
        float petal = smoothstep(0.04, 0.18, max(vColor.r, vColor.b) - vColor.g);
        float rim = pow(1.0-saturate(abs(dot(normal,normalize(vViewPosition)))), 2.0);
        float glow = smoothstep(.1,.91,normal.y) * (.32+.68*rim);
        outgoingLight += diffuseColor.rgb * glow * mix(vec3(.24,.19,.04),vec3(.52,.36,.27),petal);
        outgoingLight += diffuseColor.rgb * rim * vec3(.48,.37,.21);
        ${restoration ? `outgoingLight += vFlare*(vec3(.25,.15,.025) + .57*diffuseColor.rgb)*(.37+petal);` : ''}
        outgoingLight += diffuseColor.rgb * vec3(0.23, 0.24, 0.37) * petal;
        #include <opaque_fragment>
      `,
    );
  };
  material.customProgramCacheKey = () => restoration ? 'unfolding-garden-petals' : 'garden-petals';
  return material;
}
