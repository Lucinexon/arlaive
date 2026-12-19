#!/usr/bin/env python3
"""
Phase 1.2: Asset Normalization & QA Pipeline
Verifies native RGBA alpha integrity, trims transparent padding with 8px margin,
computes exact foot baseline anchor_y and horizontal center of mass anchor_x,
normalizes sprites/portraits/icons/backdrops, writes src/data/assetManifest.json,
and generates a visual QA contact sheet.
"""
import json
import os
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
SRC_DIR = ROOT / "user_uploaded_files" / "ttl=63d" / "tool_generated"
OUT_SPRITES = ROOT / "public" / "assets" / "sprites"
OUT_PORTRAITS = ROOT / "public" / "assets" / "portraits"
OUT_ICONS = ROOT / "public" / "assets" / "icons"
OUT_BG = ROOT / "public" / "assets" / "bg"
MANIFEST_PATH = ROOT / "src" / "data" / "assetManifest.json"
CONTACT_SHEET = ROOT / "artifacts" / "contact_sheet.png"

for d in (OUT_SPRITES, OUT_PORTRAITS, OUT_ICONS, OUT_BG, CONTACT_SHEET.parent):
    d.mkdir(parents=True, exist_ok=True)

# Mapping: logical_id -> (source_filename, tier, kind, icon_focus_y)
# icon_focus_y is vertical fraction of trimmed image centered for square headshot
SPRITE_MAP = {
    "crisp_ginger": ("watermarked_img_2612264442974232489.png", "Common", "cookie", 0.36),
    "sugardrop_archer": ("watermarked_img_871540873510756739.png", "Common", "cookie", 0.35),
    "glazed_pretzel": ("watermarked_img_1891356410716899082.png", "Common", "cookie", 0.38),
    "matcha_roll": ("watermarked_img_12171280422308642367.png", "Rare", "cookie", 0.36),
    "popping_fizz": ("watermarked_img_18375635126420538056.png", "Rare", "cookie", 0.34),
    "cinnamon_dagger": ("watermarked_img_8144844071739153366.png", "Rare", "cookie", 0.36),
    "mille_feuille": ("watermarked_img_6195890739207483590.png", "Epic", "cookie", 0.36),
    "black_sesame": ("watermarked_img_16410700532377035864.png", "Epic", "cookie", 0.38),
    "salted_caramel": ("watermarked_img_11765029258775756639.png", "Epic", "cookie", 0.35),
    "chamomile_bell": ("watermarked_img_14315916089188306533.png", "Epic", "cookie", 0.38),
    "blood_orange": ("watermarked_img_11040529784536298746.png", "Epic", "cookie", 0.36),
    "truffle_velvet": ("watermarked_img_17670066891285681799.png", "Epic", "cookie", 0.38),
    "glacier_mint": ("watermarked_img_15878225008969998063.png", "Legendary", "cookie", 0.34),
    "solar_saffron": ("watermarked_img_7087749528080415454.png", "Legendary", "cookie", 0.36),
    "obsidian_meringue": ("watermarked_img_13650091199550854639.png", "Ultimate", "cookie", 0.34),
    "obsidian_meringue_awakened": ("watermarked_img_1689958891027721681.png", "Ultimate", "form", 0.35),
    "cake_hound": ("watermarked_img_10623286445679083417.png", "Enemy", "enemy", 0.42),
    "licorice_sovereign": ("watermarked_img_3231556348460740923.png", "Boss", "enemy", 0.38),
    "sugar_turret": ("watermarked_img_4443047502030722143.png", "Summon", "summon", 0.48),
}

BG_MAP = {
    "kingdom_bg": "watermarked_img_1968005610520200423.jpg",
    "battle_bg": "watermarked_img_8473606238334996662.jpg",
    "arena_bg": "watermarked_img_13649728675115697000.jpg",
    "gacha_kitchen_bg": "watermarked_img_7615422119909724858.jpg",
    "gacha_witch_bg": "watermarked_img_4042667021631302328.jpg",
}

RENDER_HEIGHT_BY_TIER = {
    "Common": 155,
    "Rare": 155,
    "Epic": 168,
    "Legendary": 185,
    "Ultimate": 205,
    "Enemy": 135,
    "Boss": 240,
    "Summon": 115,
}

def trim_rgba(img: Image.Image, pad: int = 8):
    arr = np.array(img)
    alpha = arr[:, :, 3]
    # Verify alpha integrity
    assert img.mode == "RGBA", "Image is not RGBA"
    assert alpha[0, 0] < 10 and alpha[0, -1] < 10 and alpha[-1, 0] < 10 and alpha[-1, -1] < 10, (
        "Corner pixels are not transparent!"
    )
    ys, xs = np.where(alpha > 16)
    if len(xs) == 0:
        raise ValueError("Empty alpha image")
    h, w = alpha.shape
    x0 = max(0, int(xs.min()) - pad)
    y0 = max(0, int(ys.min()) - pad)
    x1 = min(w, int(xs.max()) + 1 + pad)
    y1 = min(h, int(ys.max()) + 1 + pad)
    cropped = img.crop((x0, y0, x1, y1))

    # Recompute anchor in cropped image coordinates
    c_alpha = np.array(cropped)[:, :, 3]
    cys, cxs = np.where(c_alpha > 20)
    # Horizontal center of mass weighted by alpha
    weights = c_alpha[cys, cxs].astype(np.float64)
    com_x = float(np.sum(cxs * weights) / np.sum(weights)) / cropped.width
    bottom_y = float(cys.max()) / cropped.height
    return cropped, round(com_x, 4), round(bottom_y, 4)

