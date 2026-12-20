import { Float32BufferAttribute, FrontSide, Material, Group, BoxGeometry, MeshStandardMaterial, BufferGeometry, Mesh, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function beam(
  group: Group,
  a: Vector3,
  b: Vector3,
  w: number,
  d: number,
  material: MeshStandardMaterial,
) {
  const delta = b.clone().sub(a);
  const mesh = new Mesh(new BoxGeometry(w, delta.length(), d), material);
  mesh.position.copy(a).lerp(b, 0.5);
  mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), delta.normalize());
  group.add(mesh);
}

/** Bake static architectural parts into their parent space, with one draw per finish. */
export function batchTimber(group: Group) {
  const batches = new Map<MeshStandardMaterial, BufferGeometry[]>();
  // Plain paints share a shader. Keep glass, enamel, masonry and animated
  // finishes independent so their colour and light can still change.
  const wood = new MeshStandardMaterial({ vertexColors: true, roughness: .93 });
  wood.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec2 vCut;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vCut = uv;
    `);
    shader.fragmentShader = 'varying vec2 vCut;\n' + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      float ring = vCut.x * 102. + 1.6 * sin(vCut.y * 5. + 6. * vCut.x);
      float grain = sin(ring) + .52 * sin(ring * 2.77 + vCut.y * 3.);
      diffuseColor.rgb *= .98 + .089 * grain / (1. + fwidth(vCut.x)*62.);
    `);
  };
  for (const child of [...group.children]) {
    if (!(child instanceof Mesh) || !(child.material instanceof MeshStandardMaterial)) continue;
    child.updateMatrix();
    const geometry = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone();
    let finish = child.material;
    if (!finish.vertexColors && !finish.map && !finish.transparent && finish.side === FrontSide &&
        finish.roughness >= .87 && !finish.metalness && !finish.emissive.getHex() &&
        finish.onBeforeCompile === Material.prototype.onBeforeCompile) {
      const pos = geometry.getAttribute('position');
      const normal = geometry.getAttribute('normal');
      const tint = new Float32Array(pos.count*3), cut = new Float32Array(pos.count*2);
      geometry.computeBoundingBox();
      const size = geometry.boundingBox!.getSize(new Vector3());
      const axis = size.y >= size.x && size.y >= size.z ? 1 : size.x >= size.z ? 0 : 2;
      for (let i=0; i<pos.count; i++) {
        cut[2*i] = pos.getComponent(i,(axis+1)%3) + pos.getComponent(i,(axis+2)%3);
        cut[2*i+1] = pos.getComponent(i,axis);
        const exposed = .91 + .09 * normal.getY(i);
        tint[i*3] = finish.color.r * exposed;
        tint[i*3+1] = finish.color.g * exposed;
        tint[i*3+2] = finish.color.b * exposed;
      }
      geometry.setAttribute('color',new Float32BufferAttribute(tint,3));
      geometry.setAttribute('uv',new Float32BufferAttribute(cut,2));
      finish = wood;
    }
    geometry.applyMatrix4(child.matrix);
    child.geometry.dispose();
    group.remove(child);
    const batch = batches.get(finish) ?? [];
    batch.push(geometry);
    batches.set(finish, batch);
  }
  for (const [material, parts] of batches) {
    const geometry = mergeGeometries(parts)!;
    parts.forEach((part) => part.dispose());
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
}
