# Codex 2 | Astra engine lead

You are the second Astra on dbl/engine. Own src/engine/ and tests/engine*. The director handles main, integration and shared contracts. Claude owns AI decisions, runner rules and balance. Do not launch agents.

Build the fixed-step Rapier 3D simulation and input mapping. Support short and long holds, bail, early/center/late contact, a dangerous inside pitch and a heavy but generous bat impulse. Handle fast motion with continuous collision detection. Keep racks stable and live deflections possible. Implement physical fielder pursuit, pickup, travel and release using Claude's commanded vector. Never generate an out from a probability.

Report authoritative tick times for bat contact, pickup, releases, individual pin falls, runner arrival and bounds. Establish a consistent pinfall threshold so a wobble alone is not down. Expose a headless deterministic replay interface to Claude early with example seeds and game units. Prove the same input at different rendering rates produces the same result on the same runtime. Test fast contacts, near misses and idle rack stability. Provide an early API commit and a tested solver commit. Report both to the lead.
