import { MathUtils } from 'three';
import type { Footfall, GardenerTravel } from '../assets/CharacterVisual';
import type { createGardenerFigure } from '../assets/GardenerFigure';
import { placeBoot } from '../assets/WaltzPose';
import { groundLevel, sampleFloor, type FloorSample } from './ElevationSurface';

const { smoothstep: ease, lerp, damp, clamp } = MathUtils;
const tau = Math.PI * 2;
const hip = .77, sole = .078, heel = -.078, toe = .146;
type Figure = ReturnType<typeof createGardenerFigure>;

// Hermite segment, with tangents in units per whole swing. In particular
// the boot travels backwards at exactly ground speed at both joins.
function arc(t: number, a: number, b: number, p: number, q: number, v = 0, w = 0) {
  const u = (t - a) / (b - a);
  return lerp(p, q, u*u*(3-2*u)) + u*(1-u)*(b-a)*((1-u)*v-u*w);
}

function bottom(pitch: number) {
  return sole * Math.cos(pitch) + (pitch > 0 ? toe : heel) * Math.sin(pitch);
}

// Rotate around the leather that's touching the floor, not the ankle.
function rock(pitch: number) {
  return (pitch > 0 ? toe : heel) * (1 - Math.cos(pitch)) + sole * Math.sin(pitch);
}

class Boot {
  x = 0;
  y = sole;
  z = 0;
  pitch = 0;
  readonly ground: FloorSample = { level: groundLevel, footing: 'earth' };
  elevation = 0;
  contactHeight = 0;
  private locked = false;
  private markX = 0;
  private markZ = 0;
  private driftX = 0;
  private driftZ = 0;
  private takeoff = 0;
  private previous = 0;
  private readonly brake = { x: 0, y: 0, z: 0, pitch: 0, delay: 0, lift: 0 };

  release() {
    this.locked = false;
    this.driftX = this.driftZ = this.takeoff = 0;
  }

  stop(first: boolean) {
    const from = this.brake;
    from.x = this.x;
    from.y = this.y - this.elevation;
    from.z = this.z;
    from.pitch = this.pitch;
    from.delay = first ? 0 : .103;
    from.lift = .06 * ease(Math.abs(from.z), .025, .26) * (1 - ease(this.contactHeight, 0, .09));
    this.release();
  }

  settle(age: number, side: number) {
    const from = this.brake;
    const u = ease(age - from.delay, 0, .164);
    this.x = lerp(from.x, side * .092, u);
    this.z = lerp(from.z, side * .029, u);
    this.pitch = lerp(from.pitch, 0, u);
    this.y = bottom(this.pitch) + (from.y - bottom(from.pitch))*(1-u) + Math.sin(u*Math.PI)*from.lift;
  }

