# Heart Grove

[Play Heart Grove](https://heartgrove.vercel.app/) · [How to play](#controls) · [Run locally](#run) · [About & credits](./docs/credits.md)

![The gardener follows lanterns to the flowering Heart Tree](./public/ui/heart-grove-share.jpg)

[Burconsult](https://x.com/burconsult) created Bloombound 1.0. Heart Grove is a standalone game that expands that original garden restoration adventure. Four portals lead from Heart Grove to a flooded garden, a cinder meadow, a mosslit hollow, and a windmill ridge. Each world has three hands-on restorations. Completing them brings wildlife, flowers, water, and music back to the valley. Progress saves locally when browser storage is available.

## 3.3.0 · The Living Valley

This edition was almost entirely reworked using OpenAI’s GPT-6.3 Astra.

Juniper and Ferrin used to sing across the garden gate. One misty night, only half their song came through. Each keeper has stayed behind to tend a last light. The gardener's cape can carry a spark safely through the gates.

Juniper, Rowan, Mira and Sable tend the Heart Tree. Ferrin, Ember, Lumen and Tavi each guard a garden beyond the gates. Each repair brings a little color back to the local keeper’s cheeks and opens a flower on their clothes. After the third repair, that keeper can visit the Grove. You can still meet them in their own garden. The four hosts recover as all twelve repairs come together. The gardener carries her own light from the start.

Three.js builds the gardener and the eight keepers locally. Choose **Listen** to see their expressions follow the recordings. Walk, tap or turn the camera to keep exploring while they finish. Existing saves carry over.

Follow the moth’s song, look for keepsakes and make twelve repairs. The lock on the hive falls away before six bees fly out. In Cloudmill Ridge you can watch the sails turn and four birds sip from individual flower cups. Look for stitched collars on the keepers, roses on the cottage, layered crowns on the grove trees and a working gallery beneath the mill sails. The new foliage follows the wind and respects reduced motion. Distant figures and shadow passes use simpler geometry, and landscape batches skip plants outside the view.

Saves from earlier versions retain their side-quest data, including Pip’s story from the original project. Starting a new journey clears that progress.

## A first walk

Try a cape color in **Your gardener** and turn around to see the embroidery. On the path, look for a green lantern and a little moth. Use **Walk there** if you’d like a hand getting close. You decide when to light it. Try **Pulse** among the flowers, then walk a few steps and look back.

After meeting Juniper, open **Guide** in Heart Grove and pick any of the four garden pictures. Try Sunken Garden first to hear Ferrin’s reply. Each arch opens like a flower, and the spark finds the same stitch on the other side. Each crossing has [wide and tall paintings](docs/crossing-art.md). With reduced motion on, the crossing becomes a short fade.

With full motion on, stand still after greeting a hummingbird. A little flower opens in the gardener’s hand. Watch the bird dip its bill twice before flying back to its flowers. You can move away at any moment.

Try the shallows in Sunken Garden. Small ripples follow your boots along the water’s edge. The deep centers stay out of reach. Tap the far bank to walk around. When a tree comes between you and the gardener, branches and bark soften to keep her in sight.

You can stop to greet an animal, follow a song in **Echoes**, or walk through another gate whenever you like. With sound on, try tapping **Pulse** four times at your own pace. Each place has a different tune. Choose **Juniper’s story** in Heart Grove’s guide to hear the opening again while exploring or after the farewell.

Take as long as you like with the puzzles. **Show me** points out the next tile to turn. Match the flowers to play a song, even with sound off. A different note keeps every note you’ve already matched. **Back to garden** lets you leave a puzzle or trail and pick up where you left off while the page stays open. Finished activities carry over between visits when browser storage is available.

The Night Bloom Waltz begins when you accept Juniper’s invitation at the festival. Watch for her little bow. Your gardener answers, they take hands and they turn twice under the lanterns. You can let the music play or walk away whenever you like. With reduced motion on, the camera stays still and the two hold hands and bow in place.

After Sable’s farewell, return to Heart Grove and choose **Dance with Juniper** in the guide. When you reach Juniper, choose **Dance together**. You can repeat the dance, take a keepsake home and keep exploring with all your flowers intact.

## Current Build

- Vite, TypeScript, and Three.js r187 with a WebGL 2 renderer
- Third-person movement, dash, jump, mouse-look, and contextual interaction
- Collision-aware traversal around major landmark props and blockers
- Shared procedural recipe libraries, authored region layout specs, and per-region builder modules for future level growth
- Valley-wide forest zones with diverse whimsical tree silhouettes framing the play space
- Illustrated title screen with optional opening narration and a customizable gardener
- Compact objectives during play, with restoration totals, settings, and controls in the field guide
- Heart Grove hub with a reactive central tree and local Bloom Arch finale
- Four Heart Grove region lanterns that visually represent the outer biomes and fully ignite when those regions thrive
- Biome-specific painted skylines, wind-stirred meadow beds, and a flowering heart tree that responds to healing
- Wider valley routes, terrain relief, and guide beacons linking Heart Grove to the four outer regions
- Renderer-level postprocessing for bloom, contrast, saturation, and vignette tuning
- Animated, biome-colored portal vistas, seasonal flower beds, water shaders, and portal sparkles
- Three.js builds the gardener, clothing, keepers, wildlife, collectibles, and gardens.
- Each task releases a local wave of flowering and disperses mist or ash over the restored bed. In Sunken Garden, flowing water opens the flowers along each branch of the irrigation channels.
- Sunken Garden has willow-framed lotus ponds, flowering iris banks, and a working stone aqueduct.
- Cinder Meadow has poppies and cornflowers among golden barley, copper wind chimes, and a sheltered fox den.
- Mosslight Hollow winds through alder roots, mooncaps, ferns, and the ancient Whisper Tree.
- Cloudmill Ridge follows an alpine brook past gentians and edelweiss to a limestone sail mill.
- Twelve activities with channel-routing puzzles, playable call-and-response melodies, and marked trails through the world. Activities support keyboard and touch, can be retried, and have no time limit
- Cinder Meadow’s hazel pen opens onto a scent trail for two foxes to follow home
- Region vitality and stage transitions: `blighted`, `awakening`, `thriving`
- Eight NPCs with local dialogue that updates by region state
- Richer NPC lore metadata, story-themed silhouettes, and distinct prompts by role
- After the twelfth restoration, hear Juniper and Ferrin finish their song, take the first dance at the Night Bloom Festival and receive Sable’s farewell. You can save a personalized keepsake then or download it later from the guide.
- The first Bloom Charm unlocks a midair Bloom leap. There are 18 charms, including five hidden Echo Keepsakes, and each restored world adds a flower to the gardener’s mantle
- **The Moth’s Song** is an optional hunt for five hidden Echo Keepsakes. Open Echoes to read the clues. Once you’ve met Juniper, choose a keepsake to have the lantern moth lead you through the gates. Each discovery restores a playable verse and a memory. Collect all five to make moonflowers unfold with Life Pulse. Earlier finds count automatically.
- Save data in `localStorage` with migration support through save version 7
- Versioned save migrations with malformed-save recovery backup
- Non-blocking runtime diagnostics and optional public counters
- In-game accessibility and display settings for subtitles, reduced motion, high
  contrast, larger text, and adaptive graphics quality
- Begin on the lantern trail and follow a luna moth through the mist to Juniper. When you return, choose **Continue journey** or **Start new game**. Starting over asks for confirmation and keeps your gardener and settings.
- Persistent current-objective cards plus task, pocket-world, and Bloom Charm
  reward moments that make the restoration loop and its next step explicit
- Unit tests, real-browser smoke tests, bundle budgets, and GitHub Actions release gates
- Vercel Web Analytics plus optional Upstash Redis public stats for lightweight visit/completion counters
- Regional soundscapes evolve with restoration. Walk up to the repaired aqueduct to hear the water or linger among the released Sunken Garden bees to hear one fly past. Original movement foley distinguishes soil, timber, and stone.
- Locally shipped ElevenLabs character voices, including Juniper’s welcome, Sable’s wish, the gardener’s farewell, and the optional title voice note

### Art and compatibility

The garden on the title screen is a painting; the Heart Grove wordmark and moth crest are live type and SVG. In play, `src/render/Skyline.ts` paints a continuous band of hills, trees and ruins between each panorama and the 3D foothills. `src/assets/Herbarium.ts` folds the gardener’s and keepers’ flower pins into their existing hair meshes. `src/render/MendingLight.ts` shares the restoration clock with the flower beds: repairs made during play send light from the gardener to the site, but loading a save or choosing reduced motion skips the transient effect.

The title change does not migrate or reset local storage. Keep the original storage keys (including pre-upgrade and recovery copies), stats namespace and salt, and telemetry source stable. The credits, source links and archived generation prompts record the original project name.

## Repo Layout

```text
docs/
  ai-usage.md
  credits.md
  lore-book.md
  procedural-reference-sheets.md
  procedural-style-bible.md
  vision.md
public/
  audio/
  art/
  high/
  crossings/
  ui/
api/
server/
scripts/
tests/
src/
  assets/
  audio/
  content/
    layout/
  core/
  entities/
  player/
  render/
    regions/
  ui/
  utils/
  world/
```

## Architecture

- `src/core`: boot, loop timing, input, settings, and event wiring
- `src/assets`: procedural builders for characters, wildlife and props
- `src/content/layout`: authored world layout specs, travel routes, relief mounds, landmarks, and Bloom Charm placement
- `src/render`: WebGL renderer, scene assembly, lighting, bloom reaction VFX, and region decorator builders under `src/render/regions`
- `src/player`: avatar, movement controller, follow camera, and interaction sensor
- `src/world`: saved progression, vitality thresholds, story milestones, and region controllers
- `src/entities`: NPCs, animals, collectibles, and shared interactable contracts
- `src/content`: local JSON for regions, tasks, and dialogue so gameplay does not depend on external AI
- `src/audio`: Web Audio mixing, character voices, movement foley, and festival cues
- `src/ui`: HUD, prompts, and dialogue overlay

### Reusing characters in another world

Three.js assembles the playable cast locally. Each factory call creates an independently posed actor. The gardener’s face and hair are part of the rig. Call `updateMotion` to animate the pose, gaze, and ribbons.

- Give a new guide a unique `id` in `src/content/dialogue/npcs.json`. Its `visualTheme` picks a portrait, outfit, tool, and working gestures. For example, two guides can both use `waterkeeper` and still have their own dialogue, accent, and saved interactions.
- For a standalone gardener, use `buildPlayerAvatar(accent)` from `src/player/PlayerAvatar.ts`. Call `updateMotion(elapsedSeconds, movementRatio, grounded, sprinting)` each frame. The rig accepts `playGesture`, `setReducedMotion`, `setSpark` and `setRestoredWorlds(count, mask)`. The bits in the mask correspond to Sunken Garden, Cinder Meadow, Mosslight Hollow and Cloudmill Ridge in that order. Set `group.position.y = 0` to place the boots at the origin in a standalone scene.
- For wildlife, `createWoodlandAnimal('deer', height, { antlers: true })` builds a stag. The same factory supports does, foxes, and wolves. Give its rig to `AnimalActor` for path following, pauses, and greetings. `createHummingbird`, `createPerchedCrow`, and `createLunaMoth` can be placed and animated independently.

### Matching steps and gestures to the scene

`PlayerController` supplies the gardener’s position and speed after collisions. For a custom controller, pass a `GardenerTravel` sample as the sixth argument of `updateMotion`. Use metres, seconds and radians. The optional fifth argument points the eyes and head at a subject. The rig can also walk in place when you omit the travel sample.

Read `figure.footfall` immediately after each update. This single contact drives both the boot sound and the print. It can report stone under one foot and wood under the next. `figure.offeredFlower()` supplies the live world position for a hummingbird’s greeting. It returns `null` as soon as the gardener withdraws her hand. Both positions are reused, so copy them if you need to keep a sample.

See the [character checks](docs/review-guide.md#character-motion) for a short route through the new performances.

## Controls

- **Walk there** or `F` walks to the current destination or the next light on a trail. Press again or steer to stop. Choose the gold action button when you get there.
- On touchscreens, tap the ground to walk, drag to look around, pinch to zoom, or steer with the stick.
- `WASD`: move
- Choose **Fullscreen** beside Voice note on the title screen, or in **Field guide → Settings**. The button follows the browser’s current mode and appears on supported displays.
- Click the scenery once for mouse look. During a crossing the camera holds still. On story cards, in Echoes and during puzzles a small gold arrow lets you select buttons without leaving mouse look. Moving the mouse turns the camera again as soon as you return to play.
- If your browser blocks capture, drag to look around or use the arrow keys.
- Scroll or use `+` and `−` to zoom from the walking view to a close-up.
- `Shift`: dash
- `Space`: jump. After finding a Bloom Charm, press jump again in midair to Bloom leap
- `E`: interact. Use the numbered keys or select the tiles and notes directly during restorations.
- `Q`: Life Pulse toward your current objective
- `B` or **Echoes**: open the songbook. Select a keepsake with `1`–`5` or by tapping its picture. Choose **Stop tracking** to return to the main objective.
- `M`: mute / unmute
- `Escape` frees the mouse. With the mouse free, it closes an activity or toggles the field guide. Click the scenery to resume mouse look. Your browser may also use Escape to leave fullscreen.

## Run

```bash
npm ci
npm run dev
```

Open the local Vite URL printed in the terminal.

For a production build:

```bash
npm run audit:full
npm run test:smoke
npm run preview
```

`npm run audit:full` runs unit tests, builds the production
bundle, and enforces the current size budgets. `npm run test:smoke` launches the
production preview in Chromium and verifies boot resilience, narration autoplay
behavior, accessibility-setting persistence, and separate cold startup budgets
(3 MiB title, 4.5 MiB playable Grove). The deployment limits are 30 MiB total
and 2 MiB JavaScript. See [release readiness](docs/release-readiness.md) and
[High graphics](docs/high-art.md) for measurement and optional artwork details.

## Analytics And Public Stats

The standalone game runs without analytics or public counters on localhost. The project includes [Vercel Web Analytics](https://vercel.com/docs/analytics) for page views and visitors on the game and credits pages. The optional in-game public counter uses a small `/api/stats` serverless endpoint backed by [Upstash Redis on Vercel](https://vercel.com/marketplace/upstash) so the client does not ship database SDKs or secrets.

Set either of these Vercel environment variable pairs to enable public counters. The Upstash Redis Marketplace may provide the `KV_*` names, while direct Upstash projects commonly provide the `UPSTASH_*` names:

```bash
UPSTASH_REDIS_REST_URL="..."
UPSTASH_REDIS_REST_TOKEN="..."
# or
KV_REST_API_URL="..."
KV_REST_API_TOKEN="..."
BLOOMBOUND_STATS_SALT="optional-stable-secret"
```

By default the game sends only standard Web Analytics page views. On a Pro or Enterprise project, set `VITE_HEART_GROVE_EVENTS=true` at build time to enable two [custom events](https://vercel.com/docs/analytics/custom-events). The game sends `visit` at startup and `game_complete` on the twelfth repair.

The optional public counters are enabled at build time only when a URL and token are configured. Without them the game skips the counter request, stores no counter identifier and keeps the stats line hidden. The endpoint then returns `{ "available": false }`.

## Human Review

For the cleanest review pass:

```bash
npm ci
npm run audit:full
npm run review
```

Then open `http://127.0.0.1:4174` in a normal desktop browser with WebGL enabled.

Suggested review path:

1. Open **About & credits** from the title and return to the same game tab. Choose a gardener name and glow color.
2. Begin on the misty path, light the wick, and follow the lamps to Juniper. A returning player can continue or confirm a new game.
3. Restore one full region and verify it visibly changes from blighted to thriving.
4. In Cinder Meadow, verify the fox pen is visible before completion and that two foxes actually run to the burrow when released.
5. Gather a Bloom Charm and confirm the HUD counter updates and the collectible stays gone after reload.
6. Watch the valley atmosphere brighten as more outer regions recover.
7. Confirm music, voice-over, dialogue, movement, and gameplay FX use the generated audio files.
8. Use `Q` to pulse toward the next unfinished task.
9. Complete all four regions and return to Heart Grove.
10. Dance with Juniper, save a keepsake at Sable’s wish and hear the gardener’s reply. Reopen the keepsake from the field guide. Replay the waltz, try muting and unmuting halfway through a turn, then check the answering bows with reduced motion on. Try both choices at the Bloom Arch.

There is also a short checklist in [docs/review-guide.md](docs/review-guide.md).

Story canon and future narrative hooks are tracked in [docs/lore-book.md](docs/lore-book.md).

Procedural art rules and reference targets are tracked in [docs/procedural-style-bible.md](docs/procedural-style-bible.md) and [docs/procedural-reference-sheets.md](docs/procedural-reference-sheets.md).

Artwork and audio attribution is tracked in [docs/credits.md](docs/credits.md).
See the [release checklist](docs/release-readiness.md) and [final security review](docs/security-review.md).

## At the Bloom Arch

After the waltz, follow the gardener to Sable under the Heart Tree. Choose **Carry the light** to hear her thank the whole gathering. She follows the lantern path back to the Bloom Arch where the journey began. Steering interrupts a walk. **Walk there** or **F** brings you back to the current objective.

**Stay and explore** returns control. Visit the arch again whenever you like. **Exit** rolls the credits over the festival painting. Pause, resume or skip at any time. Reduced motion shows a series of still titles. When the credits end, **Continue journey** on the title screen reopens the restored valley. Use **Dance with Juniper** in the guide to replay the dance and farewell.

Run `npm run test:smoke -- ending --workers=1` for the focused production-browser check. Set `ENDING_SHOTS=1` to save frames in `.generated/ending`.

## Verification

- `npm run audit:full` is the non-browser release gate.
- `npm run test:smoke` runs the critical first-player paths in headless Chromium
  with software WebGL.
- `node scripts/play-journey.mjs 4174` plays all twelve repairs from a fresh browser against `npm run review`. It follows the guide, uses the tile hints, matches the flowers, follows every light and lets the credits finish. It leaves your own save alone. Add `--captured` to start in fullscreen, use real mouse capture for the puzzles and verify one uninterrupted lock all the way to Exit.
- Manual Chrome, Safari, Firefox, touch-device, audio, and performance passes
  remain required for a release candidate.
