# STYLE_BIBLE.md — Crumbspire Kingdom (CRK-Style 2.5D RPG)

Visual standards grounded in real *Cookie Run: Kingdom* reference screenshots (Kingdom Lobby/Map HUD, 2.5D Side-Scrolling Combat & Skill Cut-Ins, Kingdom Arena Victory Screen, and Witch's Oven Gacha).

## 1. Color Tokens (Hex)

### Core UI Chrome & Warm Bakery Surfaces
- **Outer Cocoa Outline:** `#3A1F16` (universal crisp border stroke around sprites, cards, and modals)
- **Dark Caramel Frame:** `#5E3622` (panel outer rim, wooden headers, HUD backing)
- **Toasted Biscuit Mid:** `#C68B59` (wood/caramel bevels, card frames, dividers)
- **Warm Dough Cream:** `#F6D8A8` (inner highlight rim, parchment backgrounds, button inner bevel)
- **Vanilla Icing Surface:** `#FFF6E6` (modal card interior, clean contrast field)
- **Espresso Scrim:** `rgba(38, 19, 13, 0.72)` (translucent HUD stat pills, combat portrait backdrops)

### Glossy CTA & Status Buttons
- **Kingdom Orange (Primary):** `#FF7A1A` → `#E04F00` (with `#FFD09B` top specular arc)
- **Play / Sky Cyan (Secondary):** `#38C6FF` → `#0A86D9` (Exit, Info, Speed buttons)
- **Confirm / Ready Green:** `#5CE052` → `#1FA630` (Battle Start, Claim, Skill Ready ring)
- **Auto / Speed Gold:** `#FFE45E` → `#F4A900` (Active Auto, x2 speed, Coins/Crystals)
- **Gacha / Featured Magenta:** `#FF4DA6` → `#B8126C` (Fateful/Featured pulls, Epic highlights)
- **Arena Crimson:** `#D92B4B` → `#8F1028` (PvP ribbon, Victory stage carpet, HP loss)

### Rarity Glow Gradients & Cut-In Palettes
| Rarity | Primary Hex | Secondary / Rim Hex | Glow / Ray Mood |
| --- | --- | --- | --- |
| **Common** | `#FFE066` | `#F4A261` | Warm butterscotch glow |
| **Rare** | `#4CC9F0` | `#3A86FF` | Crisp sky-sugar sparkle |
| **Epic** | `#F72585` | `#B5179E` | Vibrant berry-magenta burst |
| **Legendary** | `#00F5D4` | `#FFD166` | Radiant cyan-gold prism rays |
| **Ultimate (Beast)** | `#7B2CBF` | `#FF0054` | Abyssal crimson-violet stained glass & gold cracks |

## 2. Character Proportion & Art Rules
- **Silhouette & Proportions:** Chibi cookie ratio (~**1:1.6** head-to-body). Oversized expressive head, compact tapered legs, round mittens/hands, distinct baked-dough silhouette visible even as a shadow.
- **Line Work:** Crisp, uniform dark-cocoa exterior outlines (`#3A1F16` or darkened hue equivalent), slightly thinner inner icing/clothing seams. Never black `#000000` flat outlines.
- **Shading & Material:** Soft 2-step cel-shaded icing gradients with warm rim highlights, glossy bean-shaped eyes with dual white catchlights, edible pastry/candy motifs integrated into every weapon, shield, halo, and cape.
- **Battle Orientation:** All allied playable Cookies face **right** in side-3/4 battle view (`~15°` depth turn). Enemies face **left**.
- **Scale Normalization (Base Render Height):**
  - Common / Rare: `155px`
  - Epic: `168px`
  - Legendary: `185px`
  - Ultimate (Obsidian Meringue): `205px`

## 3. UI Chrome, Typography & Motion Rules
- **Multi-Layered Borders:** Outer `#3A1F16` stroke (`2.5px–3.5px`), middle `#C68B59` or rarity bevel, inner `#F6D8A8` highlight (`1.5px`), plus soft offset drop shadow (`0 4px 0 #3A1F16`).
- **Typography:** Bold rounded display font (`Fredoka` / `Nunito` fallback) with heavy dark-cocoa text shadow/stroke for numbers, titles, and button labels. Tabular lining numerals (`tabular-nums`) for HP, damage numbers, cooldown timers, and crystals.
- **Bottom Combat HUD:** Square rounded portrait cards (`~72–84px` desktop, compact `~54–62px` mobile) with glowing green/gold ready pulse, dark vertical cooldown sweep + large centered countdown integer, and crisp HP bar right below each card.
- **Diagonal Skill Cut-In Banner:** Sweeping skewed ribbon across top-left / upper band with radial speedlines, character splash portrait bursting outside frame, and bold skill title.
- **Bouncy Juice:** Spring-eased hover/tap (`scale(0.94)` on press → overshoot `1.04` → `1.0`), 30–80ms hit-stop on heavy skills/crits, directional screen shake, floating popped damage numbers (white normal, yellow big CRIT, green heal, violet true/abyssal dmg).

## 4. Mobile & Responsive Breakpoints
- **Desktop (`>= 1024px`):** Full panoramic `16:9` stage (`1280×720` and `1440×900`), generous HUD spacing, side-by-side roster cards.
- **Tablet / Compact (`768px–1023px`):** Slightly tighter HUD pills, scrollable horizontal modals.
- **Mobile (`<= 767px`, incl. `390×844` portrait & `844×390` landscape):** Safe-area-inset padding (`env(safe-area-inset-*)`), touch targets `>= 44px`, compact bottom combat skill dock with `touch-action: manipulation`, collapsible Playtest Drawer, and responsive `fit/cover` canvas scaling that keeps all 3 lanes and both teams comfortably visible.
