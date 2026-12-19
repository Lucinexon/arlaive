import React from 'react';
import { RefreshCw, Swords, Trophy } from 'lucide-react';
import { COOKIE_MAP, RARITY_COLORS } from '../data/cookies';
import { getArenaTier } from '../data/items';
import assetManifest from '../data/assetManifest.json';
import { ArenaOpponent, CookieProgress } from '../types/game';
import { computeTeamPower } from '../engine/stats';

const SPRITES = assetManifest.sprites as Record<string, { icon: string }>;

interface Props {
  trophies: number;
  medals: number;
  opponents: ArenaOpponent[];
  teamIds: string[];
  roster: Record<string, CookieProgress>;
  treasures: string[];
  onRefresh: () => void;
  onChallenge: (opp: ArenaOpponent) => void;
}

export const ArenaScreen: React.FC<Props> = ({
  trophies,
  medals,
  opponents,
  teamIds,
  roster,
  treasures,
  onRefresh,
  onChallenge,
}) => {
  const tier = getArenaTier(trophies);
  const myPower = computeTeamPower(teamIds, roster, treasures);
  const tierPct = Math.min(100, Math.round(((trophies - tier.min) / Math.max(1, tier.nextMin - tier.min)) * 100));

  return (
    <div
      className="crk-scroll"
      style={{
        width: '100%',
        height: '100%',
        backgroundImage: `linear-gradient(180deg, rgba(42,16,24,0.68), rgba(42,16,24,0.82)), url(${assetManifest.backgrounds.arena_bg})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        padding: 'calc(66px + env(safe-area-inset-top)) 14px calc(86px + env(safe-area-inset-bottom))',
      }}
    >
      <div style={{ maxWidth: 1020, margin: '0 auto' }}>
        {/* Header Rank Banner */}
        <div
          className="crk-wood"
          style={{
            padding: '14px 18px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
            marginBottom: 16,
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Trophy size={24} color={tier.color} />
              <span className="crk-title-stroke" style={{ fontSize: 22 }}>
                Kingdom Arena — {tier.name}
              </span>
            </div>
            <div style={{ fontSize: 12, color: '#F6D8A8', fontWeight: 700, marginTop: 3 }}>
              {trophies} Trophies • {medals} Arena Medals • Team Power: ⚡ {myPower.toLocaleString()}
            </div>
            <div style={{ width: 220, height: 10, background: '#2A140D', borderRadius: 99, border: '1.5px solid #F6D8A8', marginTop: 6, overflow: 'hidden' }}>
              <div style={{ width: `${tierPct}%`, height: '100%', background: 'linear-gradient(90deg, #5CE052, #FFE066)' }} />
            </div>
          </div>

          <button className="crk-btn crk-btn-cyan" onClick={onRefresh}>
            <RefreshCw size={15} /> Refresh Opponents
          </button>
        </div>

        {/* 3 Opponent Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 14 }}>
          {opponents.map((opp) => (
            <div key={opp.id} className="crk-panel" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 18 }}>
                    {opp.playerName}
                  </div>
                  <div style={{ fontSize: 11, fontWeight: 800, color: '#7A4A2E' }}>
                    {opp.guildName} • {opp.tier}
                  </div>
                </div>
                <div
                  style={{
                    background: '#3A1F16',
                    color: '#FFE066',
                    borderRadius: 99,
                    padding: '3px 9px',
                    fontSize: 11,
                    fontWeight: 900,
                  }}
                >
                  🏆 {opp.trophies}
                </div>
              </div>

              <div style={{ display: 'flex', gap: 6, justifyContent: 'center' }}>
                {opp.teamIds.map((id) => {
                  const def = COOKIE_MAP[id];
                  if (!def) return null;
                  return (
                    <div
                      key={id}
                      style={{
                        width: 48,
                        height: 48,
                        borderRadius: 10,
                        background: RARITY_COLORS[def.rarity].bg,
                        border: '2px solid #3A1F16',
                        padding: 2,
                      }}
                    >
                      <img src={SPRITES[def.spriteId].icon} alt={def.name} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                    </div>
                  );
                })}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 2 }}>
                <div style={{ fontSize: 13, fontWeight: 900, color: opp.power > myPower ? '#D92B4B' : '#1FA630' }}>
                  ⚡ {opp.power.toLocaleString()}
                </div>
                <button className="crk-btn crk-btn-crimson" onClick={() => onChallenge(opp)}>
                  <Swords size={15} /> Battle!
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
