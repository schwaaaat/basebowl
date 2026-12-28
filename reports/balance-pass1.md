# Balance, first pass

**There is no balance evidence yet.** The engine on this branch is still the mock: 882 attempts, 0 bat contacts, every result `taken`. Nothing was tuned. What is checked is the rules, the fielder's geometry and the lab itself.

Run it with `npm run balance -- --seeds 3 --innings 5 --out log.json`. The JSON holds every seed, input, result and wait. It prints three separate sections: scripted rules, planner geometry, and real simulations. Section 3 warns when no bat contact occurs.

## Design problems

1. **Deliberate deaths score six runs with no outs.** Nine straight deaths load the bases, then force in six. This follows directly from the rules in DESIGN.md. For comparison, alternating homer and out gives 3 runs, and alternating triple and out gives 2. Smallest fix: a death with the bases loaded still fills first, but the runner forced home does not score. Nine deaths would then score 0, and a later hit could still drive in the dead. Not applied, because the design is Justin's. It only matters if the engine makes dying reliable, which the two death-farming policies measure.
2. **Few survivors.** Late on, the next living batter may already be on base. They are now passed over while anyone else can bat. If nobody else can, they bat again and their base entry stays as a ghost runner. One player number can then appear on several bases.

## Fielder geometry (estimates, not conversion rates)

| Leave | Front | Side | Rear |
|---|---|---|---|
| 7-10 | one pin | both | one pin |
| 3-10 | both | both | both |

The result is the same at 4 m and 11 m, for all three racks, with a 10 second clock. Throws are 16 m/s, released 30, 20 or 12 ticks after pickup; the fielder hurries only when the calmer throw is not expected to beat the runner. Pin radius .19 m, a ball-to-pin mass ratio of 4.3, bounce .6, pin drag and an 18-tick fall are guesses in `src/defense.ts`, to be replaced with the engine's values.

Pass-two check: the fielder keeps the calm release if the estimate beats the runner by even one tick, and that estimate ignores rolling slowdown. Compare it with the real `clearTick` and add a margin from the measured error.

## Needed from the engine

- A way to start from a chosen leave and pickup point. Without it, side and rear 7-10 and 3-10 can only be measured when they happen to occur.
- Pin radius and mass, ball mass, bounce, rolling slowdown, the pinfall threshold, and the fastest return speed that stays stable.
- The hold length at which lean and power stop growing. The lab assumes charge is `releaseTick - holdTick`.
- `Pickup.standing` should list upright pins from all racks. The planner treats other racks as obstacles but cannot see what it is not given.
- `Pickup.ball` must be the actual release position. If the fielder carries the ball, the aim will be wrong.
- `replay` should report its play exactly once. `apply` cannot recognise a repeat because `Play` has no id.
