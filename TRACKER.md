# Basebowl tracker

## First playable

- [x] Astra director commits shell, lockfile, commands and typed contracts
- [x] Confirm four workers and record actual agents, providers and branches
- [x] Claude commits inning rules, defensive decisions and balance harness
- [x] Second Astra delivers engine, input and deterministic playback
- [x] Gemini delivers legible park, lighting and geometry
- [x] Grok delivers impact, muted mode and obituary copy
- [x] Director integrates first round and records seeds for review
- [x] Claude tests integrated physics, tunes and documents results
- [x] Director verifies inning, desktop and touch, restart and production build

## Observations for Claude

Initial findings are recorded below. See the release section for results after tuning.

## Later

Repeated retrieval versus one throw, timed dive, stolen bases and pins, head-to-head defense, neighborhood home runs, turkey substitute, replay editor and tuning tools.

## Verified launch roster at bcfdfeb

All four started in separate Paseo worktrees. Short IDs refer to local Paseo sessions.

| Agent | Provider and model | Branch |
|---|---|---|
| e453d2ed director | codex / gpt-6.3-astra | main |
| 6af52020 rules and lab | claude / claude-opus-5-6 | dbl/claude |
| 4cc74334 engine | codex-a12fd0922aa7 / gpt-6.3-astra | dbl/engine |
| f2ffd5ce park | antigravity / gemini-4-neon | dbl/gemini |
| cec95e42 audio | grok / grok-4.7 | dbl/grok |

### Integrated simulation at 53228f3

First round includes rules/lab 294305f, engine b56f2a8 and audio cd37bea. 30 tests pass. Ran npm run balance -- --seeds 3 --innings 2 --out .local/initial.json, 735 simulated attempts. Two innings per policy is exploratory only. Hard singles scored 74/82 attempts with 18 deaths, hard doubles 3/11, hard triples 13/21, mixed 46/56. Both deliberate-death policies scored zero. Investigate repeatable low-risk singles and weak contact. Preserve Justin's forced awards.

Hold from tick 0. Seed 1 tick 162 clears third, tick 171 homers, tick 180 is a defensive out at second, tick 197 leaves 1 and 9 at pickup. Seed 2 tick 180 safe after 5.658 simulation seconds, tick 198 out with a 10-pin leave. Seed 5 tick 198 dies. The display slows the approach at tick 130, then runs flight at 1.65x, return at 1.1x and empty travel after 165 more ticks at 4x. Please test actual angles, waits, surprising leaves and recommend any engine change with evidence. Record implications for these seeds.

## First playable release • 2026-12-28

Main fda8e57 includes all four specialist branches. Claude's original session fast-forwarded from 294305f to 041537f for the second pass, then delivered 7e38ffd, 76f872b and 0fbc74b. The other role tips were b56f2a8, 2f3f137 and cd37bea. All sessions finished. The Paseo setup checkout built at bcfdfeb and was archived.

### Play and reproduce

Open dist/index.html directly after npm run build. The file is self-contained, 5,103,219 bytes. For development use npm run dev. HTTP was verified at http://127.0.0.1:5173/ and the test server was stopped. Chrome tested both the offline file and development server.

Live pitches vary. The opening delivery stays outside the dangerous inside lane. Use ?seed=1 for consecutive seeds. Hold from pitch start. Release ticks below are at 120 Hz of simulation time. The presentation slows around contact. The browser tests use keyboard, pointer and emulated touch with a controlled frame clock.

| Seed | Release | Observed outcome |
|---|---|---|
| 1 | 162 | All ten, third |
| 1 | 171 | Home run |
| 1 | 178 | Spare attempt, visible 2–10 split, safe at second |
| 1 | 181 | Defensive out at second, margin shown |
| 2 | 197 | Safe at first |
| 5 | 200 | Fatal inside pitch before release, first awarded |

### Integration decisions and evidence

Claude's report describes the pre-release engine. The initial short-hold formula made soft center shots nearly automatic. The release uses pitch-dependent edge deflection for incomplete leans and a 48-tick reaction delay before the fielder moves. Compared with immediate pursuit, this allows more offensive clearances. No minimum-pin rule was added. Forced awards stand as designed.

- npm run balance -- --only search --seeds 16 checked 90 short-hold shapes over seeds 201–216. The best reached base on 9/16. None reached 90%. The unmodified three-pin proposal remains a lab option.
- npm run balance -- --only policies --innings 3 on the original 13 policies produced 39 complete simulated innings, none capped. Perfect hard swings scored 17/35 runs per attempt for singles without reacting to inside pitches, 3/14 for doubles, 9/20 for triples. Weak singles scored 0/19, weak doubles 1/13, and deliberate deaths alone 0/39. Small samples favor first. Human difficulty and long-run balance remain open. The final harness adds four policies.
- npm test passed 36/36, including 7–10 angle tests, fixed-tick playback, time ordering, innings and forced awards. npm run build passed. npm run e2e passed 3/3, including restart, best score, mute, early and late swings, strikes, a death, a clearance, a spare, the Canvas fallback and a multi-run homer. No browser errors observed.
- The live Chrome sample at 1280×800 on a GTX 980 Ti recorded 303 frames at 59.2 fps with median 16.7 ms and p95 17.1 ms. Separate screenshots checked 1200×750, 844×390 and 390×844. The development audio analyser measured a peak of 0.487 during a play and zero when muted. Audio was measured electronically. Physical phones, Safari, Firefox and human listening were not tested.
- Local evidence is in .local/desktop.png, .local/finish390.png, .local/final-search.json, .local/final-policies.json, .local/release-tests.log and .local/release-e2e.log. These and dist are intentionally untracked.

## Pass 3 & 3B polish release • 2026-12-28

Lead handoff to Gemini Neon (`6442f951`) completed Pass 3 and Pass 3B across all four specialist branches with zero merge conflicts:
- **Claude Opus 5.6** (`dbl/claude`, `71dd7d8`, `74ad90b`): 15-inning and 45-inning multi-error balance audits (`reports/balance-pass3.md`, `reports/balance-pass3b.md`), 17x faster defensive planner (`0.15 ms` median / `1.8–2.2 ms` max vs `2.6 ms` / `16 ms` before, plus improved unseen-seed conversion), and pure `BoxScore` / `Obituary` inning ledger (`src/rules.ts`).
- **GPT-6.3 Astra on Codex 2** (`dbl/engine`, `2e41396`, `6e0bd5f`): non-blocking visual `coast()` physics continuation after play latch (homer arcs into stands, pins finish settling without mutating rulings), live `ballVel`/`windup`/`contact.quality` telemetry, post-rack side-wall containment, and Claude's two-line Pass 3B balance tuning (`runnerSpeed = 5` and centered 2nd-base speed compensation `12 * Math.max(0, 1 - Math.abs(offset) / 6)`).
- **Gemini Neon** (`dbl/gemini`, `c7fc8a8`): physical 3D base runners and deadpan fallen memorial caps on 1st/2nd/3rd (`setInning`), fielder windup + amber ground bowling aim beam, glowing cyan basepath runner wake, reactive stadium crowd wave on homers/clears, elevated centerfield scoreboard clearing the top HUD, and coast-safe visual state.
- **Grok 4.7 xhigh** (`dbl/grok`, `9a95b83`): `DynamicsCompressorNode`, speed-modulated maple-lane rolling rumble (`audio.sync`), power+quality contact crack timbre, dry vintage ballpark organ stings, reactive crowd swells, and expanded deadpan rulings plus `obituary`, `splitCall`, and `inningSummary` (`src/copy.ts`).
- **Lead Director** (`main`): active-zone meter glow, lean/power bar, ghost previous-release tick, timed inside-pitch HUD cue (`tick >= 44`), `KeyM` mute toggle, light-dismiss help dialog (`closedby="any"` + fallback), windup/homer-coast camera framing, live streak pill, and end-of-inning Official Box Score & Memorial Ledger.

