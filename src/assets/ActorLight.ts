/**
 * All vectors below are in view space. In the garden Three evaluates
 * the one directional light last, leaving the shadowed colour in
 * directLight. Reuse it rather than paying for a second shadow lookup.
 * The dressing room has two unshadowed keys. Its first light is the sun.
 */
export const actorLight = `
  vec3 actorView = geometryViewDir;
  vec3 actorUp = viewMatrix[1].xyz;
  vec3 sunDir = actorUp;
  vec3 sunFlux = vec3(0.);
  #if NUM_DIR_LIGHTS > 0
    sunDir = directionalLights[0].direction;
    #if NUM_DIR_LIGHTS == 1
      sunFlux = directLight.color * RECIPROCAL_PI;
    #else
      sunFlux = directionalLights[0].color * RECIPROCAL_PI;
    #endif
  #endif
  vec3 halfSum = sunDir + actorView;
  vec3 sunHalf = halfSum * inversesqrt(max(1.e-6,dot(halfSum,halfSum)));
  float sunCos = dot(normal,sunDir);
  float key = saturate(sunCos);
  float sunWeight = dot(sunFlux,vec3(.28,.61,.11));
  float shine = saturate(dot(sunHalf,normal));
  float tilt = dot(normal,actorUp);
  float cap = smoothstep(-.51,.75,tilt);

  // Grazing return from the hemisphere fills in the missing environment
  // reflection. The directional lobe falls away on the unlit silhouette.
  float graze = 1.-saturate(dot(normal,actorView));
  float rimPower = graze*graze*graze;
  float fresnel = .028+.972*rimPower*graze*graze;
  float horizon = dot(reflect(-actorView,normal),actorUp);
  vec3 skyReturn = vec3(0.);
  #if NUM_HEMI_LIGHTS > 0
    skyReturn = mix(hemisphereLights[0].groundColor,hemisphereLights[0].skyColor,
      smoothstep(-.31,.36,horizon)) * RECIPROCAL_PI;
  #endif
  vec3 rim = (.27+.36*cap)*skyReturn*fresnel +
    sunFlux*(.16*rimPower+.78*fresnel)*smoothstep(-.16,.44,sunCos);
`;

/**
 * A local approximation of subsurface scatter for the small curved faces.
 * Broaden Lambert independently by wavelength. The convolution of max(x,0)
 * with a symmetric box is quadratic across its join. Red spills farther
 * into shade. Only the thin lobes and nose take light from the far side.
 */
export const skinLight = `
  vec3 width = vec3(.52,.32,.21);
  vec3 spill = max(vec3(0.),width-abs(sunCos));
  // Renormalize the integrated lobe over the sphere. Borrow light
  // from the front, so increasing the wrap cannot bleach a sunlit face.
  vec3 extra = width*width/3.;
  vec3 diffuseShift = (spill*spill/(4.*width)-key*extra)/(1.+extra);
  float recovery = 1. - pallor;
  vec3 blood = mix(vec3(.61,.75,.91),vec3(1.,.89,.81),recovery);
  vec3 skinDye = sqrt(max(vec3(0.),diffuseColor.rgb));

  // Positions live in the rest head. Exclude jewellery, beard, hat and
  // eye whites even when they share a draw with the face or lids.
  vec2 shell = vec2(vPaint.z-.003+.275*(vPaint.y-.163),vPaint.y-.163)*vec2(32.,25.);
  float curl = length(shell);
  float ear = skinRegion*smoothstep(.149,.166,faceUV.x)*(1.-smoothstep(.97,1.19,curl));
  float cup = 1.-smoothstep(.31,.81,curl);
  float tip = skin*exp(-dot(bridge,bridge));
  float thin = ear*(1.-.37*cup) + .58*tip;
  float tissue = max(skin,ear);
  float thickness = 2.65 - 2.23*thin;
  vec3 through = exp2(-thickness*vec3(1.26,3.32,4.8));
  float back = saturate(-sunCos);
  float forward = saturate(dot(actorView,-sunDir));
  float window = back*(.36+.64*forward) + (.25+.24*forward)*rimPower;
  vec3 transmitted = through * skinDye * blood * thin * window;

  // A broad bounce from the collar preserves the cheeks under wide hats.
  float socket = exp(-dot(orbit,orbit));
  float soft = skinRegion*smoothstep(.006,.132,vPaint.z)*(1.-smoothstep(.18,.288,vPaint.y));
  float wash = (.27+.11*key+.38*cap) * (1.-.30*socket);
  vec3 fill = mix(vec3(.90,.94,1.09),vec3(1.,.921,.872),recovery);
  outgoingLight += diffuseColor.rgb*soft*fill*wash;
  outgoingLight += sunFlux*(blood*diffuseColor.rgb*diffuseShift*tissue + transmitted*1.96);
  outgoingLight += skinDye*tissue*(.047+.10*cap)*skyReturn;
  outgoingLight += tissue * rim * vec3(.28,.21,.18);
  outgoingLight += ear * diffuseColor.rgb * vec3(.22,.10,.095);
  outgoingLight *= 1.-ear*cup*.182;
  outgoingLight += skin*rouge*vec3(.065,.017,.012)*recovery;

  // Pale sky under the lower lids. A soft plane on each side of the
  // bridge and a rolled wing catch light under the brim.
  vec2 lowerLid = (faceUV-vec2(.067,.183))*vec2(27.,96.);
  outgoingLight += skin * vec3(.070,.054,.049) * exp(-dot(lowerLid,lowerLid));
  vec2 nose = (faceUV-vec2(0.,noseBase+.005))*vec2(87.,141.);
  outgoingLight += skin*vec3(.154,.113,.087)*exp(-dot(nose,nose))*(.53+.47*cap);
  vec2 plane = (faceUV-vec2(.019*noseWidth,noseBase+.021))*vec2(76.,35.);
  vec2 ala = (faceUV-vec2(.019*noseWidth,noseBase-.005))*vec2(133.,159.);
  outgoingLight *= 1.-skin*.118*exp(-dot(plane,plane));
  outgoingLight += skin*vec3(.062,.034,.025)*exp(-dot(ala,ala));
  vec2 nostril = (faceUV-vec2(.014*noseWidth,noseBase-.012))*vec2(182.,305.);
  outgoingLight *= 1.-skin*.32*exp(-dot(nostril,nostril))*(1.-smoothstep(.3,1.6,fwidth(nostril.x)));
  outgoingLight *= mix(vec3(1.),vec3(.95,1.02,1.07),pallor);
`;
