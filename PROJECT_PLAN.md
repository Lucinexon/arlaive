# PROJECT_PLAN.md — Crumbspire Kingdom (CRK-Style 2.5D RPG)

## Architecture & Tech Stack
- **Frontend:** TypeScript + React 18 + Vite (mobile-first responsive CSS + desktop `1280×720` / `1440×900` framing)
- **Game Engine:** Custom high-craft **PixiJS / HTML5 Canvas2D hybrid** (`Canvas2D` primary WebGL-safe fallback with hardware-accelerated compositing so both mobile Safari/Chrome AND headless Chromium SwiftShader render crisp 60fps frames with zero black-screen risk!)
- **Audio:** Procedural layered **Web Audio API** synthesizer (UI cookie-crunch, oven rumble, escalating gacha chimes, rarity fanfares, combat hits/skills/heals, victory/defeat jingles, cozy Kingdom vs intense Arena loops with Mute/Volume toggle)
- **Artwork:** 100% bespoke generated artwork via built-in image generation (Nano Banana model) + Python `Pillow`/`numpy` normalization script (`scripts/normalize_assets.py`) writing `src/data/assetManifest.json`

## Phase Checklist
- [x] **Phase 0:** Real CRK screenshot grounding & `STYLE_BIBLE.md` + `PROJECT_PLAN.md`
- [ ] **Phase 1:** Generate bespoke artwork (Master Style Anchor, all 15 Cookie battle sprites + splash portraits, backdrops for Kingdom / Battle / Arena / Witch's Kitchen, Gacha Witch's Oven props) & run `scripts/normalize_assets.py`
- [ ] **Phase 2:** Scaffold Vite + React + TypeScript project, Design System CSS, Web Audio synthesizer, `src/data/cookies.ts` (all 15 Cookies), `src/data/items.ts` (Toppings, Treasures, Ranks, PvE Waves)
- [ ] **Phase 3:** Build 2.5D Combat Engine (`src/engine/battleEngine.ts` + `src/engine/battleRenderer.ts`) implementing ALL 15 unique Cookie kits, buffs/debuffs, Summon turret, Solar Saffron Rebirth Ember, Obsidian Meringue Mirage Husk + 2-phase Ultimate + Fractured Theater domain, Treasures, Toppings, Arena Fever Time, Hit-stop, Camera Shake, Diagonal Skill Cut-Ins, Floating Numbers, VFX particles
- [ ] **Phase 4:** Build Custom 4-Beat Witch's Oven Gacha (`src/components/GachaScreen.tsx`) with unlimited playtest currency (999,999,999 Crystals, 99,999 Cutters), authentic RNG + Playtest forced rarity/fake-out drawer, Soulstones & Star promotion, 10-pull summary grid
- [ ] **Phase 5:** Build Interactive Kingdom Lobby, Cookie Roster / Toppings / Treasures screens, Kingdom Arena PvP (ladder, 3 opponents, presets, Combat Power, Post-Battle Damage Report chart), and 3-Stage PvE Trial Gauntlet (incl. Licorice Sovereign Boss)
- [ ] **Phase 6:** Build & run automated headless Chromium playtest + programmatic 15-kit verification harness, inspect screenshots with vision, fix any layout/visual/combat bugs, document in `PLAYTEST_LOG.md`, and run final production build (`dist/`) + present runnable deliverable

## Current Status
- Starting **Phase 1** asset generation after fetching the Witch's Oven gacha reference.
