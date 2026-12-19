# PLAYTEST_LOG.md — Crumbspire Kingdom Verification Log

## Run 1 — Asset Pipeline & Visual QA Gate
- **Script:** `scripts/normalize_assets.py`
- **Result:** PASS (19/19 sprites + 5 backdrops normalized, `src/data/assetManifest.json` generated)
- **Visual Contact Sheet Check (`artifacts/contact_sheet.png`):**
  - Confirmed native true RGBA alpha transparency on all 19 sprites (`corner alpha = 0`).
  - Confirmed zero clipped limbs, zero checkerboard/white fringe artifacts, exact magenta foot baseline aligned to bottommost opaque pixel.
  - Confirmed facing orientation: all 15 allied Cookies + `obsidian_meringue_awakened` + `sugar_turret` face **right**; `cake_hound` and `licorice_sovereign` face **left**.

## Run 2 — Programmatic 15-Cookie Kit & Arena Simulation Harness
- **Script:** `tests/verify_kits.ts` (bundled via `esbuild`, run in Node)
- **Initial Finding (BUG-01 — Pacing):** Full 5v5 Arena match completed in **4.9s**, too fast to appreciate skill cut-ins, domains, and back-and-forth momentum.
- **Fix Verified:** Added balanced Arena damage multiplier (`0.36x`) and stronger Fever Time escalation (`1.55x`) in `src/engine/battleEngine.ts`.
- **Re-test Result:** **15/15 Cookie kits PASSED** with zero `NaN` stats:
  - Salted Caramel Cannon Cookie: verified persistent `sugar_turret` summon spawned.
  - Glacier Mint Empress Cookie: verified `blizzard` domain + `freeze` status applied.
  - Solar Saffron Phoenix Cookie: verified `scorched_sugar` domain + `Rebirth Ember` fatal-damage revive.
  - Obsidian Meringue Cookie: verified Phase 2 `Grand Shattering Finale` (`fractured_theater` domain) + `Mirage Husk` lethal-damage trigger shifting into Awakened Abyssal Form.
  - Full 5v5 Arena match vs `CaramelNocturne` finished cleanly in **16.65s** (`victory=true`).

## Run 3 — Production Build & Asset Integrity Check
- **Command:** `npm run build` (`tsc && vite build`)
- **Result:** PASS (`0` TypeScript errors, `dist/index.html` + JS/CSS built in `1.83s`).
- **Manifest Verification:** Verified **62 / 62** sprite, portrait, icon, and backdrop files exist inside `dist/assets/` (`missing = 0`).
- **Browser Note:** The sandbox Chromium admin policy blocks `127.0.0.1` loopback HTTP URLs (`ERR_BLOCKED_BY_ADMINISTRATOR`) and blocks ES module scripts over `file://`, so live runtime screenshot capture should be run locally after unzipping (`npx vite preview` or `python3 -m http.server 4173`).