  /** Stance runs from heel strike through flat foot to toe-off. In swing
   * the heel recovers first, then the knee leads the boot through. */
  stride(side: number, phase: number, gait: GardenerStride, travel: Readonly<GardenerTravel>) {
    const { cycle, stance, run, sprint, weight, airborne } = gait;
    const reach = stance * cycle;
    const front = reach * (.406 - .084*run);
    const back = front - reach;
    const width = side * (.092 - weight * (.012 + .012 * run));
    const heelPitch = -.18 + .12*run;
    const toePitch = .57 + .29*run;
    const z = front - phase * cycle;
    let roll: number, lift: number, forward: number;
    // Keep the swing's starting phase even if the player changes speed
    // halfway through it. A new stride length affects the next push-off.
    if (!weight || phase < this.previous) this.takeoff = 0;
    this.previous = phase;
    if (!this.takeoff && phase >= stance) this.takeoff = stance;
    const s = this.takeoff ? Math.max(0, (phase - this.takeoff) / (1 - this.takeoff)) : 0;
    if (s === 0) {
      const t = phase / stance;
      forward = z;
      lift = 0;
      roll = heelPitch * (1 - ease(t, 0, .25)) + toePitch * ease(t, .55, 1);
    } else {
      const swing = cycle - reach;
      const start = back + rock(toePitch), end = front + rock(heelPitch);
      const tuck = start - .038 - .065*run - .013*sprint;
      const extend = end + .06 + .071*run + .018*sprint;
      // Lift over the grass. On a run the heel folds much further up the
      // back of the leg than it does on a stroll.
      const crest = bottom(toePitch) + .04 + .137*run + .068*sprint;
      const pass = .133 + .096*run + .074*sprint;
      const reachY = .118 + .076*run + .025*sprint;
      const y = s < .32 ? arc(s, 0, .32, bottom(toePitch), crest, .15 + 1.22*run + .52*sprint) :
        s < .57 ? arc(s, .32, .57, crest, pass, 0, -.14 - .37*run) :
        s < .83 ? arc(s, .57, .83, pass, reachY, -.14 - .37*run, -.12 - .06*run) :
        arc(s, .83, 1, reachY, bottom(heelPitch), -.12 - .06*run, -.24 - .45*run);
      roll = s < .22 ? arc(s, 0, .22, toePitch, .71 + .57*run) :
        s < .85 ? arc(s, .22, .85, .71 + .57*run, heelPitch - .075) :
        arc(s, .85, 1, heelPitch - .075, heelPitch);
      lift = Math.max(0, y - bottom(roll));
      const through = 1.46 + .72*run;
      forward = (s < .17 ? arc(s, 0, .17, start, tuck, -swing) :
        s < .54 ? arc(s, .17, .54, tuck, .066, 0, through) :
        s < .84 ? arc(s, .54, .84, .066, extend, through) :
        arc(s, .84, 1, extend, end, 0, -swing)) - rock(roll);
    }

    // Retain the actual print in world space during turns and changes in
    // speed. A reversal can take a print beyond reach: let it peel away.
    if (s === 0 && weight > .95 && !airborne) {
      const cos = Math.cos(travel.yaw), sin = Math.sin(travel.yaw);
      if (!this.locked) {
        this.markX = travel.x + width*cos + forward*sin;
        this.markZ = travel.z - width*sin + forward*cos;
        this.locked = true;
      }
      const dx = this.markX - travel.x, dz = this.markZ - travel.z;
      const lateral = dx*cos - dz*sin - width, along = dx*sin + dz*cos - forward;
      this.driftX = clamp(lateral, -.052, .052);
      this.driftZ = clamp(along, -.055, .055);
    } else {
      this.locked = false;
    }
    const pin = weight * (1 - ease(s, 0, .29));
    const liftWeight = weight * lerp(.27, 1, ease(gait.cycle, .38, 1.18));
    this.pitch = roll * liftWeight;
    this.x = width + this.driftX * pin;
    this.y = bottom(this.pitch) + lift * liftWeight;
    this.z = forward * weight + rock(this.pitch) + this.driftZ * pin + side*.029*(1-weight);
  }
}

/** One shared motion state for the boots, upper body, scarf and sounds.
 * Angles are local to +Z forward, distances are in metres. */
export class GardenerStride {
  readonly boots = [new Boot(), new Boot()];
  private readonly contact: Footfall = { x: 0, z: 0, side: 1 };
  private readonly track: GardenerTravel = { x: 0, z: 0, yaw: 0, up: 0, clearance: 0, bloomLeap: false };
  footfall: Footfall | null = null;
  pace = 0;
  weight = 0;
  cycle = 1;
  stance = .56;
  stride = 0;
  run = 0;
  sprint = 0;
  turn = 0;
  acceleration = 0;
  airborne = 0;
  vertical = 0;
  landing = 0;
  clearance = 0;
  twirl = 0;
  spin = 0;
  lead = 1;
  private phase = 0;
  private yaw?: number;
  private speed = 0;
  private cadenceSpeed = 0;
  private engaged = 0;
  private grounded = true;
  private airTime = 0;
  private landingAge = 1;
  private stopping = 1;
  private leapAge = 1;
  private impact = 0;
  private terrain = 0;
  private pivot = 0;

  reset() {
    this.yaw = undefined;
    this.footfall = null;
    this.grounded = true;
    this.landingAge = this.leapAge = this.stopping = 1;
    this.pace = this.turn = this.sprint = this.acceleration = this.vertical = this.airborne = 0;
    this.weight = this.phase = this.engaged = this.speed = this.pivot = this.airTime = this.terrain = 0;
    for (const boot of this.boots) boot.release();
  }