### Updated showcase seeds (`?seed=1`, hold from tick 0)

| Seed | Release | Observed outcome |
|---|---|---|
| 1 | 162 | All ten, third |
| 1 | 171 | Home run (coasts over 37m fence into stands) |
| 1 | 178 | Spare attempt, visible 2–10 split, safe at second |
| 1 | 181 | Defensive out at second, margin shown |
| 2 | 199 | Safe at first (4–7 leave) |
| 5 | 200 | Fatal inside pitch before release, posthumous first + memorial cap on 1st |

### Pass 3B verified balance (45 innings/cell, `--miss` 0 / 2 / 4)

- Hard singles (never react): `8.4 / 11.5 / 8.2` → **`2.3 / 4.1 / 2.7`** runs/inning
- Hard doubles: `1.0 / 1.9 / 2.2` → **`4.5 / 3.1 / 3.1`** runs/inning
- Hard triples: **`2.9 / 3.0 / 3.3`** runs/inning
- Hard homers: **`3.9 / 1.0 / 0.6`** runs/inning
- Honest mix: **`3.9 / 3.0 / 3.2`** runs/inning
- Risk-free soft-hold search: 0/90 swings reached 90% safe (max 50%).

### Verification evidence

- `npm test`: **51/51 passed**
- `npm run build`: passed (`dist/index.html`, 5,136,570 bytes)
- `npm run e2e`: **3/3 passed** in Chrome (desktop fallback, mobile touch, 3D WebGL2 park, box score, memorial ledger, `KeyM` mute, 2–10 split, homer, defensive out)
- Live real-time Chrome sample (`1280×800`, NVIDIA GTX 980 Ti): **59.2 fps** over 316 frames (`median 16.7 ms`, `p95 17.1 ms`), **0 console/page errors**.
- Visual screenshots inspected in `.local/pass3-01-ready-desktop.png` through `.local/pass3-06-mobile-390.png`.
- Remaining unverified: physical phones, Safari, Firefox, and live human listening of the new Web Audio mix.

## Pass 4 & Multi-Claude QA/Systems release • 2026-12-28

Coordinated all four specialist branches plus three additional Claude Opus 5.6 worktrees (`dbl/claude-ux`, `dbl/claude-qa`, `dbl/claude-pitches`) cleanly onto `main`:
- **GPT-6.3 Astra on Codex 2** (`dbl/engine`, `743d42a`): optional timed runner dive (`diveTick`, `DIVE_MIN = 6`, `DIVE_MAX = 54`, `DIVE_GAIN = 20`, `DIVE_PENALTY = 14`, smooth non-teleporting interpolation, zero impact when omitted) and real Rapier `Pin.vel` + `Pickup.fallen` snapshots at pickup.
- **Claude Opus 5.6 #1** (`dbl/claude`, `0d1e59c`): upgraded `src/defense.ts` to lead moving pins with `Pin.vel` and avoid `Pickup.fallen` obstacles (**41.7% → 45.0%** live conversion across 1,815 races, `0.27 ms` median / `0.82 ms` steady-state worst-case), extended `BoxScore` with `clearStreak`/`turkeys`/`divesAttempted`/`divesSaved`/`history`, and delivered the 45-inning Pass 4 dive & early-swing study ([reports/balance-pass4.md](reports/balance-pass4.md)).
- **Claude Opus 5.6 #2** (`dbl/claude-ux`, `15174b3`): Career Record Book, Daily Seed Challenge (`?daily` + Almanac toggle), Lifetime Memorial Toll, Last 5 Innings, deadpan milestones, play-by-play chips, and signed swing telemetry (`src/stats.ts`, `src/hud.ts`, `tests/stats.test.ts`).
- **Claude Opus 5.6 #3** (`dbl/claude-qa`, `7c220f0`): full-codebase audit finding 1 P0, 10 P1, and 13 P2 issues ([reports/qa-audit-pass4.md](reports/qa-audit-pass4.md)), 64-seed headless integration stress suite (`tests/integration.test.ts`), and 8-test Pass 4 Playwright browser suite (`browser/pass4.spec.ts`).
- **Claude Opus 5.6 #4** (`dbl/claude-pitches`, `3df89ca`): opt-in bowling-alley pitch personality lab (`src/pitches.ts`, `tests/pitches.test.ts`, [reports/pitch-design.md](reports/pitch-design.md)); kept unwired per its 36-inning evidence because hook spin cut honest-mix offense from 4.1 to 2.1 runs/inning.
- **Gemini Neon** (`dbl/gemini`, `8d9a17a`): live dynamic 3D centerfield jumbotron (`setBoard`, redrawn only on state/pin changes), head-first runner dive animation + terracotta slide dust cloud, dynamic shot-energy ball trail colors, and subtle athlete idle life (**+0 extra draw calls**).
- **Grok 4.7 xhigh** (`dbl/grok`, `37f3610`): synthesized dive dirt-slide / early belly-flop audio, ascending tension on spare pins 8–10, vintage organ `fanfare('turkey' | 'record')`, and `diveCall` / `streakCall` / `closeFinishCall` (`src/audio.ts`, `src/copy.ts`).
- **Director integration & QA fixes** (`main`): Instant Replay (`R` / button) with pre-play base restoration and zero score mutation, dynamic contact FOV punch + photo-finish dive camera, fixed P0-1 (`!swung` on inside-pitch death check) and P1-1..P1-10 + key P2 items (late dive verdict guard, exact dive-zone width & non-baiting cue, 90-tick dive window guard, muted post-death SFX restore, Help/visibility audio pause & resize redraw, pre-render quality scaling, visual first-base bag arrival alignment, full 10-obituary rotation, single record chime, non-duplicate post-dive runner, top-scrolled Help/Almanac dialog).

### Pass 4 dive showcase seeds (`?seed=…`, hold from tick 0)

- **Perfect dive reversal (OUT → SAFE)**: `?seed=13`, release `197`, tap Space at tick `551` (out at 594 → **safe at 585**).
- **Early dive penalty (SAFE → OUT)**: `?seed=6`, release `196`, tap Space at tick `549` (safe at 604 → **out at 608**).

### Verification evidence

