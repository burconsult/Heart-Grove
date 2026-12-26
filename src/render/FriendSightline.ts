import { Mesh, MathUtils, type Material, type Vector3, type Vector4, type Object3D } from 'three';

/** Keep a walking camera out of a bystander's hat. Measure to the whole
 * figure, so an overhead look down on the path still sees the keeper.
 * Portraits, conversations and the dancers have their own framing. */
export function friendCover(eye: Vector3, focus: Vector4 | undefined, at: Vector3, scale: number) {
  if (!focus?.w || Math.hypot(at.x-focus.x,at.z-focus.z)<.66) return 1;
  const top = at.y+1.84*scale;
  const dx = focus.x-eye.x, dz = focus.z-eye.z;
  const x = at.x-eye.x, z = at.z-eye.z;
  const gap = Math.hypot(x,z,Math.max(0,eye.y-top));
  const near = MathUtils.smoothstep(gap,.84*scale,1.44*scale);
  // A taller bystander can hide the gardener even after moving past the
  // lens. Test the sightline at their actual depth and let them step
  // back into view as soon as both silhouettes fit side by side.
  const t = (x*dx+z*dz) / Math.max(.01,dx*dx+dz*dz);
  if (t<=0 || t>=1) return near;
  const height = MathUtils.lerp(eye.y,focus.y,t);
  const overlap = Math.hypot(x-t*dx,z-t*dz,Math.max(0,height-top));
  return near*MathUtils.smoothstep(overlap,.353*scale,.726*scale);
}

export function clearNearFriend(root: Object3D, scale:number, performing:()=>boolean) {
  const materials = new Set<Material>();
  root.traverse(node=>{
    if (!(node instanceof Mesh) || node.userData.isGroundingShadow) return;
    for (const mat of Array.isArray(node.material) ? node.material : [node.material]) materials.add(mat);
  });
  const cover = {value:1};
  for (const material of materials) {
    const original = material.onBeforeCompile, before = material.onBeforeRender;
    const key = material.customProgramCacheKey();
    material.customProgramCacheKey = () => key + ':clearFriend';
    material.onBeforeRender = function(renderer,scene,camera,geometry,object,group) {
      before.call(this,renderer,scene,camera,geometry,object,group);
      cover.value = performing() ? 1 : friendCover(camera.position,camera.userData.gardenFocus,root.position,scale);
    };
    // The same coverage mask for hair, coat and face. The opaque draw order
    // still works and fine features cannot show through the back of a head.
    material.onBeforeCompile = function(shader,renderer) {
      original.call(this,shader,renderer);
      shader.uniforms.friendCover = cover;
      shader.fragmentShader = 'uniform float friendCover;\n'+shader.fragmentShader.replace(
        '#include <clipping_planes_fragment>',`
          #include <clipping_planes_fragment>
          if (friendCover < 1.) {
            float dotMask = fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
            if (friendCover <= dotMask) discard;
          }
        `);
    };
  }
}
