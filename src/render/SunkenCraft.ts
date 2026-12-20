import { CylinderGeometry, type MeshLambertMaterial, SphereGeometry } from 'three';
import { GardenPieces } from './GardenPieces';

export type Point = [number, number, number];

/** Small fittings share the parent model's draw and use fewer facets than the main carving. */
export class Inlay extends GardenPieces {
  stud(at: Point, size: Point, color: string, rotation: Point = [0, 0, 0]) {
    this.add(new SphereGeometry(1, 6, 4), color, at, rotation, size);
  }

  disc(at: Point, r: number, depth: number, color: string, sides = 12, yaw = 0) {
    this.add(new CylinderGeometry(r, r, depth, sides), color, at, [Math.PI / 2, 0, -yaw]);
  }
}

/** Subtle growth lines, interrupted at knots and filtered away in distant views. */
export function cedarGrain(material: MeshLambertMaterial) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = 'varying vec3 timber;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n timber = position;',
    );
    shader.fragmentShader = 'varying vec3 timber;\n' + shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
      #include <color_fragment>
      vec3 p = timber;
      float along = p.x + .83*p.z;
      float knot = length(vec2(sin(3.6*along + 1.8*p.y), 2.4*cos(6.8*p.y)));
      float line = p.y*154. + 1.8*sin(along*4. + p.y*5.) + 2.4*exp(-knot*knot*1.3);
      float grain = sin(line + .68*sin(3.2*line))*.075 + .073*cos(.43*line);
      float wood = smoothstep(.08,.42,diffuseColor.r-diffuseColor.g);
      diffuseColor.rgb *= 1. + grain*wood*(1.-smoothstep(1.,3.4,fwidth(line)));
    `,
    );
  };
}
