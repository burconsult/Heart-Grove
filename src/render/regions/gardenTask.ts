import { Vector3, type Group } from 'three';
import type { Interactable } from '../../entities/Interactable';
import { restorationReplies } from '../../content/dialogue/journey';

export function createTaskInteractable(
  taskId: string,
  object: Group,
  color: string,
  guideNpcId: string,
  options: {
    spread?: number;
    focusTarget?: [number, number, number];
    focusStrength?: number;
    restorationFocus?: Vector3;
    restorationView?: Interactable['restorationView'];
  },
): Interactable {
  const { restorationFocus } = options;
  const focusOffset = options.focusTarget
    ? new Vector3(...options.focusTarget).sub(object.position) : null;
  const focus = () => focusOffset ? object.getWorldPosition(new Vector3()).add(focusOffset) : object.position;
  return {
    kind: 'task',
    id: taskId,
    object,
    restorationView: options.restorationView,
    getRestorationFocus: restorationFocus ? () => restorationFocus : options.restorationView ? focus : undefined,
    isActive(currentWorld) {
      return currentWorld.isTaskComplete(taskId) || currentWorld.areTaskPrerequisitesMet(taskId);
    },
    getPrompt(currentWorld) {
      const title = currentWorld.getTaskDefinition(taskId).displayName;
      if (currentWorld.isTaskComplete(taskId)) return `E Replay: ${title}`;
      return currentWorld.areTaskPrerequisitesMet(taskId) ? `E ${title}` : null;
    },
    interact(context) {
      const result = context.world.completeTask(taskId);
      if (!result) {
        return;
      }

      context.audio.playTaskCue(result.kind, result.taskId);
      context.bloom.spawnBurst(object.getWorldPosition(new Vector3()), color, options.spread ?? .55);

      const stage = context.world.getRegionStage(result.regionId);
      const npc = context.world.getNpcDefinition(guideNpcId);
      const line = context.world.pickNpcDialogue(guideNpcId, stage, restorationReplies[taskId]);
      context.afterRepair(() => {
        context.dialogue.show(
          npc.displayName,
          line,
          {
            speakerId: guideNpcId,
            fieldCaption: true,
            accent: npc.accent,
            subtitle: npc.title ?? npc.role,
          },
        );
        context.audio.playDialogueLine(guideNpcId, line, taskId);
      });
    },
    getFocusTarget: focus,
    getFocusStrength() {
      return options.focusStrength ?? 0.58;
    },
  };
}
