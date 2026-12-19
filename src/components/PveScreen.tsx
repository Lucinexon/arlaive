import React from 'react';
import { Flame, Play } from 'lucide-react';
import { PVE_STAGES } from '../data/items';
import assetManifest from '../data/assetManifest.json';
import { CookieProgress } from '../types/game';
import { computeTeamPower } from '../engine/stats';

interface Props {
  teamIds: string[];
  roster: Record<string, CookieProgress>;
  treasures: string[];
  onStartStage: (stageId: number) => void;
}

export const PveScreen: React.FC<Props> = ({ teamIds, roster, treasures, onStartStage }) => {
  const myPower = computeTeamPower(teamIds, roster, treasures);

  return (
    <div
      className="crk-scroll"
      style={{
        width: '100%',
        height: '100%',
        backgroundImage: `linear-gradient(180deg, rgba(40,22,12,0.62), rgba(32,16,10,0.82)), url(${assetManifest.backgrounds.battle_bg})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        padding: 'calc(66px + env(safe-area-inset-top)) 14px calc(86px + env(safe-area-inset-bottom))',
      }}
    >
      <div style={{ maxWidth: 960, margin: '0 auto' }}>
        <div className="crk-wood" style={{ padding: '12px 18px', marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Flame size={22} color="#FF7A1A" />
            <span className="crk-title-stroke" style={{ fontSize: 22 }}>Trial Waves Gauntlet</span>
          </div>
          <div style={{ fontSize: 13, fontWeight: 800, color: '#FFE066' }}>
            Your Team Power: ⚡ {myPower.toLocaleString()}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14 }}>
          {PVE_STAGES.map((st) => {
            const isBoss = st.id === 3;
            return (
              <div
                key={st.id}
                className="crk-panel"
                style={{
                  padding: 16,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                  background: isBoss
                    ? 'linear-gradient(160deg, #3C096C 0%, #5A189A 60%, #240046 100%)'
                    : undefined,
                  color: isBoss ? '#FFF6E6' : '#3A1F16',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 18 }}>
                    {st.name}
                  </span>
                  {isBoss && (
                    <span style={{ background: '#FF0054', color: '#fff', fontSize: 10, fontWeight: 900, padding: '2px 7px', borderRadius: 99 }}>
                      BOSS
                    </span>
                  )}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <img
                    src={
                      isBoss
                        ? (assetManifest.sprites as Record<string, { sprite: string }>).licorice_sovereign.sprite
                        : (assetManifest.sprites as Record<string, { sprite: string }>).cake_hound.sprite
                    }
                    alt={st.subtitle}
                    style={{ width: 88, height: 88, objectFit: 'contain' }}
                  />
                  <div>
                    <div style={{ fontWeight: 800, fontSize: 13 }}>{st.subtitle}</div>
                    <div style={{ fontSize: 12, opacity: 0.85 }}>
                      Waves: {st.waves.length} • Rec. Power: {st.recommendedPower.toLocaleString()}
                    </div>
                    <div style={{ fontSize: 12, fontWeight: 900, color: isBoss ? '#FFD166' : '#D97706', marginTop: 4 }}>
                      💎 +{st.rewardCrystals.toLocaleString()} Crystals
                    </div>
                  </div>
                </div>
                <button className={`crk-btn ${isBoss ? 'crk-btn-magenta' : 'crk-btn-green'}`} onClick={() => onStartStage(st.id)}>
                  <Play size={15} /> Enter Stage
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
