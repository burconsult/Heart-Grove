import { Color, Float32BufferAttribute, MathUtils, MeshStandardMaterial, type Mesh } from 'three';
import type { Eyelid } from './GuideFaces';

export interface FaceParts {
  brows: number[][];
  eyes: Eyelid[];
  eyeSize: number;
  iris: string;
  lip: number;
  seam: number;
}

/** The two highlights belong to the cornea, so they move less than the pupil.
 * A single surface per eye keeps even the furthest glance inside the lashes. */
export function expressionMaterial(iris: string, vitality = { value: 1 }) {
  const paint = new MeshStandardMaterial({ vertexColors: true, roughness: .74 });
  paint.userData.finish = 'eyes';
  paint.customProgramCacheKey = () => 'painted-eyes';
  paint.onBeforeCompile = shader => {
    shader.uniforms.irisTint = { value: new Color(iris) };
    shader.uniforms.vitality = vitality;
    shader.vertexShader = `
      attribute vec3 feature;
      varying vec3 vFeature;
      varying vec4 vLook;
    ` + shader.vertexShader.replace('#include <morphtarget_vertex>', `
      #include <morphtarget_vertex>
      vFeature = feature;
      vLook = vec4(morphTargetInfluences[4], morphTargetInfluences[1], morphTargetInfluences[2], morphTargetInfluences[5]);
      if (feature.z > .5 && feature.z < 1.5) {
        vFeature.xy = vec2(transformed.x - sign(position.x)*.062, transformed.y - .002) * feature.x;
      }
    `);
    shader.fragmentShader = `
      uniform vec3 irisTint;
      uniform float vitality;
      varying vec3 vFeature;
      varying vec4 vLook;
    ` + shader.fragmentShader.replace('#include <opaque_fragment>', `
      if (vFeature.z > .5 && vFeature.z < 1.5) {
        vec2 p = vFeature.xy - vec2(.52*vLook.x,-.12*vLook.w);
        float radius = length(p);
        float soft = clamp(fwidth(radius)*.63,.024,.34);
        float light = 1. - smoothstep(-.85,.6,p.y);
        float fiber = sin(22.*atan(p.y,p.x)+radius*1.8);
        // The lower crescent catches warm reflected light as the smile rises.
        vec3 glass = irisTint*(.4+1.98*light) + vec3(.055,.022,.005)*light;
        glass *= 1. + .10*fiber*(1.-smoothstep(.04,.21,soft));
        float pupil = .51 + .053*vLook.w - .034*vLook.z + .045*(1.-vitality);
        glass += vec3(.20,.117,.026)*light*(1.-smoothstep(.02,.14+soft,abs(radius-.67)));
        glass = mix(vec3(.008,.004,.012), glass, smoothstep(pupil-soft,pupil+soft,radius));
        glass *= 1. - .86*smoothstep(.81-soft,.96+soft,radius);
        glass += vec3(.044,.044,.071)*smoothstep(.1,.68,p.y);
        vec2 h = p + vec2(.082*vLook.x,0.);
        glass += vec3(2.3,2.2,1.88)*(1. - smoothstep(.17-soft,.205+soft,length(h-vec2(-.27,.29))));
        glass += vec3(.72,.57,.31)*(1.-smoothstep(.065-soft,.12+soft,length(h-vec2(.35,-.38))));
        glass += vec3(.21,.23,.28)*(1.-smoothstep(.0,.075+soft,abs(h.y-.49+.33*h.x*h.x)))
          *(1.-smoothstep(.19,.72,abs(h.x)));
        // As the garden light returns, the eyes pick up its warm reflection.
        glass *= mix(vec3(.66,.79,.94),vec3(1.),vitality);
        vec3 white = (outgoingLight*.34 + vec3(.44,.41,.37)) * (1.-.38*smoothstep(.10,.99,p.y));
        outgoingLight = mix(glass,white,smoothstep(.97-soft,.97+soft,radius));
      } else if (vFeature.z > 1.5) {
        float opening = vLook.y + .38 * vLook.z;
        float teeth = smoothstep(.21,.68,opening) * (1. - smoothstep(.22,.37,vFeature.y))
          * (1.-smoothstep(.44,.81,abs(vFeature.x)));
        float tongue = smoothstep(.47,.96,vFeature.y)*(1.-smoothstep(.31,.86,abs(vFeature.x)));
        vec3 mouth = mix(vec3(.052,.005,.013), vec3(.48,.076,.085), tongue*opening);
        outgoingLight = mix(mouth, vec3(.95,.79,.65), teeth);
      } else {
        outgoingLight += diffuseColor.rgb * .24;
      }
      #include <opaque_fragment>
    `);
  };
  return paint;
}

