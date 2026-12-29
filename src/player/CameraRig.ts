import { MathUtils, PerspectiveCamera, Vector3, Vector4 } from 'three';
import type { Object3D, Scene } from 'three';
import { waltzStep } from '../content/waltzSteps';
import { CameraObstacles } from './CameraObstacles';
import type { Input, LookDelta } from '../core/Input';
import type { RestorationView } from '../entities/Interactable';

const CAMERA_OFFSET = new Vector3();
const LOOK_TARGET = new Vector3();
const FOCUS_POINT = new Vector3();
const BLENDED_TARGET = new Vector3();
const LERP_TARGET = new Vector3();

const FOCUS_TARGET_LERP = 0.11;
const FOCUS_DISTANCE_PULL = 1.18;
const FOCUS_HEIGHT_LIFT = 0.32;
const WALKING_DISTANCE = 5.35;
const WALKING_PITCH = -.22;
const PORTRAIT_DISTANCE = 1.05;

export class CameraRig {
  yaw = Math.PI;
  pitch = WALKING_PITCH;
  private distance = WALKING_DISTANCE;
  private readonly height = 1.62;
  private focusTarget: Vector3 | null = null;
  private focusOnPoint = false;
  private smoothedFocusTarget = new Vector3();
  private hasSmoothedFocusTarget = false;
  private desiredFocusStrength = 0;
  private focusStrength = 0;
  private obstacles: CameraObstacles | null = null;
  private readonly orbitPosition = new Vector3();
  private boomLength = 0;
  private conversationAngle?: number;
  private speaker?: Object3D;
  private storyDistance = 0;
  private danceAngle?: number;
  private turnTarget?: number;
  private walk?: { direction: number; basis: number; age: number };
  private manualHold = 0;
  private centerTarget?: number;
  private centerHeading?: { basis: number; angle?: number };
  private snapCenter = false;
  private greetingAge = Infinity;
  private greetingMix = 0;
  private reveal?: Vector3;
  private view?: RestorationView;
  private shotYaw = 0;

  private readonly gardenFocus = new Vector4();

  constructor(private readonly camera: PerspectiveCamera) {
    camera.userData.gardenFocus = this.gardenFocus;
  }

  private clearForeground(point: Vector3, radius: number) {
    this.gardenFocus.set(point.x, point.y, point.z, radius);
  }

  setScene(scene: Scene): void {
    this.obstacles = new CameraObstacles(scene);
  }

  applyLook(delta: LookDelta): void {
    if (delta.x || delta.y) this.takeControl();
    const turn = delta.x * .0022;
    this.yaw -= turn;
    // A small look adjustment should steer by just that amount, without
    // suddenly adding the entire automatic turn to the player's heading.
    if (this.walk) this.walk.basis -= turn;
    if (this.centerHeading) this.centerHeading.basis -= turn;
    this.pitch = MathUtils.clamp(this.pitch - delta.y * 0.0016, -1.1, 0.26);
  }

  applyZoom(delta: number): void {
    if (delta) this.takeControl();
    this.distance = MathUtils.clamp(this.distance * Math.exp(delta), PORTRAIT_DISTANCE, WALKING_DISTANCE);
  }

  private stopCentering(): void {
    this.centerTarget = undefined;
    this.snapCenter = false;
  }

  private releaseWalk(): void {
    this.walk = undefined;
    this.centerHeading = undefined;
    this.stopCentering();
  }

  private takeControl(): void {
    this.cancelTurn();
    this.stopCentering();
    this.manualHold = 1.25;
  }

