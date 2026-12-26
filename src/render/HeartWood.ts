import { carvedRelief } from './CarvedRelief';
import { BufferGeometry, CatmullRomCurve3, Color, Float32BufferAttribute, MathUtils, MeshLambertMaterial, Vector3 } from 'three';
import { gardenRandom } from './ValleySky';

const tau = Math.PI * 2;
type LimbNode = [x: number, y: number, z: number, radius: number];
const node = (p: Vector3, radius: number): LimbNode => [p.x, p.y, p.z, radius];

/**
 * A single fluted bole and its lateral branches. Carry the frame forward along
 * each bend so the bark follows the grain instead of turning across a joint.
 * The flower beds and the last festival flush use these exact twig tips.
 */
export function growHeartWood() {
  const random = gardenRandom(751);
  const positions: number[] = [], colors: number[] = [], faces: number[] = [], grain: number[] = [];
  const shade = new Color(), tangent = new Vector3(), side = new Vector3(), across = new Vector3();
  const shadow = new Color('#765356'), honey = new Color('#d7ab79');
  const center = new Vector3(), offset = new Vector3();
  const crown: Vector3[] = [];

  function branch(nodes: LimbNode[], sides: number, steps: number, twist = .28) {
    const curve = new CatmullRomCurve3(nodes.map(n => new Vector3(n[0], n[1], n[2])));
    const rings = (nodes.length - 1) * steps;
    const first = positions.length / 3;
    const phase = random() * tau;
    const prev = new Vector3();
    let length = phase;
    for (let r = 0; r <= rings; r++) {
      const t = r / rings;
      curve.getPoint(t, center);
      if (r) length += center.distanceTo(prev);
      prev.copy(center);
      curve.getTangent(t, tangent);
      if (r === 0) side.set(Math.abs(tangent.x) < .8 ? 1 : 0, 0, Math.abs(tangent.x) < .8 ? 0 : 1);
      side.addScaledVector(tangent, -side.dot(tangent)).normalize();
      across.crossVectors(tangent, side);
      const k = Math.min(nodes.length - 2, Math.floor(r / steps));
      const f = r / steps - k;
      const radius = nodes[k][3] * (1 - f) + nodes[k + 1][3] * f;
      for (let j = 0; j < sides; j++) {
        const angle = tau * j / sides;
        const a = angle + twist * (t + .22 * Math.sin(4.6*t + phase));
        const flute = Math.sin(5 * angle + phase + .62 * Math.sin(t * 8 + phase)) + .55 * Math.cos(9 * angle - 2 * t);
        const breadth = radius * (1 + .077 * flute);
        offset.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(across, Math.sin(a));
        positions.push(center.x + offset.x * breadth, center.y + offset.y * breadth, center.z + offset.z * breadth);
        const ridge = .48 + .21 * flute + .13 * Math.sin(length * 4.5 + angle * 3);
        shade.lerpColors(shadow, honey, ridge);
        shade.multiplyScalar((.67 + .33 * Math.min(1, center.y * 2)) * (.85 + .29 * Math.max(0, offset.y)));
        colors.push(shade.r, shade.g, shade.b);
        grain.push(Math.cos(angle), Math.sin(angle), length, radius);
        if (r > 0) {
          const b = first + r * sides + j, bn = first + r * sides + (j + 1) % sides;
          faces.push(b - sides, bn - sides, b, bn - sides, bn, b);
        }
      }
    }
    return curve;
  }

  // Wrap a few sprigs over the raised roots. Surface vertices are sampled
  // from the finished wood, so each little leaf stays seated in a furrow.
  const ivy = gardenRandom(9344);
  const verdigris = new Color('#326857'), lime = new Color('#b7c75b');
  function leafAt(index: number, spine: Vector3, axis: Vector3, length: number, turn: number) {
    const at = new Vector3().fromArray(positions,index*3);
    const n = at.clone().sub(spine).normalize();
    const u = axis.clone().applyAxisAngle(n,turn);
    const v = new Vector3().crossVectors(n,u);
    const point = (x: number, y: number, h: number, light: number) => {
      const p = at.clone().addScaledVector(u,x*length).addScaledVector(v,y*length).addScaledVector(n,h*length);
      positions.push(p.x,p.y,p.z);
      shade.lerpColors(verdigris,lime,light);
      colors.push(shade.r,shade.g,shade.b);
      grain.push(1,0,0,-1);
      return positions.length/3-1;
    };
    const mid = point(.45,0,.23,.88);
    const edge = [point(0,0,-.055,.06), point(.06,-.48,.09,.13), point(.38,-.39,.14,.28),
      point(.57,-.53,.19,.35), point(.67,-.23,.16,.21), point(1,0,.29,.73),
      point(.58,.22,.13,.22), point(.48,.52,.18,.4), point(.29,.33,.1,.13), point(.025,.39,.18,.32)];
    for (let i = 0; i < edge.length; i++) faces.push(mid,edge[i],edge[(i+1)%edge.length]);
  }

  // Raised root shoulders branch into toes that disappear below the turf.
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + random() * .35;
    const x = Math.cos(a), z = Math.sin(a);
    const reach = 1.84 + random() * .44;
    const turn = random() * .52 - .23;
    const radial = (span: number, y: number, bend: number, width: number): LimbNode =>
      [x * span - z * bend, y, z * span + x * bend, width];
    const first = positions.length/3;
    const root = branch([
      radial(reach, -.14, .03, .039), radial(1.54, .076, turn, .135),
      radial(1.07, .23, -.07, .26), radial(.67, .54, -.21, .324),
      [.27 * x + .21 * z, 1.28 + random() * .35, .16 + .27 * z, .215],
    ], 10, 3, -.68);
    if (i%3 !== 2) {
      const lift = new Vector3(x,1.1,z);
      for (let row = 3; row <= 10; row++) {
        const r = row/12, base = root.getPoint(r);
        let best = -Infinity, nearest = 0;
        for (let j = 0; j < 10; j++) {
          const k = first + row*10 + j;
          const d = offset.fromArray(positions,3*k).sub(base).dot(lift);
          if (d > best) {best = d; nearest = j;}
        }
        const dir = root.getTangent(r);
        for (const sign of [-1,1]) {
          const slot = (nearest + (ivy()>.57 ? sign : 0) + 10)%10;
          leafAt(first+row*10+slot, base, dir, .116+.107*ivy(), sign*(.38+.61*ivy()));
        }
      }
    }
    const fork = root.getPoint(.37);
    branch([node(fork, .105), radial(1.52, .07, -.34, .062), radial(reach - .12, -.088, -.44, .018)], 6, 2);
  }
  const trunkStart = positions.length/3;
  const trunk = branch([[0, -.21, 0, .97], [-.13, .48, -.04, .83],
    [-.04, 1.27, .15, .65], [.29, 2.21, .46, .57], [.77, 3.07, .76, .478],
    [.69, 4.04, .89, .369], [.32, 4.91, .96, .286], [.21, 5.96, 1.17, .149],
    [-.32, 6.88, 1.36, .032]], 32, 5, 2.38);

  const trunkEnd = positions.length/3, junctions: number[] = [];

  // The asymmetric tiers leave windows between the long lower boughs and
  // the lighter crown. Avoid symmetry from either side of the first path.
  // Each row specifies start along the trunk, bearing, reach, height, elbow.
  const limbs = [
    [.30, -2.78, 5.02, 4.09, .58], [.34, -.37, 4.43, 4.54, -.48],
    [.39, 2.08, 3.88, 4.76, .6], [.44, -1.54, 3.66, 5.32, -.31],
    [.49, .72, 3.75, 5.48, -.6], [.53, 2.85, 4.32, 5.61, .54],
    [.62, -2.38, 3.85, 6.18, -.36], [.63, .04, 3.21, 6.24, .42],
    [.69, 1.68, 2.64, 6.5, .61], [.75, -1.13, 2.6, 6.97, .47],
    [.79, 2.96, 2.54, 6.91, -.45], [.86, .46, 1.81, 7.29, -.32],
  ];
  crown.push(trunk.getPoint(1));
  for (const [start, a, span, height, bend] of limbs) {
    const base = trunk.getPoint(start), dx = Math.cos(a), dz = Math.sin(a);
    const upper = height - base.y, radius = .39 - .32 * start;
    const at = (t: number, rise: number, turn: number, thickness: number): LimbNode =>
      [base.x + dx * span * t - dz * turn, base.y + upper * rise, base.z + dz * span * t + dx * turn, thickness * radius];
    const first = positions.length/3;
    const limb = branch([
      node(base, radius), at(.17, .48, bend * .62, .88), at(.39, .72, bend, .69),
      at(.64, .73 + .089 * Math.sin(a * 4), bend * .36, .48),
      at(.85, .82, -.098, .28), at(1, 1, .075, .055),
    ], 11, 3, .57);
    crown.push(limb.getPoint(1));
    // Only the first span of each major limb meets the trunk.
    for (let i = first; i < first + 4*11; i++) junctions.push(i);

    const count = Math.round(2.8 + span * .67);
    for (let j = 0; j < count; j++) {
      const s = .29 + (j + .51 * random()) * .66 / count;
      const origin = limb.getPoint(s);
      const turn = (j % 2 ? -1 : 1);
      const bearing = a + turn * (.63 + random() * .76);
      const length = .73 + random() * .91, rise = .42 + random() * .84;
      const width = .031 + .061 * (1 - s);
      const point = (t: number, lift: number, curl: number) => new Vector3(
        origin.x + Math.cos(bearing) * length * t - Math.sin(bearing) * curl,
        origin.y + rise * lift,
        origin.z + Math.sin(bearing) * length * t + Math.cos(bearing) * curl,
      );
      const lip = point(1, 1, .18 * turn);
      const fork = branch([node(origin, width), node(point(.33, .34, -.09 * turn), width * .72),
        node(point(.77, .53, .11 * turn), width * .38), node(lip, .008)], 6, 2);
      crown.push(lip);
      for (let k = 0; k < 2; k++) {
        const start = fork.getPoint(.27 + .32 * k + .15 * random());
        const heading = bearing + (k ? 1 : -1) * (.67 + random());
        const reach = .5 + .54 * random(), lift = .25 + .58 * random();
        const tip = new Vector3(start.x + reach * Math.cos(heading), start.y + lift, start.z + reach * Math.sin(heading));
        const joint = start.clone().lerp(tip, .6);
        joint.x += .088 * Math.cos(heading + 1.54);
        joint.z += .088 * Math.sin(heading + 1.54);
        joint.y -= .14;
        branch([node(start, k ? .022 : .028), node(joint, .014), node(tip, .004)], 4, 2);
        crown.push(tip);

        // A short spur under each flowering tip breaks the comb-like outline
        // of bare forks. It follows the bend, instead of always pointing up.
        const spur = joint.clone().lerp(tip, .4);
        spur.x += turn * .21 * Math.cos(heading + 1.37);
        spur.z += turn * .21 * Math.sin(heading + 1.37);
        spur.y += .14 - random() * .22;
        branch([node(joint, .012), node(spur, .002)], 3, 1);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setAttribute('barkGrain', new Float32BufferAttribute(grain, 4));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();

  // Blend across the fork once at planting time. The colour and normal at
  // the join follow the trunk, avoiding a sharp line under grazing light.
  const { normal, color } = geometry.attributes;
  const here = new Vector3(), there = new Vector3();
  for (const i of junctions) {
    here.fromArray(positions, i*3);
    const falloff = Math.min(.34, 1.44 * grain[4*i+3]);
    let best = falloff * falloff, neighbour = -1;
    for (let j = trunkStart; j < trunkEnd; j++) {
      const d = here.distanceToSquared(there.fromArray(positions, j*3));
      if (d < best) { best = d; neighbour = j; }
    }
    if (neighbour < 0) continue;
    // Opposing faces on the inside of a fork must keep their own light.
    const facing = here.fromBufferAttribute(normal, i).dot(there.fromBufferAttribute(normal, neighbour));
    const weight = MathUtils.smoothstep(facing, -.08, .32) * (1 - MathUtils.smoothstep(Math.sqrt(best), .085, falloff));
    for (const attribute of [normal, color]) {
      here.fromBufferAttribute(attribute, i).lerp(there.fromBufferAttribute(attribute, neighbour), weight);
      if (attribute === normal) here.normalize();
      attribute.setXYZ(i, here.x, here.y, here.z);
    }
  }
  return { geometry, crown };
}

// The knot is part of the bark, so its concentric contours share depth,
// shadows, fog and the sightline fade with the rest of the tree.
export function heartwoodMaterial(healing: {value: number}) {
  const material = new MeshLambertMaterial({ vertexColors: true });
  material.userData.finish = 'bark';
  material.onBeforeCompile = shader => {
    shader.uniforms.mending = healing;
    shader.vertexShader = 'attribute vec4 barkGrain; varying vec4 vFibres; varying vec3 vWood;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvFibres = barkGrain; vWood = position;');
    shader.fragmentShader = carvedRelief + '#define HG_HEARTWOOD\nvarying vec4 vFibres; varying vec3 vWood; uniform float mending;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', `
        #include <color_fragment>
        float angle = atan(vFibres.y, vFibres.x), along = vFibres.z;
        float sway = 1.7 * sin(angle*3. + along*3.2) + .58*sin(angle*7. - along*5.9);
        float fold = 15.*angle + sway;
        float streak = .5+.5*sin(fold);
        float scale = smoothstep(.022,.17,vFibres.w);
        float wood = step(0.,vFibres.w);
        // Differentiate the circular coordinates, not the wrapped angle.
        // The latter would break a sap line at the -pi / pi boundary.
        float footprint = 15.*length(fwidth(vFibres.xy))+fwidth(sway);
        float detail = scale * (1.-smoothstep(.44,1.64,footprint));
        float fine = .5+.5*sin(fold*3. + sin(along*9.));
        float hollow = smoothstep(.65,1.,streak) * (.65+.35*sin(along*4.+angle*8.));
        vec2 p = vec2(vWood.x-.071-.24*(vWood.y-1.59), (vWood.y-1.59)*.76);
        p.y -= .083*smoothstep(.0,.139,abs(p.x));
        p.x *= 1.-clamp(2.1*p.y,-.43,.18);
        float knot = length(p) + .008 * sin(29.*p.x+17.*p.y);
        float bole = smoothstep(.45,.66,vWood.z)*wood;
        float ring = sin(88.*knot + sin(angle*6.)*.53);
        float surround = bole*(1.-smoothstep(.176,.37,knot));
        float heart = bole*(1.-smoothstep(.119,.145,knot));
        float lip = bole*(1.-smoothstep(.008,.032,abs(knot-.156)));
        float surface = mix((.18*fine-.51*hollow)*detail, ring*.23, surround);
        diffuseColor.rgb *= .97 + surface + scale*(.095-.23*streak);
        float moss = 1.-smoothstep(.06,.46,vWood.y + streak*.17 + .08*sin(9.*vWood.z+7.*vWood.x));
        float shoulder = smoothstep(.37,.72,vWood.y)*(1.-smoothstep(1.04,1.53,vWood.y))*wood;
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.285,.144,.099),shoulder*.72);
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.099,.154,.058),moss*.69*wood);
        diffuseColor.rgb += surround*vec3(.104,.044,.018);
        diffuseColor.rgb *= 1.-.78*lip;
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.109,.041,.025),heart);
      `).replace('#include <normal_fragment_begin>', `
        #include <normal_fragment_begin>
        // Ease the normal across the joint where a root meets the bole.
        vec3 collar = vec3(vWood.x+.103-.14*(vWood.y-.72),.19,vWood.z-.04-.21*(vWood.y-.72));
        normal = normalize(mix(normal,normalize(mat3(viewMatrix)*collar),shoulder*.89));
        // Furrows follow each curved limb. Cut the heart below its raised
        // rings and taper relief at joints and on distant twigs.
        float depth = mix(.0017*fine-.0067*hollow, .0021*ring-.005*lip-.011*heart, surround);
        float strength = detail*(1.-.91*shoulder);
        normal = hgCarve(normal,-vViewPosition,depth,strength);
        vec3 carvedNormal = normal;
      `).replace('#include <lights_fragment_begin>', `
        // Keep fine relief near the roots. In the canopy the festival
        // lantern grazes the limbs, magnifying tiny normal perturbations.
        normal = normalize(mix(normal,carvedNormal,.54+.35*smoothstep(1.54,2.65,vWood.y)));
        #include <lights_fragment_begin>
      `).replace('#include <opaque_fragment>', `
        float glare = max(0., outgoingLight.r - .72);
        outgoingLight *= (.72 + glare/(1.+.34*glare))/(.72 + glare);
        // Amber settles in the fissures closest to the heart, reaching
        // farther along each limb with every garden the player restores.
        float life = mending * (1.-smoothstep(6.2*mending,1.3+6.2*mending,vWood.y));
        float aa = min(.84,footprint);
        float seam = smoothstep(.975-.12*aa,1.,streak)*smoothstep(.39,.98,sin(angle*4.+along*3.4));
        float sap = life * scale * (.016+.96*seam*detail*(1.-surround)/(1.+2.12*aa));
        float rays = .48+.52*sin(along*34. + 5.*angle);
        float amber = heart * (.128+.67*mending)*(1.46-3.9*knot+.16*rays);
        float core = 1.-smoothstep(.002,.135,knot);
        float warmth = surround*smoothstep(.87,1.,ring)*(.034+.18*mending);
        float opened = smoothstep(.0,.19,4.*(mending-.75)-.057*max(0.,vWood.y));
        float pulse = 4.*opened*(1.-opened);
        outgoingLight += vec3(1.,.42,.093)*pulse*(.071+1.86*sap+1.14*heart);
        outgoingLight += (.17-.17*wood)*diffuseColor.rgb;
        outgoingLight += vec3(1.,.38,.076)*(sap+warmth);
        outgoingLight += amber*mix(vec3(1.,.175,.041),vec3(1.82,1.08,.33),core);
        #include <opaque_fragment>
      `);
  };
  return material;
}
