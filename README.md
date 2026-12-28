# Basebowl | Dual Astra kickoff

Extract to a new permanent folder outside any existing repo. Open the folder as a local Paseo project. Start **one** agent in the main checkout on the primary **Codex** provider with **GPT-6.3 Astra** selected. Paste this message.

> Lead Basebowl on Astra. Read AGENTS.md and team/codex.md, execute the kickoff now, and deliver the tested first playable. Start Claude early for gameplay, defensive AI and balance, then use the same Claude session for an integrated tuning pass. Use Codex 2 on Astra for engine implementation, Gemini for visuals and Grok for sound and copy. Coordinate, verify and integrate all work.

This package contains project instructions, a tracker and a launcher. Game code is built during kickoff. The lead runs Start-Team.ps1 after committing a small buildable starter. Do not manually start a second lead. The launcher requests GPT-6.3 Astra specifically on the separate Codex 2 provider. It will not substitute a different model. It uses local Paseo accounts and consumes their allowances.

For an existing project keep the code, .git, .local and worktrees. Have the lead compare these instructions before applying them. Check existing agents first and reuse them. Do not extract over active work or run duplicate leads.