  /** Keep the stick's world heading while easing the lens into a diagonal.
   * Feeding the changing camera yaw back to movement every frame would turn
   * a held diagonal into a circle. A fresh direction uses the new view. */
  walkYaw(input: Pick<Input, 'getVirtualMove' | 'isDown'>, delta: number, enabled: boolean, movingOnGround = true): number {
    this.manualHold = Math.max(0, this.manualHold - delta);
    const stick = input.getVirtualMove();
    const right = stick.x + Number(input.isDown('KeyD')) - Number(input.isDown('KeyA'));
    const forward = stick.y + Number(input.isDown('KeyW')) - Number(input.isDown('KeyS'));
    const angle = Math.atan2(right, forward);
    const side = Math.abs(angle);
    const moving = Math.hypot(right, forward) >= .22;
    // A recenter must not turn held back or strafe input into a U-turn.
    // Keep that course until the stick is released or steered elsewhere.
    if (this.centerHeading) {
      const held = this.centerHeading.angle ??= angle;
      const change = Math.abs(Math.atan2(Math.sin(angle - held), Math.cos(angle - held)));
      if (moving && change < .6) {
        return MathUtils.lerp(this.centerHeading.basis, this.yaw, MathUtils.smoothstep(change, .08, .6));
      }
      this.centerHeading = undefined;
    }
    // Leave precise nudges, strafing and backing up alone.
    if (!enabled || this.centerTarget !== undefined || this.reveal || this.turnTarget !== undefined ||
        !moving || side < .14 || side > 1.36) {
      this.walk = undefined;
      return this.yaw;
    }
    const direction = Math.sign(angle);
    if (this.walk?.direction !== direction) this.walk = { direction, basis: this.yaw, age: 0 };
    const walk = this.walk;
    // At 45° the lens follows by 27°. Taper to zero at both edges so
    // rolling the stick toward forward or strafe smoothly hands the
    // heading back to the player without pulling the lens back with it.
    const arc = Math.min(.6 * side, .84 * (side - .14), 1.5 * (1.36 - side));
    if ((walk.basis - this.yaw) * direction > arc) return this.yaw + direction * arc;
    if (movingOnGround && !this.manualHold && this.distance >= 3) {
      walk.age += delta;
      const ease = MathUtils.smoothstep(walk.age, .16, .48);
      this.yaw = MathUtils.damp(this.yaw, walk.basis - direction * arc, 2.4 * ease, delta);
    }
    return walk.basis;
  }

  /** An explicit request can face the gardener's direction even when
   * automatic following is off. Preserve the player's zoom. */
  recenter(facingYaw: number, reducedMotion: boolean): void {
    this.takeControl();
    this.centerHeading ??= { basis: this.walk?.basis ?? this.yaw };
    this.walk = undefined;
    const turn = facingYaw + Math.PI - this.yaw;
    const target = this.yaw + Math.atan2(Math.sin(turn), Math.cos(turn));
    if (reducedMotion) {
      this.yaw = target;
      this.pitch = WALKING_PITCH;
      this.snapCenter = true;
    } else {
      this.centerTarget = target;
    }
  }

  faceWalk(direction: Vector3, delta: number): void {
    this.releaseWalk();
    this.cancelTurn();
    const turn = Math.atan2(-direction.x, -direction.z) - this.yaw;
    const ease = 1 - Math.exp(-4.2 * delta);
    this.yaw += MathUtils.clamp(Math.atan2(Math.sin(turn), Math.cos(turn)) * ease, -2.5 * delta, 2.5 * delta);
    this.pitch += (WALKING_PITCH - this.pitch) * ease;
    this.distance += (WALKING_DISTANCE - this.distance) * ease;
  }

  /** A short final leg or an in-place Walk can end facing away from the site. */
  faceSite(visitor: Vector3, site: Vector3, gateYaw?: number) {
    const x = visitor.x - site.x, z = visitor.z - site.z;
    const range = Math.hypot(x, z);
    if (range < .4) return;
    this.releaseWalk();
    let bearing = Math.atan2(x, z);
    if (gateYaw !== undefined) {
      // Walk there ends with the gardener in front of the painted doorway.
      // Settle over the shoulder that shows the wider face of the arch.
      const side = Math.sign(Math.sin(2 * (gateYaw - bearing))) || 1;
      const gap = Math.min(1.18, 2.1 * this.camera.aspect);
      bearing += side * Math.asin(Math.min(.58, gap / range));
    }
    const turn = bearing - this.yaw;
    this.turnTarget = this.yaw + Math.atan2(Math.sin(turn), Math.cos(turn));
  }

