# Building Heart Grove

[Project overview](../README.md) · [Player guide](player-guide.md) · [Review guide](review-guide.md) · [Release checklist](release-readiness.md)

Heart Grove runs in the browser with Vite, TypeScript and Three.js r187. It needs WebGL 2. The dialogue, game rules, character voices and art ship with the game. Local play needs no API keys.

## Start with a scene

- **The moth’s first flight.** [FirstFlight](../src/render/FirstFlight.ts) follows a Catmull–Rom curve through the arch. The camera tracks the glide while the moth moves freely within the frame. The same moth guides the player once the opening shot ends.
- **A conversation on a phone.** [CameraRig](../src/player/CameraRig.ts) checks six angles, tests the view past nearby characters and shifts the lens to fit the speaker beside the open storybook. [TreeSightline](../src/render/TreeSightline.ts) fades an obstructing tree while preserving its shadow.
- **The Iris Gate.** [SunkenIrrigation](../src/render/SunkenIrrigation.ts) sends the water’s progress to a shader. Each iris has an arrival time. As the water reaches that point, the renderer blends the flower from bud to bloom.
- **The festival.** [Waltz steps](../src/content/waltzSteps.ts), [arm poses](../src/assets/WaltzPose.ts) and the camera follow the same musical phrases. Try the dance again with reduced motion enabled.

The [Design Library](https://github.com/burconsult/Design-Library) and [3D Library](https://github.com/burconsult/3D-Library) are Codex skills that evolved alongside the game. They informed the field guide, controls, character rigs and cameras. Neither is required to run Heart Grove.

For the visual pipeline, see [lighting and materials](high-art.md), [world progression](worlds.md), [crossing artwork and prompts](crossing-art.md), [procedural art direction](procedural-style-bible.md) and [reference sheets](procedural-reference-sheets.md).

## Source map

| Location | What to change |
| --- | --- |
| [src/core](../src/core) | Startup, game loop, settings, input and saves |
| [src/content](../src/content) | Region layouts, tasks and dialogue |
| [src/world](../src/world) | Restoration stages, progression and story milestones |
| [src/render](../src/render) | Scene assembly, region builders, shaders, lighting and effects |
| [src/assets](../src/assets) | Procedural builders for characters, wildlife and props |
| [src/player](../src/player) | Avatar, movement, camera and interactions |
| [src/entities](../src/entities) | Keepers, animals, collectibles and interactive objects |
| [src/audio](../src/audio) | Web Audio, voices, footsteps and festival cues |
| [src/ui](../src/ui) | Field guide, dialogue, puzzles and controls |
| [public](../public) | Audio, paintings, interface art and optional high detail textures |

## Reuse an actor

Each character factory creates an independently posed actor. To add a guide, give it a unique ID in [npcs.json](../src/content/dialogue/npcs.json). Its `visualTheme` selects a portrait, outfit, tool and gestures. Two guides can share the `waterkeeper` theme and still have their own dialogue, accents and saved interactions.

Call `buildPlayerAvatar(accent)` from [PlayerAvatar](../src/player/PlayerAvatar.ts) and set `group.position.y = 0` to put the gardener’s boots at the origin of a standalone scene. Call `updateMotion(elapsedSeconds, movementRatio, grounded, sprinting)` each frame. The optional fifth argument sets the gaze target. For a custom controller, pass a `GardenerTravel` sample in metres, seconds and radians as the sixth argument.

The rig exposes `playGesture`, `setReducedMotion`, `setSpark` and `setRestoredWorlds(count, mask)`. The mask bits represent Sunken Garden, Cinder Meadow, Mosslight Hollow and Cloudmill Ridge in that order.

Read `figure.footfall` after each update to match the boot sound and print to the surface. Use `figure.offeredFlower()` for the flower position during a hummingbird greeting. It returns `null` when the gardener withdraws her hand. Copy the returned positions if you need to retain them between frames.

For wildlife, `createWoodlandAnimal('deer', height, { antlers: true })` creates a stag. The same factory supports does, foxes and wolves. Use `AnimalActor` for path following, pauses and greetings. You can place and animate `createHummingbird`, `createPerchedCrow` and `createLunaMoth` independently. See the [character checks](review-guide.md#character-motion).

## Run and verify

Use Node.js 22.12 or newer. Run these commands from the repository root.

```sh
npm ci
npm run dev
```

Open the URL Vite prints. For a production check, stop the development server and run the following commands.

```sh
npm run audit:full
npx playwright install chromium
npm run test:smoke
```

The audit runs unit tests, type-checks, builds into `dist/` and enforces bundle budgets. The smoke suite runs the production game in Chromium, including separate checks for the title screen and the first playable scene. The [release checklist](release-readiness.md) explains the size limits and manual checks.

Use `npm run preview` to inspect a production build. For a complete playthrough, run `npm run review`, then `node scripts/play-journey.mjs 4174` in a second terminal. It uses a separate browser profile. Add `--captured` to test fullscreen and mouse capture. The [review guide](review-guide.md) covers all twelve repairs, the festival, the ending and save recovery.

## Saves and compatibility

[SaveStore](../src/core/SaveStore.ts) reads version 7 saves from browser storage and migrates older versions. Keep the existing `bloombound-save` key, its pre-upgrade and recovery copies, the stats namespace and salt, and the telemetry source stable. The old project name also appears in the [credits](credits.md) and [AI usage log](ai-usage.md).

## Optional analytics and public counters

Localhost skips analytics and public counters. The deployed game and credits page use [Vercel Web Analytics](https://vercel.com/docs/analytics) for page views. On a project with custom events enabled, set `VITE_HEART_GROVE_EVENTS=true` at build time to record `visit` at startup and `game_complete` at the twelfth repair.

The [stats endpoint](../api/stats.js) uses [Upstash Redis](https://vercel.com/marketplace/upstash). To enable the public counter, configure one pair of server environment variables before building.

| URL | Token |
| --- | --- |
| `UPSTASH_REDIS_REST_URL` | `UPSTASH_REDIS_REST_TOKEN` |
| `KV_REST_API_URL` | `KV_REST_API_TOKEN` |

Keep credentials on the server. You can set `BLOOMBOUND_STATS_SALT` to a stable private value. Without a URL and token, the game skips counter requests, stores no counter identifier and hides the stats line. The endpoint reports `{"available": false}`. See the [security review](security-review.md).
