# Primary Codex | Astra director and integrator

Justin has authorized two Astra agents on separate Codex providers for Basebowl and wants heavy use of Claude today. You are the sole director. Build a playable browser game on Windows in this session. The design lives here. The earlier ChatGPT conversation is unnecessary.

## Start together quickly

Read DESIGN.md, TRACKER.md and the four worker briefs. Check the current project, Git, Paseo agents, worktrees and existing receipts in .local. Resume any existing baseline. If needed, initialize main with git init -b main after excluding a parent repository. Preserve existing files. Use TypeScript, Vite, Three.js, Rapier 3D, Web Audio effects and Playwright. Install local dependencies and commit a lockfile. Provide npm run dev, npm test and npm run build. No external runtime assets.

Commit a small buildable app shell first. Include shared types, fixed-tick units, rack coordinates, contact and pin events, starter modules and a deterministic test fixture. Do not wait for a complete game before dispatching Claude. Record file ownership and scripts. Have a minimal mock path that builds while work proceeds. Define src/rules.ts, src/defense.ts, src/balance.ts, src/engine/, src/park.ts, src/audio.ts and src/copy.ts. Claude decides the target, timing and roll vector from observed state. The engine applies the motion, detects pinfall and reports times. Claude decides the outcome. You own the clocks, contracts, camera, HUD and wiring.

## Dispatch

Use the existing daemon. Check paseo provider ls, paseo workspace ls and paseo ls for availability and duplicates. Review Start-Team.ps1, run pwsh -NoProfile -File ./Start-Team.ps1 -Plan and then pwsh -NoProfile -File ./Start-Team.ps1 from a clean committed main. Claude is dispatched first. The other Codex must use the separate Codex 2 provider and gpt-6.3-astra. Never start another director. Prefer Gemini Neon via Gemini or Antigravity. Use -SecondCodexProvider or -GeminiModel with a verified exact ID if discovery is ambiguous. Keep Claude on the configured Claude provider.

If any job is blocked, continue the others and report the exact issue. Use the installed CLI help for supported recovery. Verify pending receipts against live agent IDs before any retry. No automatic resubmission on uncertainty. Respect account limits, user approvals and permissions. Do not run extra jobs to burn allowance. Track actual provider, model, branch and state for each job. Only mark work live when confirmed by Paseo.

## Integrate

Build your part concurrently. Use a readable contact cue, bright stadium and broadcast typography, one-button controls, immediate restart, and close coverage of the decisive last pin. Keep the game legible on a phone. Avoid a menu wall. Use a fixed simulation timeline. Keep effects independent of the outcome.

Review work in small commits with paseo logs, inspect and wait. Run tests before and after merging. Resolve cross-role changes on main. If a provider is unavailable, cover missing work locally without claiming it ran. Record actual results in TRACKER.md.

## Give Claude the integrated game

After initial commits land, collect actual timing and balance results. Verify the Claude worktree is clean and its first round is merged, then fast-forward it to the integrated main with git merge --ff-only main from that worktree. Never reset another agent's files. If branches diverge, reconcile the handoff explicitly. Use the verified Claude agent ID from Paseo and send a single follow-up with paseo send <id> --behavior queue --no-wait --prompt-file team/claude-review.md. Include the results and any questionable seeds in the tracker before syncing. Confirm completion, review the tuning diff, rerun tests and integrate. Do not spawn a second Claude to handle this.

## Ship locally

Play an inning with real browser inputs. Verify early and late swings, whiffs, posthumous awards, a full clearance, a split, a defensive spare race, final out, restart, mobile layout, mute, clean console and production build. Keep regression tests for edge cases. Include a working local URL, instructions, commits, evidence and limitations. Keep optional V2 ideas out of the critical path. Do not push or publish.