  /** Prefer the outstretched hand when both shoulders are clear. Pick the
   * shoulder once so a hopping bird cannot keep turning the camera. */
  greet(visitor: Vector3, friend: Vector3): void {
    this.cancelTurn();
    this.releaseWalk();
    this.greetingAge = 0;
    const dx = visitor.x - friend.x, dz = visitor.z - friend.z;
    const relative = this.yaw - Math.atan2(dx, dz);
    const angle = Math.atan2(Math.sin(relative), Math.cos(relative));
    const shoulder = Math.asin(Math.min(.84, 1.48 / Math.max(.1, Math.hypot(dx, dz))));
    if (Math.abs(angle) >= shoulder) return;
    const side = angle < 0 ? -1 : 1;
    let best = -Infinity;
    // Check the arc too. A trunk in the middle of a turn could otherwise
    // bring the camera all the way up against the gardener's back.
    for (const offset of [side * shoulder, -side * shoulder, side * shoulder * .65, -side * shoulder * .65]) {
      const turn = offset - angle;
      if (Math.abs(turn) > 1) continue;
      let room = this.distance;
      for (const fraction of [.4, .72, 1]) {
        const yaw = this.yaw + turn * fraction;
        const radius = this.distance * Math.cos(this.pitch);
        LERP_TARGET.set(visitor.x + Math.sin(yaw) * radius, this.camera.position.y,
          visitor.z + Math.cos(yaw) * radius);
        this.obstacles?.constrain(visitor, LERP_TARGET);
        room = Math.min(room, LERP_TARGET.distanceTo(visitor));
      }
      const score = room + Math.abs(offset) - .32 * Math.abs(turn) + (offset < 0 ? .19 : 0);
      if (score > best) {
        best = score;
        this.turnTarget = this.yaw + turn;
      }
    }
  }

  /** A trail can end facing away from what just came to life. Look back
   * over the nearer shoulder, leaving space beside the gardener. */
  lookBack(subject: Vector3, view?: RestorationView, visitor?: Vector3): void {
    this.releaseWalk();
    this.turnTarget = undefined;
    this.reveal = subject;
    this.view = view;
    // Pick one shoulder for the whole shot. A player standing squarely in
    // front of the latch or bell must not mask the thing they just fixed.
    this.shotYaw = view?.front ?? 0;
    if (visitor && view) {
      const relative = Math.atan2(visitor.x-subject.x, visitor.z-subject.z) - this.shotYaw;
      if (Math.cos(relative) > .57) this.shotYaw -= Math.sign(Math.sin(relative) || 1) * .55;
    }
  }

  cancelTurn(): void {
    this.greetingAge = Infinity;
    this.turnTarget = undefined;
    this.reveal = undefined;
    this.view = undefined;
  }

  setFocus(target: Vector3 | null, strength = 0, point = false): void {
    if (target) this.focusOnPoint = point;
    this.focusTarget = target;
    this.desiredFocusStrength = target ? strength : 0;
  }

  arrive(targetPosition: Vector3, facingYaw: number): void {
    this.cancelTurn();
    this.releaseWalk();
    this.manualHold = 0;
    this.yaw = facingYaw + Math.PI;
    this.pitch = WALKING_PITCH;
    this.setFocus(null);
    this.focusStrength = 0;
    this.greetingMix = 0;
    this.hasSmoothedFocusTarget = false;
    this.update(targetPosition, 0, true);
  }

