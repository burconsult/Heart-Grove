import type { GroveFigureSculpt, Point } from './GroveFigureSculpt';

const tau = Math.PI*2;

/** A cut flower in local bloom coordinates. In the creel the flowers
 * face up and out. The one Juniper brings to her nose faces down in
 * the relaxed wrist pose, so its corolla meets her as the arm turns. */
function gardenRose(s: GroveFigureSculpt, at: Point, tilt: number, r: number,
  petals: string, heart: string, layers = 1) {
  const sin = Math.sin(tilt), cos = Math.cos(tilt);
  const p = (x:number,y:number,z:number):Point =>
    [at[0]+r*x,at[1]+r*(y*cos+z*sin),at[2]+r*(z*cos-y*sin)];
  for(let tier=0; tier<layers; tier++) {
    const count=6-tier, scale=1-.33*tier;
    for(let i=0; i<count; i++) {
      const a=tau*(i+.22*tier)/count;
      s.fabric([[.09,.079,.012],[.6,.358,.116],[.94,.276,.285],[1,.058,.252]].map(([rad,w,z])=>
        [-1,0,1].map(t=>p(
          scale*(rad*Math.sin(a)+t*w*Math.cos(a)),scale*(rad*Math.cos(a)-t*w*Math.sin(a)),
          z+.114*tier+.106*Math.abs(t)*w*3+.067*Math.cos(i*3)*rad,
        ))),tier || i===4 ? heart : petals);
    }
  }
  s.oval(p(0,0,.216),[r*.29,r*.27,r*.196],'#d88f45',[-tilt,0,0]);
  if (layers>1) for(let i=0;i<6;i++) {
    const a=tau*i/6;
    s.oval(p(.23*Math.cos(a),.23*Math.sin(a),.358),[.0031,.0031,.0031],'#ffe189');
  }
}

export function flowerBasket(s: GroveFigureSculpt) {
  // Preserve the flat sole, which is used to set it down for the dance.
  const x=-.115, z=.121, at:Point=[x,0,z];
  s.shell([[-.652,.071,.047],[-.641,.09,.059],[-.56,.116,.078],[-.548,.117,.079]],'#774432',at);
  const reed = (a:number,t:number,r:number):Point=>[
    x+(.091+t*.029+r)*Math.sin(a),-.642+.097*t,z+(.062+t*.019+r)*Math.cos(a),
  ];
  // Each of the eight willow ribbons alternates over and under the uprights.
  for(let band=0;band<8;band++) {
    s.fabric(Array.from({length:49},(_,i)=>{
      const a=tau*i/48;
      const height=.0022*Math.cos(12*a+band*Math.PI);
      return [reed(a,band/8,height),reed(a,(band+.88)/8,height)];
    }),['#c1844a','#b17242','#d6a269','#bd8152'][band%4]);
  }
  for(let i=0;i<24;i++) {
    const a=tau*i/24;
    s.fabric(Array.from({length:9},(_,j)=>[
      reed(a-.032,j/8,.0007),reed(a+.032,j/8,.0007),
    ]),'#efbb7a');
  }
  for(const [h,rx,rz] of [[-.645,.089,.059],[-.547,.121,.082]]) {
    s.stroke(Array.from({length:25},(_,i)=>[x+rx*Math.sin(i*tau/24),h,z+rz*Math.cos(i*tau/24)]),.006,'#e6ad63');
  }
  // Wide enough at the top for the first and fourth fingers to wrap it.
  s.stroke([[x-.116,-.558,z],[x-.094,-.463,z],[x-.042,-.413,z],
    [-.104,-.394,.125],[-.053,-.394,.125],[-.012,-.449,z],[x+.116,-.558,z]],.0086,'#945933');
  s.limb([-.115,-.394,.125],[-.039,-.395,.125],.011,.011,'#774330');
  for(const end of [-.111,-.042]) s.limb([end-.003,-.394,.125],[end+.003,-.394,.125],.012,.012,'#f0bc72');
  for(let i=0;i<14;i++) {
    const a=tau*i/14;
    const leaf=(r:number,h:number,w:number):Point=>[
      x+.107*r*Math.cos(a)+w*Math.sin(a),h,z+.08*r*Math.sin(a)-w*Math.cos(a)];
    const lift=.02*Math.sin(i*3.45);
    s.fabric([[leaf(.43,-.558,-.004),leaf(.43,-.553,0),leaf(.43,-.558,.004)],
      [leaf(.82,-.514+lift,-.018),leaf(.82,-.507+lift,0),leaf(.82,-.514+lift,.018)],
      [leaf(1.146,-.521+lift,-.001),leaf(1.15,-.52+lift,0),leaf(1.146,-.521+lift,.001)]],
    i%2 ? '#728e53' : '#94ac64');
  }
  for (const [dx,h,dz,r] of [[-.077,-.517,.042,.034],[-.01,-.501,.059,.041],[.068,-.515,.048,.033],
    [-.054,-.5,-.023,.034],[.007,-.516,-.051,.041],[.061,-.507,-.028,.034]]) {
    const end:Point=[x+dx,h,z+dz];
    s.limb([x+dx*.8,-.56,z+dz*.7],end,.005,.004,'#488251');
    gardenRose(s,end,dz<0 ? 2.37 : .79,r,dx>.02 ? '#d88954' : '#e97774','#ffd09d');
  }
}

