# Basebowl | Dead Ball League

**Open dist/index.html in a browser to play offline.** Keep the whole dist folder together. The title loads game.js after Play. A fresh checkout needs the build below first. No account, network, audio samples or asset downloads are required at play time.

Run `npm run dev` for the local server. The first visit plays the opening shot when WebGPU is available and reduced motion is off. Use Settings → Replay intro to watch with sound after interacting. A URL with an explicit `?seed=…` goes straight to the game for reproducible gameplay tests.

Hold Space, the mouse or a finger on the field. Release as the white marker reaches the middle of a colored zone. Early sends the ball toward third, on time toward second and late toward first. Tap briefly and hold again to try a softer shot. Short holds are less accurate. Escape or a swipe up bails out for a strike.

All ten pins on offense secure the base. Otherwise the fielder gets one roll from the pickup point. The dots show pins left standing and the bar tracks the runner. If the last pin falls before the runner arrives, the batter is out. Ties go to the runner. A fair miss is an out and a foul is a strike.

Inside pitch? Release early or take the strike. A hit batter gets first posthumously, advances forced runners and retires permanently from the lineup. The red base marker tracks a deceased runner. Every runner crossing home scores. Three outs or nine deaths end the inning. Hold again to restart. Sound and best score are local to the browser.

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