  /** Compose a portrait inside the space the actual storybook leaves free.
   * Shift the lens rather than rotating a wide lens across the speaker's face. */
  frameConversation(visitor: Vector3, subject: Object3D, delta: number, reducedMotion: boolean, height: number,
    book?: Pick<DOMRect, 'left' | 'top' | 'width'>, scale = 1, guests: readonly { object: Object3D }[] = [],
    gestureWidth = .85): void {
    this.releaseWalk();
    const speaker = subject.getWorldPosition(new Vector3());
    const direct = Math.atan2(visitor.x - speaker.x, visitor.z - speaker.z);
    const width = height * this.camera.aspect;
    const stacked = book ? book.left < .30 * width : this.camera.aspect < 1;
    const space = stacked ? Math.max(.28, (book?.top ?? height*.40)/height) : 1;
    const side = stacked ? 1 : (book?.left ?? width*.50) / width;
    const field = 2*Math.tan(MathUtils.degToRad(this.camera.fov * .5));
    const distance = scale * (.135 + Math.max((stacked ? .944 : 1.08) / space, gestureWidth / (this.camera.aspect*side)) / field);
    FOCUS_POINT.copy(speaker).y += 1.533 * scale;
    const cut = this.speaker !== subject;
    if (cut) {
      this.speaker = subject;
      // Keep the viewer on the same side until the other friend replies.
      let best = -Infinity;
      for (const offset of [.29, -.29, .56, -.56, .94, -.94]) {
        const angle = direct + offset;
        LERP_TARGET.set(speaker.x + Math.sin(angle) * distance, FOCUS_POINT.y + .04,
          speaker.z + Math.cos(angle) * distance);
        this.obstacles?.constrain(FOCUS_POINT, LERP_TARGET, subject);
        const clearance = Math.min(distance, LERP_TARGET.distanceTo(FOCUS_POINT));
        // A near friend or the gardener can stand anywhere along the
        // sight line, especially after Ferrin has joined Juniper.
        const sin = Math.sin(angle), cos = Math.cos(angle);
        const foreground = (p: Vector3, radius: number) => {
          const x = p.x - speaker.x, z = p.z - speaker.z;
          const along = x * sin + z * cos;
          if (along < 0) return 0;
          const gap = Math.hypot(x * cos - z * sin, Math.max(0, along - clearance));
          return Math.max(0, radius - gap);
        };
        let blocked = foreground(visitor, .48);
        for (const { object } of guests) {
          if (object !== subject && object.visible) blocked += foreground(object.position, .68);
        }
        const score = clearance - blocked * 2 - Math.abs(offset)*.09;
        if (score > best) {
          this.conversationAngle = offset;
          best = score;
        }
        if (!blocked && clearance > distance - .02) break;
      }
      this.storyDistance = distance * 1.085;
    }
    this.storyDistance = reducedMotion ? distance : MathUtils.damp(this.storyDistance, distance, 2.32, delta);
    const bearing = direct + (this.conversationAngle ?? .29);
    this.camera.position.set(speaker.x + Math.sin(bearing)*this.storyDistance, FOCUS_POINT.y+.052,
      speaker.z + Math.cos(bearing)*this.storyDistance);
    this.obstacles?.constrain(FOCUS_POINT, this.camera.position, subject);
    this.camera.lookAt(FOCUS_POINT);
    this.clearForeground(FOCUS_POINT, .86 * scale);
    const eyeX = stacked ? .5 : side*.55;
    const eyeY = stacked ? space*.49 : .405;
    this.camera.setViewOffset(width,height,(.5-eyeX)*width,(.5-eyeY)*height,width,height);
  }

  get conversationLook() { return this.conversationAngle ?? 0; }

  /** A single two-shot holds across both halves of the song. Use the actual
   * marks under the tree so the two sight lines meet, even on a phone. */
  frameDuet(left: Object3D, right: Object3D, book: Pick<DOMRect, 'left' | 'top'>, height: number) {
    this.releaseWalk();
    const a = left.position, b = right.position;
    const width = height * this.camera.aspect;
    const stacked = book.left < .30 * width;
    const space = stacked ? Math.max(.26, book.top / height) : 1;
    const side = stacked ? 1 : book.left / width;
    const field = 2 * Math.tan(MathUtils.degToRad(this.camera.fov * .5));
    const span = a.distanceTo(b) + .81;
    const distance = .19 + Math.max(1.28 / space, span / (side * this.camera.aspect)) / field;
    FOCUS_POINT.lerpVectors(a, b, .5).y = 1.41;
    this.speaker = right;
    this.conversationAngle = undefined;
    this.camera.position.set(a.z - b.z, 0, b.x - a.x).setLength(distance).add(FOCUS_POINT);
    this.camera.position.y += .08;
    this.camera.lookAt(FOCUS_POINT);
    this.clearForeground(FOCUS_POINT, span);
    this.camera.setViewOffset(width, height, (.5 - side * .5) * width,
      (.5 - space * (stacked ? .51 : .42)) * height, width, height);
  }

