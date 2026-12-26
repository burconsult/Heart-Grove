import {
  DynamicDrawUsage, MathUtils, Matrix4, Vector3,
  type BufferAttribute, type BufferGeometry, type Object3D,
} from 'three';
import type { CostumeMotion } from './GardenerOutfit';

// Exact step of a damped oscillator at constant load. A long frame cannot
// overshoot into another oscillation, and changing frame rate preserves the
// phase between the leather bag, its flowers and the wool around them.
function hinge(frequency: number, damping: number) {
  let value = 0, velocity = 0;
  const drag = frequency*damping, w = Math.sqrt(frequency*frequency - drag*drag);
  return (load: number, dt: number, still: boolean) => {
    if (still) { value = load; velocity = 0; return value; }
    const decay = Math.exp(-drag*dt);
    const a = decay*Math.cos(w*dt), b = decay*Math.sin(w*dt)/w;
    const offset = value - load;
    value = load + offset*a + (velocity + drag*offset)*b;
    velocity = velocity*a - (drag*velocity + frequency*frequency*offset)*b;
    return value;
  };
}

const unit = (x: number) => MathUtils.clamp(x,-1,1);

/** One set of inertial loads shared by all the gardener's carried objects.
 * The two stages of each spring move the free ends after their anchors. */
export function travelResponse() {
  const air = hinge(13,.8), heading = hinge(17,.74), hem = hinge(12,.57);
  const rise = hinge(14,.57), heave = hinge(16,.56), lateral = hinge(19,.73);
  const bag = hinge(20,.67), stems = hinge(14,.62), stop = hinge(15,.81);
  const loads = {
    air:0, turn:0, trail:0, rise:0, bounce:0, cross:0, swing:0, stems:0, surge:0,
  };
  return {
    loads,
    step(movement: number, stride: number, dt: number, still: boolean, m?: CostumeMotion) {
      const pace = MathUtils.clamp(movement,0,1);
      const duration = MathUtils.clamp(dt,0,.1);
      const twirl = still ? 0 : unit(m?.twirl ?? 0);
      const yaw = still ? 0 : unit((m?.turn ?? 0) - .91*twirl);
      const accel = still ? 0 : unit(m?.acceleration ?? 0);
      const climb = still ? 0 : unit(m?.vertical ?? 0);
      const flight = still ? 0 : unit(m?.airborne ?? 0);
      const impact = still ? 0 : unit(m?.landing ?? 0);
      const dash = still ? 0 : unit(m?.sprint ?? 0);
      const gait = still ? 0 : (1-flight) * (1-Math.abs(twirl)) * pace;
      const beat = stride*gait;
      loads.air = air(pace*(.86+.14*dash), duration, still);
      loads.turn = heading(yaw, duration, still);
      loads.trail = hem(loads.turn, duration, still);
      loads.rise = rise(flight*.55 - climb*.46 - impact*.64 + .58*Math.abs(twirl), duration, still);
      loads.bounce = heave(gait*(2*stride*stride-1) - impact + .47*flight, duration, still);
      loads.cross = lateral(beat, duration, still);
      loads.surge = stop(accel, duration, still);
      loads.swing = bag(beat*.77 + .56*accel + .41*loads.rise + .42*yaw, duration, still);
      loads.stems = stems(loads.swing + .44*loads.bounce - .42*yaw, duration, still);
    },
  };
}
export type TravelLoads = ReturnType<typeof travelResponse>['loads'];

/** Keep one authoritative surface for the colour, shadow, contact and
 * spark passes. The pattern is cut once. Only positions and normals move. */
