import { Vector4, type Material, type Vector3 } from 'three';

/** Leaf cards, including the holes between leaves, used to push the camera
 * into the gardener. Fade an intervening tree as a whole (bark and leaves
 * share a root), with extra clearance for overhanging branches at the lens.
 * Keep depth writes, the cutout silhouette and the original shadow pass. */
export function treeSightline(material: Material, anchor?: Vector3): void {
  const key = material.customProgramCacheKey();
  const compile = material.onBeforeCompile, prepare = material.onBeforeRender;
  const target = {value: new Vector4(0, 0, 0, 0)};
  material.userData.treeSightline = true;
  // Cutouts retain their depth and draw in one pass. Blend the near tree
  // against the finished landscape without a screen-door pattern.
  material.transparent = true;
  material.forceSinglePass = true;
  material.customProgramCacheKey = () => key + (anchor ? ':sightline:anchor' : ':sightline');
  material.onBeforeRender = function(renderer, scene, camera, geometry, object, group) {
    prepare.call(this, renderer, scene, camera, geometry, object, group);
    const focus: Vector4 | undefined = camera.userData.gardenFocus;
    if (focus) target.value.copy(focus);
    else target.value.w = 0;
  };
  material.onBeforeCompile = function(shader, renderer) {
    compile.call(this, shader, renderer);
    shader.uniforms.gardenFocus = target;
    if (anchor) shader.uniforms.treeAnchor = { value: anchor };
    shader.vertexShader = (anchor ? 'uniform vec3 treeAnchor;\n' : '') +
      'varying vec2 vTreeCover; varying vec3 vBough; uniform vec4 gardenFocus;\n' + shader.vertexShader.replace(
      '#include <project_vertex>', `
        #include <project_vertex>
        vec2 boom = gardenFocus.xz - cameraPosition.xz;
        vec2 root = ${anchor ? 'treeAnchor.xz' : 'modelMatrix[3].xz'} - cameraPosition.xz;
        float along = dot(root, boom) / max(.01, dot(boom, boom));
        float treeGap = length(root - boom * clamp(along, 0., 1.));
        float inFront = 1. - smoothstep(.91, 1., along);
        float width = max(.8, gardenFocus.w);
        float clear = smoothstep(.81 * width, 1.24 * width, treeGap);
        // A neighbouring tree can arch over the subject from behind.
        vec3 subjectView = (viewMatrix * vec4(gardenFocus.xyz, 1.)).xyz;
        // In a restoration close-up the listening tree can itself be the subject.
        bool shield = gardenFocus.w > 0. && distance(root, boom) > .57;
        vBough = vec3(mvPosition.xy - subjectView.xy * mvPosition.z / min(-.01, subjectView.z),
                      shield ? mvPosition.z - subjectView.z : 0.);
        vTreeCover = shield
          ? vec2(mix(1., clear, inFront), -mvPosition.z)
          : vec2(1., 2.);
      `,
    );
    shader.fragmentShader = 'varying vec2 vTreeCover; varying vec3 vBough;\n' + shader.fragmentShader.replace(
      '#include <clipping_planes_fragment>', `
        #include <clipping_planes_fragment>
        float cover = vTreeCover.x * smoothstep(.65, 1.68, vTreeCover.y);
        if (vBough.z > .1) {
          float overlap = 1. - smoothstep(.55, 1.18, length(vBough.xy * vec2(1., .66)));
          cover *= 1. - overlap * smoothstep(.1, .6, vBough.z);
        }
        if (cover < .005) discard;
      `,
    ).replace('#include <opaque_fragment>', `
        #include <opaque_fragment>
        gl_FragColor.a = cover * cover;
      `,
    );
  };
}
