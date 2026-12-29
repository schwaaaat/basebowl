# Graphics pass 5 | Dead Ball League

Built on `dbl/astra-gfx` from `09deb49`. The park keeps the existing public interface and consumes the optional frame fields without changing simulation, cameras, inputs, or HUD.

## Chrome measurements

Local Google Chrome reported ANGLE on NVIDIA GeForce GTX 980 Ti, Direct3D 11. The desktop used high detail. The portrait run used Chrome mobile and touch emulation on the same desktop GPU.

| Viewport | Detail | Frames | FPS | Median / p95 interval (ms) | Ready calls | Live calls (min / median / max) |
| --- | --- | ---: | ---: | --- | ---: | --- |
| 1280 × 800 | High | 333 | 57.6 | 16.6 / 20.5 | 120 | 94 / 116 / 142 |
| 390 × 844 | Low | 333 | 57.4 | 16.6 / 18.9 | 85 | 43 / 79 / 102 |

The temporary Playwright harness served the working tree through Vite and instrumented the view in memory. It recorded `performance.now()` and `renderer.info.render.calls` immediately after each real scene render. FPS uses (frames − 1) divided by elapsed seconds. The view retained its normal adaptive resolution. Draw counts are Three.js counters for the park and exclude the DOM. Screenshots and diagnostic cameras were outside the live sample.

To reproduce, load `?seed=13`, hold Space, start recording after tick 65, release around tick 197, and record another 4.1 seconds without a dive. Use a fresh page for each viewport. For a deterministic slide, feed release 197 and dive 551 to the same seed and inspect tick 585. For an obituary, hold through tick 192 on seed 5.

## Visual work

- Warm key light and hemisphere bounce, cool rim, depth fog and 2048² directional shadows. The high-detail environment is a half-float equirectangular sky with sun and flood banks. The visible sunset is separate so specular lights stay out of the skyline.
- World-scale cross-mown turf, clay rake lines, perimeter bevel, wear marks and chalk. The center lane and three decks share spliced maple planks, arrow inlays, dots and a graded oil roughness map. The ball has spherical resin marbling, three beveled sockets and clearcoat. Lacquered pins have scuffs, two crimson bands and a metal trim mask.
- Four lattice towers, LED arrays and feathered additive shafts, stepped aisles, padded wall and ivy, moving pennants and a crowd wave. The two dugouts include benches and bat racks. The first-base rail shows one cap per death, including replay restoration. Each enamel pinsetter has ten lights keyed by base and pin ID.
- Merged articulated uniforms add cleats, stirrups, shoulders, back numerals, mitts and a batting helmet. The umpire signals strikes and outs, then bows with cap in hand on a death. The bat follows the glove. The return follows the bowling hand. The runner reaches for the bag with the torso trailing during the slide.
- Crossed tapered ribbons distinguish break, shot quality, loft and returns. Pooled chips, soft dust, a brief impact flash and paired rings punctuate contact and sweeps. A shifted coverage ellipse and curved oil highlight use `frame.shift` and `frame.pitchZone`. The baseline engine omits these fields, so the diagnostic view supplied them explicitly.
- Low detail uses Lambert shading, fewer spectators, a shorter trail and smaller dust pool. It omits the HDR environment, dynamic shadows and light shafts. Canvas creation remains guarded in Node. Update reuses pin storage, transforms, colors and effect buffers. No allocation profiler was run.

## Checks and scope

- `npm test` passed 102/102 with zero skipped, including the high and low park lifecycle tests.
- `npm run build` passed. Vite produced a single offline HTML file.
- `npm run e2e` passed 11/11 in Chrome.
- Both live samples ended with an out on first at tick 594. Chrome reported no page or console errors. Both exceeded the 55 FPS desktop target.
- I reviewed the ready, pitch, contact, rack, slide and result views, plus diagnostic wide, dugout, umpire and obituary angles. The lower slide marker clears the hood lights. The tight obituary camera favors the fallen cap and leaves most of the umpire outside the final crop. The bow is visible from the wider angle.
- Disposal events fired for 35/35 high and 33/33 low instanced meshes. Low returned to zero geometries and textures. On the same high-detail renderer, five successive park disposals each left one geometry and two textures in Three.js. Those counts stayed flat and dropped to zero when the harness disposed the renderer. The park does not own the renderer.

Chrome screenshots and the harness are local evidence under `.local/` and excluded from Git. This pass did not test physical phones, other browser engines or every possible camera trajectory.
