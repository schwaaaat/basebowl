# Sprint 15 · The fielder's throw, in very slow motion

One owner: Codex. Branch `dbl/throw`, from main at build 1.361.

Justin's request, in his words, after playing 1.361:

> ok so maybe when throwing you shouldn't just see LITERALLY only the fielder and pins but your current concept is pretty close. and maybe instead of completely stopping time it slows it down greatly and you only have a few seconds to aim the throw before it auto throws or just doesnt throw. have codex work on better mechanics for this

What he said about the two versions before it, which still counts:

> In pitch mode my fielders are still auto throwing i thought i was supposed to be able to throw now

> There's too much stuff on the screen during the time you are supposed to be able to select where to throw the fielded ball. It should literally just be your player, the pins, a line from your player to the pins that updates when you drag it. Time should freeze in game momentarily instead of it doing whatever slow motion stutter bs it does in current build. Improve user experience of throwing the ball for the spare 1000x

So: he likes the view behind the fielder and the line that follows the drag. He wants some of the world back, time crawling and not stopped, and a deadline that means something. He hated a cluttered screen and a stuttering slow motion. Both of those would be a step back.

## What is there now

Read these first: `src/throwCall.ts` (pointer, keys, stick, clock, trial throws), `src/aimStage.ts` (the bare 3D stage on layer 7), `setAim` in `src/park.ts` and `src/view.ts`, `paintAim` in `src/overhead.ts` (flat view), `lookForThrow`, `endAim`, `watchThrow`, `playbackRate` and the render loop in `src/main.ts`, `scout` and `input.relay` in `src/engine/index.ts`, and "The throw, rebuilt" in `TRACKER.md`.

At the pickup the simulation stops stepping. The line follows the finger. Letting go sets `Swing.relay={tick,angle,speed}`, the clock goes back to 1x, and the ball leaves `RELAY_DRAW` (8) ticks after the pickup.

## The job

Design and build the best version of this moment. The mechanics are yours to decide. These are the results he asked for:

1. **Time crawls.** The runner visibly comes on, and pins that are tipping keep tipping. It has to be smooth. The simulation is 120 fixed ticks a second, so at a twentieth of normal speed that is six ticks a second, and drawing whole ticks is exactly the stutter he hated. Draw between ticks: blend the pins, runner, fielder and ball at the display rate. Do it from copies of the frames, never by changing the simulation.
2. **A few seconds, then it is over.** A real deadline of a few seconds that the player can read without a panel or any text. When it runs out, either the ball goes along the line or he holds on to it. Justin is open to either one. Pick what plays better, keep it the same every time, and say why.
3. **Some of the world comes back.** Enough to know where he is and what is at stake: at least the base and its deck, and the runner bearing down on it, with the park quiet behind them. The fielder, the standing pins and the line still have to be what the eye goes to first. The HUD, banners, scores, buttons and meters stay hidden.
4. **Better mechanics.** Make it worth getting good at. Waiting should cost something real now that the clock is running, and a quick, well-read throw should be rewarded. Consider how hard he throws, how the line starts, and how it feels to let go. Don't add a second control unless it clearly earns its place on a phone with one thumb.

## Rules

- Every ball a fielder picks up is still offered to the player, in Pitch and in the pitching half of a Full Game. No fielder throws by himself before the deadline.
- The ball goes exactly along the line that was drawn when he let go. No hidden aim help.
- Now that time moves while he aims, the trial throws in `scout` must start from the tick the ball will really leave on, not from the pickup. Any line you treat as sure must be sure. Same input, same result: a replay throws the same ball, and replays don't stop to ask.
- Seeds up to 1000, and any play without `relay`, stay as they are bit for bit.
- A finger that was already down when it starts doesn't count. `pointercancel` never throws. Touch, mouse, keys (arrows and Space) and a gamepad all work. Respect reduced motion.
- No long frames while dragging or while the ball is on its way, on a normal PC and with the processor slowed four times. Check that in real time. A cranked clock can't show stutter.
- Keep the runs the visitors score about where they are. A person who aims sensibly gives up about 0.7, 1.4, 1.7, 2.1 and 2.2 runs a half from Rookie to Legend. If your version is easier or harder, say so with numbers.
- Everything drawn must match what is solid. A dead batter on the base has a collider, so he is drawn (`AimShot.body`).
- Original procedural work only. No remote assets, no pushes, no deployment, no sub-agents, no edits to the Channel 07 files.

## Files

Yours for this sprint, `contracts.ts` and `main.ts` included, but only the parts the throw needs: `src/throwCall.ts`, `src/aimStage.ts`, `src/view.ts`, `src/overhead.ts`, `src/park.ts`, `src/engine/index.ts`, `src/contracts.ts`, `src/main.ts`, `src/pad.ts`, the `#throw` and `data-aim` rules in `src/style.css`, the "In the field" paragraph in `index.html`, `tests/throw-call.test.ts` and the throw tests in `browser/games.spec.ts`. New files are fine. The lead stays out of all of these until you hand off, and updates DESIGN, README and TRACKER from your report.

## Before you hand off

- Look at it: desktop, upright phone, sideways phone and the flat view, with pins far away, close, and all around him. Play it in Pitch and in a Full Game on the 3D page.
- `npm test`, `npm run build` (typecheck and three bundles) and the browser tests all pass. Replace the tests that describe the full stop. Test that the runner moves smoothly during the aim and that the deadline does what you say.
- Helper scripts are in `.local/throw/` with a README. They aren't committed.
- Commit as you go with explicit paths. Run slow checks in parallel and keep any measuring script to about a minute.
- Finish with: branch, SHA, how the moment plays in a few sentences, what you tried and dropped, how to reproduce it, what you measured, and what you did not verify.