/** Lid, jaw, smile, raised brows, gaze, concern and rounded vowels share one
 * expression mesh. The corner of the mouth stays closed as the jaw lowers. */
export function addFacialExpressions(features: Mesh, parts: FaceParts): number[] {
  const geometry = features.geometry;
  const position = geometry.getAttribute('position');
  const buffer = () => new Float32Array(position.count * 3);
  const blink = buffer(), speech = buffer(), smile = buffer(), brow = buffer(), gaze = buffer();
  const worried = buffer(), round = buffer(), feature = buffer();
  const width = Math.abs(position.getX(0));
  for (let i = 0; i < position.count; i++) {
    const height = position.getY(i), x = position.getX(i), index = i * 3;
    const eye = parts.eyes.find(eye => i >= eye.white && i < eye.end);
    if (eye) {
      const u = (Math.abs(x) - .065) / .0375;
      const arch = Math.max(0, 1 - u * u);
      const white = i < eye.lid;
      if (white) {
        feature[index] = 1 / (.0212 * Math.sqrt(parts.eyeSize));
        feature[index + 2] = 1;
      }
      // Collapse all seven samples of the cornea onto a single curve.
      // The upper lash retains its ink width in front of the lower lid,
      // even with the cheek raised by a smile at the same time.
      const upper = !white && i < eye.lower;
      const rim = (i - eye.lid) % 2;
      const taper = .14 + arch ** .52 * (.81 + u * .37);
      const ink = upper ? (rim ? .0046 : -.0016) : (rim ? -.0032 : 0);
      const shut = .002 * u - .0042 * arch + (white ? 0 : ink * taper);
      const depth = .142 - .0195 * u - .009 * u * u + .008 * arch;
      blink[index + 1] = shut - height;
      blink[index + 2] = depth + (white ? 0 : upper ? .0019 : .0007) - position.getZ(i);
      // Lift the lower lid into a smiling arc, keeping a closed eye sealed.
      smile[index + 1] = .0027 * arch;
      worried[index + 1] = -.003 * u;
      gaze[index + 1] = -.0009 * u * Math.sign(x);
    } else if (parts.brows.some(([start, end]) => i >= start && i < end)) {
      brow[index + 1] = (.012+.003*Math.sign(x)) * (1 - Math.min(.8, Math.abs(Math.abs(x) - .055) * 3));
      worried[index + 1] = .012 * (1 - MathUtils.smoothstep(Math.abs(x), .03, .095)) - .003;
      smile[index + 1] = .002 * Math.sign(x);
    } else {
      const u = x / width;
      const falloff = Math.max(0, 1 - u * u);
      const inside = i >= parts.seam;
      const lower = inside ? [0, .29, 1][(i - parts.seam) % 3] : i >= parts.lip ? 1 : 0;
      if (inside) {
        feature[index] = u;
        feature[index + 1] = lower;
        feature[index + 2] = 2;
      }
      speech[index + 1] = (.003 - lower * .021) * falloff;
      speech[index + 2] = .002 * lower * falloff;
      smile[index] = x * .16;
      smile[index + 1] = u * u * .012 - lower * .006 * falloff;
      smile[index + 2] = -.0015 * u * u;
      worried[index + 1] = -.0062 * u * u;
      round[index] = -x * .31;
      round[index + 2] = .005 * falloff + .003;
    }
  }
  geometry.setAttribute('feature', new Float32BufferAttribute(feature, 3));
  geometry.morphTargetsRelative = true;
  geometry.morphAttributes.position = [blink, speech, smile, brow, gaze, worried, round]
    .map(values => new Float32BufferAttribute(values, 3));
  features.castShadow = false;
  features.updateMorphTargets();
  return features.morphTargetInfluences!;
}
