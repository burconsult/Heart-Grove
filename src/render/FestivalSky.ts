// Angular coordinates keep the light fixed over the pass during the walk
// and the waltz. All motion uses the same stoppable clock as the canopy.
export const festivalSky = `
  uniform vec3 moon;
  vec3 starSeeds(vec2 cell) {
    vec3 p = fract(cell.xyx*vec3(.1031,.103,.0973));
    p += dot(p,p.yzx+33.33);
    return fract((p.xxy+p.yzz)*p.zyx);
  }

  vec3 starlight(vec2 sky, float time, float dust) {
    vec2 grid = sky * mix(vec2(192.,31.),vec2(434.,69.),dust);
    vec3 seed = starSeeds(floor(grid));
    vec2 p = fract(grid)-(.18+.64*seed.yz);
    float fade = smoothstep(.83+.055*dust,.99,seed.x);
    float pulse = .78+.22*sin(time*(1.+seed.y)+seed.z*51.);
    float r2 = dot(p,p);
    // Preserve coverage of small stars in the lower resolution modes.
    float width = min(.22,max(.03,length(fwidth(grid))*.39));
    float radius = mix(.051,.005,dust)+width;
    float flame = 1.-smoothstep(.0,radius,sqrt(r2));
    float haze = exp(-24.*r2);
    float spike = max(0.,1.-(abs(p.x)+abs(p.y)+22.*abs(p.x*p.y))*4.2);
    float lit = flame*(.109/radius)+haze*.065+spike*step(.985,seed.x);
    return mix(vec3(.39,.79,1.),vec3(1.,.75,.4),seed.z)*lit*fade*pulse;
  }

  vec3 nightPainting(vec3 ray, vec3 pigment, float u, float clock) {
    float theta = u * 6.28318531;
    float h = ray.y;
    float height = smoothstep(.03, .44, h);
    float cloud = dot(pigment, vec3(.21,.68,.11));
    vec3 ink = mix(vec3(.079,.041,.121),vec3(.004,.009,.041),height);
    vec3 rose = mix(vec3(.65,.204,.245),vec3(.042,.072,.232),height);
    vec3 night = mix(ink,rose,smoothstep(.065,.82,cloud));
    night += vec3(.084,.025,.053) * exp(-abs(h-.147)*17.);
    // An uneven, folded curtain of light, low on one side of the valley.
    // The same integer harmonics meet at both ends of the panorama.
    float phase = clock*.052;
    float billow = sin(theta*3.+phase) + .59*cos(7.*theta-phase*1.5);
    float fold = theta*11. + billow*.87 + phase;
    float fringe = .343 + billow*.067 + .025*sin(fold) + .011*sin(2.2*phase+3.*fold);
    float above = h-fringe;
    float crest = smoothstep(-.039,.014,above) * exp(-max(0.,above)*11.);
    float ripple = fold+.21*phase+sin(fold*2.+phase)*.29 - .81*h;
    float sheen = .61+.25*cos(fold)+.12*cos(4.*ripple+phase)+.05*sin(13.*ripple);
    float drift = 9.*ripple + .87*cos(3.*fold+phase*.84) + 1.27*sin(5.*fold-phase);
    float streaks = .71+.094*sin(drift*3.)+.06*cos(drift*7.)+.11*sin(drift);
    float veil = exp(-abs(above-.048)*7.1) * (.21+.22*sheen);
    float gap = smoothstep(.158,.29,h) * (1.-smoothstep(.52,.89,h));
    vec3 pearl = mix(vec3(.253,.073,.45),vec3(.043,.42,.439),.5+.5*cos(theta*4.+phase));
    float gleam = pow(max(0.,1.-abs(above)*32.),2.)*.144;
    night += pearl * (veil+(crest+gleam)*sheen*streaks) * gap * (.64+.34*cos(theta-1.));
    // Tiny warm pinpricks in a softer milky band, separate from nearby pollen.
    vec2 sky = vec2(u,asin(clamp(h,-1.,1.)));
    float field = smoothstep(.194,.323,h) * (1.-smoothstep(.7,.95,h));
    night += (starlight(sky,clock,0.) * 1.33 + starlight(sky,clock,1.)*(.27+.26*veil))*field;

    vec3 east = normalize(cross(moon,vec3(0.,1.,0.)));
    vec2 lunar = vec2(dot(ray,east),dot(ray,cross(east,moon)));
    float r = length(lunar);
    float face = 1.-smoothstep(.033,.035,r);
    float shadow = smoothstep(.029,.031,length(lunar-vec2(.013,.009)));
    vec3 rim = vec3(2.84,2.16,1.07) * face * shadow;
    rim += vec3(.22,.147,.091)*exp(-r*28.) + vec3(.025,.074,.21)*exp(-r*8.);
    return night + step(.90,dot(ray,moon))*rim;
  }
`;