- `npm test`: **102/102 passed** (unit, defense, balance, rules, stats, pitches, and 64-seed integration stress tests)
- `npm run build`: passed (`dist/index.html`)
- `npm run e2e`: **11/11 passed** in Chrome (`browser/game.spec.ts` 3/3 + `browser/pass4.spec.ts` 8/8 across `1280×800`, `390×844`, and `844×390`)
- Live real-time Chrome sample (`1280×800`, NVIDIA GTX 980 Ti): **59.4 fps** over 317 frames (`median 16.6 ms`, `p95 17.1 ms`), **0 console/page errors**.
- Visual screenshots inspected in `.local/pass4-01-clutch-dive.png` through `.local/pass4-05-almanac-dialog.png`.
- Remaining open design question for Justin: early 21-tick outer-edge 3rd-base graze (`reports/balance-pass4.md` §3 — narrowing foul ratio from `1.24` to `1.12` kills it but clips the outer corner pins `7`/`10` and turns dead-center `198` on seed 8 foul, so `1.24` was preserved).
- Remaining unverified: physical phones, Safari, Firefox, screen readers, and live human audio listening.

## Pass 5 & Pass 6 ("The Diehard Update") • 2026-12-28

Integrated the WebGPU opening sequence/main menu (`aec9656`), all Pass 5 specialist upgrades, and all 7 Pass 6 branches with zero merge conflicts:

- **Option A Eyes-on-the-Lane Batting & Separate Pitch/Swing Controls** (`src/park.ts`, `src/engine/index.ts`, `src/main.ts`, `src/style.css`, `src/view.ts`): Removed the competing bottom timing bar in Bat Mode, promoted a dedicated gold **`Pitch` / `Next pitch`** button separated from **`Swing`** (eliminating accidental swings), added glowing on-lane **7 Bowling Power Arrows** (Step 1: Hold at arrows for Power) + painted **`3B / ◆ HR / 2B / ◆ HR / 1B`** bands + live sweeping Projected Aim Fan (Step 2: Release on band), forgiving 65% quick-swing if Step 1 is skipped, reliable max-crush `◆ HR` lift, and raised batting camera framing so `1B` is completely unobstructed.
- **Bowling-Style Swipe Pitching & 8 / 12 / 16 lb Ball Weights** (`src/swipe.ts`, `src/aiBatter.ts`, `src/engine/index.ts`, `src/park.ts`, `src/main.ts`, `src/view.ts`, `src/title/index.ts`): Selectable **Bat / Pitch / Challenges** modes (on Main Menu and in-game), **8 lb Flyer / 12 lb Curve / 16 lb Anvil** ball weights with distinct Rapier mass, speed, spin hook, pin smash, homer loft, and 3D ball skins, upward finger/mouse swipe-to-bowl with curve spin + keyboard pitching controls, live 3D curved bowling aim ribbon, behind-the-pitcher lane sightline, and deterministic AI batter.
- **Home Run Bleacher Pachinko & Persistent Dead Fans** (`src/bleachers.ts`, `src/engine/index.ts`, `art/geometry.ts`, `src/park.ts`, `src/view.ts`, `src/stats.ts`, `src/hud.ts`): Exact 1,120-seat curved grandstand lattice synced between physics and 3D rendering; home runs coast over the 37m fence for up to 600 ticks, bouncing off spectator heads pachinko-style for **+1 Diehard Bonus run per fan killed**, leaving dead seats permanently slumped with fallen memorial caps across the stands all game (while surviving fans keep cheering), over-the-fence pachinko camera, and career Diehard casualty ledger & milestones.
- **Whole Dead Batter Body & Teammate Corpse Dragging** (`src/park.ts`, `src/view.ts`): Fatal inside pitches leave the full batter body sprawled in the dirt, a teammate sprints out to grab them by the ankle/arm and drag them down the 1st-base line leaving clay drag dust, dead runners remain full sprawled bodies beside the bags, and teammates physically drag them base-to-base and across Home Plate on advances/posthumous runs.
- **1998 AMF CRT Bowling-Alley Screen Animations** (`src/bowlingScreen.ts`, `tests/bowlingScreen.test.ts`): Self-contained procedural 4:3 CRT monitor pop-in with scanlines, VHS glitches, chrome 3D WordArt, and 8 surreal Corridor-Crew-style mini-movies (`ALL TEN!!`, `TURKEY!!`, `POSTHUMOUS 1ST`, `GUTTER!!`, `SPL IT!!`, `DIEHARD!!`, `BOWLED OUT!!`, `SAFE!!`).
- **Offensive Doomed-Pin Clear Fix** (`src/engine/index.ts`, `tests/engine.test.ts`): Fixed the rule bug where a 10th pin already toppling from the batter's hit was ruled `out` if the fielder released or tapped it before it finished falling; defense now earns an `out` only when the return ball physically hits the rack with at least one upright pin (`up > 0.82`) still standing.
- **Pass 5 Defense Shift, Highlights, 8 Challenges, Audio & QA**: Wired Claude's adaptive `chooseShift()` + live-seed 2nd-base lane widening ([reports/balance-pass5.md](reports/balance-pass5.md)), Top-3 Play of the Game highlights (`src/highlights.ts`), 8 Clutch Challenges (`src/challenges.ts`), Grok's pachinko bonk-ding combos, weight-aware maple rumble, corpse-drag/swipe fanfares, and deadpan "no safety netting / literally diehard" copy (`src/audio.ts`, `src/copy.ts`), plus fixed all Pass 5 QA blockers (`P1-1`, `P1-9`, `N1`–`N4`, `N6`–`N9`).

### Verification evidence

- `npm test`: **182/182 passed**
- `npm run build`: passed (`dist/index.html` 145.6 kB + `dist/game.js` 5.25 MB, playable offline)
- `npm run e2e`: **29/29 passed** in Chrome (`game.spec.ts`, `pass4.spec.ts`, `pass5.spec.ts`, `pass6.spec.ts`, `title.spec.ts`)
- Live Chrome real-clock sample (`1280×800`, GTX 980 Ti): **60.3 fps**, **0 console/page errors**.
- Integrated screenshots inspected in `.local/pass6-ready.png`, `.local/pass6-arrows.png`, `.local/pass6-plate.png`, `.local/pass6-homer.png`, `.local/pass6-pitchmode.png`.
- Remaining unverified: physical phones, Safari, Firefox, screen readers, and live human listening of the Web Audio mix.

## Pass 7 ("Batting Mastery" — Claude Opus 5.6 × 2 & Grok 4.7 Heavy) • 2026-12-28

Merged all three batting-focused branches (`dbl/grok` `61c2038`, `dbl/claude-ux` `29adb40`, `dbl/claude` `e2eefe2`) with zero conflicts:

