# High graphics · illuminated gardens

Select **High** in Settings to stream the additional art. Auto can still enable
full scenery, shadows and postprocessing, but never opts a player into these
downloads. Low and Economy keep their existing adaptive-quality counterparts.
The title and dressing room do not start a High session.

## Plates and rendering

`public/high/` contains 16 original WebP plates (~8.68 MiB all regions). The
generated plates are the runtime inputs. `python3 scripts/paint-high.py` is an
optional offline repaint from the project root using NumPy, Pillow with WebP,
and SciPy. No input images, network, build step or Python runtime on the site.
Seeds and regional palettes are in the script; encoder versions can affect bytes.

- Each garden gets a 4096 × 1024 wrapped vista (cloud washes, escarpments,
  conifers and regional silhouettes) and 1536² ground tile (glazed leaves,
  petal shadows, grass fans and rosettes). Ground shading retains the existing
  paths, healing fronts and seasonal palette. Portrait shaders keep the original
  animation, expression masks, costume graphics, dyes and rewards.
- Shared: 1536² shale relief, 1024² canopy, silk and twill. Only water scenes
  add 1536² river gravel and 1024² ripple relief. The slope maps use raw RG
  slopes and B for height or dye; they are not sRGB normal maps. Sky and
  reflection use the same azimuth. The Sunken pools also project a 448 × 280
  mirrored view of static willow and aqueduct proxies. It is not a reflection
  of every actor. The brooks and springs use the vista and canopy, not a second
  scene render. Refraction traces a shallow painted bed, not a scene depth buffer.
- `HighArt.ts` owns one active plate set. It starts after gameplay rendering
  begins, not in title shader preparation. A gate retains common textures,
  drops region-only textures even for a sleeping Grove and cancels late decodes.
  Materials keep their original callbacks and switch variants only when all
  their inputs are ready. A missing or corrupt plate leaves dependent surfaces
  in their base finish. Switch away and back to retry. The time source is the
  existing garden clock, which stops under reduced motion.
- `HighBanks.ts` draws a single supplemental instanced layer at existing grass
  roots and stamps a 1024² contact mask. `HighFinishes.ts` shades these scenes;
  the postprocessing and shadow tiers remain independent of optional downloads.

## Cost and review

Cold Grove High-only requests: ~2.87 MiB, including the lazy module. First
additional regional WebP payload from the Grove: Cinder 1.16 MiB, Sunken 2.26,
Mosslight 2.18, Ridge 2.27. Water plates are shared. Re-entry can reuse browser
cache according to HTTP policy. Texture memory is a separate cost: at RGBA8
with full mip chains the six Grove plates plus the contact mask cost about
67 MiB, water scenes about 84 MiB plus the mirror and depth buffer. Driver
allocation and CPU-side decoded bitmap storage are extra. High is manual;
choose Auto for software rendering or constrained devices.

For review use the [startup and deployment gates](release-readiness.md), then:

1. Start with Auto; confirm no High chunk or plates on title, entry or Low.
   Select High on the trail. Inspect the cloak in backlight and Juniper's eyes,
   the canopy gaps, and paths in shade. Reload High from a cold context.
2. Cross each gate. Inspect the lilies next to the aqueduct from a low angle,
   the ridge brook, springs, far skyline and silhouettes before/after healing.
   Check shader errors, frame times and texture counts; return to the Grove.
3. Switch to Economy during a download and back again. Check missing-plate
   fallback, context restoration, resizing and still foliage/ripples under
   reduced motion. Record target hardware and pixel ratio for GPU comparisons.
