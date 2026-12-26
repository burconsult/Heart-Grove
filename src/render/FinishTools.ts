import type { Material } from 'three';

export type Shader = Parameters<Material['onBeforeCompile']>[0];

// Packed tangential slopes in RG; B is the height/dye, not the Z normal.
// Build the cotangent frame from the actual projection (many sculptures have
// no UV set). Clamp degenerate derivatives along a fold or a collapsed bud.
export const relief = `
  vec3 hgRelief(vec3 n, vec3 p, vec2 uv, vec2 slopes) {
    vec3 a = cross(dFdy(p), n), b = cross(n, dFdx(p));
    vec2 dx = dFdx(uv), dy = dFdy(uv);
    vec3 u = a*dx.x+b*dy.x, v = a*dx.y+b*dy.y;
    float scale = inversesqrt(max(1.e-16, max(dot(u,u),dot(v,v))));
    return normalize(n + (u*slopes.x+v*slopes.y)*scale);
  }
`;

// In the dome and reflected in the brooks, use the same 360 degree bearing.
// The colour plates are stored as raw pigment, converted here to linear light.
export const panorama = `
  vec3 hgVista(float bearing, float altitude) {
    vec3 paint = texture2D(hg_vista,vec2(bearing, .055+altitude*1.37)).rgb;
    return paint*paint;
  }
`;

export function withWorld(shader: Shader) {
  shader.vertexShader = 'varying vec3 hgWorld;\n' + shader.vertexShader.replace('#include <project_vertex>', `
    #include <project_vertex>
    vec4 hgPoint = vec4(transformed,1.);
    #ifdef USE_INSTANCING
      hgPoint = instanceMatrix * hgPoint;
    #endif
    hgWorld = (modelMatrix * hgPoint).xyz;
  `);
  shader.fragmentShader = 'varying vec3 hgWorld;\n' + shader.fragmentShader;
}
