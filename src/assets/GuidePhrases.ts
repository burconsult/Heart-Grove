import { MathUtils } from 'three';
import type { VoicePose } from '../audio/SpeechMotion';
import type { GuideFocus } from './CharacterVisual';
import type { GroveGuideId } from './GroveGuidePortraits';

const smooth = MathUtils.smoothstep;
export function phrase(t: number, a: number, b: number, c: number, d: number) {
  return smooth(t, a, b) * (1 - smooth(t, c, d));
}

/** Each keeper has a short activity with a preparation, a hold for the fine
 * hand movement, and a release. Eyes can depart before the hands settle. */
export function occupation(id: GroveGuideId, t: number) {
  const up = phrase(t, .09, .274, .613, .78);
  const scan = smooth(t, .276, .58);
  const late = phrase(t, .49, .63, .72, .84);
  let gaze = 0, nod = 0, sweep = 0, pulse = 0, shut = 0, lift = 0;
  switch (id) {
    case 'juniper':
      // Breathe in the scent, then open both eyes before lowering the flower.
      shut = phrase(t,.337,.381,.449,.511);
      nod = -.153 * phrase(t,.339,.485,.551,.704);
      lift = -.39 + .21 * scan;
      break;
    case 'rowan':
      gaze = .12 * (scan-.5) + .51*late;
      nod = -.286 * late;
      lift = -.81 + .86*late;
      break;
    case 'mira':
      pulse = Math.sin(6 * Math.PI * scan);
      sweep = Math.cos(4 * Math.PI * scan);
      gaze = .14*sweep; nod = -.057*pulse; lift = .28*pulse;
      break;
    case 'sable':
      gaze = .24 * scan;
      nod = .103 * phrase(t,.42,.5,.526,.615);
      sweep = .74 * scan;
      break;
    case 'ferrin':
      shut = phrase(t, .375,.408,.475,.51);
      gaze = -.14 + .17*scan;
      nod = .114 * phrase(t, .23,.39,.466,.566);
      lift = -.31;
      break;
    case 'ember':
      // Two quick strokes and a slower answer.
      pulse = phrase(t,.219,.262,.277,.33) + .82*phrase(t,.338,.38,.401,.45)
        + 1.15*phrase(t,.47,.531,.554,.625) - .44;
      nod = .086*pulse; sweep = Math.sin(4*Math.PI*scan);
      gaze = .22*scan;
      break;
    case 'lumen':
      nod = -.055 * phrase(t,.32,.42,.61,.7);
      gaze = .11 * scan;
      lift = -.6;
      break;
    case 'tavi':
      gaze = -.57 + .68 * smooth(t,.269,.482) + .146*late;
      nod = -.094 * phrase(t,.367,.486,.61,.73);
      lift = .48;
      break;
  }
  return { up, scan, gaze, nod, pulse, sweep, shut, lift };
}

/** Direction can arrive from walking up, a story cue, or the recorded
 * voice. Keep the speech envelopes on the audio clock and the responses
 * on the figure, so two guests never share a gesture or expression. */
export function reactions(speed: number) {
  let near = false, hello = 3, wave = 0, friend = 0, yaw = 0, pitch = 0;
  let speaking = 0, listening = 0, memory = 0, wonder = 0, joy = 0, delight = 0;
  let turn = 0, bow = 0, offer = 0, dim = 0, warmthBefore: number | undefined;
  let jaw = 0, round = 0, voiceLevel = 0, stressAge = 9, emphasis = -1, blinkAge = 9;
  return (dt: number, active: boolean, targetYaw: number, targetPitch: number, proximity: number,
    still: boolean, warmth: number, focus: GuideFocus | undefined, voice: VoicePose | undefined,
    passing: number, cadence: number, dancing: boolean) => {
    const follow = still ? 1 : 1 - Math.exp(-dt * 7.2);
    const mood = focus?.mood;
    friend += ((focus ? 1 : proximity) - friend) * follow;
    const previous = yaw;
    yaw += (targetYaw - yaw) * follow;
    pitch += (targetPitch - pitch) * follow;
    speaking += (Number(active) - speaking) * follow;
    listening += (Number(!!focus) - listening) * follow;
    memory += (Number(mood === 'memory') - memory) * follow;
    wonder += (Number(mood === 'wonder') - wonder) * follow;
    joy += (Number(mood === 'reunion') - joy) * follow;
    turn += ((focus?.turn ?? 0) - turn) * follow;
    bow += ((focus?.bow ?? 0) - bow) * follow;
    offer += ((focus?.offer ?? 0) - offer) * follow;
    dim += ((focus?.dim ?? 0) - dim) * follow;

    // A new approach earns one wave. Do not keep hailing someone who
    // stays for a conversation, or interrupt a memory with the idle loop.
    if (!near && (focus || proximity > .67 || passing > 0)) {
      if (!focus && !dancing && !still) hello = 0;
      near = true;
    } else if (!focus && proximity < .13 && !passing) near = false;
    hello += dt * speed;
    const hail = Math.max(passing, phrase(hello,.13,.61,1.18,1.94));
    wave = still ? 0 : Math.max(dancing ? 0 : hail * (1-listening), wave*Math.exp(-dt*5.9));
    const nod = phrase(hello,.043,.267,.298,.58) - .43 * phrase(hello,.33,.55,.562,.815);
    blinkAge += dt;
    if (blinkAge > 2 && Math.abs(targetYaw - previous) * friend > .48 && dt > 0) blinkAge = 0;
    const blink = phrase(blinkAge,.04,.117,.137,.25);

    // Celebrate new repairs. Loading a mended garden should stay quiet.
    const gain = Math.max(0, warmth - (warmthBefore ?? warmth));
    warmthBefore = warmth;
    delight = still ? 0 : Math.min(1, delight * Math.exp(-dt*1.93) + gain*4.45);

    // Let the jaw follow syllables. Only the broader peaks carry through to
    // the shoulders and fingers, with a smaller settling nod on the release.
    const open = active ? voice?.open ?? (.38 + .28*cadence) : 0;
    jaw = MathUtils.damp(jaw, open, 36, dt);
    round = MathUtils.damp(round, active ? voice?.round ?? 0 : 0, 22, dt);
    voiceLevel = MathUtils.damp(voiceLevel, jaw, 5, dt);
    stressAge += dt * speed;
    if (active && jaw > .23 && jaw > voiceLevel + .064 && stressAge > .68) {
      stressAge = 0;
      emphasis *= -1;
    }
    const accent = still ? 0 : phrase(stressAge, 0,.169,.244,.63);
    const settle = still ? 0 : phrase(stressAge, .136,.312,.359,.625);
    return {
      friend, yaw, pitch, speaking, listening, memory, wonder, joy, turn, bow, offer, dim, delight,
      wave, nod, blink, hello, jaw, round, voiceLevel, accent, settle, emphasis,
    };
  };
}
