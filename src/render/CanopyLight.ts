import { CanvasTexture, RepeatWrapping } from 'three';
import { gardenRandom } from './ValleySky';

// One seamless transmission mask for the whole play session. Overlapping
// sprays build up soft masses, with a few well-defined leaves at the edges.
// The openings are in metres. They don't turn with the camera.
export function paintCanopy() {
  const size = 512, sheet = document.createElement('canvas');
  sheet.width = sheet.height = size;
  const pen = sheet.getContext('2d')!;
  const rand = gardenRandom(3705);
  pen.fillStyle = '#ffffff';
  pen.fillRect(0,0,size,size);
  for (let i=0;i<39;i++) {
    const x = rand()*size, z = rand()*size;
    const r = 36+rand()*53;
    const sway = rand()*6.28;
    const leaves = Array.from({length:34}, () => {
      const t = rand()*6.28, reach = r*(.24+.69*Math.sqrt(rand()));
      return [Math.cos(t)*reach, Math.sin(t)*reach*.8, t, 4+rand()*10];
    });
    for (const dx of [0,x<size/2?size:-size]) for (const dz of [0,z<size/2?size:-size]) {
      const u = x+dx, v = z+dz;
      if (Math.min(u,v)<-r-15 || Math.max(u,v)>size+r+15) continue;
      pen.save(); pen.translate(u,v); pen.rotate(sway);
      const wash = pen.createRadialGradient(0,0,0,0,0,r);
      wash.addColorStop(0,'#000000d0');
      wash.addColorStop(.64,'#000000a6');
      wash.addColorStop(1,'#00000000');
      pen.fillStyle=wash;
      pen.fillRect(-r,-r,r*2,r*2);
      pen.fillStyle = '#00000050';
      pen.beginPath();
      for (const [a,b,angle,w] of leaves) {
        pen.moveTo(a+Math.cos(angle)*w,b+Math.sin(angle)*w);
        pen.ellipse(a,b,w,w*.47,angle,0,Math.PI*2);
      }
      pen.fill();
      pen.restore();
    }
  }
  const texture = new CanvasTexture(sheet);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  return texture;
}

// Reconstruct the scattered light at the full-resolution surface. The
// weights strongly reject samples on the other side of a silhouette.
export const throughCanopy = `
  uniform mat3 viewToGarden;
  uniform vec3 lens;
  uniform vec4 subject;
  uniform vec2 offAxis;
  uniform vec4 sunlight;
  uniform vec4 shade;
  uniform vec3 shaftTint;
  uniform vec3 lantern;
  uniform sampler2D canopy;
  uniform sampler2D aerial;
  uniform vec2 grid;
  uniform float volumeEnabled;

  vec4 airTap(vec2 uv, float range, float w) {
    vec4 t = texture2D(aerial,uv);
    float diff = (t.a*32.-range)/(.2+.04*range);
    float confidence = 1. + diff*diff;
    return vec4(t.rgb,1.) * (w/(confidence*confidence));
  }
  vec3 airAt(vec2 uv, float range) {
    vec2 cell = uv*grid-.5;
    vec2 f = fract(cell);
    vec2 at = (floor(cell)+.5)/grid;
    vec2 unit = 1./grid;
    vec4 t = airTap(at,range,(1.-f.x)*(1.-f.y))
           + airTap(at+vec2(unit.x,0.),range,f.x*(1.-f.y))
           + airTap(at+vec2(0.,unit.y),range,(1.-f.x)*f.y)
           + airTap(at+unit,range,f.x*f.y);
    // On a hair, railing or leaf thinner than a fog texel, fade towards
    // a smooth estimate at its own distance instead of borrowing the sky.
    vec3 fallback = vec3(.0042,.0015,0.)*range;
    vec3 result = (t.rgb/max(.00001,t.a)) * vec3(1./1.24,1./1.67,1./11.);
    return mix(fallback,result,smoothstep(.001,.065,t.a));
  }
  vec3 filteredLight(vec3 c, vec3 view, float distanceToSurface, vec2 st) {
    vec3 direction = viewToGarden*view;
    vec3 surface = lens + direction*distanceToSurface;
    vec2 drift = vec2(.0024,.0015)*sunlight.w;
    vec2 floorUV = (surface.xz - surface.y*sunlight.xy)*sunlight.z + drift;
    vec2 sway = .0042*sin(27.*floorUV.yx + sunlight.w*.57);
    float cover = texture2D(canopy,floorUV+sway,shade.y).r;
    float opening = smoothstep(.09,.86,cover);
    float lit = dot(c, vec3(.22,.68,.10));
    float strength = shade.x * (1.-smoothstep(.63,1.61,lit))
                   * (1.-smoothstep(22.,53.,distanceToSurface)) * smoothstep(.25,2.,distanceToSurface);
    vec3 dapples = mix(vec3(.32,.44,.657),vec3(1.29,1.165,1.033), opening);
    // Reserve some bounce light for the face, hands and cape. Work in
    // metres at the subject so foreground leaves keep their own exposure.
    vec3 offset = (surface - subject.xyz)*vec3(1.,.52,1.);
    float facing = (1.-smoothstep(.31,.95,length(offset))) * smoothstep(.0,.5,subject.w);
    float fill = facing * (1.-smoothstep(.04,.229,lit));
    c *= mix(vec3(1.),dapples,strength*(1.-.78*facing));
    c *= vec3(1.) + vec3(.725,.54,.36)*fill;
    if (volumeEnabled < .5) return c;
    float range = min(32.,length(direction)*distanceToSurface);
    vec3 integral = airAt(st,range);
    float towards = dot(normalize(direction),normalize(vec3(sunlight.x,1.,sunlight.y)));
    float phase = .36+.34*pow(1.26-1.02*clamp(towards,-1.,1.),-1.5);
    float cloud = smoothstep(.127,.339,integral.x)*sqrt(max(.0,shade.w));
    vec3 mist = mix(air*.40,.73*air+vec3(.139,.19,.245),cloud);
    vec3 scattering = mist*integral.x + shaftTint*(integral.y*phase*shade.z*(1.-.77*cloud))
                    + lantern*integral.z;
    return c*(1.-integral.x) + scattering;
  }
`;
