# Light and materials in Heart Grove

Choose **Settings → Graphics quality → High** in the game for the detailed surfaces and
planar water reflections. Auto uses the full lighting path when the device can
sustain it. Auto never starts the optional art download.

## Where to look

| Setting | Light and shadow | Surface detail |
| --- | --- | --- |
| High | Filtered sun shadows, screen-space contact shade, volumetric mist, bloom and ACES | Detailed relief, textile and hair fibres, painted horizons, gravel beds and planar reflections |
| Auto at full detail | Same depth, shadow and atmosphere passes | Procedural materials, water caustics and the base sky |
| Low | Bloom and ACES in an 8-bit buffer, light shafts and mist on simple geometry | Base materials and fewer plants |
| Economy | Direct rendering with Three’s ACES curve and the inexpensive atmosphere | Base materials and fewer plants |

Auto can move down through Low and Economy. Shadows and postprocessing respond
to the active tier immediately. High and full Auto request half-float colour
where available and fall back to RGBA8. The driver determines supported sample
counts. High caps the pixel ratio at 2, full Auto at 1.5, Low at 1 and Economy
at 0.72. Reduced motion freezes the garden clock, skips the moth’s opening
flight and softens bloom.

## Twelve techniques in the scene

### The path at dawn

- **Procedural noise** shapes damp air, weathering and fine surface variation.
  `GardenAir.ts` generates a seeded, seamless 32³ field. Its 32 KiB of density
  data stay fixed in the valley as the camera moves through the mist.
- **Soft directional shadows** follow the visible sun and give way to the
  festival moon. `GardenSun.ts` fits a fixed 2048² projection to each landscape.
  The radius and normal bias are tuned for the [Three.js PCF shadow filter](https://threejs.org/docs/pages/LightShadow.html).
  Only the active garden keeps a shadow map.
- **Volumetric fog** integrates 22 samples per ray up to the visible surface
  or 32 metres. Each sample tests the sun shadow and the local density.
  The lantern contributes warm light nearby. Fog lifts around repaired sites.
  The pass runs at half width and height, capped at 350,000 pixels. Four
  depth-weighted taps keep mist behind the foreground. This is single scattering
  with distance attenuation. It omits light scattered between multiple points
  in the mist. See [Volume scattering processes](https://www.pbr-book.org/4ed/Volume_Scattering/Volume_Scattering_Processes).
- **Ambient occlusion** uses twelve depth samples at two scales in
  `ValleyExposure.ts`. Short contacts shape folds and hems. Wider contacts
  seat feet and roots. Geometry outside the screen cannot contribute to this
  estimate. Persistent ground masks add shade under actual plants and stones.
  A keeper’s conversation close-up uses the same off-centre projection as the
  scene camera.

### Faces, leaves and stone

- **Normal mapping** turns packed slopes into local surface normals. High uses
  the RG channels of shale, twill, silk and ripple plates. Triplanar stone
  projections preserve detail on vertical edges. The moth’s wings and the
  heart carved into the tree have their own relief. Fine ridges fade with
  distance to control shimmer.
- **Roughness mapping** changes the width of highlights across fabric,
  hair, worn stone and paths. The blue channel supplies height or dye
  variation for the roughness calculation. The packed data stay in linear
  space. See [Three.js standard material](https://threejs.org/docs/pages/MeshStandardMaterial.html)
  and [colour management](https://threejs.org/manual/pages/color-management.html).
- **Subsurface scattering** uses a local approximation. `ActorLight.ts` wraps
  the diffuse response into shadow and transmits warmer light through thin
  ears and noses. `LeafLight.ts` uses pigment and thickness to pass sunlight
  through leaves and petals. Both reuse the shadowed key light. These
  effects approximate soft tissue without a second render of the characters.
- **Fresnel rim light** strengthens reflection at grazing angles. Look along
  the hair, the gardener’s cloak, the waxy edges of a lily pad and the
  lantern glass. The highlights depend on the eye and light directions.

### The three waterways

- **Planar reflection** on High uses one target per active water garden, up
  to 640 × 360. `WaterMirror.ts` projects only visible banks, selected trees,
  structures, the gardener and moving features such as sails and mushroom
  beds. It skips dry views and reuses a static reflection. These simplified
  draws omit most animals, particles and transparent scenery. The falling
  water has its own projection. Both Alder basins share a plane with a height
  correction. Refraction samples a shallow bed.
- **Water caustics** trace the changing concentration of sunlight from wave
  curvature. `WaterOptics.ts` shares the sun and wave phases between the
  gravel and koi. Highlights bend with the swimming fish. A shared mask
  shades them as they pass under leaves. The fish and the last lily beds
  arrive with the final repair.

### The lantern and the waltz

- **Emissive bloom** builds a blurred pyramid from bright linear light.
  The HDR prefilter also weighs peak colour so small warm flames survive,
  limits extreme values and rejects invalid pixels. Bright specular highlights
  can bloom too. The effect is selected by radiance, without an extra pass for
  light-emitting objects. It is composited after occlusion and fog.
- **ACES filmic tone mapping** runs once at the end of the light calculation.
  `ValleyExposure.ts` uses the [Three.js ACES implementation](https://github.com/mrdoob/three.js/blob/r187/src/renderers/shaders/ShaderChunk/tonemapping_pars_fragment.glsl.js)
  and gently restores the hue of bright pigments. Economy lets the renderer
  apply ACES directly. Keep the render pass writing to the input buffer and
  the combined effect writing to screen so both read the correct depth.

## Downloads and lifetime

The 16 original WebP plates in `public/high/` total 8.68 MiB. Each region has
a 4096 × 1024 panorama and a 1536² ground tile. Shared plates are shale
(1536²), silk and twill (1024²). Only water gardens request gravel (1536²),
leaves and ripple relief (1024²). The first Grove uses five plates plus the lazy
module, about 2.84 MiB. The first extra artwork after the Grove is 1.16 MiB
for Cinder, 2.30 MiB for Sunken, 2.22 MiB for Mosslight or 2.31 MiB for Ridge.
With RGBA8 and full mip chains, the active plates and ground contact mask take
about 61 MiB in the Grove or 84 MiB in a water garden. These estimates exclude
decoded bitmaps, framebuffer attachments, shadows, bloom and driver overhead.

`HighArt.ts` starts when gameplay renders, retains shared textures while
crossing a gate and cancels late decodes. Unavailable plates leave the base
finish intact. Switch away from High and back to retry. For optional offline
repainting run `python3 scripts/paint-high.py` with NumPy, Pillow with WebP,
and SciPy. The runtime uses the generated files directly.

`VisiblePlants.ts` compacts the live instance buffer. Use `planting(mesh)`
to read original transforms for contacts and reflections. The mushroom glow
and contact mask follow the active planting density. On a graphics reset,
`Renderer.ts` releases the old targets and instance bindings before restoring
the lighting on the same canvas, with the current camera, settings and progress.

## Review route

1. Start in Auto. Check the sky, shadow edges, lantern and guide during the
   opening. Select High, then inspect the gardener’s cape and Juniper’s face.
2. Cross each gate and make three repairs. Watch the waterline, the windmill,
   the fog and the colour returning to each keeper. Revisit the reflected
   banks both while walking and while standing still.
3. Return for the dance. Check that the tree retains its colour and that
   nearby lights leave faces legible. Try reduced motion and Economy, then
   switch back to High.
4. Run the [production checks](release-readiness.md). The startup tests check
   lazy downloads and a corrupt plate. The graphics reset test restores WebGL
   and then releases and rebuilds the lighting by switching quality.
