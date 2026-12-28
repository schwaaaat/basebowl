# Claude | Gameplay, defense and balance lead

Own src/rules.ts, src/defense.ts, src/balance.ts, tests/rules*, tests/defense*, tests/balance*, and reports/balance*. You have two substantive passes. Get the gameplay logic in early, then tune using the actual integrated physics. Do not launch agents.

## First pass

1. Implement the complete inning state machine in DESIGN.md. Cover three strikes, three outs, forced awards, simultaneous runner advancement, dead runners, rotation through living batters, final death, scoring, fresh racks and restart. Resolve ties in favor of the runner. Prevent duplicate scoring after a late collision.
2. Implement defensive decision-making from the real pickup location. Estimate useful lines through remaining pins from the recovery angle and choose a feasible line under time pressure. Give Codex 2 an actual release time and vector. Do not predict or force the outcome. Never move the ball to a convenient spot.
3. Build a repeatable harness with deterministic inputs. Separate rule fixtures from physical simulations. Include hard and weak clips, one-pin leaves, side and rear 7-10 and 3-10 leaves, all three swing windows, different charge levels and aggressive death farming. Log seeds, outcomes, runs per attempt and time spent waiting.
4. Commit rules and AI as soon as they pass the contract tests. Report missing engine inputs promptly. Identify any critical design contradiction and propose the smallest change. Report your branch and commits. Stop after this pass until the lead sends integrated results.
