# Heart Grove Review Guide

## Start

From the repository root, run

```bash
npm ci
npm run audit:full
npm run review
```

Open the preview URL in Chrome, Safari, or Firefox on a desktop machine with WebGL enabled.

To check the whole route in a fresh Chromium window, leave the preview running and run `node scripts/play-journey.mjs 4174` in another terminal. It uses the visible controls and saves a frame for each repair in `.generated/play-journey`. A separate browser profile keeps existing saves untouched. Add `--captured` to exercise the same route with native mouse capture and fullscreen, including the Stay and Exit choices at the arch.

## What To Review

1. Input feel
   - On a normal launch, confirm the optional intro screen can set a player name and color.
   - Enter fullscreen from the title, open and close Your gardener and begin a journey. Try toggling fullscreen from Settings as well.
   - Click the garden once. Cross a gate, open Echoes with `B` and solve a puzzle. Check that the gold mouse pointer operates the buttons and camera motion returns without an extra click.
   - Press Escape to free the mouse. Confirm it remains free until you click the garden. In a browser that refuses mouse capture, try dragging or the arrow keys.
   - Move with `WASD`, dash with `Shift`, jump with `Space`, and look around with the mouse.
2. Region flow
   - Look for Juniper, Rowan, Mira and Sable on a fresh journey. Check that the four visiting keepers are absent.
   - Visit all four outer regions from Heart Grove. Check each gate up close and cross on a wide screen and a tall phone. The way home should show dawn until the festival.
   - Orbit the camera under the Heart Tree and the willows. Walk along a pond, try the deep center, then tap the opposite bank. Check for shallow ripples, a clear view of the gardener and a route around the water.
   - Check that the widened routes and path beacons make each destination readable from the hub.
   - Check that the new tree bands frame the valley and make the world feel held instead of empty.
   - Check that the HUD switches to the nearest region and lists its tasks.
3. Restoration feedback
   - Complete at least one full region and confirm the environment, glow, and staged props change immediately.
   - As more regions heal, confirm the valley mood shifts from darker/cloudier toward brighter and sunnier.
   - Use `Q` and confirm it points you toward the next unfinished task through the toast text.
4. Cinder Meadow slice
   - Before completing `guide_foxes_home`, confirm the fox pen is visible and the two foxes are present.
   - After the interaction, confirm the gate opens and the foxes run to the burrow without clipping.
5. Bloom Charms
   - Collect at least one Bloom Charm off the main path and confirm the HUD counter updates.
   - Search the edge of each scene for the optional Echo Keepsake charm and confirm its custom story toast appears.
   - Reload the page and confirm collected charms stay gone.
6. Keepers
   - Choose **Listen** before and after each repair. Check the growing color in the local keeper’s cheeks. The gardener’s own complexion should stay consistent in the same light.
   - Return after two repairs and again after three. Only the third repair invites that keeper to the Grove. Check the keeper is still at home on a revisit and both locations survive a reload.
   - Confirm their prompts, silhouettes, and accessories feel distinct rather than like recolors.
   - Return to Heart Grove and check that the hub NPCs react as the valley improves.
7. Finale
   - Finish all twelve tasks.
   - Confirm the final Heart Grove Bloom Charm only appears after all four outer regions thrive.
   - Return to Heart Grove and confirm the Night Bloom Festival state and bloom arch unlock.
8. Persistence
   - Reload the page and confirm the save restores your progress.
   - In a disposable profile, start a new journey and confirm the world returns to the initial state.

## Character motion

- Start in Heart Grove with full motion. Stop near Rowan while he studies the map, turn away during his greeting and return. Watch the hand and compass as he changes his pose.
- In Sunken Garden, greet a hummingbird and stay still for two seconds. Check that its bill reaches the flower in the gardener’s hand. Repeat and take a single step away. The bird should return to its route and the flower should stay gone.
- Walk onto the Cloudmill Ridge bridge, then turn and sprint back. Listen for the change from stone to wood at the first plank. Look for the trailing foot to come under the gardener when she stops. Check the cloak, journal and flower stems from behind.
- Collect a Bloom Charm and jump twice. The gardener should finish the turn before landing. With reduced motion, the same jump should cover the same ground without a spin or loose petals.
- Watch the second turn of the festival dance on a narrow screen. Look for both faces and their joined hands. Try reduced motion and check for a steady view. During the farewell, the gardener should raise a hand to her ear on “Listen”.
- For automated coverage, run `npm test -- gardener-motion travelling-costume face-articulation keeper-acting wildlife-movement camera-obstacles waltz`.

## At the Bloom Arch

After the waltz, follow the gardener to Sable under the Heart Tree. Choose **Carry the light** to hear her thank the whole gathering. She follows the lantern path back to the Bloom Arch where the journey began. Steering interrupts a walk. **Walk there** or **F** brings you back to the current objective.

**Stay and explore** returns control. Visit the arch again whenever you like. **Exit** rolls the credits over the festival painting. Pause, resume or skip at any time. Reduced motion shows a series of still titles. When the credits end, **Continue journey** on the title screen reopens the restored valley. Use **Dance with Juniper** in the guide to replay the dance and farewell.

Run `npm run test:smoke -- ending --workers=1` for the focused production-browser check. Set `ENDING_SHOTS=1` to save frames in `.generated/ending`.