- **Physics & Honest Bands** (`src/engine/index.ts`, `tests/engine.test.ts`): Added weight-accurate `arrowTickFor(contactTick)` and `powerAtTick(tick, contactTick)` so `8 lb`, `12 lb`, and `16 lb` pitches all peak at 100% right on the physical 7 bowling arrows (`±4` tick 100% plateau), eliminated dead spots across all 5 bands (`3B / ◆ HR / 2B / ◆ HR / 1B`) and 3 ball weights on live swings while keeping legacy unshifted `seed <= 1000` replays bit-identical.
- **Phase-Separated 3D Lane Visuals & Kinetic Feel** (`src/park.ts`, `art/textures.ts`, `src/main.ts`, `src/style.css`, `src/view.ts`): Dimmed plate bands during Step 1 with a closing white-gold arrow ring; ignited plate bands on Step 2 with a crisp horizontal tracking bar + arrow pointing from the ball straight to unobstructed outer-edge `3B / ◆ HR / 2B / ◆ HR / 1B` tabs and live glowing target racks/HR fence; added coiled batter power-load sparks, contact barrel alignment, anticipation camera push-in, and floating upper-lane `Hold at arrows` → `100% Release on band!` cue.
- **Rhythmic Audio & Actionable Coaching** (`src/audio.ts`, `src/copy.ts`, `src/hud.ts`, `tests/stats.test.ts`): Added subtle 1–2–LOCK maple-board approach cadence ticks, 3-tier `powerLock` chimes, 5 tactile contact tiers + weight timbre, `fanfare('bail')`, deadpan `battingCall()` rulings, and exact weight-aware `expectedContactTick` + `powerTick` coaching separating Arrow Lock from Plate Band timing.

### Verification evidence

