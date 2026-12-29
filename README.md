# Heart Grove

**[Play in your browser](https://heartgrove.vercel.app/)** · [Player guide](docs/player-guide.md) · [Run locally](#run) · [Credits](docs/credits.md)

Juniper and Ferrin used to sing to each other through a garden gate. One misty night, only half the song came through.

Follow a luna moth and bring four sleeping gardens back to life in this 3D adventure. Turn tiles to bring water back to the irises, sing the bees out of their hive and lead two foxes home. Each of the twelve repairs changes the valley as you play. Take as long as you like.

[![The gardener approaches the lanterns beneath the flowering Heart Tree](public/ui/heart-grove-share.jpg)](https://heartgrove.vercel.app/)

## Controls

Press `F` to walk to the first lantern and `E` to light it. Use `WASD` to explore and `Q` to find your next objective. On touchscreens, tap to walk and drag to look around. Progress saves in this browser when local storage is available.

## How it was built

[Burconsult](https://x.com/burconsult) created [Bloombound](https://github.com/burconsult/BloomBound) for the Vibe Coding Game Jam in April 2026. Heart Grove grew out of that prototype. This edition was almost entirely reworked using OpenAI’s GPT-6.3 Astra in Codex.

The game uses TypeScript, Three.js and WebGL 2. See how the [camera follows the moth](src/render/FirstFlight.ts) through the opening arch, or how [water and flowers share a clock](src/render/SunkenIrrigation.ts) so each iris opens as the stream reaches it.

[Lighting and materials](docs/high-art.md) · [Development notes](docs/development.md) · [AI usage](docs/ai-usage.md)

## Run

With Node.js 22.12 or newer and npm installed, run these commands from the repository root.

```sh
npm ci
npm run dev
```

Open the local URL Vite prints. Use `npm run audit:full` to run the unit tests, build the game and check bundle sizes.
