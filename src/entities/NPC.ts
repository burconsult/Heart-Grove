import { Group, MathUtils, type Vector3 } from 'three';
import type { Interactable, InteractionContext } from './Interactable';
import type { NpcDefinition } from '../world/types';
import type { WorldState } from '../world/WorldState';
import { createGardenerCharacter } from '../assets/CharacterFactory';
import { GUIDE_PALETTES, type GroveGuideId } from '../assets/GroveGuidePortraits';
import type { VoicePose } from '../audio/SpeechMotion';
import type { GardenerCharacterVisual, GuideFocus } from '../assets/CharacterVisual';
import { clearNearFriend } from '../render/FriendSightline';
import { festivalReel, type ReelPlayhead } from '../content/festivalReel';
import { festivalLines } from '../content/dialogue/journey';

const listening: GuideFocus = { mood: 'listening' };

export class NPC implements Interactable {
  readonly id: string;
  readonly object: Group;
  private readonly visual: GardenerCharacterVisual;
  private stride = 0;
  private walking = 0;
  private greeting = 0;
  get busy() {return !!this.focus || !!this.reel;}
  rounds(stride:number, walking:number, greeting:number) {
    this.stride=stride;this.walking=walking;this.greeting=greeting;
  }
  private proximity = 0;
  private facing = false;
  private yawSpeed = 0;
  private lookDown = 0;
  private readonly direction = { yaw: 0, pitch: 0 };
  private reducedMotion = false;
  private focus?: GuideFocus;
  private listeningAngle = 0;
  private reel?: { playhead: ReelPlayhead; partner?: NPC };
  private visitorYaw: number | null = null;
  private lastUpdate: number | null = null;

  constructor(private readonly definition: NpcDefinition, private readonly atFestival = false) {
    this.id = definition.id;
    this.object = new Group();
    // Characters can turn and stroll. They are framed separately from solid scenery.
    this.object.userData.cameraPassThrough = true;
    this.object.position.fromArray(definition.position);
    this.visual = createGardenerCharacter({
      accent: definition.accent,
      variant: getGuideAppearance(definition.id, definition.visualTheme),
    });
    this.object.add(this.visual.group);
    clearNearFriend(this.object, this.figureScale, () => this.busy);
  }

  update(elapsed: number): void {
    const baseRotationY =
      typeof this.object.userData.baseRotationY === 'number'
        ? this.object.userData.baseRotationY
        : 0;
    this.object.position.y = this.definition.position[1];
    const visitorOffset = shortestTurn((this.visitorYaw ?? baseRotationY) - baseRotationY);
    // Let the eyes and neck lead at a distance. Turn the feet fully toward a conversation.
    if (this.reel && this.reel.playhead.age() >= festivalReel.duration) this.reel = undefined;
    // Commit to a turn on approach, then hold it until the visitor leaves.
    // A passer-by behind the back shouldn't flip the gaze across the ±π seam.
    if (this.focus || this.reel || this.greeting > 0 || this.proximity > .64) this.facing = true;
    else if (this.proximity < .13) this.facing = false;
    const glimpse = this.proximity * (1 - MathUtils.smoothstep(Math.abs(visitorOffset), 2, 2.92));
    const desiredYaw = this.facing && this.visitorYaw !== null ? this.visitorYaw
      : baseRotationY + MathUtils.clamp(visitorOffset, -1.1, 1.1) * glimpse * .43;
    if (this.lastUpdate === null || (this.reducedMotion && this.focus)) {
      this.object.rotation.y = desiredYaw;
      this.yawSpeed = 0;
    } else {
      const dt = MathUtils.clamp(elapsed - this.lastUpdate, 0, .1);
      let angle = shortestTurn(desiredYaw - this.object.rotation.y);
      if (Math.abs(angle) > 2.91 && Math.abs(this.yawSpeed) > .36) angle = Math.sign(this.yawSpeed) * Math.abs(angle);
      // A critically damped turn starts at rest and carries its momentum
      // through small corrections as the visitor walks past a shoulder.
      const rate = this.focus ? 11 : 8.8, decay = Math.exp(-rate * dt);
      const arc = MathUtils.clamp(angle, -1.22, 1.22);
      const impulse = (this.yawSpeed - rate * arc) * dt;
      this.object.rotation.y += arc + (impulse - arc) * decay;
      this.yawSpeed = (this.yawSpeed - rate * impulse) * decay;
    }
    this.lastUpdate = elapsed;
    const headYaw = shortestTurn((this.visitorYaw ?? this.object.rotation.y) - this.object.rotation.y);
    this.visual.setAttention?.(MathUtils.clamp(headYaw + this.listeningAngle, -.76, .76),
      this.facing ? this.proximity : glimpse, this.reducedMotion, this.focus);
    const idle = !this.busy && !this.reducedMotion;
    this.direction.yaw = this.object.rotation.y;
    this.direction.pitch = this.lookDown;
    this.visual.updateMotion(elapsed, idle ? this.walking : 0, true, false, this.direction,
      this.stride, idle ? this.greeting : 0);
  }