export function welcomeFlower(s: GroveFigureSculpt) {
  s.stroke([[.096,-.368,.093],[.073,-.39,.122],[.048,-.414,.141],
    [.017,-.439,.172],[-.002,-.462,.194]],.0047,'#608957');
  s.oval([.039,-.422,.16],[.011,.024,.007],'#88a35c',[.4,0,-.68]);
  s.oval([.007,-.429,.161],[.008,.021,.006],'#759652',[.38,0,.64]);
  s.oval([-.002,-.459,.194],[.014,.012,.013],'#84a161');
  gardenRose(s,[-.002,-.464,.194],-1.46,.044,'#e97571','#ffb89f',2);
}

/** The ferrule, bound grip and crown all live on the same rigid shaft.
 * Its full length is measured from the baked sole by the foot solver. */
export function staveBindings(arm: GroveFigureSculpt, x:number, z:number, ferrin=false) {
  const width=ferrin ? .014 : .019;
  const y=ferrin ? -1.215 : -1.22;
  const foot:Point=[x+(ferrin ? .03 : 0),0,z];
  arm.shell([[y,.014,.014],[y+.008,.019,.019],[y+.051,.018,.018],
    [y+.057,.02,.02],[y+.062,.018,.018]],'#b38746',foot,0,16);
  const wax=ferrin ? '#388477' : '#305656';
  for(const side of [-1,1]) {
    for(let i=0;i<4;i++) {
      const h=-.295+side*(.055+i*.009);
      const r=width+(i%3 ? .002 : .004);
      const shift=ferrin ? (-h-.39)*.025 : 0;
      arm.shell([[h-.005,r-.001,r-.001],[h-.003,r,r],[h+.004,r,r]],
        i%3 ? wax : '#d6a65e',[x+shift,0,z],0,12);
    }
  }
}

/** The old gatekeeper's staff is also a giant key. The six small facets
 * around the jewel leave the negative space of the key bow legible. */
export function archKey(arm: GroveFigureSculpt) {
  const x=-.079,z=.122,brass='#cba665', mint='#72beac';
  arm.limb([x,-1.22,z],[x,.14,z],.017,.021,'#7b563d');
  staveBindings(arm,x,z);
  arm.shell([[.051,.019,.019],[.061,.023,.023],[.079,.025,.025],[.113,.021,.021],
    [.146,.027,.027],[.151,.023,.023]],brass,[x,0,z],.034,16);
  for(const y of [.066,.135]) arm.shell([[y,.026,.026],[y+.005,.026,.026]],mint,[x,0,z],0,16);
  arm.stroke([[x,.119,z],[x-.055,.119,z],[x-.056,.088,z]],.0086,brass);
  arm.stroke([[x-.035,.118,z],[x-.035,.098,z]],.0066,brass);
  const points:Point[]=[[x,.14,z],[x-.053,.183,z],[x-.045,.236,z],[x,.28,z],
    [x+.045,.236,z],[x+.053,.183,z],[x,.14,z]];
  arm.stroke(points,.011,brass);
  for(const sign of [-1,1]) {
    arm.stroke([[x,.167,z],[x+sign*.062,.194,z],[x+sign*.071,.234,z],
      [x+sign*.046,.251,z]],.0047,'#eec780');
    arm.oval([x+sign*.056,.205,z],[.008,.011,.014],mint);
  }
  arm.stroke([[x,.284,z],[x,.154,z]],.003,'#e5b65c');
  arm.shell([[.158,.001,.001],[.203,.023,.017],[.226,.018,.014],[.25,.001,.001]],
    mint,[x,0,z],0,7);
  arm.stroke([[x,.176,z+.008],[x+.006,.206,z+.016],[x,.236,z+.01]],.0023,'#d5eed4');
  arm.oval([x,.28,z],[.01,.014,.01],brass);
}

