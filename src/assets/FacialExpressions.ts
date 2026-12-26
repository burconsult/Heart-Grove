import { BufferAttribute, Color, Float32BufferAttribute, MathUtils, MeshStandardMaterial, type Mesh } from 'three';
import { faceDepth, type Eyelid, type FaceShape, type FaceVertex } from './GuideFaces';
import { characterPaint } from './CharacterPaint';
import { setSculptDetail } from '../render/SculptDetail';

export interface FaceParts {
  rig: FaceVertex[];
  distant?: number[];
  shape: FaceShape;
  elder: boolean;
  brows: number[][];
  eyes: Eyelid[];
  eyeSize: number;
  iris: string;
  brow: string;
  freckles: boolean;
  lip: number;
  seam: number;
}

/** The two highlights belong to the cornea, so they move less than the pupil.
 * A single surface per eye keeps even the furthest glance inside the lashes. */
export function expressionMaterial(iris: string, vitality = { value: 1 }) {
  const paint = characterPaint('eyes',vitality,0,false);
  const complexion = paint.onBeforeCompile;
  paint.onBeforeCompile = (shader,renderer) => {
    complexion.call(paint,shader,renderer);
    shader.uniforms.irisTint = { value: new Color(iris) };
    shader.uniforms.browTint = { value:paint.userData.browTint };
    shader.uniforms.vitality = vitality;
    shader.uniforms.irisRadius = { value:paint.userData.irisRadius ?? .023 };
    const face = `
      varying vec4 vFeature;
      varying vec4 vLook;
      varying vec4 vMood;
      varying vec2 vIris;
    `;
    shader.vertexShader = face + `
      attribute vec4 feature;
      uniform float irisRadius;
    ` + shader.vertexShader.replace('#include <morphtarget_vertex>', `
      #include <morphtarget_vertex>
      vFeature = feature;
      vLook = vec4(morphTargetInfluences[4],morphTargetInfluences[1],morphTargetInfluences[2],morphTargetInfluences[5]);
      vMood = vec4(morphTargetInfluences[0],morphTargetInfluences[7],morphTargetInfluences[9],morphTargetInfluences[6]);
      bool cornea = abs(feature.z-1.) < .5;
      if (cornea || (feature.z > 2.5 && feature.z < 6.5)) {
        // A smiling lower lid rises further than the upper one descends.
        // Attenuate contraction as the two rims meet, including during a wink.
        float upper = (feature.z == 3. || feature.z == 5.) ? 1. : -1.;
        float height = cornea ? feature.y : upper;
        float narrow = max(-.13,.48*vMood.z + .13*vLook.z - .15*morphTargetInfluences[3] + .085*vLook.w);
        float arch = (1.-feature.x*feature.x) * feature.w;
        transformed.y -= height * arch * .0143 * narrow * (1.-vMood.x);
        transformed.z += arch * .007 * vMood.x * (1.-vMood.x);
      }
      vIris = vec2(transformed.x-sign(position.x)*.0638,transformed.y-.0017)/irisRadius;
    `);
    shader.fragmentShader = face + `
      uniform vec3 irisTint, browTint;
      uniform float vitality;
    ` + shader.fragmentShader.replace('#include <opaque_fragment>', `
      float u = vFeature.x, v = vFeature.y, layer = vFeature.z;
      if (abs(layer-1.) < .5) {
        // The iris keeps its own size as the lids close over the cornea.
        // The top edge casts a soft shadow. Light pools in the lower bowl.
        vec2 p = vIris - vec2(.50*vLook.x,.39*vMood.y-.098*vLook.w+.042*vLook.z);
        float radius = length(p);
        float soft = clamp(fwidth(radius)*.57,.021,.31);
        float light = 1.-smoothstep(-.77,.61,p.y);
        float angle = atan(p.y,p.x+1.e-7);
        float detail = 1.-smoothstep(.06,.23,soft);
        float fibers = sin(angle*29.+sin(angle*9.)*1.17+radius*1.6);
        float pupil = .557 + .057*vLook.w - .036*vLook.z + .038*(1.-vitality);
        float ring = 1.-smoothstep(.012,.12+soft,abs(radius-.67));
        vec3 glass = irisTint*(.23+.96*light) + vec3(.039,.018,.006)*light;
        glass += sqrt(max(vec3(0.),irisTint))*vec3(.18,.16,.115)*light*ring;
        glass *= 1. + .24*detail*fibers;
        glass = mix(vec3(.012,.007,.019),glass,smoothstep(pupil-soft,pupil+soft,radius));
        glass = mix(glass,vec3(.017,.011,.026),smoothstep(.78-soft,.96+soft,radius));
        glass += vec3(.031,.051,.092)*smoothstep(.10,.66,p.y);
        glass *= 1.-.46*smoothstep(.16,.91,v);
        // The corneal reflection travels more slowly than the pupil.
        // Keep a soft sky catchlight under the brim and let direct light
        // pull the highlight across the glass as the speaker turns.
        vec2 h = p + vec2(.11*vLook.x,.09*vMood.y);
        float visibleSun = saturate(sunWeight)*smoothstep(-.14,.49,sunCos);
        vec2 glintUV = h - mix(vec2(-.275,.242),sunHalf.xy*.54,.56*visibleSun);
        float windowLight = length(glintUV*vec2(1.,.91));
        float gleam = min(soft,.18);
        vec3 reflection = vec3(1.36,1.32,1.31)+.93*skyReturn+1.34*visibleSun*sunFlux;
        glass += reflection*(1.-smoothstep(.099-gleam,.158+gleam,windowLight));
        glass += vec3(.46,.34,.22)*(.85+skyReturn+.81*sunFlux)
          *(1.-smoothstep(.041-gleam,.078+gleam,length(h-vec2(.37,-.27))));
        glass += (vec3(.084,.123,.186)+.27*skyReturn)*(1.-smoothstep(.0,.075+soft,abs(h.y-.41+.39*h.x*h.x)))
          *(1.-smoothstep(.16,.71,abs(h.x)));
        glass *= mix(vec3(.69,.82,.96),vec3(1.),vitality);
        // high_iris
        vec3 white = (outgoingLight*.243+vec3(.458,.443,.419))
          * (1.-.61*smoothstep(-.13,.87,v)) * (1.-.36*smoothstep(.57,.99,abs(u)));
        white *= 1.-.13*smoothstep(.64,.99,-v);
        white = mix(white,vec3(.52,.232,.154),.55*(1.-smoothstep(-.99,-.77,u)));
        outgoingLight = mix(glass,white,smoothstep(.97-soft,.97+soft,radius));
      } else if (abs(layer-2.) < .5) {
        float opening = saturate(vLook.y + .26*vLook.z + .16*vMood.w);
        float smile = smoothstep(.11,.58,opening);
        float aa = clamp(fwidth(v),.02,.32);
        float toothArc = .26+.10*vLook.z-.13*u*u;
        float teeth = smile * (1.-smoothstep(toothArc-aa,toothArc+aa,v))
          * (1.-smoothstep(.40,.79,abs(u))) * (1.-.92*vMood.w);
        float tongue = smoothstep(.48,.95,v-.19*u*u)*(1.-smoothstep(.27,.79,abs(u)));
        vec3 wet = mix(vec3(.091,.021,.019),vec3(.026,.006,.012),opening);
        vec3 mouth = mix(wet,vec3(.39,.076,.082),tongue*opening);
        outgoingLight = mix(mouth,vec3(.91,.76,.65)*(.66+.33*(1.-abs(u))),teeth);
      } else if (layer < -.5) {
        float middle = 1.-smoothstep(.18,.87,abs(u));
        float lower = step(1.5,-layer);
        float gloss = 1.-smoothstep(.061,.26,abs(v-.43));
        outgoingLight = mix(outgoingLight*.73 + diffuseColor.rgb*.68,vec3(.12,.032,.029),.21*(1.-lower));
        outgoingLight *= (.73+.27*middle)*(.78+.22*smoothstep(.02,.37,v));
        outgoingLight += vec3(.137,.057,.042)*middle*gloss*lower;
      } else if (layer > 6.5) {
        // The lip rolls feather into the same material as the cheeks.
        outgoingLight *= 1.-.14*(1.-v)*(1.-abs(u));
      } else if (layer > 2.5) {
        if (layer < 3.5) {
          float crease = 1.-smoothstep(.012,.115,abs(v-.47-.16*vMood.x));
          outgoingLight *= 1.-.15*crease*(1.-u*u)-.075*(1.-v);
          outgoingLight += vec3(.051,.019,.013)*(1.-v)*(1.-u*u);
        } else if (layer < 4.5) {
          outgoingLight *= 1.-.075*(1.-v);
          outgoingLight += vec3(.071,.032,.015)*(1.-smoothstep(.12,.38,v))*(1.-u*u);
        } else if (layer < 5.5) {
          outgoingLight = vec3(.046,.019,.019)*(.55+.6*v);
          outgoingLight += vec3(.12,.047,.025)*((1.-vFeature.w)*.87+.21*abs(u));
        } else {
          // A narrow meniscus reflects the open sky below the eye.
          // Fade its crest on a blink and before the edge gets subpixel.
          float wetline = (1.-smoothstep(.034,.31,abs(v-.27))) * (1.-u*u)
            * (1.-vMood.x) * (1.-smoothstep(.38,1.28,fwidth(v)));
          outgoingLight = outgoingLight*.95 + vec3(.155,.087,.062)*(1.-v)*(1.-u*u);
          outgoingLight += wetline*(vec3(.082,.068,.062)+.26*skyReturn+.28*sunFlux*key);
        }
      } else {
        // Individual swept hairs across the arch, dissolving into a
        // softer edge where the roots and tips meet the skin.
        float strand = 201.*u - (.69+8.1*u)*(v-.14*v*v) + 1.14*sin(67.*u);
        float detail = 1.-smoothstep(1.8,4.,fwidth(strand));
        float wisps = (.54*sin(strand)+.46*cos(1.57*strand+.8))*detail;
        float edgeAA = clamp(.5*fwidth(v),.062,.34);
        float barbs = 1.-smoothstep(.44-edgeAA,1.03+edgeAA,abs(v)+.086*wisps);
        barbs *= (.41+.59*smoothstep(.0,.21,u))*(1.-.61*smoothstep(.79,1.,u));
        float depth = .88-.42*smoothstep(.045,.38,browTint.r);
        vec3 dye = browTint*(depth+.089*v+.139*wisps) + vec3(.009,.005,.003);
        dye *= .85+.23*sqrt(max(vec3(.0),outgoingLight));
        outgoingLight = mix(outgoingLight,dye,barbs);
      }
      #include <opaque_fragment>
    `);
  };
  return paint;
}