def resize_to_height(img: Image.Image, target_h: int) -> Image.Image:
    if img.height <= target_h:
        return img.copy()
    scale = target_h / img.height
    new_w = max(1, int(round(img.width * scale)))
    return img.resize((new_w, target_h), Image.Resampling.LANCZOS)

def make_icon(cropped: Image.Image, focus_y: float = 0.36, size: int = 160) -> Image.Image:
    w, h = cropped.size
    side = int(min(w, h) * 0.62)
    cx = w * 0.50
    cy = h * focus_y
    x0 = int(max(0, min(w - side, cx - side / 2)))
    y0 = int(max(0, min(h - side, cy - side / 2)))
    crop = cropped.crop((x0, y0, x0 + side, y0 + side))
    # Composite onto subtle transparent canvas (keep alpha clean)
    return crop.resize((size, size), Image.Resampling.LANCZOS)

def main():
    manifest = {"sprites": {}, "backgrounds": {}}
    sheet_tiles = []

    print("=== Normalizing Sprites ===")
    for sprite_id, (fname, tier, kind, focus_y) in SPRITE_MAP.items():
        path = SRC_DIR / fname
        if not path.exists():
            raise FileNotFoundError(f"Missing source sprite: {path}")
        im = Image.open(path).convert("RGBA")
        trimmed, anchor_x, anchor_y = trim_rgba(im, pad=8)

        # Save battle sprite (max 380px tall)
        battle_spr = resize_to_height(trimmed, 380)
        battle_path = OUT_SPRITES / f"{sprite_id}.png"
        battle_spr.save(battle_path, optimize=True)

        # Save splash portrait (max 560px tall)
        portrait_spr = resize_to_height(trimmed, 560)
        portrait_path = OUT_PORTRAITS / f"{sprite_id}.png"
        portrait_spr.save(portrait_path, optimize=True)

        # Save icon (160x160)
        icon_spr = make_icon(trimmed, focus_y=focus_y, size=160)
        icon_path = OUT_ICONS / f"{sprite_id}.png"
        icon_spr.save(icon_path, optimize=True)

        render_h = RENDER_HEIGHT_BY_TIER[tier]
        manifest["sprites"][sprite_id] = {
            "id": sprite_id,
            "tier": tier,
            "kind": kind,
            "sprite": f"./assets/sprites/{sprite_id}.png",
            "portrait": f"./assets/portraits/{sprite_id}.png",
            "icon": f"./assets/icons/{sprite_id}.png",
            "width": battle_spr.width,
            "height": battle_spr.height,
            "renderHeight": render_h,
            "anchorX": anchor_x,
            "anchorY": anchor_y,
            "rgbaVerified": True,
        }
        sheet_tiles.append((sprite_id, tier, battle_spr, anchor_x, anchor_y))
        print(f"  [OK] {sprite_id:26s} {battle_spr.width:3d}x{battle_spr.height:3d} renderH={render_h} anchor=({anchor_x:.2f},{anchor_y:.2f})")

    print("=== Optimizing Backdrops ===")
    for bg_id, fname in BG_MAP.items():
        path = SRC_DIR / fname
        if not path.exists():
            raise FileNotFoundError(f"Missing backdrop: {path}")
        im = Image.open(path).convert("RGB")
        im_resized = im.resize((1280, 720), Image.Resampling.LANCZOS)
        out_path = OUT_BG / f"{bg_id}.jpg"
        im_resized.save(out_path, "JPEG", quality=86, optimize=True)
        manifest["backgrounds"][bg_id] = f"./assets/bg/{bg_id}.jpg"
        print(f"  [OK] {bg_id:20s} -> {out_path.name} ({out_path.stat().st_size // 1024} KB)")

    MANIFEST_PATH.parent.mkdir(parents=True, exist_ok=True)
    with open(MANIFEST_PATH, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)
    print(f"Wrote manifest: {MANIFEST_PATH}")

    # Build visual QA contact sheet
    cols = 5
    rows = (len(sheet_tiles) + cols - 1) // cols
    cell_w, cell_h = 240, 260
    sheet = Image.new("RGBA", (cols * cell_w, rows * cell_h), (246, 232, 206, 255))
    draw = ImageDraw.Draw(sheet)
    for idx, (sid, tier, spr, ax, ay) in enumerate(sheet_tiles):
        r, c = divmod(idx, cols)
        x0, y0 = c * cell_w, r * cell_h
        # Checkerboard subtle tile
        draw.rectangle([x0 + 4, y0 + 4, x0 + cell_w - 4, y0 + cell_h - 4], fill=(255, 248, 236, 255), outline=(94, 54, 34, 255), width=2)
        thumb = spr.copy()
        thumb.thumbnail((cell_w - 24, cell_h - 56), Image.Resampling.LANCZOS)
        # Align foot baseline near bottom of tile
        tx = x0 + (cell_w - thumb.width) // 2
        ty = y0 + (cell_h - 36 - thumb.height)
        sheet.alpha_composite(thumb, (tx, ty))
        # Draw baseline line
        by = int(ty + thumb.height * ay)
        draw.line([x0 + 18, by, x0 + cell_w - 18, by], fill=(247, 37, 133, 180), width=2)
        draw.text((x0 + 10, y0 + cell_h - 26), f"{sid} ({tier})", fill=(58, 31, 22, 255))
    sheet.convert("RGB").save(CONTACT_SHEET)
    print(f"Wrote contact sheet: {CONTACT_SHEET}")

if __name__ == "__main__":
    main()
