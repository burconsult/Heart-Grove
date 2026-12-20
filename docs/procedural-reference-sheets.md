# Procedural Reference Sheets

## The playable cast

![Concept sheet with the gardener seen from three angles, the eight keepers and four garden animals](art/heart-grove-cast.webp)

The gardener on the title screen supplied the first reference. We used GPT Image to work out the cloak from the front, side and back, then translated those shapes into the meshes, cloth and paint used in play. The keepers share the valley’s palette, with a different cut of clothing for each occupation. This process follows the [concept-to-3D design guide](https://learn.chatgpt.com/guides/svg-3d-design).

The gardener shares the keepers’ face and expression builders. `GardenerFigure.ts` sets the jaw, cheeks, smile and brow. `GardenerHair.ts` builds the swept locks, knot and two ribbon tails. The tips move with the gardener’s stride and soften with reduced motion.

To compare the art with the actual game models, install the project’s Playwright Chromium browser and run `npm run study:characters`. The SVG & 3D Design plugin guided the gardener pass. Its matched front, profile and rear views are reproduced in `.generated/gardener-reference-comparison.png`. The upper row comes from the painting and the lower row shows the playable gardener after all four gardens have been healed.

The same command renders the cast with fixed poses, lighting and camera angles into `.generated/character-study-people.png` and `.generated/character-study-wildlife.png`. Each animal is framed individually so its markings are legible. To judge relative size, movement and light, visit the animal in its garden.

Open `.generated/character-study-portraits.png` to compare the gardener and eight keepers at conversation distance. Check the glints in the eyes, shape of the eyelids, hair, clasp and contrast between the face and the inside of the hat. Visit the same keeper in the game to see the change in expression as the garden heals.

### Gardener and keepers

- At the festival, watch Juniper’s basket, the dancers’ hands and the planted shoe as the couple turns. Compare the slight invitation bows with the deeper bows on the final chord. Turn on reduced motion and repeat the dance from the Guide. Both faces should remain in view with the feet planted.
- Check the gardener from behind first. The gathered curls, dropped hood, saffron mantle and flower-filled field bag should all read while walking. Two daisies sit in the bag at the outset. Each healed garden adds one daisy and an embroidered flower on the hem. Check the shoulder fasteners and sleeves from the side when the gardener reaches forward.
- Juniper’s petal apron, Rowan’s walking coat, Mira’s flared overskirt and Sable’s long mantle give the four Heart Grove keepers different outlines before their props come into view.
- Ferrin wears waders, Ember carries copper chimes, Lumen shelters under a mushroom cap, and Tavi dresses for the wind. Look at each keeper’s hands, sleeves and tools together in their working pose.
- The [cloth stencils](../src/assets/wardrobe/) use filled polygons on a 100 × 100 SVG artboard. The stem, leaf and bloom classes select thread colors. [WardrobeMotifs](../src/assets/WardrobeMotifs.ts) triangulates the artwork and sews it onto a supplied garment surface, so it bends with the cut and shares its draw call. The gardener’s [mantle pattern](../src/assets/GardenerMantle.svg) uses the cape’s animated UV surface.

### Wildlife

- Look at the fox and wolf in profile and three-quarter view. The muzzle, outer ruff, chest bib and tail give each animal its outline. A fawn’s markings should remain visible in meadow light.
- On a hummingbird, check both the wing fan in flight and the color change from crown to throat. Check the crow’s folded flight feathers when perched.
- The [luna moth drawing](../src/assets/art/luna-wings.svg) supplies the paired wing outlines and their scale patterns. Named forewing and hindwing contours pivot separately at the thorax.

## Trees / Plants

- Puff tree: clustered rounded canopies
- Blossom tree: puff tree plus petal accents
- Fir: stacked cone canopy
- Willow: draped hanging leaves
- Lantern tree: hanging glow pods
- Spire tree: tall vertical canopy

## Rocks / Barriers

- Rock clusters should be simple three-piece silhouettes
- Boundary mountains should look like storybook shoulders, not realistic cliffs
- Moss and flower accents should soften barriers without making them interactive-looking

## Landmarks

- Task anchors: circular dais + bright core
- Bloom charms: seed crystal + halo
- Path beacons: route spire + small glow seed
- Meadow cage: storybook frame + obvious door hinge
- Bloom arch: living vine threshold + petal halo
