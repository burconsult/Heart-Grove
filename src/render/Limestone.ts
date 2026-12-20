import { Color, Mesh, MeshStandardMaterial } from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { gardenGeometry } from './BotanicalGeometry';

type Surface = ReturnType<typeof gardenGeometry>;

/** A fractured shelf with a worn foot, a recessed bedding seam and a bevel around its crown. */
export function beddedStone(surface: Surface, x: number, z: number, rx: number, rz: number,
  height: number, yaw: number, shade: string, random: () => number, base = -0.055) {
  const edges = 11;
  const outline = Array.from({ length: edges }, (_, i) => {
    const angle = (i + (random() - 0.5) * 0.52) * Math.PI * 2 / edges;
    const radius = 0.72 + random() * 0.39;
    return { dx: rx * radius * Math.cos(angle), dz: rz * radius * Math.sin(angle), chip: random() };
  });
  const dip = 0.17 + random() * 0.11, lean = (random() - 0.45) * 0.34;
  const profiles = [[0, 0.86], [0.12, 1], [0.37, 1.02], [0.41, 0.91], [0.49, 0.96], [0.67, 0.9], [0.81, 0.91], [0.94, 0.77], [1, 0.59]];
  const mineral = new Color(shade), color = mineral.clone(), moss = new Color('#9b9f7e');
  let previous: number[] = [];
  for (const [t, radius] of profiles) {
    const ring = outline.map(({ dx, dz, chip }) => {
      const width = radius + (chip - 0.5) * Math.sin(t * 5.2 + chip * 1.8) * 0.13 - Math.max(0, t - 0.59) * chip * 0.31;
      const a = dx * width - lean * t, b = dz * width;
      const y = base + (t + (dx / rx * dip + dz / rz * 0.045 + (chip - 0.5) * 0.11) * t) * height;
      color.copy(mineral).lerp(moss, t > 0.9 ? Math.max(0, chip - 0.55) * 0.63 : 0)
        .multiplyScalar((0.69 + t * 0.36 + chip * 0.055) * (t === 0.41 ? 0.76 : 1));
      return surface.vertex(x + a * Math.cos(yaw) - b * Math.sin(yaw), y, z + b * Math.cos(yaw) + a * Math.sin(yaw), color);
    });
    if (previous.length) ring.forEach((n, i) => {
      const j = (i + 1) % edges;
      surface.tri(previous[i], n, previous[j]); surface.tri(n, ring[j], previous[j]);
    });
    previous = ring;
  }
  const top = surface.vertex(x - lean * Math.cos(yaw), base + height * 1.035, z - lean * Math.sin(yaw),
    color.copy(mineral).lerp(moss, 0.18));
  previous.forEach((n, i) => surface.tri(top, previous[(i + 1) % edges], n));
}

export function limestoneSurface(surface: Surface, name: string) {
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
  material.userData.finish = 'stone';
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 vBedrock; varying float vShelf;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n vBedrock=position; vShelf=normal.y;');
    shader.fragmentShader = 'varying vec3 vBedrock; varying float vShelf;\n' + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec3 p = vBedrock;
      float fissure = (p.y - 0.15*p.x + 0.067*p.z)*38.0 + 0.85*sin(p.z*3.8 + p.x*1.6) + 0.36*sin(p.x*9.2);
      float strata = pow(0.5 + 0.5*sin(fissure),8.) / (1.+fwidth(fissure));
      float mottling = sin(p.x*3.3+sin(p.z*2.8) + 2.1*p.y)*cos(p.z*3.8 + sin(p.x*2.1));
      float bloom = sin(p.y*12.3 + 2.4*sin(p.x*2.2) + sin(p.z*5.1));
      float grain = sin(p.x*37.+p.z*23.)*sin(p.y*54.-p.z*47.) / (1.+length(fwidth(p*46.)));
      float seam = strata*(1.-smoothstep(0.48,0.92,vShelf));
      diffuseColor.rgb *= 1.0 - 0.27*seam + 0.068*grain + 0.065*mottling + 0.031*bloom;
      float lichen = smoothstep(0.37,0.73,sin(3.8*p.x+sin(3.1*p.z))*cos(3.3*p.z-1.7*p.y)+0.16*sin(12.*p.x-p.z));
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(1.07,1.10,0.83),lichen*smoothstep(0.48,0.93,vShelf)*0.62);
    `);
  };
  const geometry = surface.finish();
  const stone = toCreasedNormals(geometry, Math.PI / 6.4);
  geometry.dispose();
  const rock = new Mesh(stone, material);
  rock.castShadow = rock.receiveShadow = true;
  rock.name = name;
  return rock;
}
