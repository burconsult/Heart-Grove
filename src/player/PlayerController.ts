import { Box3, Group, MathUtils, type Object3D, Vector3 } from 'three';
import { buildPlayerAvatar } from './PlayerAvatar';
import { festivalReel, type ReelPlayhead } from '../content/festivalReel';
import type { Input } from '../core/Input';
import { groundLevel, sampleFloor, type ElevationSurface, type Footing } from './ElevationSurface';
import { TraversalCollisionSystem } from './TraversalCollisionSystem';
import type { CharacterGaze, GardenerGesture, GardenerTravel, PlayerCharacterVisual } from '../assets/CharacterVisual';

const FORWARD = new Vector3();
const RIGHT = new Vector3();
const MOVE = new Vector3();
const DESIRED_OFFSET = new Vector3();
const GROUND_SNAP_THRESHOLD = 0.42;

export class PlayerController {
  readonly group: Group;
  private readonly avatarVisual: PlayerCharacterVisual;
  private verticalVelocity = 0;
  private moveSpeed = 0;
  travelSpeed = 0;
  private readonly floor = { level: groundLevel, footing: 'earth' as Footing };

  get footing() { return this.floor.footing; }
  private grounded = true;
  private bloomLeapUnlocked = false;
  private usedBloomLeap = false;
  private sprinting = false;
  private jumpedThisFrame = false;
  private landedThisFrame = false;
  private sprintBurstThisFrame = false;
  private elapsed = 0;
  private attention: Object3D | Vector3 | null = null;
  private attentionUntil = 0;
  private danceReel?: ReelPlayhead;
  private eyeHeight = 0;
  private readonly subject = new Vector3();
  private readonly gaze: CharacterGaze = { yaw: 0, pitch: 0 };
  private reducedMotion = false;
  private readonly travel: GardenerTravel = { x: 0, z: 0, yaw: 0, up: 0, clearance: 0, bloomLeap: false };

  constructor(
    spawnPoint: Vector3,
    accent: string,
    private readonly collisionSystem: TraversalCollisionSystem,
    private elevationSurfaces: ElevationSurface[] = [],
    private boundsHalfExtent = 52,
    spawnYaw = 0,
  ) {
    this.group = new Group();
    this.group.position.copy(spawnPoint);
    this.group.rotation.y = spawnYaw;
    this.avatarVisual = buildPlayerAvatar(accent);
    this.group.add(this.avatarVisual.group);
  }

  get position(): Vector3 {
    return this.group.position;
  }

  get speed(): number {
    return this.moveSpeed;
  }

  get isGrounded(): boolean {
    return this.grounded;
  }

  get isSprinting(): boolean {
    return this.sprinting;
  }

  consumeJumpedThisFrame(): boolean {
    const value = this.jumpedThisFrame;
    this.jumpedThisFrame = false;
    return value;
  }

  consumeLandedThisFrame(): boolean {
    const value = this.landedThisFrame;
    this.landedThisFrame = false;
    return value;
  }

  consumeSprintBurstThisFrame(): boolean {
    const value = this.sprintBurstThisFrame;
    this.sprintBurstThisFrame = false;
    return value;
  }

  setBloomLeapUnlocked(unlocked: boolean): void {
    this.bloomLeapUnlocked = unlocked;
  }

  setAccent(accent: string): void {
    this.avatarVisual.setAccent(accent);
  }

  setRestoredWorlds(count: number, mask?: number): void {
    this.avatarVisual.setRestoredWorlds(count, mask);
  }

  setSpark(lit: boolean, source?: Vector3) {
    this.avatarVisual.setSpark(lit, source);
  }

  sparkPosition() { return this.avatarVisual.sparkPosition(); }

