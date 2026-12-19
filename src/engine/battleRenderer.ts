import assetManifest from '../data/assetManifest.json';
import { BattleEngine, CombatUnit } from './battleEngine';

type ManifestSprite = {
  id: string;
  sprite: string;
  portrait: string;
  icon: string;
  width: number;
  height: number;
  renderHeight: number;
  anchorX: number;
  anchorY: number;
};

const SPRITES = assetManifest.sprites as Record<string, ManifestSprite>;
const BACKGROUNDS = assetManifest.backgrounds as Record<string, string>;

const imageCache = new Map<string, HTMLImageElement>();

function getImage(url: string): HTMLImageElement {
  const cached = imageCache.get(url);
  if (cached) return cached;
  const img = new Image();
  img.src = url;
  imageCache.set(url, img);
  return img;
}

export function preloadBattleAssets() {
  Object.values(SPRITES).forEach((s) => {
    getImage(s.sprite);
    getImage(s.portrait);
  });
  Object.values(BACKGROUNDS).forEach((u) => getImage(u));
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function renderBattleFrame(
  ctx: CanvasRenderingContext2D,
  engine: BattleEngine,
  width: number,
  height: number
) {
  const VW = 1280;
  const VH = 720;

  ctx.save();
  ctx.clearRect(0, 0, width, height);

  // Compute cover/fit transform so full battlefield is always visible on desktop AND mobile
  const scale = Math.max(width / VW, height / VH);
  const fitScale = Math.min(width / VW, height / VH);
  // Blend slightly so phone portrait sees wide arena cleanly without giant black bars
  const activeScale = width < height ? fitScale * 1.04 : scale;
  const offsetX = (width - VW * activeScale) / 2;
  const offsetY = (height - VH * activeScale) / 2;

  // Fill background behind safe area
  ctx.fillStyle = '#3A1F16';
  ctx.fillRect(0, 0, width, height);

  // Background cover fill
  const bgUrl = engine.mode === 'arena' ? BACKGROUNDS.arena_bg : BACKGROUNDS.battle_bg;
  const bgImg = getImage(bgUrl);
  if (bgImg.complete && bgImg.naturalWidth > 0) {
    const bgScale = Math.max(width / bgImg.naturalWidth, height / bgImg.naturalHeight);
    const bw = bgImg.naturalWidth * bgScale;
    const bh = bgImg.naturalHeight * bgScale;
    const shakeX = (Math.random() - 0.5) * 18 * engine.shakeTrauma * engine.shakeTrauma;
    const shakeY = (Math.random() - 0.5) * 14 * engine.shakeTrauma * engine.shakeTrauma;
    ctx.drawImage(bgImg, (width - bw) / 2 + shakeX, (height - bh) / 2 + shakeY, bw, bh);
  }

  ctx.translate(offsetX, offsetY);
  ctx.scale(activeScale, activeScale);

  // Camera shake
  if (engine.shakeTrauma > 0.01) {
    const sx = (Math.random() - 0.5) * 20 * engine.shakeTrauma * engine.shakeTrauma;
    const sy = (Math.random() - 0.5) * 15 * engine.shakeTrauma * engine.shakeTrauma;
    ctx.translate(sx, sy);
  }

  // Sky dim overlay during Legendary / Ultimate skills
  if (engine.skyDim > 0.01) {
    ctx.save();
    ctx.globalAlpha = engine.skyDim;
    ctx.fillStyle = engine.skyTint;
    ctx.fillRect(-100, -100, VW + 200, VH + 200);
    ctx.restore();
  }

  // Active Domain floor & atmosphere VFX
  for (const d of engine.domains) {
    const pulse = 0.55 + Math.sin(engine.time * 6) * 0.15;
    ctx.save();
    if (d.kind === 'blizzard') {
      const grad = ctx.createLinearGradient(0, 0, 0, VH);
      grad.addColorStop(0, `rgba(0, 245, 212, ${0.18 * pulse})`);
      grad.addColorStop(1, `rgba(155, 246, 255, ${0.28 * pulse})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, VW, VH);
      // Falling snow streaks
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 24; i++) {
        const fx = ((engine.time * 240 + i * 97) % (VW + 120)) - 60;
        const fy = ((engine.time * 190 + i * 71) % VH);
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(fx - 18, fy + 22);
        ctx.stroke();
      }
    } else if (d.kind === 'scorched_sugar') {
      const grad = ctx.createRadialGradient(840, 520, 40, 840, 520, 420);
      grad.addColorStop(0, `rgba(255, 183, 3, ${0.42 * pulse})`);
      grad.addColorStop(1, 'rgba(255, 84, 0, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, VW, VH);
    } else if (d.kind === 'fractured_theater') {
      ctx.fillStyle = `rgba(56, 8, 92, ${0.28 * pulse})`;
      ctx.fillRect(0, 0, VW, VH);
      // Stained-glass fracture lines across arena
      ctx.strokeStyle = `rgba(255, 0, 84, ${0.65 * pulse})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(640, 0);
      ctx.lineTo(570, 220);
      ctx.lineTo(720, 410);
      ctx.lineTo(610, 720);
      ctx.moveTo(570, 220);
      ctx.lineTo(290, 340);
      ctx.moveTo(720, 410);
      ctx.lineTo(1040, 300);
      ctx.stroke();
      ctx.strokeStyle = `rgba(255, 209, 102, ${0.48 * pulse})`;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.restore();
  }

  // Depth-sort all units by Y coordinate
  const sorted = [...engine.units].filter((u) => u.alive).sort((a, b) => a.y - b.y);
  for (const u of sorted) {
    drawUnit(ctx, u, engine.time);
  }

  // Draw projectiles & beams
  for (const pr of engine.projectiles) {
    ctx.save();
    const alpha = Math.max(0, pr.life / pr.maxLife);
    ctx.globalAlpha = alpha;
    if (pr.isBeam) {
      const grad = ctx.createLinearGradient(pr.x, pr.y - pr.radius, pr.x, pr.y + pr.radius);
      grad.addColorStop(0, 'rgba(255, 183, 3, 0)');
      grad.addColorStop(0.5, '#FFF3B0');
      grad.addColorStop(1, 'rgba(255, 122, 26, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(Math.min(pr.x, pr.targetX), pr.y - pr.radius * 1.4, Math.abs(pr.targetX - pr.x), pr.radius * 2.8);
    } else {
      ctx.fillStyle = pr.color;
      ctx.shadowColor = pr.color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, pr.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Draw particles
  for (const p of engine.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.translate(p.x, p.y);
    if (p.angle) ctx.rotate(p.angle);
    ctx.fillStyle = p.color;
    if (p.shape === 'shard') {
      ctx.beginPath();
      ctx.moveTo(0, -p.size * 1.5);
      ctx.lineTo(p.size * 0.7, 0);
      ctx.lineTo(0, p.size * 1.5);
      ctx.lineTo(-p.size * 0.7, 0);
      ctx.closePath();
      ctx.fill();
    } else if (p.shape === 'slash') {
      ctx.fillRect(-p.size * 2.4, -2, p.size * 4.8, 4);
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Draw floating damage/heal texts
  for (const ft of engine.floatingTexts) {
    ctx.save();
    const alpha = Math.max(0, ft.life / ft.maxLife);
    ctx.globalAlpha = alpha;
    const pop = ft.life > ft.maxLife * 0.8 ? 1.25 : 1;
    ctx.font = `900 ${Math.round(ft.size * pop)}px 'Fredoka', 'Nunito', sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.lineWidth = ft.isCrit ? 6 : 5;
    ctx.strokeStyle = '#3A1F16';
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }

  // Draw diagonal Skill Cut-In Banner
  if (engine.cutIn) {
    drawCutInBanner(ctx, engine.cutIn, VW);
  }

  // Wave banner
  if (engine.waveBannerTimer > 0 && engine.mode === 'pve') {
    ctx.save();
    const alpha = Math.min(1, engine.waveBannerTimer * 1.5);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(58,31,22,0.82)';
    drawRoundedRect(ctx, VW / 2 - 140, 120, 280, 56, 28);
    ctx.fill();
    ctx.strokeStyle = '#FFD166';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.font = "800 28px 'Fredoka', sans-serif";
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFF6E6';
    ctx.fillText(`WAVE ${engine.waveIndex + 1} / ${engine.totalWaves}`, VW / 2, 158);
    ctx.restore();
  }

  ctx.restore();
}

function drawUnit(ctx: CanvasRenderingContext2D, u: CombatUnit, time: number) {
  const meta = SPRITES[u.spriteId] ?? SPRITES.crisp_ginger;
  const img = getImage(meta.sprite);
  const renderH = meta.renderHeight;
  const renderW = (meta.width / meta.height) * renderH;

  const phase = time * (u.animState === 'idle' ? 4.2 : 8) + u.baseX * 0.03;
  const bobY = u.animState === 'airborne' ? -90 : Math.sin(phase) * (u.rarity === 'Ultimate' || u.rarity === 'Legendary' ? 5.5 : 3);

  ctx.save();

  // Floor contact shadow
  ctx.save();
  ctx.fillStyle = u.awakened ? 'rgba(123,44,191,0.45)' : 'rgba(58,31,22,0.34)';
  const shadowScale = u.animState === 'airborne' ? 0.55 : 1;
  ctx.beginPath();
  ctx.ellipse(u.x, u.y + 2, renderW * 0.36 * shadowScale, 12 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Rarity aura under Legendary/Ultimate units
  if (u.rarity === 'Ultimate' || u.rarity === 'Legendary') {
    ctx.save();
    const auraColor = u.rarity === 'Ultimate' ? (u.awakened ? 'rgba(255,0,84,0.38)' : 'rgba(123,44,191,0.32)') : 'rgba(0,245,212,0.28)';
    ctx.strokeStyle = auraColor;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(u.x, u.y + 2, renderW * 0.44, 16, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Flip enemy Cookies if facing left (PvE monsters already drawn facing left)
  const needsFlip = u.team === 'enemy' && !!u.cookieId;

  ctx.translate(u.x, u.y + bobY);
  if (u.untargetableTimer > 0) ctx.globalAlpha = 0.58;
  ctx.scale((needsFlip ? -1 : 1) * u.squashX, u.squashY);

  if (img.complete && img.naturalWidth > 0) {
    const drawX = -renderW * meta.anchorX;
    const drawY = -renderH * meta.anchorY;
    ctx.drawImage(img, drawX, drawY, renderW, renderH);
    if (u.flashTimer > 0) {
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fillRect(drawX, drawY, renderW, renderH);
    }
  }
  ctx.restore();

  // Draw floating HP bar + Shield + Status pills
  const barW = u.isBoss ? 128 : 74;
  const barH = u.isBoss ? 12 : 9;
  const bx = u.x - barW / 2;
  const by = u.y - renderH - (u.isBoss ? 22 : 16) + bobY * 0.4;

  ctx.save();
  ctx.fillStyle = '#3A1F16';
  drawRoundedRect(ctx, bx - 2, by - 2, barW + 4, barH + 4, 6);
  ctx.fill();

  const hpPct = Math.max(0, Math.min(1, u.hp / Math.max(1, u.maxHp)));
  ctx.fillStyle = u.team === 'ally' ? '#5CE052' : u.isBoss ? '#A855F7' : '#FF4D6D';
  drawRoundedRect(ctx, bx, by, barW * hpPct, barH, 4);
  ctx.fill();

  if (u.shield > 0) {
    const shPct = Math.min(1, u.shield / Math.max(1, u.maxHp));
    ctx.fillStyle = '#F8FAFC';
    drawRoundedRect(ctx, bx, by, barW * shPct, barH * 0.52, 3);
    ctx.fill();
  }

  // Status badges
  if (u.statuses.length > 0) {
    let sx = bx;
    const sy = by - 11;
    const shown = u.statuses.slice(0, 4);
    for (const s of shown) {
      ctx.fillStyle =
        s.type === 'freeze'
          ? '#00F5D4'
          : s.type === 'burn'
            ? '#FF7A1A'
            : s.type === 'ink_mark'
              ? '#9C7CF2'
              : s.type === 'time_bomb'
                ? '#F72585'
                : s.type === 'taunt'
                  ? '#FFE066'
                  : s.type === 'silence'
                    ? '#FF0054'
                    : s.type === 'invuln'
                      ? '#FFD166'
                      : '#4CC9F0';
      ctx.beginPath();
      ctx.arc(sx + 6, sy, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#3A1F16';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      sx += 13;
    }
  }

  // Obsidian Meringue Fate Thread pips
  if (u.cookieId === 'obsidian_meringue' && u.fateThreads > 0) {
    ctx.font = "800 11px 'Fredoka', sans-serif";
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFD166';
    ctx.strokeStyle = '#3A1F16';
    ctx.lineWidth = 3;
    const label = `✦ ${u.fateThreads}/10`;
    ctx.strokeText(label, u.x, by - 14);
    ctx.fillText(label, u.x, by - 14);
  }
  ctx.restore();
}

function drawCutInBanner(
  ctx: CanvasRenderingContext2D,
  cutIn: NonNullable<BattleEngine['cutIn']>,
  vw: number
) {
  const progress = 1 - cutIn.timer / cutIn.maxTimer;
  const slideIn = progress < 0.18 ? progress / 0.18 : 1;
  const fadeOut = progress > 0.8 ? (1 - progress) / 0.2 : 1;
  const xOffset = (1 - slideIn) * -320;
  const h = cutIn.isUltimatePhase2 ? 175 : 108;
  const y = cutIn.isUltimatePhase2 ? 130 : 72;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, fadeOut));
  ctx.translate(xOffset, 0);

  // Skewed dynamic ribbon
  ctx.beginPath();
  ctx.moveTo(-20, y);
  ctx.lineTo(vw * (cutIn.isUltimatePhase2 ? 0.92 : 0.62), y - 16);
  ctx.lineTo(vw * (cutIn.isUltimatePhase2 ? 0.85 : 0.56), y + h - 16);
  ctx.lineTo(-20, y + h);
  ctx.closePath();

  const grad = ctx.createLinearGradient(0, y, vw * 0.7, y + h);
  if (cutIn.isUltimatePhase2) {
    grad.addColorStop(0, '#240046');
    grad.addColorStop(0.55, '#7B2CBF');
    grad.addColorStop(1, '#FF0054');
  } else {
    grad.addColorStop(0, cutIn.color);
    grad.addColorStop(1, cutIn.accentColor);
  }
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = cutIn.isUltimatePhase2 ? '#FFD166' : '#FFF6E6';
  ctx.stroke();

  // Character portrait bursting from frame
  const meta = SPRITES[cutIn.spriteId];
  if (meta) {
    const img = getImage(meta.portrait);
    if (img.complete && img.naturalWidth > 0) {
      const ph = h * 1.48;
      const pw = (img.naturalWidth / img.naturalHeight) * ph;
      ctx.drawImage(img, 26, y + h - ph + 18, pw, ph);
    }
  }

  // Skill title & character name
  ctx.font = `900 ${cutIn.isUltimatePhase2 ? 42 : 28}px 'Fredoka', sans-serif`;
  ctx.textAlign = 'left';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#3A1F16';
  ctx.strokeText(cutIn.skillName.toUpperCase(), cutIn.isUltimatePhase2 ? 290 : 190, y + h * 0.52);
  ctx.fillStyle = '#FFE45E';
  ctx.fillText(cutIn.skillName.toUpperCase(), cutIn.isUltimatePhase2 ? 290 : 190, y + h * 0.52);

  ctx.font = `700 ${cutIn.isUltimatePhase2 ? 20 : 15}px 'Nunito', sans-serif`;
  ctx.lineWidth = 4;
  ctx.strokeText(cutIn.name, cutIn.isUltimatePhase2 ? 292 : 192, y + h * 0.78);
  ctx.fillStyle = '#FFF6E6';
  ctx.fillText(cutIn.name, cutIn.isUltimatePhase2 ? 292 : 192, y + h * 0.78);

  ctx.restore();
}
