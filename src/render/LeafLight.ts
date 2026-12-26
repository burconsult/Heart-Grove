// Three evaluates the sun last in lights_fragment_begin. Its IncidentLight
// already includes the receiver's shadow, light colour and time of day. Reuse
// that sample in both Lambert and Standard instead of tapping the map again.
// Some beds model thickness themselves, others use the High pass fallback.
export function leafLight(thin: string, flower = '0.') {
  return `
    #if NUM_DIR_LIGHTS > 0 && defined(RE_Direct) && !defined(HG_LEAF_LIGHT)
      #define HG_LEAF_LIGHT
      {
        float thicknessMask = ${thin};
        float petals = ${flower};
        float incidence = dot(normal, directLight.direction);
        float back = saturate((.19-incidence)*.84);
        float through = saturate(-dot(geometryViewDir, directLight.direction));
        // Pigment filters the broad transmitted lobe. Facing the sun brings
        // out finer, more saturated tips even on folded double-sided leaves.
        vec3 dye = sqrt(max(vec3(0.),diffuseColor.rgb));
        vec3 pigment = mix(diffuseColor.rgb, dye, .27)
          * mix(vec3(1.06,1.,.56), vec3(1.,.92,.91), petals);
        float scatter = back*(.59+.81*through*through*through);
        // A little less pigment at grazing angles, as light reflects off
        // the cuticle instead of passing through it.
        float edge = 1.-saturate(abs(dot(normal, geometryViewDir)));
        float fresnel = edge*edge*edge*edge*edge;
        float rim = fresnel*(.07+.27*through+.11*saturate(incidence));
        outgoingLight += RECIPROCAL_PI * directLight.color * thicknessMask
          * (pigment*scatter + mix(dye, vec3(1.), .21)*rim);
      }
    #endif
  `;
}