  endConversation() {
    if (!this.speaker) return;
    this.speaker = undefined;
    this.conversationAngle = undefined;
    this.camera.clearViewOffset();
  }

  frameFirstDance(visitor: Vector3, partner: Vector3, age: number, guests: readonly { object: Object3D }[],
    reduced = false): void {
    this.releaseWalk();
    this.endConversation();
    LOOK_TARGET.copy(partner).lerp(visitor, 0.5);
    LOOK_TARGET.y = partner.y + 1.02;
    const halfWidth = Math.hypot(visitor.x - partner.x, visitor.z - partner.z) * 0.5 + 0.8;
    const horizontalFov = Math.tan(MathUtils.degToRad(this.camera.fov * 0.5)) * this.camera.aspect;
    const distance = MathUtils.clamp(halfWidth / horizontalFov, 2.94, 8.5);
    if (this.danceAngle === undefined) {
      // Choose once. A guest can stand between the pair and the camera,
      // especially when approaching the festival from Sable's side of the tree.
      const bearing = Math.atan2(visitor.x - partner.x, visitor.z - partner.z);
      // Open with the sunset and festival string lights over the couple.
      const near = MathUtils.lerp(.78, .89, MathUtils.smoothstep(this.camera.aspect, .5, .95));
      let best = -Infinity;
      for (const offset of [near, 1.13, 1.51, -near, -1.13, -1.51]) {
        const angle = bearing - offset;
        const sin = Math.sin(angle), cos = Math.cos(angle);
        LERP_TARGET.set(LOOK_TARGET.x + sin * distance, partner.y + 2.35, LOOK_TARGET.z + cos * distance);
        this.obstacles?.constrain(LOOK_TARGET, LERP_TARGET);
        let score = Math.min(0, LERP_TARGET.distanceTo(LOOK_TARGET) - distance);
        for (const { object } of guests) {
          if (!object.visible || object.position === partner) continue;
          const x = object.position.x - LOOK_TARGET.x, z = object.position.z - LOOK_TARGET.z;
          const along = x * sin + z * cos;
          if (along <= 0 || along >= distance) continue;
          const width = .58 + halfWidth * (1 - along / distance);
          score += Math.min(0, Math.abs(x * cos - z * sin) - width);
        }
        if (score > best) {
          this.danceAngle = angle;
          best = score;
        }
        if (best === 0) break;
      }
    }
    // Count the camera movement in bars, using the same marks as the
    // dancers. Watch them meet, rise to reveal the garland, then come
    // down to their eyes before they step apart for the bows.
    const mark = waltzStep(age, 'juniper', reduced);
    const bar = mark.b / 3;
    const ease = MathUtils.smoothstep;
    const joined = reduced ? 1 : ease(bar, .42, 2.37) * (1 - ease(bar, 7.78, 9.57));
    const garland = reduced ? 0 : ease(bar, 2.44, 4.48) * (1 - ease(bar, 5.54, 7.46));
    const faces = reduced ? 0 : ease(bar, 5.94, 7.49) * (1 - ease(bar, 7.83, 9.32));
    const spacing = Math.max(.51 + mark.radius, MathUtils.lerp(halfWidth, .91, joined));
    const reach = MathUtils.clamp((spacing - .15*faces) / horizontalFov,
      2.94 - .87*joined + .25*garland - .71*faces, 8.5);
    const angle = this.danceAngle! - .62*joined - .27*faces;
    // Track the centre of both shoulders. Do not chase individual steps.
    const follow = .42*joined + .58*faces;
    LOOK_TARGET.x += follow*(mark.x + mark.radius*Math.sin(mark.angle));
    LOOK_TARGET.z += follow*(mark.z + mark.radius*Math.cos(mark.angle));
    LOOK_TARGET.y += .055*joined + .28*faces - .169*garland;
    this.camera.position.set(LOOK_TARGET.x + Math.sin(angle) * reach,
      partner.y + 1.46 + 1.476*garland + .098*faces, LOOK_TARGET.z + Math.cos(angle) * reach);
    this.obstacles?.constrain(LOOK_TARGET, this.camera.position);
    this.clearForeground(LOOK_TARGET, 2.1);
    this.camera.lookAt(LOOK_TARGET);
  }

