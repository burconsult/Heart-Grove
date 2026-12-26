# Release Readiness

This checklist covers the standalone game.

## Automated Gate

Run this from a clean working tree before tagging or deploying the release candidate:

```bash
npm run audit:full
npm run test:smoke
```

This runs unit tests, type-checks and builds the production bundle, enforces bundle
budgets, and exercises the critical production paths in Chromium.

### What the bundle check measures

`npm run check:bundle` sums **uncompressed files on disk**, including optional
art, credits, audio and lazy chunks. Limits:
**30 MiB total**, **2 MiB JavaScript**.
This does not measure a player's initial download.

`npm run test:smoke` builds and serves the production site on its own loopback
port. The CI browser job includes `tests/smoke/startup.spec.ts`; run just that
gate with `npm run test:smoke -- startup.spec`. It counts distinct same-origin
GET response bodies in a cold Chromium context, after fonts and network settle.
These are HTTP-decoded bytes, **not** compressed wire traffic or decoded GPU
pixels. Limits are cumulative: **3 MiB through title, 4.5 MiB through the first
playable Grove** (begin journey, skip the shot, verify the lantern objective).
No optional art is allowed on the title or the default route. The saved High
case separately reports its lazy module and requested `/high/` plates, checks
the Grove-only manifest and exercises live downgrade/return. The gate test
crosses into Sunken Garden with one bad plate and checks the request set.

The lighting build measured 2.886 MiB through the cold title and 4.030 MiB
through the first playable Grove. Both used zero optional High assets. In the
separate saved-High check the first Grove requested 2.844 MiB of optional art
and code. Switching to Economy and back did not increase that set. Full-size
crossing paintings load as the gardener approaches a gate. See
[Light and materials](high-art.md) for the rendering tiers and memory estimates.

The graphics reset test forces WebGL loss and restoration on the production
canvas. It switches from High to Economy and back to catch invalid releases of
old targets. Check the developer console and revisit a water garden after a reset.

## Resilience Gate

- Opening narration must not autoplay before a player gesture.
- Malformed saves are ignored and preserved under `bloombound-save-recovery`.
- Older supported saves migrate to the current version without losing progress.
- Client errors and initial performance samples reach `/api/telemetry` in deployed builds.
- Reduced motion, subtitles, high contrast, text size, and graphics quality persist after reload.
- New gardeners kindle the wick on the lantern path and meet Juniper. Returning gardeners can continue their saved journey or confirm a fresh start.
- Task, region, and Bloom Charm completions display readable reward feedback
  without blocking movement or save persistence.

## Manual Desktop Pass

- New save: start normally, set name/color, verify movement, dash, jump, camera, prompts, HUD, mute, and reset.
- Confirm music, ambience, voice-over, NPC dialogue, movement, and gameplay FX are generated audio files with no in-game AI/synth comparison toggles.
- Complete all twelve restorative tasks across Sunken Garden, Cinder Meadow, Mosslight Hollow, and Cloudmill Ridge.
- Check the pen in Cinder Meadow. After `guide_foxes_home`, both foxes should run free and respond to greetings.
- Speak with every NPC before and after local progress, collect at least one Bloom Charm, find Echo Keepsake charms, reload, and confirm persistence.
- Complete all four gardens, dance with Juniper, and download the illustrated PNG from Sable. After accepting the farewell, reload and download it again from the field guide. Check that the Bloom Arch waits for confirmation before crossing.
- Check desktop browsers with WebGL 2 enabled. On touch, walk through a portal, solve a restoration, and use Bloom leap after gathering the first charm.

## At the Bloom Arch

After the waltz, follow the gardener to Sable under the Heart Tree. Choose **Carry the light** to hear her thank the whole gathering. She follows the lantern path back to the Bloom Arch where the journey began. Steering interrupts a walk. **Walk there** or **F** brings you back to the current objective.

**Stay and explore** returns control. Visit the arch again whenever you like. **Exit** rolls the credits over the festival painting. Pause, resume or skip at any time. Reduced motion shows a series of still titles. When the credits end, **Continue journey** on the title screen reopens the restored valley. Use **Dance with Juniper** in the guide to replay the dance and farewell.

Run `npm run test:smoke -- ending --workers=1` for the focused production-browser check. Set `ENDING_SHOTS=1` to save frames in `.generated/ending`.

## Deployment Pass

- In the Vercel preview, check both built entry points, `/` and `/credits.html`. Open About from the title and Guide. Return to the original game tab with its state intact.
- Check the public link preview on both pages. The social image should show a 1200 by 630 festival frame. A Vercel build uses the production domain for its canonical link and image URL.
- Check for a single Vercel Analytics script and page view per page. With public counters disabled, starting a game should generate no browser request to `/api/stats`.
- Confirm `/api/stats` returns either public stats or `{ "available": false }` without surfacing an in-game error.
- Configure Upstash/KV environment variables only if public counters are desired.

## Attribution

Check [credits.md](credits.md) against the in-game credits before submission.
