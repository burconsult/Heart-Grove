import { carvedRelief } from './CarvedRelief';
import { CanvasTexture, MeshStandardMaterial, RepeatWrapping } from 'three';
import { gardenRandom } from './ValleySky';

/** A repeating mineral sample: granular cleavage, lichen islands and narrow veins.
 * The sample is projected across all three axes, including the sides of a split slab. */
export function weatheredStoneMaterial() {
  const random = gardenRandom(70123);
  const lattice = Array.from({ length: 64 * 64 }, () => random());
  function noise(u: number, v: number, n: number) {
    const x = u * n,
      y = v * n,
      ix = Math.floor(x),
      iy = Math.floor(y),
      fx = x - ix,
      fy = y - iy;
    const a = fx * fx * (3 - 2 * fx),
      b = fy * fy * (3 - 2 * fy);
    function at(dx: number, dy: number) {
      return lattice[((((iy + dy) % n) + n) % n) * 64 + ((((ix + dx) % n) + n) % n)];
    }
    return (at(0, 0) * (1 - a) + at(1, 0) * a) * (1 - b) + (at(0, 1) * (1 - a) + at(1, 1) * a) * b;
  }
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const brush = canvas.getContext('2d')!,
    pixels = brush.createImageData(256, 256);
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 256; x++) {
      const u = x / 256,
        v = y / 256,
        broad = noise(u, v, 6),
        chips = noise(u, v, 32),
        small = random();
      const grain =
        0.5 +
        (broad - 0.5) * 0.42 +
        (noise(u, v, 14) - 0.5) * 0.2 +
        (chips - 0.5) * 0.23 +
        (small - 0.5) * 0.17;
      const vein = Math.abs(
        Math.sin(Math.PI * (u * 2 + v * 4 + 0.54 * noise(u, v, 5) + 0.19 * noise(u, v, 13))),
      );
      const i = (y * 256 + x) * 4;
      pixels.data[i] = Math.max(0, Math.min(255, grain * 255));
      pixels.data[i + 1] = Math.max(
        0,
        Math.min(255, (noise(u, v, 4) * 0.72 + chips * 0.18 + small * 0.1) * 255),
      );
      pixels.data[i + 2] = (1 - Math.min(1, vein * 13)) * 255;
      pixels.data[i + 3] = 255;
    }
  brush.putImageData(pixels, 0, 0);
  const grain = new CanvasTexture(canvas);
  grain.wrapS = grain.wrapT = RepeatWrapping;
  grain.anisotropy = 4;
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  material.addEventListener('dispose', () => grain.dispose());
  material.userData.finish = 'stone';
  material.onBeforeCompile = (s) => {
    s.uniforms.minerals = { value: grain };
    s.vertexShader =
      'varying vec3 vStone, vStoneNormal;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      vStone=transformed; vStoneNormal=normal;`,
      );
    s.fragmentShader =
      carvedRelief + 'varying vec3 vStone, vStoneNormal; uniform sampler2D minerals;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec3 w=pow(abs(normalize(vStoneNormal)),vec3(3.0)); w/=max(dot(w,vec3(1.0)),.001);
      vec3 stone=texture2D(minerals,vStone.zy*1.17).rgb*w.x+texture2D(minerals,vStone.xz*1.17).rgb*w.y+texture2D(minerals,vStone.xy*1.17).rgb*w.z;
      float plane=vStone.y*19.0+vStone.x*3.1-vStone.z*2.4+stone.r*.79;
      float flake=smoothstep(.78,.96,cos(plane))*smoothstep(.28,.6,stone.g);
      diffuseColor.rgb *= .61+.71*stone.r+flake*.24+stone.b*.17;
      float lichen=smoothstep(.58,.77,stone.g)*smoothstep(.18,.83,vStoneNormal.y);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.31,.34,.18)*(0.7+stone.r*.55),lichen*.64);
    `,
      ).replace('#include <roughnessmap_fragment>', `
        #include <roughnessmap_fragment>
        // The calcite and exposed cleavage polish first. Keep the lichen
        // velvety, even where it grows over one of the veins.
        float polish = saturate(.77*smoothstep(.25,.73,stone.r)+.36*stone.b+.2*flake);
        roughnessFactor = mix(roughnessFactor-.28*polish,.99,lichen);
      `).replace('#include <normal_fragment_maps>', `
        #include <normal_fragment_maps>
        float cleavage = .0027*stone.r+.00061*stone.b+.00054*flake;
        normal = hgCarve(normal,-vViewPosition,cleavage,1.-.81*lichen);
      `);
  };
  return material;
}
