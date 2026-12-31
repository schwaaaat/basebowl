# Basebowl | Dead Ball League

**Open dist/index.html in a browser to play offline.** Keep the whole dist folder together. The title loads game.js after Play. A fresh checkout needs the build below first. No account, network, audio samples or asset downloads are required at play time.

Run `npm run dev` for the local server. The first visit plays the opening shot when WebGPU is available and reduced motion is off. Use Settings → Replay intro to watch with sound after interacting. A URL with an explicit `?seed=…` goes straight to the game for reproducible gameplay tests.

Press Enter or tap Pitch. Hold Space or Swing as the ball crosses the seven arrows to lock power. Release in a colored band on the lane, or click once at the arrows and once on the band. Early aims for third, center for second and late for first. At full power the gold diamonds give you a shot at the fence. Missed the arrows? Tap a band for a 65% quick swing. The white pointer on the result shows where you released.

All ten pins on offense secure the base. Otherwise the fielder gets one roll from the pickup point. The dots show pins left standing and the bar tracks the runner. If the last pin falls before the runner arrives, the batter is out. Ties go to the runner. A fair miss is an out and a foul is a strike.

On a double or triple, tap the field or press Space when the sprint cue lights. On any race, tap in the gold zone to dive. An early dive costs time. Both actions are optional and recorded in instant replay.

Inside pitch? Release early or bail with Escape or a swipe up. A hit batter gets first posthumously, advances forced runners and retires permanently from the lineup. Every runner crossing home scores. Three outs or nine deaths end the inning. Press Enter to start another. Sound and records stay in the browser.

## Ways to play

Use the mode button at the top right in the park. Switching modes starts a new game.

- **Full Game** is three, six or nine innings against a rival club. Pitch the top, bat the bottom. Ten runs with the lead ends a half under the mercy rule, a side that is behind may keep batting, and ties go to extra innings. Lose all nine players and you forfeit. Visitors learn, so do not throw the same pitch twice.
- **Bat** is a single inning against the bullpen. Pitchers run from Rookie to Legend, with their own speeds and up to five pitches out of seven, each with its own windup. From All-Star up only a mistake can be hit out, and it carries a gold diamond. On the rest the gaps between the bases are an out. The colored bands move with the speed of each pitch, and the ball goes where the lit band says. Better arms throw harder and bend it more, but the target never shrinks. Settings → First pitcher picks who starts, Legend included. Settings → Toughest pitcher sets the cap.
- Homer off the same pitcher twice and it becomes personal. A pitch thrown at you comes with a warning. Wait for the prompt, then dodge late: early is still a strike. A line drive up the middle can flatten the pitcher or end the career, and somebody new comes in.
- In a Full Game each club remembers its dead. Kill a visitor and their pitcher owes you one. A late dodge earns an honest pitch next. Any batter who dodges twice in one at-bat walks, which is what stops you throwing at everybody.
- Every mode has a **Title screen** button under Modes. A Full Game under way asks first.
- **Practice** repeats the delivery at slow or live speed. Change pitch cycles through three weights and an inside pitch.
- **Rack Rush** gives you ten balls. Safe scores 10, clearing the rack scores 20 and a homer scores 15. Reaching the called base adds 10 before multiplying the shot by up to three for consecutive calls. An off-target result breaks the chain.
- **2P Duel** alternates players on one device. Both face the same five deliveries with separate Rack Rush scores and streaks.
- **Challenges** has eight drills and seven situations in The Long Ninth. A win offers the next unfinished goal.
- **Pitch** puts you on the mound against an AI batter. Swipe to bowl or use left and right to aim, Q and E for spin, 1–3 for weight and Space to deliver. After each play the first tap or press goes back to the lane, so every pitch can be aimed. When a fielder picks up the ball time slows to a crawl and you make the throw: drag to point the line at the pins and let go. You have three seconds, the runner keeps coming, and when the bright line burns out the ball goes where it points. A mouse can point and click, and the arrow keys and Space work too.

On a standard controller use X to pitch, A to swing, sprint, dive or bowl, B to bail, Y to replay, and Start for modes. In Pitch, use the directional pad for aim and weight and the bumpers for spin.

## Develop and verify

Use a recent Node.js release with npm. The launch build used Node 24.

```powershell
npm ci
npm run dev
```

Open the URL printed by Vite, normally http://localhost:5173/. To produce and test the offline game, run the following in the checkout.

```powershell
npm test
npm run build
npm run e2e
npm run balance -- --seeds 3 --innings 2
```

Browser tests use an installed Chrome by default. Set PLAYWRIGHT_CHANNEL to msedge for Edge. The browser suite opens the production file and drives the controls with a fixed animation clock. A separate real-time frame sample is recorded in TRACKER.md. The game uses WebGL2 with a simpler overhead canvas fallback.

Pitches normally vary. Append ?seed=1 to the game URL to play consecutive seeds starting with 1. For rules and replay conventions see DESIGN.md, src/contracts.ts and the reports directory. The launcher below is for team development only.

## Original team kickoff

Extract to a new permanent folder outside any existing repo. Open the folder as a local Paseo project. Start **one** agent in the main checkout on the primary **Codex** provider with **GPT-6.3 Astra** selected. Paste this message.

> Lead Basebowl on Astra. Read AGENTS.md and team/codex.md, execute the kickoff now, and deliver the tested first playable. Start Claude early for gameplay, defensive AI and balance, then use the same Claude session for an integrated tuning pass. Use Codex 2 on Astra for engine implementation, Gemini for visuals and Grok for sound and copy. Coordinate, verify and integrate all work.

This package contains project instructions, a tracker and a launcher. Game code is built during kickoff. The lead runs Start-Team.ps1 after committing a small buildable starter. Do not manually start a second lead. The launcher requests GPT-6.3 Astra specifically on the separate Codex 2 provider. It will not substitute a different model. It uses local Paseo accounts and consumes their allowances.

For an existing project keep the code, .git, .local and worktrees. Have the lead compare these instructions before applying them. Check existing agents first and reuse them. Do not extract over active work or run duplicate leads.