- `npm test`: **194/194 passed**
- `npm run build`: passed (`dist/index.html` 145.6 kB + `dist/game.js` 5.27 MB)
- `npm run e2e`: **29/29 passed** in Chrome
- Live Chrome frame rate (Claude #2 verification at `1280×800`): **58–59 fps**, 0 console/page errors.
- Remaining unverified: physical phones, Safari, Firefox, screen readers, and live human listening of the new batting audio mix.

## Playtest Follow-up: Separate Pitch/Swing Keys & Fairer Live Fielders • 2026-12-28

Addressed Justin's post-Pass-7 playtest feedback directly on `main`:

- **Separate `Enter` (Next Pitch) & `Space` (Swing) Controls** (`551ac84` — `index.html`, `src/style.css`, `src/main.ts`, `browser/*.spec.ts`): Separated keyboard pitch delivery (`Enter` / `N`) from swinging/diving (`Space`) with inline `<kbd>` hints on `#pitch-btn` and `#swing`. Pressing `Space` in `ready` or `result` never advances to the next pitch (instead nudging the gold Pitch button), and pressing `Space` during an instant replay exits cleanly without delivering a new pitch.
- **Humanized Live Fielder Spare Tuning** (`src/defense.ts`, `tests/defense.test.ts`): Live-game fielders (`seed > 1000`) previously converted **73%** of all spare races (**78% at 3B, 80% at 2B, 64% at 1B**, including **91%** on 2-pin leaves and **73%** on 3–4 pin leaves) due to robotic zero-error `24 m/s` throws after as little as `12` ticks (`0.10 s`) of windup. Tuned live defense to `LIVE_THROW_SPEED = 15 m/s`, `LIVE_WINDUPS = [42, 32, 24]`, and deterministic triangular human aim variance scaled by rush pressure and remaining pin count (`±0.06 rad` calm, `±0.12 rad` hurried, `+0.02 rad` per extra pin up to 4), while preserving deterministic `seed <= 1000` showcase and challenge puzzles intact.
  - Live spare out rate (`seed 1001..1080`, 563 races): **73% → 42%** overall (**1B: 64% → 24%**, **2B: 80% → 48%**, **3B: 78% → 56%**).
  - By leave size: 1-pin **60%**, 2-pin **91% → 60%**, 3–4 pins **73% → 32%**, 5+ pins **57% → 27%**.
  - Shift reward preserved: hitting **into** the shift is **74% out** vs **32% out** hitting away from it; 1B clutch dives now rescue **33%** of close outs.

## Gameplay sprint · 2026-12-29

Integrated on main through `688889d`. The build opens from `dist/index.html` offline with the rest of dist beside it. A saved copy is in `.local/Basebowl-688889d.zip`.

- Lead added Rack Rush, same-device Duel, repeatable Practice, controller input, campaign progression, release feedback and a timed sprint before the final dive. Start from Play and use the mode button, or open `?mode=rush`, `?mode=duel` or `?mode=practice`.
- Codex 1 (Astra 6.3, `0529e25`) reframed contact and the last-pin race and extended the Canvas fallback. Codex 2 (Astra 6.3, `8b5e955`) tuned live contact and measured paired swings. Gemini Neon (`c6ca516`) rebuilt park feedback and aligned lane lights to the release tick. Lead reconciled the glancing edges across the two renderers and HUD.
- Claude Opus 5.6 (`6613b63`) delivered seven Long Ninth situations and revised the original eight for the current controls. The original save IDs remain. Spare Me replaces the split-dependent goal. Grok 4.7 at Extra High (`8dc5eaa`) added synthesized action cues and broadcast calls. No separate Heavy model was listed.
- In 2,352 simulated swings per build across 24 pitches, full-power clears within a tick of rack center rose from 136/216 to 157/216. Quick swings remained at 89/216. Reproduce with `node --import tsx tests/engine-curve.ts 1001 30` and compare with `8188f48`.
- With 95% power and sprinting 65 ticks after rack contact, 13/59 sampled outs at second and 3/70 at third turned safe. The sample used seeds 1001–1024, offsets ±6, ±4, ±3, ±2 and zero from rack center. These are deterministic examples, not human win rates. Reproduce specific reversals in `tests/sprint.test.ts` or open `?seed=1002`, lock the arrows and release at center, then tap on Sprint.
- Final production build passed. Unit tests passed 243/243 including the original legacy replay digest. Chrome passed 36/36 including a sprint reversal and replay, mobile layouts, touch, practice, campaign, gamepad simulation, complete Rack Rush and Duel rematch. A real-time 1280×800 Chrome sample on GTX 980 Ti averaged 58.5 fps during active pitch and flight over 685 frame intervals, p95 17.1 ms, zero page or console errors.
- Visual evidence in `.local/sprint-sheet.jpg`. Physical phones, physical controllers, Firefox, Safari, human listening and longer human playtests remain unverified.

## Bleachers and bowling screen · 2026-12-29

Local main through 4ff8026. The ball deflects off the side it hits, neighboring spectators recoil and knocked-down fans stay in the stands. Replays use the original seating and never pay twice. Arcade damage stays separate from inning bonuses. The new procedural sounds run through the existing effects bus. The TV waits for the verdict and yields to the final bounces. Starting another pitch cancels it.

- In Chrome open dist/index.html?seed=1002, hold from the start and release at tick 184 for the adjacent-pin short. With ?seed=1 and releases at 171 on three successive pitches, two homers with a miss between them left seven then ten fallen spectators. See browser/game.spec.ts for the clock harness.
- npm test passed 246/246. npm run build passed. All four tests in browser/game.spec.ts passed. After the final camera and layout pass the build and both affected browser cases passed again. Checked the rendered park at 1280×800, 390×844 and 844×390. The phone score overlap found on the first pass is fixed.
- Local evidence under .local includes alley-tv.mp4 (three silent shorts), impact.wav (five synthesized impacts rendered in Chrome), tv3.jpg and phone-tv.jpg. Physical phone and speaker playback, Firefox, Safari and the rest of the browser suite were not checked for this change.

## Under the Lights — Night Game & Game-Feel Sprint · 2026-12-29

Handoff from `a3d93462` completed on `main` across all four specialist branches with zero merge conflicts:

- **Core Broadcast, Reflections & Batter Hook** (`7cc93ca`, `48ca002`, `c791277` — `src/impact.ts`, `src/maple.ts`, `src/pad.ts`, `src/engine/index.ts`, `src/main.ts`, `src/view.ts`, `tests/impact.test.ts`): Weight+quality dynamic hitstop, gamepad haptics, real-time oiled maple reflections (`Pitch maple` + `Rack maple`) with anisotropic grain blur and oil-skid tracks, slow-motion **Photo finish** close-race cutaway (`finishCamera`, immediately skippable with `Space`/`Esc`, restoring pre-play base occupants), ground-level establishing camera rise, and optional batter **hook spin** (`←`/`→`, sideways drag, or D-pad while holding swing to bend grounders into the pocket).
- **Under the Lights Night Park & Resin Balls** (`dbl/extra-park`, `f5cd30e` — `art/balls.ts`, `art/textures.ts`, `art/nightStadium.ts`, `art/geometry.ts`): Cool inky night stadium with 6 volumetric floodlight towers, backlit press suites, LED ribbon fascia, warm honey-amber 32-board maple lanes/decks, diamond-cut emerald/forest turf under a floodlight pool, backlit outfield ads, and 3D domain-warped marbled resin bowling balls with 64 geodesic baseball chevron stitches (`8 lb` ivory-gold, `12 lb` emerald storm, `16 lb` obsidian magma).
- **Flexed Contact, Wood Splinters & Procedural IK Runner** (`dbl/extra-contact`, `a0808fa` — `src/batterActor.ts`, `src/runnerActor.ts`, `src/parkEffects.ts`, `src/park.ts`): Flexed barrel & gloves fitted to the live strike, tumbling wood splinters on violent squared contact, procedural 2-bone IK knee/ankle/elbow runner motion with effort lean, cleat-plant clay scuffs, and airborne dive-to-slide transition reaching the white bag.
- **Third-Base Sprint Race Balance** (`dbl/extra-strategy`, `bbeb0c8` + `72794da` — `src/engine/index.ts`, `tests/sprint-curve.ts`, `tests/sprint-third.test.ts`, `tests/sprint.test.ts`, [reports/sprint-third.md](reports/sprint-third.md)): Peak 3B sprint stride raised to `14 m/s`, increasing sampled 3B sprint reversals from `3/298 → 53/298` (`18%`), `71/298` (`24%`) with dive, and creating `27/573` photo finishes within `0.15 s` while preserving all legacy, no-sprint, dive-only, and 2B digests bit-for-bit.
- **Night Sound & Broadcast Copy** (`dbl/extra-sound`, `f29eec6`, Grok 4.7 at `high` — `src/audio.ts`, `src/copy.ts`): ~92 ms stadium crowd vacuum drop before roar on squared-up full-power contact, layered ash crack + resin knock + dry bat-splinter rattle on heavy squared contact, stride-timed cleat dirt crunches + rising crowd swell in the final 96 ticks of close `<= 3`-pin races, and night-game/hook/splinter deadpan rulings + `nightSponsorCall(seed)`. Measured peaks all `< 0.77`, mute `0.0`, pause `0.0`, post-death `0.000049`.

### Verification evidence

- `npm test`: **253/253 passed**
- `npm run build`: passed (`dist/index.html` 148.65 kB + `dist/game.js` 5.36 MB / 2.01 MB gzipped)
- `npm run e2e`: **37/37 passed** in Chrome (updated `game.spec.ts` and `pass4.spec.ts` in `f635571` to wait for `#finish-review` photo-finish cutaways to finish before checking `#headline`/alley TV)
- Live real-clock Chrome WebGL2 sample (`1280×800`, GTX 980 Ti): **59.6 fps** over 191 frames (`median 16.7 ms`, `p95 16.8 ms`), **0 console/page errors**.
- Visual inspection of integrated screenshots: `.local/night-final-ready.png`, `.local/night-final-approach.png`, `.local/night-final-flight.png`, `.local/night-final-mobile.png`.
- Remaining unverified: physical phones, physical controllers, Safari, Firefox, and live human listening of the audio mix.

## Dead-Ball Chaos, Two-Tier Home Runs, Smash Ping & 9000x Feel Sprint · 2026-12-29

Completed across three parallel `high`-effort specialists (`09762ac5` Codex 2 Astra, `3fa561b0` Grok 4.7, `ba1cf6fb` Gemini Neon) plus lead integration on `main`:

- **Two-Tier Home Runs — Clean Out of the Park vs Bleacher Pachinko** (`ee20744`, `src/engine/index.ts`, `src/bleachers.ts`, `src/main.ts`, `src/view.ts`, `tests/chaos.test.ts`): Max-power squared diamonds (`>= 94%`) launch clean out of the stadium (`cleanExit = true`, clearing `> 55 m` with `0` fan kills, upward hero sky-rocket camera, Smash starburst + comet trail + night-sky fireworks, and `"Out of the park!"` callout). Dialing power back slightly (`8 lb: 72–93%`, `12 lb: 76–93%`, `16 lb: 78–93%`) drops the ball directly into the bleachers for **Bleacher Pachinko** (`144/144` sampled hits struck fans, averaging **5.20** Diehard bonus runs per homer, range `2–9`), rewarding controlled power over blind 100% swings.
- **Smash Bros Home-Run Bat PING & Chaos SFX/Copy** (`15b66d8`, `src/audio.ts`, `src/copy.ts`): Synthesized procedural high-Q metallic bell harmonic ping (`1760 / 2637 / 3520 / 5274 Hz` with `±6 Hz` shimmer, `2 ms` titanium transient, `115→42 Hz` sub boom, `110 ms` crowd vacuum → roar + distant fireworks on clean-exit homers; peak `0.618`), `'fielderHit'` leather thwack + hollow bonk + stunned crowd gasp (`0.499`), `'corpseHit'` `145→58 Hz` rubbery bounce (`0.363`), mute/pause `0.0`, plus deadpan `cleanExitCall`, `fielderDownCall`, and `corpseBounceCall`.
- **Line-Drive Fielder Knockouts & Dead-Body Collisions** (`ee20744`, `c1243fb`, `src/contracts.ts`, `src/engine/index.ts`, `src/park.ts`, `src/parkEffects.ts`, `src/bowlingScreen.ts`): Blistering dead-center rockets (`>= 96%` power, `>= 33 m/s`, `±1` tick), airborne line drives (`y > 0.47 m`), or hard shots straight into a shifted side fielder knock the fielder out (`frame.fielderDown`, flying spinning cap, `0.35 s` knockback sprawl, orbiting dizzy stars, no spare throw, `'fielderDown'` CRT clip) while preserving normal 2nd-base spare races. Deceased batters on base (`input.deadBases`) spawn static Rapier colliders at shared `deadBodyPose(base)` matching the 3D corpse 1:1, physically bouncing both offensive drives and spare returns (`'corpseHit'` recoil twitch + clay/star burst).
- **Sprint Bug Fix, 9000x Smooth Camera & Build Version Stamp** (`b626d1c`, `src/main.ts`, `src/view.ts`, `src/version.ts`, `vite.config.ts`, `vite.game.ts`, `src/title/index.ts`, `index.html`): Fixed `playbackRate()` snapping `1.0× → 1.65×` on `dashTick` (now holds steady `1.0×` across the sprint burst with smooth flight rate damping + kinetic runner FOV surge so tapping Sprint never speeds up the fielder); added auto-injected `build <sha> · <UTC timestamp>` visible on the Title Screen (`#build-ver`) and inside the `?` Help/Almanac dialog (`#build-meta`).

### Verification evidence

- `npm test`: **259/259 passed** (253 existing + 6 new `tests/chaos.test.ts`)
- `npm run build`: passed (`dist/index.html` 149.21 kB + `dist/game.js` 5.39 MB / 2.02 MB gzipped)
- `npm run e2e`: **38/38 passed** in Chrome (including version stamp, fielder KO, 2B sprint reversal, and clean-exit vs Bleacher Pachinko browser verification)
- Remaining unverified: physical phones, physical controllers, Safari, Firefox, and live human listening of the audio mix.

## Sprint 13 · Bowling screen backlog

- [x] **Operation Pin Laden** — Channel 07 special after a defensive return finishes a lone pin for an out. Two doors blow in, flashbangs pop and the balls keep firing after the pin splinters. The turban lands. The league’s bowling-ball president announces “Last night, SEAL Team Six conducted a covert STRIKE.” The chrome title hits on the word, then he dabs. The 11-second broadcast carries a local voice and effects mix through the game volume control. Advancing stops both tracks. Reduced motion shows a still. Reproduce with seed 7, hold from the start and release at tick 180.
- [x] **Ball Away** — Odd-seed ten-pin clears can play an eight-second B-21 bowling short. Higher-priority special clips still win. Two ball pilots drop a third ball on ten masked pins. The pins scatter, the camera blooms once, and the smoke clears to STRIKE. Even seeds retain the original clear short. Reproduce with seed 1 and release at tick 161. Both new shorts have local audio, skippable playback and a still title for reduced motion.

## Channel 07 · Extended lineup

- [x] Added 170 four-second shorts across eleven series. Each has a unique one- or two-word finish. Regular outcomes rotate by ruling after live action. Misses, whiffs and safe calls get two quiet turns between broadcasts.
- [x] Added three eight-second specials with individual sound cues. Home Wrecker follows the proposal on a homer, Mass Extinction bowls at Earth on a clear, and Rigged! investigates a split. Existing priority clips still take precedence. Advancing cuts playback short. Reduced motion shows the finished title.
- [x] Run `npm run build` for the game, which also makes the `dist/channel.html` player. Open `channel.html#on` locally to skip the lock and select Director's Cut to isolate the specials. The player supports seeking, looping, mute and the arrow keys.
- [x] Verified all 173 entries in Chrome, including video export and a separate offline sound render. Five focused game browser tests cover ruling timing, skip, original specials, reduced motion and rotation. The player was checked at 1280×820, 390×844 and 844×390. Physical phones and every individual ruling in a live match remain unverified.

## Sprint 14 · Real pitchers and full games · 2026-12-30

Claude Opus 5.6 is lead. Integration happens on `dbl/lead` (G:/AgenticCoding/Worktrees/1q3j0qf1/dbl-lead), because a separate Codex session is adding Channel 07 shorts directly on main. Brief: `team/sprint14.md`. Shared base: `3a8ad8a`.

| Paseo agent | Model | Branch | Job |
|---|---|---|---|
| 78a45e94 | codex-a12fd0922aa7 / gpt-6.3-astra high | dbl/extra-strategy | Pitch flight, plate timing, popups, dodge, comebackers, difficulty table |
| 696a9b52 | codex / gpt-6.3-astra high | dbl/extra-camera | Intro-grade shaders inside the game |
| ee3fe8d9 | antigravity / gemini-4-neon high | dbl/extra-park | Readable pitchers, moving plate bands, rage, knockdowns |
| 200396dd | grok / grok-4.7 xhigh (no model named Heavy is listed) | dbl/extra-sound | Pitch tells, tension, broadcast copy |
| c8551df2 | lead | dbl/lead | Bullpen, full game, wiring, HUD, settings, browser tests |

**Shipped.** Five pitcher levels with speeds, breaks and corners, plus a cap in Settings. Moving timing bands with a bright core that marks what reaches the rack. Popups, late dodges, comebackers, pitcher deaths, grudges and beanballs. Full Game of 3, 6 or 9 innings with line score, extras, walk-offs, forfeits and a ten-run mercy rule. Visitors who learn repeated pitches. Resin, plate and heat shaders in the park. Tells, tension and fanfares.

**Verification, 2026-12-30.** 304 unit tests over 29 files and 52 browser tests pass. On the GPU with a stepped clock, a whole three-inning game ran to its final card at 1280×800, two innings ran at 390×844, and three deliberate beanball kills were filmed. Earlier real-clock runs held 60 fps (p99 16.8 ms over 95 s) and 205 presented-frame pitches ran without an error. Simulated batting for a regular player with 30 ms timing error: about 6.2 runs an inning against Rookies, 2.8 against Pros and 1.1 against Legends.

**Found late.** A frame-perfect bot scored 75 in one half-inning, so the game never changed sides. That is why the mercy rule exists. The side-change call named the half that had just ended. Bowl looked disabled in a Full Game. Bonus runs that landed after the mercy rule reached the scoreboard but not the line score. In the 2D park (no WebGL2) a homer that left the ground threw an error and froze the game. That one was already on main.

**Batting, second pass, 2026-12-30.** Justin played 1.323: "slight improvement but batting still needs to suck less". Measured against `e98921c`, the version Justin liked:
- Tough arms ran the plate clock up to 30% faster on top of narrower bands. A diamond was open 31 ms against 54, second base 182 ms against 272. There is one clock now (`PITCH_RATE`), scale never drops below 1 and bands slide at most 2.5 ticks.
- Clicking at the arrows was an automatic whiff, because letting go was the swing. A bot that clicks instead of holding hit where it aimed 0 times in 13, now 9 in 10. A click on the plate alone was capped at 65% power. It is now 80–100% by how central it is. Challenges keep the flat 65% they were solved with.
- That pass also corrected swings for the delay between the picture and the click. Justin played it: "The bars no longer accurately line up with where the ball is going to go". The correction is now off. A swing counts on the tick it lands, like the house swing. `localStorage dbl.lag` can still turn it on.
- Perfect timing aimed dead on the head pin and split the rack: 1 ms of error still made outs on 21–31% of pitches to first and third. `POCKET` in `src/engine/index.ts` aims beside it and luck fades with good timing. Now 3–9%.
- The player no longer pops up. The pitcher dodges most comebackers and is hit by about one in seven good drives to second.

This applies off real pitchers, in Bat and Full Game. Practice, Rack Rush, 2P Duel, Challenges and the daily still use the house ball and its old drive. Visitors keep the strict pockets. `tests/batting-feel.test.ts` guards it. Compare feel in milliseconds and by clicking, not only by runs per inning.

**Bars that line up, 2026-12-30.** Three faults, all from adding pitch speeds, and all invisible to simulated runs:
- The bands were painted for the house ball's speed. On the plate they were up to 46 cm away from a slow or fast ball. `platePaint` in `src/laneTiming.ts` spreads them with the pitch, so the ball is now within 14 cm of the band that counts, and 4 cm in the middle. Measured on 750 calls covering every pitch type, level and count. The 2D park had the same fault and ignored the pitcher altogether.
- The aim arrow swept through a band while the ball went to the rack, up to 19° apart. It now holds on the rack, within 8°.
- The outer ticks of a lit band could miss or fly over the rack. Off a real pitcher, 3101 of 3101 lit release ticks now go where the light says (2992 before), and 3698 of 3698 across all five pitch types. Pitches at the batter are left out, because those are for dodging. A gold swing under 80% power still drops short.

**Aiming between pitches, 2026-12-30.** Justin could not aim any pitch after the first in a Full Game. The ruling covered the lane and its only button threw the ball. Bowling now goes back to the lane first (`setUp` in `src/main.ts`), in Full Game and in Pitch. The button, a tap on the park, Space, Enter, an aim key or a weight all line up the next pitch, and none of them throw. Tapping or pressing Enter during a replay does too, while Space returns to the ruling. After the last out only the button, Space or Enter move on, and every way out of a replay brings the summary back first. The aim line shows what Bowl would throw. One swipe from the ruling still lines up and throws.

**Floodlights come back, 2026-12-30.** Broken towers stayed dark until somebody found the repair button in Game modes. A crew (`src/crew.ts`) now fixes the oldest one after five pitches, and one more between innings. The big board says which. A tower can be broken again for +3, but the +8 blackout pays once an inning. Each park keeps its own towers, so a drill gets its lights back too.

**Strikes, 2026-12-30.** Justin: "It feels slightly too easy getting all 10 pins sometimes". A swing off dead center now slides further from the pocket (`POCKET`). Simulated strikes when aiming at a base with the lock at full power: dead on is unchanged, sharp timing (18 ms) 92% to 87%, normal (30 ms) 85% to 76%, loose (45 ms) 75% to 64%. The bands, their size and where the ball goes did not change. This is Bat and Full Game only. Practice, Rack Rush, 2P Duel, Challenges and the daily keep the house ball.

**Harder arms and a throw to call, 2026-12-30.** Justin asked for fewer cheap homers on the harder levels, a sign that works with the sound off, faster top pitchers that are hard to time, windup tells, a knuckleball and a spinner, and a split-second throw in the field.
- *Homers.* At All-Star and Legend only a pitch over the heart of the plate (within 18 cm) can leave the yard: about 38% and 27% of pitches. `PitchPlan.grounded` marks the rest, `Plate.grounded` takes the gold off the lane, and the bases share the room. A mistake carries a gold diamond and owns the hiss, which used to be the slider. Ground truth: 0 homers in 2,808 full-power swings at grounded pitches.
- *Heat.* `pitchRate(plan)` runs level 3 and 4 heat on a quicker clock, up to .62 and .80 against .46. A diamond is open 91 ms up to Pro, down to 67 at All-Star and 52 at Legend. The radar reads up to 46 mph where it stopped at 24. Beanballs and inside pitches keep the old clock so the dodge is unchanged.
- *Cheese.* A simulated batter who swings for gold every time scored 31.0 an inning off a Legend and now scores 23.0 (20 ms of error), and 26.8 fell to 16.4 (35 ms), over 48 innings each that stop at 30 pitches. Homers are 30% and 21% of the pitches; a precise batter still scores freely on base hits.
- *Windups.* The ball used to roll before the arm moved. The pitcher now holds it for .8 s (1 s for the dry spot) while `view.setDelivery` runs the windup. The engine never sees it, so replays are unchanged.
- *The throw.* `Simulation.scout()` copies the physics world at the pickup and tries up to 17 lines at 40 m/s. The first that clears the rack becomes the gold line. 249 of 249 gold lines got the runner. It is offered on about 4 pickups in 10, and the search holds the picture for .45 s at most. With the processor slowed four times it was still offered on 6 pitches of 9. `Swing.relay` carries the call, so replays throw the same ball. In small samples perfect calls about halve the runs a half allows.

**The same, where players can find it, 2026-12-30.** Justin still homered on every pitch, saw nothing fast, found the AI batters weak and the fielders still throwing for themselves. All four were right. The entry above was checked by forcing a level, and a default Full Game only ever sent out Amateurs and Pros.
- *Who turns up.* `staffLevel` adds a level for every pitcher knocked out, up to the cap. It used to add one in total. A pitcher now leaves after 4 runs at every level. Settings → First pitcher starts free batting against anybody, at once. Played through the real page from cleared and from saved settings, the first All-Star came between the 9th and the 11th pitch.
- *Speed.* The clock tops out at .84 for All-Stars and 1.18 for Legends (was .62 and .80), and their slow pitches start from .54 and .62. A ball takes 2.1 to 2.9 s to arrive from an Amateur, about 1.5 s off All-Star heat and .93 s off a Legend's. A diamond is open 50 and 35 ms at the top. The radar reads up to 68.
- *Gaps.* On a pitch that cannot leave the yard the bases no longer grow into the room the diamonds leave. `Plate.grounded` keeps the normal layout and a swing between two bases is a pop-up and an out, at any power. The paint is dark and the signs say OUT.
- *Bats.* The visitors missed the rack on 70% of mixed pitches at Amateur and scored .4 runs a half. Their timing error is about half what it was, and better levels are fooled less. This is Full Game only; Pitch mode keeps its own batter. Now, over 40 halves each, about 3.4 a half at Amateur and 4.7 at Legend if nobody calls a throw, 1.5 and 2.3 if six gold throws in ten are hit. A Legend lineup fed the same ball all day scores about 10.
- *Throws.* No fielder throws without asking. The only pickups left alone are the few where the rack is flat before he could let go (7 of 181 in Pitch, 3 of 141 in a Full Game). Called throws go at 50, 60 or 80 m/s instead of 40, so about 7 in 10 have a gold line, and 225 of 225 of those got the runner. The rest say so and throw where the player points. `scout()` also applies the umpire's test, so a rack that finishes itself off is never promised as an out. With the processor slowed four times 14 of 15 offers still had gold.
- *Scoring.* A batter who takes gold when it is there and aims at second when it is not, with 20, 35 and 50 ms of error: 22.5, 12.8 and 10.3 runs an inning off a Legend, 27.7 and 19.2 (20 and 35 ms) off an All-Star. A default game still opens with easy homers off an Amateur. Innings stop at 30 pitches.

**Channel 07 screening room.** All 197 shorts play inside the game from `channel.html` in a frame (`src/screening.ts`, `src/channelPlayer.ts`). It is locked until somebody finds it and solves it (`src/channelLock.ts`). Game modes carries the hint. The answers are only in the lock and in `browser/screening.spec.ts`. Once solved it is on the title screen and in Game modes. That spec opens and solves it by keyboard and by touch, and checks every control at seven sizes from 320×568 to 1280×800. It passes on Chrome, WebKit and Firefox. A browser without `AudioContext` used to refuse to pitch at all. It now plays silently.

**Not verified.** Physical phones, real Safari, the 3D park on Firefox and WebKit, sound by ear, and difficulty with human players.

**Agents.** Both Codex accounts reached their usage limits. Their finished work is merged, except Codex 1's review of the merged shaders, which the lead did from screenshots instead. Neon and Grok finished.

**Channel 07.** Ice Breaker is now the orca pod Justin asked for, and Second Bowler rewinds the pin. Session 6565d03c stopped before starting "FULL AUTOMATION" and still holds an older Ice Breaker plan with pin swimmers. Do not redo Ice Breaker from it. Session 1cdbc32e (Grok, started by Justin) made eight Night Shift shorts: `src/encore.ts`, `src/encoreAudio.ts`, `src/athome.mp3`, `src/dogtalk.mp3`, `src/smooth.mp3`, and edits to `src/channel.ts`, `src/channelPlayer.ts`, `src/foley.ts`, `src/main.ts` (one import) and `tests/channel.test.ts`. Justin rejected them on 2026-12-30. Do not commit or air them.

**The throw, rebuilt · 2026-12-30.** Justin found the gold-line panel cluttered and its slow motion stuttery. Both are gone, with the gold line itself.
- *What the player sees.* At the pickup the simulation stops stepping. `game.dataset.aim` hides every HUD element, and `src/aimStage.ts` draws only the fielder, his ball, the pins of that rack and the line, on layer 7 with its own camera and floor. `src/overhead.ts` does the same in the flat view. The view cuts in, stays through the hit (84 ticks, or half a second after a ruling) and cuts back.
- *The line.* `src/throwCall.ts` has the pointer, keys, stick and clock. The angle thrown is the angle drawn. There is no aim help and no hint about which line wins. On that exact line the fielder uses the first of 60, 80, 50, 70 and 100 m/s that clears the rack, or 60. Those trials run only while the finger rests or after it lets go.
- *Timing.* `RELAY_DRAW` is 8 ticks instead of 24, so the pins are where they were when he aimed. From release on, the clock is 1x with no close-race slow motion.
- *How hard it is.* 82% of Pitch throws and 68% of Full Game throws have a line that gets the runner (150 and 188 throws). Aiming at the middle of the pins won 65% and 27%, and leaving the line alone 14% and 3%. A person who aims sensibly holds the visitors to about 0.7, 1.4, 1.7, 2.1 and 2.2 runs a half from Rookie to Legend, close to the old panel (0.7, 1.0, 1.4, 1.8, 1.9; 40 halves each, so read them loosely).
- *Smoothness.* In real time on this PC every dragged frame and every frame of the throw took 16.9 ms or less, in Pitch and in a Full Game. With the processor slowed four times, dragging held 60 frames a second. The trials run in slices of a few milliseconds and stop a tenth of a second after he lets go, because at first they held a slow phone's ball for up to .45 s. While a throw is on, no frame may run more than 4 ticks, so a late frame delays the ball instead of skipping it.
- *Bodies.* A dead batter on the base is solid, so he is the one other thing drawn (`AimShot.body`, from the same `input.deadBases` the engine uses). It is rare: 6 of 1,265 pickups with a body on second.

Resume: `dbl/lead` is merged into main and nothing is half done. `npm run build` makes the title, the game and the channel. Running `vite build` alone empties `dist`, so use the full script before browser tests.

## The throw in slow motion

Justin liked the line but not the full stop or the bare screen. Codex 2 built this on dbl/throw (team/sprint15.md).

- [x] 1/15 speed for three seconds, blended between ticks, instead of a freeze
- [x] Deck, bag, base path and runner in the picture, still with no HUD
- [x] Time running out always throws along the line, on every level
- [x] Waiting costs outs (Codex's count): 75 with a quick sensible throw against 62 at the deadline in 180 Pitch balls, 34 against 29 in Full Game
- [x] Visitors (Codex's count) score 0.6, 1.5, 1.8, 2.3 and 2.3 runs a half from Rookie to Legend, close to the last build
- [x] Lead: leaving the page during a throw no longer spends the time
- [x] Lead: the throwing speed is worked out while the player lines up. Before, the live game ran out of time for it: 9 of 19 searches at full speed and 13 of 13 on a processor slowed to a quarter. Now none in 65 at full speed. A quick flick on a slow phone can still miss one
- [x] Lead: a distant runner keeps an even pace, and a rack that falls by itself is shown for half a second or left out of the close-up
- [ ] Real phones, Safari, a physical gamepad and people of different skill

## Something to lose on both sides · 2026-12-31

Justin called 1.375 a solid reference build, so it is tagged `reference-1.375`. This pass makes the other strong moves cost something, the way a body on a base already does. Bodies themselves, the swing windows and the CPU fielders are untouched.

- [x] A way back to the title screen from every mode. A Full Game under way asks first
- [x] Throwing at every batter won 100% of simulated Full Games by forfeit in under two innings. Now it wins 40 to 50%, and none by forfeit
- [x] Two dodges in an at-bat is a walk. It is mostly a cost to the pitcher who throws at people: the simulated player walked 10 times in 96 games, from 532 dodges. For a batter the honest next pitch is the real reward
- [x] Clubs remember their dead, and tell the reliever. The visitors throw at the player one to three times a game; before it was about one game in ten
- [x] Visitors learn a diet of curves, remember the last half, and aim away from a base with a body on it
- [x] None of the pitching plans tried beats mixing pitches (runs allowed a half at Amateur, Pro and Legend, 16 to 20 games each): mix 1.9, 2.5, 4.1 · nothing but curves 2.9, 4.4, 6.6 · one hard curve 3.0, 4.9, 8.6 · down the middle 3.0, 3.1, 5.5 · throwing at batters with first open 3.2, 4.4, 5.6
- [x] Casual pitching costs more than it did: one ball with a small wobble allowed 5.0 runs a half at Amateur in 1.375 and 6.0 now, 5.7 and 6.6 at Pro (60 halves each)
- [ ] The simulated player still wins nearly every Full Game at every level, with a 45 ms spread on the swing. Whether that is true of people is Justin's to say
- [ ] Real phones, Safari, a physical gamepad and people of different skill

Resume: helpers are in `.local/loop` (not committed). `game.ts` plays whole games on the match rules, `page.mjs` plays the built page.