  update(dt: number, movement: number, grounded: boolean, sprinting: boolean, reduced: boolean,
    travel?: Readonly<GardenerTravel>) {
    this.footfall = null;
    const speed = movement * 8;
    if (!travel) {
      // Preview actors have no traversal controller.
      this.track.z += speed * dt;
      this.track.up = grounded ? 0 : 4.8 - 12 * this.airTime;
      travel = this.track;
    }
    const delta = travel.yaw - (this.yaw ?? travel.yaw);
    const turn = Math.atan2(Math.sin(delta), Math.cos(delta));
    this.yaw = travel.yaw;
    this.turn = damp(this.turn, reduced || !dt ? 0 : clamp(turn / (dt * 5), -1, 1), 12, dt);
    this.pivot += clamp(turn, -dt * 3.2, dt * 3.2);
    this.acceleration = reduced ? 0 : clamp(this.acceleration * Math.exp(-6.8*dt) + (speed-this.speed)/5, -1, 1);
    const moving = speed > .08;
    // The raised foot comes in first, the supporting boot takes a short
    // recovery step. The player collision capsule still stops immediately.
    if (!moving && this.speed > .08 && this.grounded && grounded && this.engaged > .15) {
      const first = this.boots[0].contactHeight > this.boots[1].contactHeight;
      this.boots[0].stop(first);
      this.boots[1].stop(!first);
      this.stopping = 0;
    }
    this.stopping = moving || !grounded ? 1 : this.stopping + dt;
    this.speed = speed;
    this.pace = damp(this.pace, movement, 14, dt);
    this.sprint = damp(this.sprint, sprinting ? ease(speed, 5.2, 8) : 0, 12, dt);
    this.clearance = travel.clearance;
    if (!grounded && this.grounded) this.lead = this.stride > 0 ? 1 : -1;
    const touched = grounded && !this.grounded;
    if (touched) {
      this.landingAge = 0;
      this.impact = .45 + .55 * ease(this.airTime, .13, .52);
    }
    if (travel.bloomLeap && !reduced) this.leapAge = 0;
    this.airTime = grounded ? 0 : this.airTime + dt;
    this.landingAge = grounded ? this.landingAge + dt : 1;
    this.leapAge = grounded ? 1 : this.leapAge + dt;
    this.spin = this.leapAge < .67 ? tau * ease(this.leapAge, 0, .67) : 0;
    this.twirl = Math.sin(Math.min(1, this.leapAge / .67) * Math.PI) ** 2;
    this.landing = this.impact * ease(this.landingAge, 0, .069) * (1-ease(this.landingAge, .069, .30));
    this.vertical = damp(this.vertical, clamp(travel.up / 4.8, -1, 1), 21, dt);
    // Stretch for the ground before impact and transfer weight into the knees.
    this.airborne = grounded ? 0 : ease(this.airTime, 0, .126) *
      (travel.up >= 0 || travel === this.track ? 1 : ease(this.clearance, 0, .73));
    // Choose the landing leg when both legs are in the airborne pose.
    // Waiting for impact to change phase would snap the trailing foot.
    if (this.airborne === 1) this.phase = this.lead > 0 ? 0 : .5;
    this.grounded = grounded;

    if (moving) {
      // One cycle contains two footfalls. Cap contact distance at leg reach,
      // so a long running stride gains a flight instead of skating.
      // Ease the shape independently of the distance clock. A sprint
      // toggle must not instantly put a swinging knee on the other arc.
      const v = this.cadenceSpeed = this.engaged ? damp(this.cadenceSpeed, speed, 12, dt) : speed;
      const rate = Math.min(2.55, 1.32 + .605*v) + 1.7*ease(v, 2.45, 8) +
        .24*ease(v, 2, 4)*(1-ease(v, 6, 8));
      this.cycle = Math.max(.31, 2*v / rate);
      this.run = ease(v, 1.62, 4.8);
      this.stance = Math.min(.573, (.68 + .042*this.run) / this.cycle);
      if (!this.engaged) this.phase = this.stance * .32;
    }
    this.engaged = clamp(this.engaged + dt * (moving ? 7.8 : -5.4), 0, 1);
    this.weight = ease(this.engaged, 0, 1);
    const previous = this.phase;
    if (grounded && moving && !touched) this.phase += dt * Math.min(2.22, speed / this.cycle);
    if (grounded && this.engaged === 1 && Math.floor(previous*2) !== Math.floor(this.phase*2)) {
      this.contact.side = this.phase >= 1 ? 1 : -1;
      this.footfall = this.contact;
    }
    this.phase %= 1;
    this.stride = Math.cos(tau * (this.phase + .062*this.run));

    for (let i = 0; i < 2; i++) {
      const boot = this.boots[i], side = 2*i - 1;
      const phase = (this.phase + (i ? 0 : .5)) % 1;
      if (this.stopping < .27) boot.settle(this.stopping, side);
      else boot.stride(side, phase, this, travel);
      if (this.airborne) {
        const front = this.lead === side;
        const rise = ease(this.vertical, -.82, .72);
        const pitch = front ? .048 + .35*rise : .62 + .44*rise;
        boot.pitch = lerp(boot.pitch, pitch, this.airborne);
        boot.y = lerp(boot.y, front ? .13 + rise*.117 : .215 + rise*.083, this.airborne);
        boot.z = lerp(boot.z, front ? .112 + rise*.077 : -.21 - rise*.154, this.airborne);
        boot.x += side * this.airborne * (.039 + .079*this.twirl);
      } else if (grounded && !moving && !reduced) {
        // A small pickup of the inside foot when turning toward a friend.
        const pickup = Math.max(0, side * Math.sin(this.pivot*4.9)) ** 2 * Math.abs(this.turn);
        boot.y += .044 * pickup;
        boot.z += .05 * pickup;
      }
      const cos = Math.cos(travel.yaw), sin = Math.sin(travel.yaw);
      const z = boot.z - rock(boot.pitch) + .034;
      const xMark = travel.x + boot.x * cos + z * sin;
      const zMark = travel.z - boot.x * sin + z * cos;
      // Clear the riser on the way in. Once standing, only the boot's
      // own width should influence which side of an edge supports it.
      if (travel.surfaces) sampleFloor(boot.ground, xMark, zMark, travel.surfaces, .074 + .131*this.weight);
      else { boot.ground.level = groundLevel; boot.ground.footing = 'earth'; }
      boot.elevation = (boot.ground.level - (travel.level ?? groundLevel)) * (1 - this.airborne);
      boot.contactHeight = boot.y - bottom(boot.pitch);
      boot.y += boot.elevation;
      if (this.footfall?.side === side) {
        this.contact.x = xMark;
        this.contact.z = zMark;
        this.contact.level = boot.ground.level;
        this.contact.footing = boot.ground.footing;
      }
    }
    this.terrain = (this.boots[0].elevation + this.boots[1].elevation)*.5;
  }