/** Three falls and three upright standards frame a golden beard. */
export function waterIris(arm: GroveFigureSculpt) {
  const x=-.077,z=.125;
  arm.stroke([[x+.03,-1.215,z],[x+.01,-.82,z],[x,-.39,z],[x-.023,.144,z],[x-.047,.365,z]],.014,'#976e46');
  staveBindings(arm,x,z,true);
  for(let i=0;i<3;i++) {
    const a=i*tau/3;
    const blade=(h:number,r:number,w:number):Point=>[x-.047+r*Math.sin(a)+w*Math.cos(a),h,z+r*Math.cos(a)-w*Math.sin(a)];
    const petal=(section:number[][],shade:string)=>{
      arm.fabric(section.map(([h,r,w])=>[-1,-.46,0,.46,1].map(t=>
        blade(h+t*t*w*.31,r+.19*w*t*t,w*t))),shade);
    };
    petal([[.146,-.02,.004],[.257,.033,.018],[.316,.049,.011],[.342,.074,.001]], i%2 ? '#a0ad57' : '#5f9271');
    petal([[.345,.006,.005],[.375,.033,.018],[.37,.059,.032],[.339,.065,.019],[.334,.071,.003]], '#9d91d5');
    petal([[.371,.026,.003],[.377,.034,.007],[.372,.06,.004],[.359,.063,.001]],'#f5c869');
    petal([[.348,.009,.006],[.407,.023,.022],[.43,.014,.014],[.436,.007,.002]], i%2 ? '#8e7cbf' : '#c1a9e0');
  }
  arm.shell([[.313,.015,.015],[.322,.018,.018],[.328,.017,.017]],'#e0ac60',[x-.041,0,z]);
}

/** A hollow, flared brass cup with a dark inner wall and separate clapper. */
export function meadowChime(arm: GroveFigureSculpt) {
  const x=-.077,z=.125, at:Point=[x,0,z];
  const band=(y:number,r:number):Point[]=>Array.from({length:25},(_,i)=>
    [x+r*Math.sin(i*tau/24),y,z+r*Math.cos(i*tau/24)]);
  arm.stroke([[x-.026,-.517,z],[x-.049,-.451,z],[x-.036,-.402,z],[x,-.394,z],
    [x+.036,-.402,z],[x+.049,-.451,z],[x+.026,-.517,z]],.0075,'#914f36');
  arm.shell([[-.53,.03,.03],[-.504,.029,.029],[-.496,.016,.016]],'#b57239',at,0,14);
  arm.shell([[-.512,.031,.031],[-.506,.031,.031]],'#f6c477',at,0,14);
  arm.fabric([band(-.611,.076),band(-.607,.076),band(-.594,.058),band(-.572,.049),
    band(-.541,.046),band(-.525,.038),band(-.512,.016)],'#c3853e');
  arm.fabric([band(-.609,.071),band(-.594,.056),band(-.563,.04),band(-.533,.03),band(-.529,.008)],'#70402b');
  arm.fabric([band(-.603,.072),band(-.607,.078),band(-.612,.077),band(-.613,.07),band(-.608,.067)],'#f4bf64');
  arm.fabric([band(-.596,.0616),band(-.591,.058)],'#ecae52');
  arm.fabric([band(-.541,.047),band(-.535,.044)],'#ffe094');
  arm.limb([x,-.52,z],[x,-.613,z],.006,.007,'#765039');
  arm.oval([x,-.614,z],[.016,.02,.016],'#b97e39');
  for(let i=0; i<10;i++) {
    const a=tau*i/10;
    const p=(r:number,y:number,u:number):Point=>[x+Math.sin(a+u)*r,y,z+Math.cos(a+u)*r];
    arm.fabric([[p(.0482,-.544,-.02),p(.0482,-.544,.02)],[p(.049,-.557,-.134),p(.049,-.557,.134)],
      [p(.052,-.574,-.024),p(.052,-.574,.024)]], i%2 ? '#ffe6a0' : '#974336');
  }
}
