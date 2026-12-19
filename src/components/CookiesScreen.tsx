import React, { useState } from 'react';
import { Shield, Star, ArrowUpCircle, Sparkles } from 'lucide-react';
import { COOKIE_MAP, COOKIE_ROSTER, RARITY_COLORS } from '../data/cookies';
import { TOPPING_DEFS, TREASURE_DEFS } from '../data/items';
import assetManifest from '../data/assetManifest.json';
import { CookieProgress, ToppingType } from '../types/game';
import { computeCookieStats } from '../engine/stats';
import { soundEngine } from '../audio/soundEngine';

const SPRITES = assetManifest.sprites as Record<string, { portrait: string; icon: string }>;

interface Props {
  roster: Record<string, CookieProgress>;
  teamIds: string[];
  treasures: string[];
  onUpdateCookie: (id: string, next: CookieProgress) => void;
  onToggleTeam: (id: string) => void;
  onToggleTreasure: (id: string) => void;
}

export const CookiesScreen: React.FC<Props> = ({
  roster,
  teamIds,
  treasures,
  onUpdateCookie,
  onToggleTeam,
  onToggleTreasure,
}) => {
  const [selectedId, setSelectedId] = useState<string>(teamIds[0] ?? 'obsidian_meringue');
  const def = COOKIE_MAP[selectedId] ?? COOKIE_ROSTER[0];
  const prog = roster[def.id];
  const stats = computeCookieStats(def.id, prog, treasures);

  const cycleTopping = (slotIdx: number) => {
    soundEngine.uiTap();
    const order: (ToppingType | null)[] = [null, 'raspberry', 'choco', 'almond', 'apple'];
    const curr = prog.toppings[slotIdx];
    const next = order[(order.indexOf(curr) + 1) % order.length];
    const nextToppings = [...prog.toppings];
    nextToppings[slotIdx] = next;
    onUpdateCookie(def.id, { ...prog, toppings: nextToppings });
  };

  const applyFullSet = (t: ToppingType) => {
    soundEngine.uiTap();
    onUpdateCookie(def.id, { ...prog, toppings: [t, t, t, t, t] });
  };

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        background: 'linear-gradient(160deg, #5E3622 0%, #3A1F16 100%)',
        padding: 'calc(64px + env(safe-area-inset-top)) 14px calc(82px + env(safe-area-inset-bottom))',
        overflowY: 'auto',
      }}
      className="crk-scroll"
    >
      <div
        style={{
          maxWidth: 1120,
          margin: '0 auto',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: 14,
          alignItems: 'start',
        }}
      >
        {/* LEFT: 15-Cookie Roster Grid */}
        <div className="crk-panel" style={{ padding: 14 }}>
          <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 18, marginBottom: 10 }}>
            Cookie Roster (15)
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(76px, 1fr))',
              gap: 8,
            }}
          >
            {COOKIE_ROSTER.map((c) => {
              const p = roster[c.id];
              const inTeam = teamIds.includes(c.id);
              const selected = c.id === selectedId;
              return (
                <button
                  key={c.id}
                  onClick={() => {
                    soundEngine.uiTap();
                    setSelectedId(c.id);
                  }}
                  style={{
                    position: 'relative',
                    background: RARITY_COLORS[c.rarity].bg,
                    border: selected ? '3px solid #FFF6E6' : '2.5px solid #3A1F16',
                    borderRadius: 12,
                    padding: 4,
                    cursor: 'pointer',
                    boxShadow: selected ? '0 0 12px #FFE066, 0 3px 0 #3A1F16' : '0 3px 0 #3A1F16',
                    opacity: p.owned ? 1 : 0.55,
                  }}
                >
                  <img
                    src={SPRITES[c.spriteId].icon}
                    alt={c.name}
                    style={{ width: '100%', aspectRatio: '1/1', objectFit: 'contain', borderRadius: 8 }}
                  />
                  <div style={{ fontSize: 9, fontWeight: 900, color: '#3A1F16', lineHeight: 1.05, marginTop: 2 }}>
                    {c.name.replace(' Cookie', '').split(' ')[0]}
                  </div>
                  <div style={{ fontSize: 8, fontWeight: 900, color: '#FFF', background: '#3A1F16', borderRadius: 99, padding: '1px 4px', marginTop: 2 }}>
                    Lv.{p.level} • {p.stars}★
                  </div>
                  {inTeam && (
                    <div
                      style={{
                        position: 'absolute',
                        top: -5,
                        right: -5,
                        background: '#5CE052',
                        color: '#3A1F16',
                        border: '2px solid #3A1F16',
                        borderRadius: 99,
                        fontSize: 8,
                        fontWeight: 900,
                        padding: '1px 5px',
                      }}
                    >
                      IN
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Team Treasures */}
          <div style={{ marginTop: 14, borderTop: '2px dashed #C68B59', paddingTop: 10 }}>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 15, marginBottom: 6 }}>
              Team Treasures ({treasures.length}/3)
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              {TREASURE_DEFS.map((tr) => {
                const active = treasures.includes(tr.id);
                return (
                  <button
                    key={tr.id}
                    onClick={() => onToggleTreasure(tr.id)}
                    style={{
                      textAlign: 'left',
                      background: active ? '#FFE8B6' : '#FFF8EB',
                      border: `2px solid ${active ? '#E04F00' : '#C68B59'}`,
                      borderRadius: 10,
                      padding: '6px 8px',
                      cursor: 'pointer',
                      fontSize: 11,
                      fontWeight: 800,
                      color: '#3A1F16',
                    }}
                  >
                    <div>{tr.icon} {tr.name}</div>
                    <div style={{ fontSize: 10, color: '#7A4A2E' }}>{tr.shortDesc}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT: Selected Cookie Detail & Build */}
        <div className="crk-panel" style={{ padding: 16 }}>
          <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
            <div
              style={{
                width: 116,
                height: 116,
                borderRadius: 18,
                background: RARITY_COLORS[def.rarity].bg,
                border: '3px solid #3A1F16',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 4px 0 #3A1F16',
                flexShrink: 0,
              }}
            >
              <img
                src={SPRITES[def.spriteId].portrait}
                alt={def.name}
                style={{ width: '92%', height: '92%', objectFit: 'contain' }}
              />
            </div>

            <div style={{ flex: 1, minWidth: 160 }}>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 4 }}>
                <span style={{ background: RARITY_COLORS[def.rarity].primary, color: '#3A1F16', fontWeight: 900, fontSize: 10, padding: '2px 8px', borderRadius: 99, border: '1.5px solid #3A1F16' }}>
                  {def.rarity.toUpperCase()}
                </span>
                <span style={{ background: '#5E3622', color: '#FFF6E6', fontWeight: 800, fontSize: 10, padding: '2px 8px', borderRadius: 99 }}>
                  {def.cookieClass} • {def.position}
                </span>
              </div>
              <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 22, lineHeight: 1.1 }}>
                {def.name}
              </div>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#7A4A2E', marginTop: 2 }}>{def.title}</div>
              <div style={{ fontSize: 13, fontWeight: 900, color: '#D92B4B', marginTop: 6 }}>
                ⚡ Power: {stats.power.toLocaleString()}
              </div>
            </div>
          </div>

          {/* Upgrade Buttons */}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
            <button
              className="crk-btn crk-btn-green"
              style={{ fontSize: 12, padding: '6px 12px', minHeight: 36 }}
              onClick={() => onToggleTeam(def.id)}
            >
              <Shield size={14} /> {teamIds.includes(def.id) ? 'Remove from Team' : 'Add to Team'}
            </button>
            <button
              className="crk-btn crk-btn-orange"
              style={{ fontSize: 12, padding: '6px 12px', minHeight: 36 }}
              onClick={() => {
                soundEngine.uiTap();
                onUpdateCookie(def.id, { ...prog, owned: true, level: Math.min(80, prog.level + 10), skillLevel: Math.min(80, prog.skillLevel + 10) });
              }}
            >
              <ArrowUpCircle size={14} /> +10 Lv
            </button>
            <button
              className="crk-btn crk-btn-gold"
              style={{ fontSize: 12, padding: '6px 12px', minHeight: 36 }}
              onClick={() => {
                soundEngine.uiTap();
                onUpdateCookie(def.id, { ...prog, owned: true, level: 80, skillLevel: 80, stars: 5 });
              }}
            >
              <Sparkles size={14} /> MAX (Lv80/5★)
            </button>
            <button
              className="crk-btn crk-btn-magenta"
              style={{ fontSize: 12, padding: '6px 12px', minHeight: 36 }}
              onClick={() => {
                soundEngine.uiTap();
                onUpdateCookie(def.id, { ...prog, owned: true, stars: prog.stars >= 5 ? 1 : prog.stars + 1 });
              }}
            >
              <Star size={14} /> {prog.stars}★
            </button>
          </div>

          {/* Stats strip */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6, marginTop: 12 }}>
            {[
              ['HP', stats.maxHp.toLocaleString()],
              ['ATK', stats.atk.toLocaleString()],
              ['DEF', stats.def.toLocaleString()],
              ['CRIT', `${stats.crit}%`],
            ].map(([k, v]) => (
              <div key={k} style={{ background: '#F2DEC0', borderRadius: 10, padding: '6px 8px', textAlign: 'center', border: '1.5px solid #C68B59' }}>
                <div style={{ fontSize: 10, fontWeight: 800, color: '#7A4A2E' }}>{k}</div>
                <div style={{ fontSize: 14, fontWeight: 900 }}>{v}</div>
              </div>
            ))}
          </div>

          {/* Skill Box */}
          <div style={{ marginTop: 12, background: '#3A1F16', color: '#FFF6E6', borderRadius: 14, padding: 12 }}>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 15, color: '#FFE066' }}>
              {def.skillName} <span style={{ fontSize: 11, color: '#F6D8A8' }}>({def.skillCooldown}s CD)</span>
            </div>
            <div style={{ fontSize: 12, lineHeight: 1.4, marginTop: 4 }}>{def.skillDescription}</div>
            {def.phase2SkillName && (
              <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid rgba(255,209,102,0.35)' }}>
                <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 14, color: '#FF55B2' }}>
                  Phase 2: {def.phase2SkillName}
                </div>
                <div style={{ fontSize: 12, lineHeight: 1.4, marginTop: 2 }}>{def.phase2SkillDescription}</div>
              </div>
            )}
            {def.passiveName && (
              <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid rgba(255,255,255,0.2)', fontSize: 11.5 }}>
                <strong style={{ color: '#00F5D4' }}>Passive — {def.passiveName}:</strong> {def.passiveDescription}
              </div>
            )}
          </div>

          {/* 5-Slot Toppings */}
          <div style={{ marginTop: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, flexWrap: 'wrap', gap: 4 }}>
              <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 15 }}>Toppings (5 Slots)</span>
              <div style={{ display: 'flex', gap: 4 }}>
                {(['raspberry', 'choco', 'almond', 'apple'] as ToppingType[]).map((t) => (
                  <button
                    key={t}
                    onClick={() => applyFullSet(t)}
                    style={{
                      background: TOPPING_DEFS[t].color,
                      color: '#fff',
                      border: '1.5px solid #3A1F16',
                      borderRadius: 6,
                      fontSize: 9,
                      fontWeight: 900,
                      padding: '2px 6px',
                      cursor: 'pointer',
                    }}
                  >
                    5x {t}
                  </button>
                ))}
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 6 }}>
              {prog.toppings.map((t, idx) => (
                <button
                  key={idx}
                  onClick={() => cycleTopping(idx)}
                  style={{
                    height: 54,
                    borderRadius: 12,
                    border: '2px solid #3A1F16',
                    background: t ? TOPPING_DEFS[t].color : '#EBD5B3',
                    color: t ? '#FFF' : '#7A4A2E',
                    fontWeight: 900,
                    fontSize: 10,
                    cursor: 'pointer',
                    boxShadow: '0 2px 0 #3A1F16',
                  }}
                >
                  {t ? TOPPING_DEFS[t].short : `Slot ${idx + 1}`}
                </button>
              ))}
            </div>
            {stats.activeSetBonuses.length > 0 && (
              <div style={{ fontSize: 11, fontWeight: 800, color: '#1FA630', marginTop: 6 }}>
                Active Set: {stats.activeSetBonuses.join(' • ')}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
