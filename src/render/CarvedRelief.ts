// A small height field in scene units on an arbitrary curved surface. Solve
// for its gradient in the view-space tangent plane. The soft limit keeps
// nearly edge-on facets and the tips of tiny branches from flashing.
export const carvedRelief = `
  vec3 hgCarve(vec3 n, vec3 p, float height, float amount) {
    vec3 dx = dFdx(p), dy = dFdy(p);
    vec3 u = cross(dy,n), v = cross(n,dx);
    float area = dot(dx,u);
    vec3 grad = sign(area) * (u*dFdx(height) + v*dFdy(height)) / max(1.e-10,abs(area));
    return normalize(n - grad*amount*inversesqrt(1.+8.*dot(grad,grad)));
  }
`;
