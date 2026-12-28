# Basebowl | Dead Ball League

Justin owns the design. Build an instantly replayable browser game with heavy contact, deadpan comedy and a physical race to the last pin. Read DESIGN.md, TRACKER.md and your role brief before editing.

| Role | Branch | Responsibility |
|---|---|---|
| Primary Codex / Astra | main | Architecture, contracts, camera, UI, app wiring, integration, browser tests and final review |
| Claude | dbl/claude | Gameplay systems, runner state, defense strategy, balance lab, second tuning pass |
| Codex 2 / Astra | dbl/engine | Input, motion, pitch, bat, collision solver, deterministic simulation and engine tests |
| Gemini | dbl/gemini | Park, presentation geometry, lighting, shadows and performance |
| Grok | dbl/grok | Sound, broadcast text and obituaries |

Only the primary lead launches jobs and merges into main. Specialists use their own worktrees, install dependencies from the lockfile, and commit only their assigned files. Keep shared interfaces stable. Ask the lead for contract changes with an example of the missing input or event. No nested delegation, remote pushes or deployment. Never include credentials or private information in commits.

Run the local tests and build before handing off. Report branch, SHA, reproduction steps, evidence and unverified items. Use original graphics and synthesized sound effects with mute. Avoid remote runtime assets. Support pointer, keyboard and touch. Test whether the player can learn from each swing.

## Worktree and runtime contract
Use Paseo worktrees under G:/AgenticCoding/Worktrees only. Keep paseo.json committed with pwsh setup, teardown, scripts and metadata. Recreate ignored dependencies with pwsh -NoProfile -File scripts/setup-worktree.ps1 if needed. Never copy this repo for verification. Keep node_modules and dist local. Verify with a disposable Paseo build checkout and archive it when changing setup.
Run npm test (node:test via tsx in tests/*.test.ts) and npm run build. Lead owns src/contracts.ts, main, DOM, browser inputs and timing, camera, renderer and fallback. Keep existing starter exports and argument/return types. Use relative TS imports. No other worker files, no external assets. Read DESIGN.md and TRACKER.md.
- Engine owns input physics mapping. initEngine once before simulation. Step mutates sim.frame or replaces it, returns current frame. events only for current tick. Emit final play.result event once. Swing holdTick=0 starts pitch, releaseTick=null until release (can also be known in advance, ignore until due), bailTick cancels lean. Aim CONTACT=180, provide exact early/late ticks ASAP for HUD. runner and fielder feet y=0. Provide deterministic replay(input,decisions) -> {play,events}. Report return speed recommendation to lead early. Engine decides clear on offense, calls decisions.resolve for races, gets return from decisions.decide.
- Claude owns fresh/apply (pure, IDs 1..9, bases 0..2), resolve (clearTick strictly before arrival = out) and decide (velocity m/s, aim 16 m/s initially). npm run balance via src/balance.ts. Engine currently mock.
- Gemini owns createPark(low) including all actors, bat and ball. Lead sets perspective camera near (0,10,9) looking toward (0,0,-10), follows ball to rack. Use instancing/merging, cheap shadows. Lead supplies CSS HUD, timing, result and runners on base via minimap. Frame.lean normalized 0..1. Use swing/contact events.
- Grok createAudio and ruling per stubs. Sound driven by frame.events.