export function travellingCloth(geometry: BufferGeometry, panels: number, rows: number) {
  const position = geometry.getAttribute('position') as BufferAttribute;
  const normal = geometry.getAttribute('normal') as BufferAttribute;
  position.setUsage(DynamicDrawUsage);
  normal.setUsage(DynamicDrawUsage);
  const original = position.array.slice(), p = position.array, n = normal.array;
  const weights = geometry.getAttribute('shoulderWeights').array;
  const columns = panels+1;
  const left = new Matrix4(), right = new Matrix4();
  const fromArm = new Matrix4(), toBag = new Matrix4();
  const local = new Vector3();
  const lines = Array.from({length:rows+2},(_,i)=>{
    // The very last line is rolled under the hem and follows it exactly.
    const v=Math.min(i/rows,1);
    const loose=MathUtils.smoothstep(v,.105,.99);
    const fall=v*v;
    return { v, loose, fall, wave:fall*v, yoke:1-MathUtils.smoothstep(v,.12,.49) };
  });
  const across = Array.from({length:columns},(_,i)=>{
    const u=i/panels;
    return { u, cut: 1-MathUtils.smoothstep(u,.42,.85), side:2*u-1,
      sail:.57+.43*Math.cos((u-.46)*Math.PI), selvedge:Math.abs(2*u-1)**3 };
  });
  // The coat doubles back at both shoulders. Rotate each arm about its own
  // pivot, in local garment coordinates, without moving the neck opening.
  const shoulders: {
    arm:Object3D; elbow?:Object3D; pivot:Matrix4; inverse:Matrix4; pose:Matrix4;
    start:Vector3; end:Vector3; axis:Vector3; joint:Vector3; lower:Vector3;
  }[]=[];
  function attach(limbs: ReadonlyArray<{side:number;arm:Object3D;elbow?:Object3D}>, neck:number) {
    shoulders.length=0;
    for (const {side,arm,elbow} of limbs) {
      const pivot=new Matrix4().makeTranslation(arm.position.x,arm.position.y-neck,arm.position.z);
      const start=new Vector3().setFromMatrixPosition(pivot);
      const end=start.clone().add(elbow?.position ?? new Vector3(side*.044,-.221,-.009));
      shoulders[side<0 ? 0 : 1]={arm,elbow,pivot,inverse:pivot.clone().invert(),pose:side<0 ? left : right,
        start,end,axis:new Vector3(),joint:new Vector3(),lower:new Vector3()};
    }
  }
  // Adjacent threads carry part of the load when the arms reach out. Firm
  // shoulders and collar, a soft run into the free skirt and no inverted
  // triangle where the edge used to turn an abrupt corner under the arm.
  const scratch=new Float32Array(p.length);
  const ease=new Float32Array(position.count);
  const lapel: {offset:number; grip:number}[]=[];
  for(let i=0;i<position.count;i++) {
    const v=Math.floor(i/columns)/rows, side=Math.abs(2*(i%columns)/panels-1);
    ease[i]=MathUtils.smoothstep(side,.107,.57)*
      MathUtils.smoothstep(v,.056,.204)*(1-MathUtils.smoothstep(v,.48,.697));
    // Keep the brass and the crossed layers it pierces together, even
    // when a hand is raised above the shoulder during the reel.
    if(p[i*3+2]>.06) {
      const distance=Math.hypot(Math.abs(p[i*3])-.1035,p[i*3+1]+.038);
      if (distance<.081) lapel.push({offset:i*3,grip:1-MathUtils.smoothstep(distance,.027,.081)});
    }
  }
  function easeShoulders() {
    const width=columns*3;
    for (let iteration=0; iteration<6; iteration++) {
      const src=iteration%2 ? scratch : p, dest=iteration%2 ? p : scratch;
      dest.set(src);
      for(let i=columns; i<columns*(rows-1); i++) {
        const weight=ease[i];
        if (!weight) continue;
        const along=(i%columns===0 || i%columns===panels) ? 0 : .108;
        for(let k=i*3;k<i*3+3;k++) {
          const q=src[k]*2;
          dest[k]+=weight*(.225*(src[k-width]+src[k+width]-q)+along*(src[k-3]+src[k+3]-q));
        }
      }
    }
    for(let i=columns, k=i*3; i<columns*(rows-1); i++, k+=3) {
      if (!ease[i]) continue;
      let x=p[k], y=p[k+1], z=p[k+2];
      // Project the fabric over the gathered linen sleeve at its current
      // angle. The forearm stays free to pass through the open front.
      if (Math.abs(x)>.095 && y>-.42) {
        const sleeve=shoulders[x>0 ? 1 : 0];
        if (sleeve) {
          const {start,axis,joint,lower}=sleeve;
          local.set(x,y,z).sub(start);
          const t=MathUtils.clamp(local.dot(axis)/Math.max(.001,axis.lengthSq()),0,1);
          local.addScaledVector(axis,-t);
          const d=local.lengthSq();
          const radius=.064+.029*MathUtils.smoothstep(t,.04,.84)-.011*MathUtils.smoothstep(t,.89,1);
          if (d<radius*radius && d>1e-10) {
            local.multiplyScalar(radius/Math.sqrt(d)-1);
            x+=local.x; y+=local.y; z+=local.z;
          }
          // The turned linen is wider than the shoulder at the crook of
          // a bent elbow. Carry that fold over the slope of the turnback.
          local.set(x,y,z).sub(joint);
          const flex=MathUtils.clamp(local.dot(lower)/Math.max(.001,lower.lengthSq()),0,1);
          local.addScaledVector(lower,-flex);
          const reach=local.lengthSq();
          const cuff=.084-.039*MathUtils.smoothstep(flex,.5,.79);
          if(reach<cuff*cuff && reach>1e-10) {
            local.multiplyScalar(cuff/Math.sqrt(reach)-1);
            x+=local.x; y+=local.y; z+=local.z;
          }
        }
      }
      if(z>0 && y<0 && y>-.32 && Math.abs(x)<.214) {
        const edge=Math.sqrt(Math.max(0,1-(x/.214)**2));
        const shirt=.015+.153*edge;
        z+=Math.max(0,shirt-z)*MathUtils.smoothstep(-y,.018,.069)*
          (1-MathUtils.smoothstep(-y,.204,.32))*MathUtils.smoothstep(z,.005,.029);
      }
      p[k]=x; p[k+1]=y; p[k+2]=z;
    }
  }
  function normals() {
    // Tangents in the two thread directions. Use a one-sided sample along
    // the selvedge and the rolled return so a bright pixel never flips.
    const rowSize=columns*3;
    for (let r=0,k=0; r<lines.length; r++) {
      const up=r ? -rowSize : 0, down=r<rows ? rowSize : 0;
      for (let i=0;i<columns;i++,k+=3) {
        const a=i ? k-3 : k, b=i<panels ? k+3 : k;
        const x=p[b]-p[a], y=p[b+1]-p[a+1], z=p[b+2]-p[a+2];
        const dx=p[k+down]-p[k+up], dy=p[k+1+down]-p[k+1+up], dz=p[k+2+down]-p[k+2+up];
        const nx=y*dz-z*dy, ny=z*dx-x*dz, nz=x*dy-y*dx;
        const length=Math.sqrt(nx*nx+ny*ny+nz*nz);
        if (length<1e-10) continue;
        n[k]=nx/length; n[k+1]=ny/length; n[k+2]=nz/length;
      }
    }
    normal.needsUpdate=true;
  }
  // With one arm reaching forward the short side sweeps between the
  // journal and the gardener. The body is a second contact surface.
  // Leave space for the leather sling, the buckle and a rising thigh.
  function fitWaist(padding:number) {
    for(let k=columns*6*3; k<p.length; k+=3) {
      const x=p[k],h=-p[k+1],z=p[k+2];
      if(h<.154 || h>.744 || Math.abs(x)>.265 || Math.abs(z)>.227) continue;
      const low=MathUtils.smoothstep(h,.344,.503);
      const wide=.208+.023*low, deep=.176+.021*low;
      const distance=Math.sqrt(x*x/(wide*wide)+z*z/(deep*deep));
      if(distance<.001 || distance>1+padding) continue;
      const weight=MathUtils.smoothstep(h,.154,.292)*(1-MathUtils.smoothstep(h,.54,.744));
      const pressure=Math.min(.55, (1+padding)/distance-1)*weight;
      p[k]+=pressure*x;
      p[k+2]+=pressure*z;
    }
  }
  // The book has a rigid back. Include the buckle loops and piping,
  // then ease the wool off the four edges of the case.
  function seatBook(matrix: Matrix4['elements'], neck: number) {
    for (let i=columns*6; i<position.count; i++) {
      const k=3*i;
      if (p[k]<-.22) continue;
      local.set(p[k],p[k+1]+neck,p[k+2]).applyMatrix4(toBag);
      const d=.096-local.z;
      if (d<=0 || local.x<-.22 || local.x>.22) continue;
      const side=1-MathUtils.smoothstep(Math.abs(local.x),.147,.22);
      const height=1-MathUtils.smoothstep(Math.abs(local.y+.012),.165,.242);
      const clamp=d*side*height;
      p[k]+=matrix[8]*clamp; p[k+1]+=matrix[9]*clamp; p[k+2]+=matrix[10]*clamp;
    }
  }

  function update(clock:number, loads:TravelLoads, bag:Object3D, neck:number, reduced:boolean) {
    for (const sleeve of shoulders) {
      if (!sleeve) continue;
      const {arm,elbow,pivot,inverse,pose,axis,start,end,joint,lower} = sleeve;
      pose.copy(pivot).multiply(fromArm.makeRotationFromQuaternion(arm.quaternion)).multiply(inverse);
      joint.copy(end).applyMatrix4(pose);
      axis.copy(joint).sub(start);
      lower.set(Math.sign(start.x)*.008,-.174,.009);
      if(elbow) lower.applyQuaternion(elbow.quaternion);
      lower.applyQuaternion(arm.quaternion);
    }
    bag.updateMatrix();
    toBag.copy(bag.matrix).invert();
    const matrix=bag.matrix.elements;
    const {air,turn,trail,rise,bounce,cross,surge}=loads;
    const wind=Math.max(0,air+.21*surge);
    const strength=reduced ? 0 : .34+.66*air;
    const gust=strength*Math.sin(clock*1.65);
    for (let row=0, index=0; row<lines.length; row++) {
      const {v,loose,fall,wave,yoke}=lines[row];
      const twist=MathUtils.lerp(turn,trail,loose);
      const breeze=Math.sin(clock*2.83-v*5.62)*strength;
      const billow=.047*breeze+.241*wind+.083*rise;
      const throwBack=fall*(.29*twist+.106*cross-.057*wind+.049*gust);
      const lift=fall*(.148*wind+.116*rise+.038*bounce+.078*twist*twist);
      for(let col=0; col<columns; col++,index++) {
        const k=index*3;
        const {u,cut,side,sail,selvedge}=across[col];
        let x=original[k], y=original[k+1], z=original[k+2];
        const grip=weights[index*2]+weights[index*2+1];
        if (grip>0) {
          local.set(x,y,z).applyMatrix4(weights[index*2] ? left : right);
          // A sleeve can push against the cloth, but cannot pull the edge
          // under the arm. Free the facing progressively on the backswing.
          const pull=MathUtils.smoothstep(z-local.z,.02,.17);
          const facing=MathUtils.smoothstep(z,-.083,.117);
          const tension=grip*(1-pull*facing*.71);
          x+=tension*(local.x-x);
          y+=tension*(local.y-y)*(1-.48*pull);
          z+=tension*(local.z-z);
          z-=.107*pull*selvedge*loose;
        }
        if (loose>0) {
          // A long wave rolls down the wool as the body changes direction.
          // Shorter waves catch up along the two unweighted outer edges.
          const ripple=Math.sin(10*u+v*6-clock*4.4+twist*2)*strength;
          const flutter=Math.sin(24*u+6*v-clock*7.2+.63*ripple)*(.47+selvedge*.53)*strength;
          // The short panel above the satchel is sheltered from the wind.
          // Keep some weight in its hem even during a sprint.
          const tether=.24+.76*cut;
          const free=(1-yoke*.73)*tether;
          const sweep=free*fall;
          const curve=side*(.069*wind+.053*rise+.024*ripple);
          x+=free*throwBack+sweep*curve;
          y+=free*lift+wave*free*(.041*ripple+.033*flutter-.066*side*twist);
          z-=sweep*(sail*billow+.049*ripple+.034*flutter+.086*side*twist+.055*wind*selvedge);
          // Seat the wool against the local leather backplate. The soft
          // clearance at the flap lets the free corner slip away as it lifts.
          if(x>-.22 && y<-.15 && y>-.81) {
            local.set(x,y+neck,z).applyMatrix4(toBag);
            const depth=.095-local.z;
            if (depth>0 && local.x>-.25 && local.x<.25) {
              const across=1-MathUtils.smoothstep(Math.abs(local.x),.118,.247);
              const along=1-MathUtils.smoothstep(Math.abs(local.y+.022),.123,.248);
              const contact=Math.min(.087,depth)*across*along;
              x+=matrix[8]*contact; y+=matrix[9]*contact; z+=matrix[10]*contact;
            }
          }
        }
        p[k]=x; p[k+1]=y; p[k+2]=z;
      }
    }
    easeShoulders();
    fitWaist(.044);
    seatBook(matrix, neck);
    // The bottom of the book pushes on a broad fold. Share the pressure
    // across neighbouring threads, without pulling on the shoulder seams.
    const width=columns*3;
    for(let pass=0; pass<4; pass++) {
      const source=pass%2 ? scratch : p, output=pass%2 ? p : scratch;
      output.set(source);
      for(let r=10; r<rows; r++) {
        const strength=.22*MathUtils.smoothstep(r,10,15)*(1-MathUtils.smoothstep(r,23,26));
        for(let i=Math.floor(columns*.34); i<columns; i++) {
          const w=strength*(1-across[i].cut);
          if (!w) continue;
          for(let k=3*(r*columns+i); k<3*(r*columns+i+1); k++) {
            const mid=source[k]*2;
            const horizontal=(i===panels ? 0 : .57*(source[k-3]+source[k+3]-mid));
            output[k]+=w*(source[k-width]+source[k+width]-mid+horizontal);
          }
        }
      }
    }
    fitWaist(0);
    seatBook(matrix, neck);
    for(const {offset,grip} of lapel) for(let i=offset;i<offset+3;i++) {
      p[i]+=grip*(original[i]-p[i]);
    }
    position.needsUpdate=true;
    normals();
  }
  return {attach, update};
}