/** A rig shared by portraits, performance and speech. Channels 0–6 are the
 * original blink, jaw, smile, brows, sideways look, concern and round vowel.
 * The last three add vertical focus, an unequal smile and cheek compression. */
export function addFacialExpressions(features: Mesh, parts: FaceParts, skin?: Mesh['material']): number[] {
  const geometry = features.geometry;
  const count = geometry.getAttribute('position').count;
  const feature = new Float32Array(count*4);
  const deltas = Array.from({length:10},()=>new Float32Array(count*3));
  const [blink, speech, smile, brow, gaze, worried, round, pitch, tilt, squint] = deltas;
  for (let i=0; i<count; i++) {
    const {point:[x,y,z],u,v,layer,shut,flex} = parts.rig[i];
    const index = i*3, side = Math.sign(x);
    feature.set([u,v,layer,flex],i*4);
    if (shut) {
      const arch = Math.max(0,1-u*u)*flex;
      blink.set([shut[0]-x,shut[1]-y,shut[2]-z],index);
      // The same displacements apply to the closing shell and its ink.
      // Keep the narrow seam sealed, even with a tilted, squinting smile.
      smile[index+1] = .0037*arch+.0018*u*flex;
      brow[index+1] = .0014*arch;
      gaze[index+1] = -.0011*u*side*flex;
      pitch[index+1] = .0035*arch;
      worried[index+1] = -.0036*u*flex;
      tilt[index+1] = side*(.0015*arch+.0017*u*flex);
      squint[index+1] = .0042*arch;
    } else if (layer === 0) {
      // Brows track the curved forehead, including a raised inner corner.
      const lift = (dst: Float32Array,dy: number) => {
        dst[index+1]=dy;
        dst[index+2]=faceDepth(parts.shape,x,.204+y+dy)-faceDepth(parts.shape,x,.204+y);
      };
      lift(brow,(.011+.0018*side)*(1-.2*u));
      lift(worried,.018*(1-MathUtils.smoothstep(u,0,.88))-.004);
      lift(smile,.0017*side+.0024*u);
      lift(tilt, .0064*side*(1-.44*u));
      lift(squint,-.0028);
      lift(pitch,.0033);
    } else {
      const edge = u*u;
      const arch = Math.max(0,1-edge)**.76;
      const lower = layer === 2 ? v : layer === -2 || layer === 8 ? 1 : 0;
      const corner = .85 + .15*side;
      speech[index+1] = (.0048 - lower*.022)*arch;
      speech[index+2] = (.0018-.0014*lower)*arch;
      smile[index] = x*.147;
      smile[index+1] = .0113*edge*corner - .005*lower*arch;
      smile[index+2] = -.0012*edge + .001*arch;
      worried[index+1] = -.0082*edge+.0007*arch;
      worried[index] = -.0027*u;
      round[index] = (-.315-.125*edge)*x;
      round[index+1] = -.0045*edge + .0017*arch - .003*lower*arch;
      round[index+2] = .002*arch+.005;
      tilt[index+1] = .0051*u;
      tilt[index] = .0026*edge;
      if (layer>6) {
        for (const delta of [speech,smile,worried,round,tilt]) {
          delta[index] *= flex;
          delta[index+1] *= flex;
          delta[index+2] *= flex;
        }
      }
    }
  }
  geometry.setAttribute('feature',new Float32BufferAttribute(feature,4));
  if (parts.distant) setSculptDetail(geometry,parts.distant);
  geometry.morphTargetsRelative = true;
  // Both lids close on exactly the same seam. Keep the blink at full
  // precision and store the other small offsets to the nearest 0.03 mm.
  geometry.morphAttributes.position = deltas.map(points=>points === blink
    ? new BufferAttribute(points,3)
    : new BufferAttribute(Int16Array.from(points,p=>Math.round(p*32767)),3,true));
  geometry.computeBoundingSphere();
  features.castShadow = false;
  features.updateMorphTargets();
  const paint = features.material as MeshStandardMaterial;
  paint.userData.browTint = new Color(parts.brow);
  paint.userData.irisRadius = .0225*Math.sqrt(parts.eyeSize);
  paint.userData.pose = features.morphTargetInfluences;
  if (skin && !Array.isArray(skin)) {
    skin.userData.pose = features.morphTargetInfluences;
    skin.userData.elder = parts.elder;
    skin.userData.noseHeight = parts.shape.noseHeight ?? 0;
    skin.userData.noseWidth = parts.shape.nose;
  }
  return features.morphTargetInfluences!;
}