  get figureScale() { return this.visual.group.scale.y; }
  get bust() { return this.visual.bust; }

  isActive(_world: WorldState): boolean {
    return true;
  }

  getPrompt(_world: WorldState): string {
    return this.definition.title
      ? `E Listen to ${this.definition.displayName}, ${this.definition.title}`
      : `E Listen to ${this.definition.displayName}`;
  }

  interact(context: InteractionContext): void {
    const stage = context.world.getNpcStage(this.id);
    const line = (this.atFestival && festivalLines[this.id]) || context.world.pickNpcDialogue(this.id, stage);
    context.dialogue.show(this.definition.displayName, line, {
      speakerId: this.id,
      accent: this.definition.accent,
      subtitle: this.definition.title ?? this.definition.role,
    });
    this.setSpeaking(true);
    context.audio.playDialogueLine(this.id, line);
    context.world.recordNpcInteraction(this.id);
  }

  restoreFrom(world: WorldState): void {
    this.visual.applyStage(world.getNpcStage(this.id), world.getNpcRestoration(this.id));
  }

  getFocusTarget(): Group['position'] {
    return this.object.position;
  }

  getFocusStrength(): number {
    return this.focus ? 1 : 0.7;
  }

  joinFirstDance(playhead: ReelPlayhead, partner?: NPC): void {
    this.reel = { playhead, partner };
    this.visual.startReel?.(playhead);
  }

  setSpeaking(active: boolean, visitor?: Vector3, reducedMotion = this.reducedMotion, facingVisitor = active,
    voice?: VoicePose, focus: GuideFocus = listening, listeningAngle = 0): void {
    this.listeningAngle = listeningAngle;
    visitor = this.reel?.partner?.object.position ?? visitor;
    if (visitor) {
      const dx = visitor.x - this.object.position.x, dz = visitor.z - this.object.position.z;
      const distance = Math.hypot(dx, dz);
      this.proximity = 1 - MathUtils.smoothstep(distance, 1.45, 4.3);
      if (distance > 0.16) this.visitorYaw = Math.atan2(dx, dz);
      // The gardener's origin is at her waist. Dance partners and the
      // reunion audience use a ground mark instead.
      const eye = visitor.y > .6 ? visitor.y + .43 : 1.53;
      this.lookDown = MathUtils.clamp(Math.atan2(1.54 * this.figureScale - eye, Math.max(.7, distance)), -.24, .19);
    }
    this.focus = facingVisitor ? focus : undefined;
    this.reducedMotion = reducedMotion;
    this.visual.setSpeaking(active, voice);
  }
}

function shortestTurn(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

const guideThemes: Record<string, GroveGuideId> = {
  waterkeeper: 'ferrin', songtender: 'ember', glowkeeper: 'lumen', skyroute: 'tavi',
  'festival-gardener': 'juniper', wayfinder: 'rowan', 'ribbon-archivist': 'mira', 'portal-warden': 'sable',
};

/** A new speaker can reuse a wardrobe, tool and performance by declaring its visualTheme. */
export function getGuideAppearance(id: string, theme?: string): GroveGuideId {
  if (theme && Object.hasOwn(guideThemes, theme)) return guideThemes[theme];
  return Object.hasOwn(GUIDE_PALETTES, id) ? id as GroveGuideId : 'juniper';
}