  update(targetPosition: Vector3, delta: number, snap = false): void {
    this.endConversation();
    this.danceAngle = undefined;
    if (this.snapCenter) {
      snap = true;
      this.snapCenter = false;
    }
    if (this.centerTarget !== undefined) {
      // Turn on the orbit instead of interpolating straight through the
      // gardener on a 180-degree reset. Keep testing the boom for walls.
      const turn = this.centerTarget - this.yaw;
      const ease = 1 - Math.exp(-9 * delta);
      this.yaw += MathUtils.clamp(turn * ease, -5 * delta, 5 * delta);
      this.pitch += (WALKING_PITCH - this.pitch) * ease;
      if (Math.abs(turn) < .003 && Math.abs(this.pitch - WALKING_PITCH) < .003) {
        this.yaw = this.centerTarget;
        this.pitch = WALKING_PITCH;
        this.centerTarget = undefined;
      }
    }
    if (this.reveal && this.view) {
      // Cut from the desk to a steady play-lens view, not a long orbit
      // through the scenery. Keep the walk orbit intact for manual input.
      const view = this.view, tilt = view.elevation ?? .29;
      const span = Math.max(view.height / .75, view.width / (.88 * this.camera.aspect));
      const distance = span / (2 * Math.tan(MathUtils.degToRad(this.camera.fov * .5)));
      this.camera.position.set(Math.sin(this.shotYaw)*Math.cos(tilt), Math.sin(tilt),
        Math.cos(this.shotYaw)*Math.cos(tilt)).multiplyScalar(distance).add(this.reveal);
      this.clearForeground(this.reveal, view.width * .6);
      this.camera.lookAt(this.reveal);
      return;
    }
    if (this.reveal) {
      const dx = targetPosition.x - this.reveal.x, dz = targetPosition.z - this.reveal.z;
      const relative = Math.atan2(dx, dz) - this.yaw;
      const turn = Math.atan2(Math.sin(relative), Math.cos(relative));
      const margin = this.camera.aspect < .8 ? .38 : .62;
      this.turnTarget = Math.abs(turn) > margin && Math.hypot(dx, dz) > 1.5
        ? this.yaw + turn - Math.sign(turn) * margin : undefined;
    }
    if (this.turnTarget !== undefined) {
      const turn = this.turnTarget - this.yaw;
      this.yaw += MathUtils.clamp(turn * (1 - Math.exp(-5 * delta)), -1.65 * delta, 1.65 * delta);
      if (Math.abs(turn) < .004) this.turnTarget = undefined;
    }
    this.focusStrength = MathUtils.lerp(
      this.focusStrength,
      this.desiredFocusStrength,
      1 - Math.exp(-5 * delta),
    );
    const wide = MathUtils.smoothstep(this.distance, PORTRAIT_DISTANCE, WALKING_DISTANCE);
    // Keep both the gardener and their hands in frame on a tall phone.
    this.clearForeground(targetPosition, 1.18);
    const focus = this.focusStrength * wide * Math.min(1, this.camera.aspect);
    // Follow the offered blossom down to the animal's level. Keep the
    // player's chosen zoom intact and ease out early on steering or look.
    this.greetingAge += delta;
    const offering = this.focusOnPoint && this.focusTarget
      ? MathUtils.smoothstep(this.greetingAge, 0, .62) * (1 - MathUtils.smoothstep(this.greetingAge, 1.65, 2.55))
      : 0;
    this.greetingMix = snap ? 0 : MathUtils.damp(this.greetingMix, offering, 12, delta);
    const greeting = this.greetingMix * MathUtils.smoothstep(wide, 0, .52);
    const span = this.focusTarget ? Math.hypot(targetPosition.x - this.focusTarget.x, targetPosition.z - this.focusTarget.z) : 0;
    const framing = Math.max(2.16, (span + .58) / this.camera.aspect);
    const orbit = this.distance - FOCUS_DISTANCE_PULL * focus;
    const activeDistance = MathUtils.lerp(orbit, Math.min(orbit, framing), greeting);
    const activeHeight = MathUtils.lerp(MathUtils.lerp(0.50, this.height, wide) + FOCUS_HEIGHT_LIFT * focus, .21, greeting);

    CAMERA_OFFSET.set(
      Math.sin(this.yaw) * Math.cos(this.pitch) * activeDistance,
      activeHeight + Math.sin(-this.pitch) * activeDistance * 0.55,
      Math.cos(this.yaw) * Math.cos(this.pitch) * activeDistance,
    );

    LERP_TARGET.copy(targetPosition).add(CAMERA_OFFSET);
    // Keep the orbit independent of collision. Lean in immediately, then ease back
    // out once the wall clears so a stationary camera never jitters.
    this.orbitPosition.lerp(LERP_TARGET, snap ? 1 : 1 - Math.exp(-10 * delta));
    this.camera.position.copy(this.orbitPosition);
    this.obstacles?.constrain(targetPosition, this.camera.position);
    LOOK_TARGET.copy(targetPosition).y += 0.52;
    const clearLength = this.camera.position.distanceTo(LOOK_TARGET);
    this.boomLength = snap || clearLength <= this.boomLength
      ? clearLength : MathUtils.lerp(this.boomLength, clearLength, 1 - Math.exp(-8 * delta));
    if (clearLength > 0.001) this.camera.position.lerp(LOOK_TARGET, 1 - this.boomLength / clearLength);
    // A wall-shortened boom needs the same eye-level aim as a manual close-up.
    // Otherwise the walking aim point can sit directly above the lens.
    const room = MathUtils.smoothstep(this.boomLength, .75, 3.65);
    const close = greeting * MathUtils.smoothstep(this.boomLength, 1.12, 1.97);
    LOOK_TARGET.y = targetPosition.y + MathUtils.lerp(MathUtils.lerp(0.42, 1.06, wide * room), .19, close);
    // When backed against real masonry we cannot pull the camera any farther
    // away. Lift it over the gardener's bun, keeping the same view bearing.
    // A close-up selected with the zoom wheel still frames her at eye level.
    const clearance = 1 - MathUtils.smoothstep(this.boomLength, .46, 1.03);
    if (clearance > 0) {
      const lens = this.camera.position;
      const dx = lens.x - targetPosition.x, dz = lens.z - targetPosition.z;
      const run = Math.hypot(dx, dz);
      lens.y = MathUtils.lerp(lens.y, targetPosition.y + 1.55, clearance);
      LOOK_TARGET.y = MathUtils.lerp(LOOK_TARGET.y, targetPosition.y + 1.55 - run * .34, clearance);
      if (run < .01) {
        LOOK_TARGET.x -= Math.sin(this.yaw);
        LOOK_TARGET.z -= Math.cos(this.yaw);
        LOOK_TARGET.y = lens.y - .34;
      }
    }
    if ((this.focusTarget || this.hasSmoothedFocusTarget) && this.focusStrength > 0.02) {
      if (this.focusTarget) {
        if (!this.hasSmoothedFocusTarget) {
          this.smoothedFocusTarget.copy(this.focusTarget);
          this.hasSmoothedFocusTarget = true;
        } else {
          this.smoothedFocusTarget.lerp(this.focusTarget, 1 - Math.pow(1 - FOCUS_TARGET_LERP, delta * 60));
        }
      }

      FOCUS_POINT.copy(this.smoothedFocusTarget);
      if (!this.focusOnPoint) FOCUS_POINT.y += 1.28 + this.focusStrength * 0.56;
      BLENDED_TARGET.copy(LOOK_TARGET).lerp(
        FOCUS_POINT,
        MathUtils.lerp(focus * room * 0.5, .43, close),
      );
      this.camera.lookAt(BLENDED_TARGET);
      return;
    }

    if (this.focusStrength <= 0.02) {
      this.hasSmoothedFocusTarget = false;
    }

    this.camera.lookAt(LOOK_TARGET);
  }
}
