import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute,
  Mesh, MeshLambertMaterial, Object3D, SphereGeometry, Vector3
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type Point = [number, number, number];

/** Bake static architectural carving into a single vertex-colored draw. */
export class GardenPieces {
  private readonly parts: BufferGeometry[] = [];
  add(
    geometry: BufferGeometry,
    color: string,
    position: Point = [0, 0, 0],
    rotation: Point = [0, 0, 0],
    scale: Point = [1, 1, 1],
  ) {
    const transform = new Object3D();
    transform.position.set(...position);
    transform.scale.set(...scale);
    transform.rotation.set(...rotation);
    transform.updateMatrix();
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    g.applyMatrix4(transform.matrix);
    g.deleteAttribute('uv');
    const p = g.getAttribute('position'),
      n = g.getAttribute('normal');
    const shade = new Color(color),
      colors: number[] = [];
    for (let i = 0; i < p.count; i++) {
      const mottling =
        0.95 +
        0.05 * Math.sin(p.getX(i) * 7 + p.getY(i) * 3) * Math.cos(p.getY(i) * 8 + p.getZ(i) * 4) +
        0.055 * n.getY(i);
      colors.push(shade.r * mottling, shade.g * mottling, shade.b * mottling);
    }
    g.setAttribute('color', new Float32BufferAttribute(colors, 3));
    this.parts.push(g);
    if (g !== geometry) geometry.dispose();
  }
  block(x: number, y: number, z: number, width: number, height: number, depth: number, color: string) {
    this.add(new BoxGeometry(width, height, depth), color, [x, y, z]);
  }
  stone(x: number, y: number, z: number, width: number, height: number, depth: number, color: string) {
    const bevel = Math.min(0.043, width * 0.07, height * 0.15, depth * 0.09);
    this.add(new RoundedBoxGeometry(width, height, depth, 1, bevel), color, [x, y, z]);
  }

  spar(start: Point, end: Point, radius: number, color: string, tip = radius) {
    const a = new Vector3(...start),
      b = new Vector3(...end),
      d = b.clone().sub(a);
    const g = new CylinderGeometry(tip, radius, d.length(), 7);
    const transform = new Object3D();
    transform.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), d.normalize());
    g.applyQuaternion(transform.quaternion);
    this.add(g, color, a.lerp(b, 0.5).toArray() as Point);
  }
  bead(position: Point, scale: Point, color: string, rotation: Point = [0, 0, 0]) {
    this.add(new SphereGeometry(1, 9, 6), color, position, rotation, scale);
  }
  model(name: string, weathered = false) {
    const geo = mergeGeometries(this.parts, false)!;
    for (const part of this.parts) part.dispose();
    const material = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
    if (weathered) {
      material.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 stonePosition;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nstonePosition = position;');
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>
            varying vec3 stonePosition;
            float mineral(vec3 p) {
              return sin(p.x + sin(p.z * 1.3)) * sin(p.y * 1.31 + sin(p.x - p.z));
            }`,
          )
          .replace(
            '#include <color_fragment>',
            `#include <color_fragment>
            float patina = mineral(stonePosition * 3.2) * 0.56 + mineral(stonePosition * 8.6) * 0.3
              + mineral(stonePosition * 20.0) * 0.14;
            float damp = 1.0 - smoothstep(0.22, 0.73, stonePosition.y + patina * 0.16);
            diffuseColor.rgb *= (1.0 + patina * 0.105) * mix(vec3(1.0), vec3(0.75, 0.83, 0.77), damp);`,
          );
      };
    }
    const mesh = new Mesh(geo, material);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
}
