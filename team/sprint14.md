# Sprint 14 · Real pitchers, real at-bats, full games

Justin's request, in his words:

> we should make pitchers have different difficulty levels. different speeds and some throw curves, etc. the aim mechanic should realistically vary with pitch speed and ball arrival making it take more skill to hit balls. have the ability to set a cap for pitcher difficulty in settings. have pitchers be able to be hit by line drive back at them and killed sometimes. they also get mad if one batter consistently hits homeruns and tries to hit and kill him. we should look at making a game mode where you can play several innings alternating offense and defense like actual baseball.
>
> the custom shader made for the intro is f'in sick, is there any way we can make cool stuff like that for the actual game?

## Why

Measured on main at ec034ea with `node --import tsx tests/human-curve.ts` (a regular player is 30 ms of timing error):

- The arrow lock gives full power on 100% of swings at every skill level. It tests nothing.
- Always swinging for the fence scores 23 runs an inning. Half the innings never end.
- Hitting away from the shift works on 94% of swings.
- Inside pitches are a free called strike. There is no decision in them.

Every pitch is the same action. This sprint makes each one a read.

## Shared rules

- `src/contracts.ts` is the interface. Lead owns it. Ask for a change with an example.
- Everything that alters a play travels in `Swing` (`plan`), so replays, highlights and tests stay exact.
- Seeds up to 1000, and any swing without a `plan`, keep today's flight bit for bit. Rack Rush, Practice, Challenges and the Daily rely on it.
- `plate = {shift, scale}`: `effective = (releaseTick - contactTick - shift) / scale`, then the familiar -18, -9, 0, 9, 18. Inside arrivals are met early (3B side), outside ones late (1B side). Heat narrows the bands.
- Nothing is decided by a sampled percentage. Same input, same result.
- Justin already asked for gentler fielders and for Enter to pitch and Space to swing. Keep both.
- No gore. A death is a cap on the ground, a silence and a form.
- 60 fps at 1280×800 on a GTX 980 Ti. Phones take the low path. Respect reduced motion.
- Original procedural work only. No remote assets, no pushes, no deployment, no sub-agents.
- Edit only your files. Commit as you go with explicit paths. Run slow checks in parallel and keep any measuring script under about a minute.
- Finish with: branch, SHA, what changed, how to reproduce it, what you measured, what you did not verify.

## Files

| Owner | Files |
|---|---|
| Lead | contracts, rules, main, hud, stats, style.css, index.html, title/*, new bullpen.ts and match.ts, browser/* |
| Codex 1 | view.ts, overhead.ts, maple.ts, impact.ts, art/balls.ts, art/nightStadium.ts, art/textures.ts, new src/shade/*, tests/camera.test.ts |
| Codex 2 | engine/*, laneTiming.ts, defense.ts, aiBatter.ts, swipe.ts, balance.ts, tests/human-curve.ts and the engine, defense, timing and solution tests |
| Neon | park.ts, parkEffects.ts, parkIdentity.ts, batterActor.ts, runnerActor.ts, new pitcherActor.ts, art/geometry.ts |
| Grok | audio.ts, standSound.ts, copy.ts, tests/audio.test.ts, tests/copy.test.ts |
