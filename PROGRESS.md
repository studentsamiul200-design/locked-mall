# Locked Mall — Progress

## Status
All 5 phases implemented and production build verified (`npm run build` passes cleanly in ~2s).

## Done
- [x] Extracted 24 selected GLB models (524 KB total) into `public/assets/models/` with clear names
- [x] Configured Vite (`base: './'`) + GitHub Actions (`.github/workflows/deploy.yml`) for GitHub Pages
- [x] Phase 1: FPV movement (left touch joystick + right look drag + desktop WASD fallback), wall collision, sprint, head-bob, torch cone + handheld flashlight viewmodel, battery drain & darkness
- [x] Phase 2: Random mall power outages & returns, 4 charging sockets (online only while power is ON), 12-real-minute day/night cycle, day counter, handheld device (`MALL-OS v2.4`) with time/day/power/countdown
- [x] Phase 3: Fog-of-war map (reveals visited areas + discovered chargers + Main Gate), hunger/thirst draining health, scarce food/water/battery pickups, inventory, 50 hidden keys, Main Gate with 50 visual padlocks (`x/50`), auto save/load (`localStorage`), pause, restart, game over, win screen
- [x] Phase 4: Full 14-zone mall (Atrium, North/West/East Corridors, Electronics, Fashion with mannequins, Pharmacy, Toilets, Security Office, Food Court, Kitchen, Storage A & B, Stairwell), 90 weathered/auto-scaled GLB props with placeholder fallback, procedural stained/cracked/rusted/cobweb textures, broken shutters, procedural Web Audio sounds (footsteps, water drips, electric hum, distant creaks)
- [x] Phase 5: Optimization (`InstancedMesh` for 50 padlocks, 21 ceiling tubes, 90 litter sheets; zone culling; max 2 dynamic lights; no real-time shadows; textures <= 512px; pixelRatio max 1.5; Low/Med/High graphics presets), verified `npm run build`

## Remaining
- [ ] Push local repository to a GitHub repo (token could not create a new repo automatically)
- [ ] Enable GitHub Pages (Source: GitHub Actions) in repository Settings
- [ ] Playtest on Oppo A17 and tune brightness / touch sensitivity if needed
