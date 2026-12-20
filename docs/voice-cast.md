# Heart Grove voice cast

The original April recording sessions used ElevenLabs Multilingual v2 for the eight valley guides. The cast below incorporates the subsequent direction to give Ferrin the Chris performance and Ember the Bella performance. The keepers’ story recordings use the same model and presets.

| Character | Voice | ElevenLabs voice ID |
| --- | --- | --- |
| Juniper, festival gardener | Arabella | `Z3R5wn05IrDiVCyEkUrK` |
| Rowan, wayfinder | Bill | `pqHfZKP75CvOlQylNhV4` |
| Mira, ribbon archivist | Bella | `hpp4J3VqNfWAUOO0d1Us` |
| Sable, portal warden | Brian | `nPczCjzI2devNBz1zQrb` |
| Ferrin, keeper of channels | Chris | `iP95p4xoKVk53GoZ742B` |
| Ember, songtender | Bella | `hpp4J3VqNfWAUOO0d1Us` |
| Lumen, glowkeeper | Alice | `Xb7hH8MSUJpSbSDYk0k2` |
| Tavi, skyroute mender | Charlie | `IKne3meq5aSn9XLyUdCD` |

Arabella also reads the optional title-screen note. Juniper calls from the path and tells the story at the Heart Tree. Ferrin answers at the Night Bloom Festival. Sable gives the in-world farewell. The gardener thanks the whole gathering in the voice of Lyra (ElevenLabs v4), voice ID `ofWwoMxOYgLntvYlQLiB`. The conversational retake in `gardener-farewell.mp3` runs 5.2 seconds at −23.2 LUFS. “I’m so glad I could help you all! Listen — the whole valley’s singing again!”

## Recording and playback

The spoken scripts live in `src/content/dialogue/npcs.json` and `src/content/dialogue/journey.ts`. Each character has two lines at each regional stage. A stage recording uses the character ID, stage, and zero-based index in its filename. Story recordings use the character ID and story beat. The game serves the MP3 files locally.

The game ships 48 regional takes, eight story beats and four guest lines, plus two UI recordings. The December character pass replaced 20 regional takes and added five story beats and four guest lines. The four visiting keepers have separate lines for their visits to the Heart Tree, starting with each garden’s third repair.

New dialogue is mastered around −24 LUFS integrated in 44.1 kHz mono. Per-take playback trims in `src/content/audioSamples.ts` bring the earlier recordings into the same mix while preserving their performance dynamics.

## Retakes

Keep captions, filename and character ID together. If a pause or inflection moves, review the gestures in `src/content/dialogue/storyPerformance.ts` and the timings in `src/content/dialogue/gateSong.ts`. The two singers and returning notes use the same musical clock. Listen for the extra last note that Ferrin plays for the bees. The jaw follows the amplitude and brightness of the decoded performance.

Run `npm run test -- tests/unit/voice-cast.test.ts` to verify the mapping. Check the first syllable, page replay, mute, subtitle duration and the cut into the dance by ear and in the browser.

## Night Bloom Waltz

Juniper’s invitation leads into a 16-second waltz in 3/4. The piano and violin take was raised one semitone to B-flat. A second take supplied individual plucked string notes. A synthesized celesta echoes the tune Juniper and Ferrin share. The game plays the finished stereo recording from `public/audio/sfx/night-bloom-waltz.mp3`.

The first downbeat is at 0.455 seconds. Each beat lasts 0.472 seconds, giving nine bars before the final chord at 13.199 seconds. Juniper bows first and the gardener answers 0.38 seconds later. Let the chord ring through their return to standing.

The recording, dancers, camera and garland share a clock in `src/content/festivalReel.ts`. Muting hands the clock to the browser. Turning sound back on starts the recording at the current step. When changing the recording, check the pickup and final chord against `tests/unit/waltz.test.ts` and listen through a muted passage and a replay.