  playGesture(gesture: GardenerGesture, subject?: Object3D | Vector3, playhead?: ReelPlayhead): void {
    this.attention = subject ?? null;
    this.danceReel = playhead;
    const greet = gesture === 'greet' || gesture === 'dance';
    this.attentionUntil = this.elapsed + (gesture === 'dance' ? festivalReel.duration : greet ? 3.4 : 2.3);
    if (subject instanceof Vector3) {
      this.attentionUntil = this.elapsed + 7;
      this.eyeHeight = 0;
    } else if (subject) {
      const bounds = new Box3().setFromObject(subject);
      subject.getWorldPosition(this.subject);
      this.eyeHeight = bounds.isEmpty() ? 0 :
        MathUtils.lerp(bounds.min.y, bounds.max.y, greet ? 0.84 : 0.61) - this.subject.y;
    }
    this.avatarVisual.playGesture(gesture, playhead);
  }

  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
    this.avatarVisual.setReducedMotion(reduced);
  }

  setElevationSurfaces(elevationSurfaces: ElevationSurface[]): void {
    this.elevationSurfaces = elevationSurfaces;
  }

  setBoundsHalfExtent(boundsHalfExtent: number): void {
    this.boundsHalfExtent = boundsHalfExtent;
  }

  teleport(position: Vector3, yaw = this.group.rotation.y): void {
    this.group.position.copy(position);
    this.group.rotation.y = yaw;
    this.verticalVelocity = 0;
    this.grounded = true;
    this.usedBloomLeap = false;
    this.moveSpeed = 0;
    this.travelSpeed = 0;
    this.floor.level = groundLevel;
    this.floor.footing = 'earth';
    this.sprinting = false;
    this.attention = null;
    this.travel.clearance = 0;
    this.danceReel = undefined;
    this.avatarVisual.playGesture(null);
  }

  get figure() { return this.avatarVisual; }

  /** Keep listening to the speaker while movement and traversal inputs are paused. */
  updateConversation(delta: number, voiceTime?: number): void {
    this.attentionUntil += delta;
    this.advancePose(delta, 0, false, false, voiceTime);
  }

  update(delta: number, input: Input, cameraYaw: number, walkTo?: Vector3, strideLimit = .84): boolean {
    const previousX = this.position.x;
    const previousZ = this.position.z;
    this.jumpedThisFrame = false;
    this.landedThisFrame = false;
    this.sprintBurstThisFrame = false;

    FORWARD.set(-Math.sin(cameraYaw), 0, -Math.cos(cameraYaw));
    RIGHT.set(-FORWARD.z, 0, FORWARD.x);
    MOVE.set(0, 0, 0);

    if (input.isDown('KeyW')) {
      MOVE.add(FORWARD);
    }
    if (input.isDown('KeyS')) {
      MOVE.sub(FORWARD);
    }
    if (input.isDown('KeyA')) {
      MOVE.sub(RIGHT);
    }
    if (input.isDown('KeyD')) {
      MOVE.add(RIGHT);
    }

    const virtualMove = input.getVirtualMove();
    if (virtualMove.y !== 0) {
      MOVE.addScaledVector(FORWARD, virtualMove.y);
    }
    if (virtualMove.x !== 0) {
      MOVE.addScaledVector(RIGHT, virtualMove.x);
    }

    const speed = input.isDown('ShiftLeft') || input.isDown('ShiftRight') ? 8 : 5.2;
    if (!MOVE.lengthSq() && walkTo) {
      MOVE.subVectors(walkTo, this.position).setY(0).multiplyScalar(1 / Math.max(.001, speed * delta)).clampLength(0, strideLimit);
    }
    const hasMoveInput = MOVE.lengthSq() > 0;
    if (hasMoveInput) {
      const pressure = Math.min(1, MOVE.length());
      MOVE.normalize();
      const walkSpeed = speed * pressure;
      const nextSprinting = walkSpeed > 6.5;
      if (nextSprinting && !this.sprinting) {
        this.sprintBurstThisFrame = true;
      }
      this.sprinting = nextSprinting;
      DESIRED_OFFSET.copy(MOVE).multiplyScalar(walkSpeed * delta);
      this.group.position.copy(
        this.collisionSystem.move(this.group.position, DESIRED_OFFSET),
      );
      this.moveSpeed = walkSpeed;
      // Follow the direction actually travelled when gliding along a bank.
      // A blocked player can still turn to face an interaction.
      const dx = this.position.x - previousX, dz = this.position.z - previousZ;
      const facing = dx * dx + dz * dz > .000001 ? Math.atan2(dx, dz) : Math.atan2(MOVE.x, MOVE.z);
      const turn = facing - this.group.rotation.y;
      this.group.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-14 * delta));
    } else {
      this.moveSpeed = 0;
      this.sprinting = false;
    }

    const wasGrounded = this.grounded;
    sampleFloor(this.floor, this.position.x, this.position.z, this.elevationSurfaces);
    const groundY = this.floor.level;
    this.grounded = wasGrounded && this.group.position.y <= groundY + GROUND_SNAP_THRESHOLD;
    if (this.grounded) {
      this.group.position.y = groundY;
      this.verticalVelocity = 0;
    }
    const wantsJump = input.consumeJumpRequest();
    const bloomLeap = wantsJump && !this.grounded && this.bloomLeapUnlocked && !this.usedBloomLeap;
    if (wantsJump && (this.grounded || bloomLeap)) {
      this.verticalVelocity = bloomLeap ? 5.4 : 4.8;
      this.grounded = false;
      this.jumpedThisFrame = true;
      this.usedBloomLeap = bloomLeap;
    }
    if (!this.grounded) {
      this.group.position.y += this.verticalVelocity * delta - 6 * delta * delta;
      this.verticalVelocity -= 12 * delta;
      if (this.group.position.y <= groundY) {
        this.group.position.y = groundY;
        this.verticalVelocity = 0;
        this.grounded = true;
        this.landedThisFrame = !wasGrounded;
        this.usedBloomLeap = false;
      }
    }
    this.group.position.x = MathUtils.clamp(
      this.group.position.x,
      -this.boundsHalfExtent,
      this.boundsHalfExtent,
    );
    this.group.position.z = MathUtils.clamp(
      this.group.position.z,
      -this.boundsHalfExtent,
      this.boundsHalfExtent,
    );

    const travelled = Math.hypot(this.position.x - previousX, this.position.z - previousZ);
    this.travelSpeed = delta > 0 ? travelled / delta : 0;
    const strideSpeed = Math.min(1, this.travelSpeed / 8);
    if (this.danceReel) {
      if (hasMoveInput || !this.grounded) this.danceReel.finish();
      if (this.danceReel.age() >= festivalReel.duration) {
        this.danceReel = undefined;
        this.attention = null;
      }
    }
    this.travel.clearance = Math.max(0, this.position.y - groundY);
    this.advancePose(delta, strideSpeed, hasMoveInput, bloomLeap);
    return bloomLeap;
  }

  private advancePose(delta: number, strideSpeed: number, moving: boolean, bloomLeap = false, voiceTime?: number): void {
    this.elapsed += delta;
    const gaze = this.followSubject(delta, moving);
    const path = this.travel;
    path.x = this.position.x;
    path.z = this.position.z;
    path.yaw = this.group.rotation.y;
    path.up = this.verticalVelocity;
    path.bloomLeap = bloomLeap;
    path.voiceTime = voiceTime;
    path.level = this.floor.level;
    path.surfaces = this.elevationSurfaces;
    this.avatarVisual.updateMotion(
      this.elapsed,
      strideSpeed,
      this.grounded,
      moving && this.sprinting,
      gaze,
      path,
    );
  }

  private followSubject(delta: number, moving: boolean): CharacterGaze | undefined {
    if (!this.attention) return;
    if (moving || !this.grounded || this.elapsed >= this.attentionUntil) {
      this.attention = null;
      return;
    }
    const watching = this.attention instanceof Vector3;
    if (this.attention instanceof Vector3) this.subject.copy(this.attention);
    else this.attention.getWorldPosition(this.subject);
    const dx = this.subject.x - this.position.x;
    const dz = this.subject.z - this.position.z;
    const distance = Math.hypot(dx, dz);
    if (distance > (watching ? 12 : 6)) {
      this.attention = null;
      return;
    }
    const offset = Math.atan2(dx, dz) - this.group.rotation.y;
    const turn = distance < 0.12 ? 0 : Math.atan2(Math.sin(offset), Math.cos(offset));
    // Let the head lead. A conversation to one side gradually brings the shoulders around.
    const bodyTurn = Math.sign(turn) * Math.max(0, Math.abs(turn) - 0.26);
    if (!this.reducedMotion) this.group.rotation.y += bodyTurn * (1 - Math.exp(-delta * 3.1));
    this.gaze.yaw = MathUtils.clamp(turn, -0.68, 0.68);
    this.gaze.pitch = MathUtils.clamp(Math.atan2(this.position.y + 0.42 - this.subject.y - this.eyeHeight,
      Math.max(0.48, distance)), -0.39, 0.54);
    return this.gaze;
  }
}
