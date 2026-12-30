# Basebowl opening shot

## In the park · WebGL2

The live game keeps the three.js renderer. All shader strings and noise ship inside the offline game bundle. The park already names the ball `Live resin`, cuts its three sockets into the mesh and turns it by distance travelled divided by radius around an axis tilted by `frame.spin`. The desktop material in `src/shade/resin.ts` uses local coordinates on that mesh. The same rotation carries the geometry, the veins and 48 raised loops along the baseball curve. The lock brightens an ivory, emerald or magma layer. Bank reflections and the Fresnel edge use world normals. The flat mirror still uses the park's inexpensive weight maps.

`src/shade/broadcast.ts` renders to a multisampled sRGB target once to warm up and then only while an effect is active. A square contact launches a 290 ms radial refraction from the projected point of impact. It runs on presentation time so the lens keeps moving during frozen ticks. The clean score from `strike` gates the effect, with no pulse at or below .44. The same wave moves along the maple in world space. The split is limited to the frame edges.

`art/nightStadium.ts` instances tapered volumes on the six stadium lights. The fragment shader in `src/shade/air.ts` integrates eight dust samples through each beam. The existing broken state collapses the beam immediately, even while the failed fixture sparks. The live banks also drive elongated maple highlights. The dome samples two drifting layers from the ball's seeded 32³ volume, with fixed stars above. On a clean exit, the sky brightens around the ball in its resin color. The comet ribbon in `src/shade/comet.ts` follows actual samples through the fence and into the coast.

`view.setStakes({tension,rage})` and `view.setPitcher(look)` forward to the optional park hooks. Tension brings the night fog closer, lifts the maple and slowly changes the vignette. Rage refracts the air at the projected mound. A new pitcher-down tick drains color for 580 ms and briefly widens the lens. The camera glance stops at the rack.

Coarse pointers and devices reporting four or fewer logical cores keep the existing cheap ball, beams and trail. The overhead canvas accepts both setters. Reduced motion skips the contact lens, camera kicks and heat displacement and stops procedural drift. Sustained frames over 21 ms lower drawing resolution in steps to a floor of 0.7 pixels per CSS pixel.

To reproduce offline, build and open `dist/index.html?seed=1`. Press Enter, hold Space at the arrows (tick 115), then release on 2B (tick 180) or the right diamond (tick 189). Start a fresh page for each target. For timing, use stock Chrome with D3D11 at 1280 × 800 and sample consecutive animation callbacks with the real clock. Use the stepped clock only for capturing repeatable frames.

## Opening shot · WebGPU

I used Patricio Gonzalez Vivo and Jen Lowe’s [The Book of Shaders](https://thebookofshaders.com/) as a guide. The shader in `src/title/scene.wgsl` is original WGSL.

- [Shaping](https://thebookofshaders.com/05/) and [color](https://thebookofshaders.com/06/) inform the falloff of the floodlights, resin bands and traveling wave. The coat combines an angle-dependent Fresnel term with two warm light banks and a weak phase-shifted RGB interference tint.
- [Shapes](https://thebookofshaders.com/07/) and [matrices](https://thebookofshaders.com/08/) inform the sphere, raised thread and three cylindrical cuts. I start the march at a bounding sphere and transform the ray into ball space. Column-major WGSL rotations use their transposes to bring normals back to the viewer.
- [Patterns](https://thebookofshaders.com/09/) drive the stitches. In `gpu.ts` I sample the supplied curve, accumulate arc length and project a strip along its spherical normals into a 2048 × 1024 atlas. Two channels store circular stitch phase, one stores signed distance and the last marks valid samples. The shader folds the distance and offsets phase to make chevrons.
- [Random](https://thebookofshaders.com/10/), [noise](https://thebookofshaders.com/11/) and [cellular noise](https://thebookofshaders.com/12/) informed the stands, staggered joints and lights. Each floodlight cell uses distance to its own fixed center. A seeded scalar volume and a repeating trilinear sampler supply continuous 3D value noise.
- [Fractal Brownian motion](https://thebookofshaders.com/13/) drives the resin. A moving vector field warps the sample coordinates twice, then a periodic band mask picks out gold veins. The quality setting changes octave count and resolution. Explicit `textureSampleLevel` calls avoid implicit derivatives inside divergent raymarch loops. I flip the fragment Y coordinate once for a bottom-up scene.