  solve({ root, limbs }: Figure, crouch: number, sway: number, reach: number) {
    const walking = this.weight * (1 - this.airborne);
    const wave = Math.cos(tau*2*this.phase);
    const passing = Math.cos(tau*(this.phase - .5*this.stance));
    const walk = lerp(.759, .729 - wave*.023, ease(this.cycle, .35, 1.18));
    const run = .706 + this.sprint*.012 - (.046 + .009*this.sprint)*(2*passing*passing-1);
    const rest = .764 - (1-Math.cos(crouch))*.69;
    const x = sway + passing * walking * (.026 - .015*this.run);
    const z = reach + .013*this.acceleration;
    let height = this.terrain + lerp(rest, lerp(walk, run, this.run), walking) -
      this.landing*(.11 - .057*walking) - .024*Math.abs(this.turn)*(1-walking);
    // Soften the last few millimetres of extension. A moving knee must
    // never switch between a full lock and a deep bend in one frame.
    for (let i = 0; i < 2; i++) {
      const b = this.boots[i], { thigh, knee, ankle } = limbs[i];
      const dx = b.x - thigh.position.x - x, dz = b.z - z;
      const length = -knee.position.y - ankle.position.y - .002;
      const limit = b.y + Math.sqrt(Math.max(0, length*length - dx*dx - dz*dz));
      const band = .034 * walking;
      const overlap = Math.max(0, band - Math.abs(limit - height));
      height = Math.min(height, limit) - (band > 0 ? .25 * overlap*overlap / band : 0);
    }
    root.position.set(x, height - hip, z);
    root.rotation.set(0, this.spin, 0);
    for (let i = 0; i < 2; i++) {
      const b = this.boots[i], { side, thigh, knee, ankle } = limbs[i];
      placeBoot(thigh, knee, ankle, b.x - x, b.y - root.position.y, b.z - z, b.pitch,
        side * (.034 + .18*crouch + .07*this.landing));
      ankle.rotateY(side * (.103 + .035*side) * (1-this.weight) * (1-this.airborne));
    }
  }
}
