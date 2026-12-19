import React, { useState } from 'react';
import { Sparkles, SlidersHorizontal, SkipForward, Star } from 'lucide-react';
import { COOKIE_MAP, COOKIE_ROSTER, RARITY_COLORS, RARITY_ORDER } from '../data/cookies';
import assetManifest from '../data/assetManifest.json';
import { GachaPullItem, Rarity } from '../types/game';
import { soundEngine } from '../audio/soundEngine';

const SPRITES = assetManifest.sprites as Record<string, { portrait: string; icon: string }>;

interface Props {
  crystals: number;
  cutters: number;
  pityCount: number;
  onPullComplete: (results: GachaPullItem[], costCrystals: number, costCutters: number) => void;
}

type ForcedMode = 'rng' | Rarity | 'fakeout_ult';

const RATE_TABLE: { rarity: Rarity; pct: number }[] = [
  { rarity: 'Ultimate', pct: 0.9 },
  { rarity: 'Legendary', pct: 2.6 },
  { rarity: 'Epic', pct: 16.5 },
  { rarity: 'Rare', pct: 34.0 },
  { rarity: 'Common', pct: 46.0 },
];

export const GachaScreen: React.FC<Props> = ({ crystals, cutters, pityCount, onPullComplete }) => {
  const [banner, setBanner] = useState<'featured' | 'standard'>('featured');
  const [forcedMode, setForcedMode] = useState<ForcedMode>('rng');
  const [showDrawer, setShowDrawer] = useState(false);

  // 4-Beat cutscene state: 0=idle, 1=witness, 2=witch, 3=cutters, 4=reveal, 5=summary
  const [beat, setBeat] = useState<0 | 1 | 2 | 3 | 4 | 5>(0);
  const [currentPulls, setCurrentPulls] = useState<GachaPullItem[]>([]);
  const [revealIndex, setRevealIndex] = useState(0);

  const highestRarity = currentPulls.reduce<Rarity>(
    (best, p) => (RARITY_ORDER[p.rarity] > RARITY_ORDER[best] ? p.rarity : best),
    'Common'
  );
  const hasFakeOut = currentPulls.some((p) => p.wasFakeOut);

  const rollOne = (force?: Rarity | 'fakeout_ult', pityTriggered = false): GachaPullItem => {
    let rarity: Rarity = 'Common';
    let wasFakeOut = false;
    let fakeFromRarity: Rarity | undefined;

    if (force === 'fakeout_ult') {
      rarity = 'Ultimate';
      wasFakeOut = true;
      fakeFromRarity = 'Common';
    } else if (force) {
      rarity = force;
    } else if (pityTriggered) {
      rarity = banner === 'featured' ? 'Ultimate' : 'Legendary';
    } else {
      const r = Math.random() * 100;
      if (r < (banner === 'featured' ? 1.4 : 0.6)) rarity = 'Ultimate';
      else if (r < 4.5) rarity = 'Legendary';
      else if (r < 22) rarity = 'Epic';
      else if (r < 56) rarity = 'Rare';
      else rarity = 'Common';

      if ((rarity === 'Ultimate' || rarity === 'Legendary') && Math.random() < 0.25) {
        wasFakeOut = true;
        fakeFromRarity = 'Common';
      }
    }

    const pool = COOKIE_ROSTER.filter((c) => c.rarity === rarity);
    const chosen = pool[Math.floor(Math.random() * pool.length)] ?? COOKIE_ROSTER[0];
    return {
      cookieId: chosen.id,
      isNew: false,
      soulstonesAdded: rarity === 'Common' ? 5 : rarity === 'Rare' ? 8 : rarity === 'Epic' ? 12 : 20,
      rarity,
      wasFakeOut,
      fakeFromRarity,
    };
  };

  const startPull = (count: 1 | 10) => {
    soundEngine.ovenRumble();
    const pulls: GachaPullItem[] = [];
    for (let i = 0; i < count; i++) {
      const hitPity = pityCount + i + 1 >= 50;
      if (forcedMode === 'rng') {
        pulls.push(rollOne(undefined, hitPity && i === count - 1));
      } else if (i === count - 1) {
        pulls.push(rollOne(forcedMode));
      } else {
        pulls.push(rollOne(undefined, false));
      }
    }
    setCurrentPulls(pulls);
    setRevealIndex(0);
    setBeat(1);
    onPullComplete(pulls, count * 300, count);
  };

  const advanceBeat = () => {
    if (beat === 1) {
      soundEngine.ovenRumble();
      setBeat(2);
    } else if (beat === 2) {
      if (hasFakeOut) soundEngine.gachaFakeOut();
      else soundEngine.ovenRumble();
      setBeat(3);
    } else if (beat === 3) {
      soundEngine.gachaReveal(currentPulls[0]?.rarity ?? 'Common');
      setBeat(4);
    } else if (beat === 4) {
      if (revealIndex + 1 < currentPulls.length) {
        const nextIdx = revealIndex + 1;
        setRevealIndex(nextIdx);
        soundEngine.gachaReveal(currentPulls[nextIdx].rarity);
      } else if (currentPulls.length > 1) {
        setBeat(5);
      } else {
        setBeat(0);
      }
    } else if (beat === 5) {
      setBeat(0);
    }
  };

  const skipCutscene = () => {
    if (currentPulls.length > 1) setBeat(5);
    else setBeat(0);
  };

  const activeReveal = currentPulls[revealIndex];
  const activeDef = activeReveal ? COOKIE_MAP[activeReveal.cookieId] : null;

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        backgroundImage: `url(${beat === 2 ? assetManifest.backgrounds.gacha_witch_bg : assetManifest.backgrounds.gacha_kitchen_bg})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 'calc(66px + env(safe-area-inset-top)) 14px calc(86px + env(safe-area-inset-bottom))',
      }}
    >
      {/* IDLE BANNER VIEW */}
      {beat === 0 && (
        <div
          style={{
            width: '100%',
            maxWidth: 980,
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
            gap: 16,
            alignItems: 'center',
          }}
        >
          {/* Featured Showcase Card */}
          <div
            className="crk-panel"
            style={{
              padding: 18,
              background:
                banner === 'featured'
                  ? 'linear-gradient(150deg, #240046 0%, #5A189A 55%, #FF0054 100%)'
                  : 'linear-gradient(150deg, #FFF8EB 0%, #F7D79E 100%)',
              color: banner === 'featured' ? '#FFF6E6' : '#3A1F16',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
              position: 'relative',
              overflow: 'hidden',
            }}
          >
            <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
              <button
                className={`crk-btn ${banner === 'featured' ? 'crk-btn-magenta' : 'crk-btn-gold'}`}
                style={{ fontSize: 12, padding: '6px 12px', minHeight: 34 }}
                onClick={() => setBanner('featured')}
              >
                Ultimate Banner
              </button>
              <button
                className={`crk-btn ${banner === 'standard' ? 'crk-btn-orange' : 'crk-btn-cyan'}`}
                style={{ fontSize: 12, padding: '6px 12px', minHeight: 34 }}
                onClick={() => setBanner('standard')}
              >
                Kingdom Banner
              </button>
            </div>

            <img
              src={banner === 'featured' ? SPRITES.obsidian_meringue.portrait : SPRITES.solar_saffron.portrait}
              alt="Featured Cookie"
              style={{
                height: 'clamp(170px, 28vh, 240px)',
                width: 'auto',
                objectFit: 'contain',
                animation: 'cookieBounce 2.8s ease-in-out infinite',
                filter: 'drop-shadow(0 0 18px rgba(255,209,102,0.55))',
              }}
            />

            <div className="crk-title-stroke" style={{ fontSize: 'clamp(19px, 3vw, 26px)', marginTop: 4 }}>
              {banner === 'featured' ? 'Obsidian Meringue Cookie' : 'Standard Cookie Oven'}
            </div>
            <div style={{ fontSize: 12, opacity: 0.9, fontWeight: 700, marginBottom: 12 }}>
              {banner === 'featured'
                ? 'ULTIMATE • Fallen Oracle of Hollow Wishes'
                : 'All 15 Cookies • Elevated Epic & Legendary Rates'}
            </div>

            <div style={{ display: 'flex', gap: 10, width: '100%', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button className="crk-btn crk-btn-cyan" onClick={() => startPull(1)}>
                <Sparkles size={16} /> Pull 1x
              </button>
              <button className="crk-btn crk-btn-magenta" onClick={() => startPull(10)}>
                <Sparkles size={16} /> Pull 10x
              </button>
            </div>
          </div>

          {/* Info & Playtest Rates Panel */}
          <div className="crk-panel" style={{ padding: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 18 }}>
                Witch&apos;s Oven Rates
              </span>
              <button
                className="crk-btn crk-btn-gold"
                style={{ fontSize: 12, padding: '5px 10px', minHeight: 34 }}
                onClick={() => setShowDrawer((v) => !v)}
              >
                <SlidersHorizontal size={14} /> Playtest
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 12 }}>
              {RATE_TABLE.map((rt) => (
                <div
                  key={rt.rarity}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    background: 'rgba(94,54,34,0.1)',
                    borderRadius: 10,
                    padding: '5px 10px',
                    fontSize: 13,
                    fontWeight: 800,
                  }}
                >
                  <span style={{ color: RARITY_COLORS[rt.rarity].rim }}>{rt.rarity}</span>
                  <span>{rt.pct}%</span>
                </div>
              ))}
            </div>

            <div style={{ fontSize: 12, fontWeight: 800, color: '#5E3622', marginBottom: 6 }}>
              Pity Counter: {pityCount} / 50 (Guaranteed {banner === 'featured' ? 'Ultimate' : 'Legendary'})
            </div>
            <div style={{ fontSize: 11, color: '#7A4A2E', fontWeight: 700 }}>
              Unlimited Playtest Economy: {crystals.toLocaleString()} Crystals • {cutters.toLocaleString()} Cutters
            </div>

            {showDrawer && (
              <div
                style={{
                  marginTop: 12,
                  padding: 10,
                  borderRadius: 12,
                  background: '#3A1F16',
                  color: '#FFF6E6',
                }}
              >
                <div style={{ fontSize: 11, fontWeight: 800, color: '#FFE066', marginBottom: 6 }}>
                  PLAYTEST OUTCOME OVERRIDE
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {(['rng', 'Common', 'Epic', 'Legendary', 'Ultimate', 'fakeout_ult'] as ForcedMode[]).map((m) => (
                    <button
                      key={m}
                      onClick={() => setForcedMode(m)}
                      className={`crk-btn ${forcedMode === m ? 'crk-btn-green' : 'crk-btn-orange'}`}
                      style={{ fontSize: 11, padding: '4px 9px', minHeight: 30 }}
                    >
                      {m === 'rng' ? 'True RNG' : m === 'fakeout_ult' ? 'Fake-Out ULT!' : m}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* BEAT 1: WITNESS COOKIES */}
      {beat === 1 && (
        <div
          onClick={advanceBeat}
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'rgba(20,8,12,0.52)',
            cursor: 'pointer',
            zIndex: 40,
          }}
        >
          <div className="crk-title-stroke" style={{ fontSize: 'clamp(22px, 4vw, 34px)', marginBottom: 14 }}>
            Beat 1: The Witnesses Peer In...
          </div>
          <div style={{ display: 'flex', gap: 20, marginBottom: 20 }}>
            {['crisp_ginger', 'sugardrop_archer', 'matcha_roll'].map((id) => (
              <img
                key={id}
                src={SPRITES[id].portrait}
                alt={id}
                style={{ height: 110, animation: 'cookieBounce 0.9s infinite' }}
              />
            ))}
          </div>
          <div
            className="crk-wood"
            style={{
              padding: '10px 22px',
              fontSize: 15,
              fontWeight: 800,
              color: RARITY_COLORS[highestRarity].primary,
            }}
          >
            {highestRarity === 'Ultimate'
              ? '“The glass oven is cracking with abyssal light!!”'
              : highestRarity === 'Legendary'
                ? '“Whoa!! Such dazzling radiance!”'
                : highestRarity === 'Epic'
                  ? '“It smells wonderfully sweet inside!”'
                  : '“Something delicious is baking!”'}
          </div>
          <div style={{ marginTop: 18, fontSize: 13, fontWeight: 800, color: '#FFE45E' }}>Tap to Continue ▸</div>
        </div>
      )}

      {/* BEAT 2: WITCH'S BATTER & EYES */}
      {beat === 2 && (
        <div
          onClick={advanceBeat}
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'flex-end',
            paddingBottom: '12vh',
            background:
              highestRarity === 'Ultimate'
                ? 'radial-gradient(circle, rgba(255,0,84,0.25), rgba(20,0,38,0.65))'
                : 'rgba(18,8,20,0.35)',
            cursor: 'pointer',
            zIndex: 40,
          }}
        >
          <div className="crk-title-stroke" style={{ fontSize: 'clamp(22px, 4vw, 34px)' }}>
            Beat 2: The Witch Stirs the Cosmic Batter!
          </div>
          <div style={{ fontSize: 16, fontWeight: 800, color: RARITY_COLORS[highestRarity].primary, marginTop: 6 }}>
            {hasFakeOut
              ? 'A faint glimmer hides beneath the surface...'
              : highestRarity === 'Ultimate'
                ? 'CRIMSON-GOLD PRISM EYES BLAZE OPEN!'
                : highestRarity === 'Legendary'
                  ? 'Radiant Starlight Eyes!'
                  : 'Sparkling Batter Rises!'}
          </div>
          <div style={{ marginTop: 14, fontSize: 13, fontWeight: 800, color: '#FFE45E' }}>Tap to Toss Cutters ▸</div>
        </div>
      )}

      {/* BEAT 3: COOKIE CUTTERS TOSS (+ FAKE-OUT) */}
      {beat === 3 && (
        <div
          onClick={advanceBeat}
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'rgba(22,8,16,0.7)',
            cursor: 'pointer',
            zIndex: 40,
          }}
        >
          <div className="crk-title-stroke" style={{ fontSize: 'clamp(22px, 4vw, 34px)', marginBottom: 18 }}>
            {hasFakeOut ? 'WAIT—A COOKIE CUTTER SHATTERED!!' : 'Beat 3: Cutters Plunge Into the Oven!'}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, justifyContent: 'center', maxWidth: 680 }}>
            {currentPulls.map((p, idx) => (
              <div
                key={idx}
                style={{
                  width: 68,
                  height: 68,
                  borderRadius: 18,
                  background: RARITY_COLORS[p.rarity].bg,
                  border: '3px solid #FFF6E6',
                  boxShadow: `0 0 24px ${RARITY_COLORS[p.rarity].primary}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 28,
                  animation: 'popIn 0.35s ease-out',
                }}
              >
                {p.rarity === 'Ultimate' ? '👑' : p.rarity === 'Legendary' ? '💎' : p.rarity === 'Epic' ? '🌟' : '🍪'}
              </div>
            ))}
          </div>
          <div style={{ marginTop: 24, fontSize: 14, fontWeight: 800, color: '#FFE45E' }}>Tap to Open Oven Doors ▸</div>
        </div>
      )}

      {/* BEAT 4: SPLASH ART REVEAL */}
      {beat === 4 && activeReveal && activeDef && (
        <div
          onClick={advanceBeat}
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            background: RARITY_COLORS[activeReveal.rarity].bg,
            cursor: 'pointer',
            zIndex: 42,
            padding: 16,
          }}
        >
          <div style={{ fontSize: 12, fontWeight: 900, letterSpacing: '0.14em', color: '#3A1F16', background: '#FFF8EB', padding: '3px 12px', borderRadius: 99, border: '2px solid #3A1F16', marginBottom: 8 }}>
            {activeReveal.wasFakeOut ? '★ FAKE-OUT! ' : ''}{activeDef.rarity.toUpperCase()} • {activeDef.cookieClass} • {activeDef.position}
          </div>
          <img
            src={SPRITES[activeDef.spriteId].portrait}
            alt={activeDef.name}
            style={{
              height: 'clamp(220px, 42vh, 340px)',
              width: 'auto',
              animation: 'popIn 0.4s cubic-bezier(0.22,1,0.36,1)',
              filter: 'drop-shadow(0 12px 24px rgba(24,10,6,0.55))',
            }}
          />
          <div className="crk-title-stroke" style={{ fontSize: 'clamp(24px, 4.5vw, 38px)', marginTop: 6 }}>
            {activeDef.name}
          </div>
          <div style={{ maxWidth: 480, textAlign: 'center', fontWeight: 800, color: '#FFF6E6', textShadow: '0 2px 4px #3A1F16', marginTop: 4 }}>
            “{activeDef.quote}”
          </div>
          <div style={{ marginTop: 14, background: 'rgba(58,31,22,0.85)', padding: '6px 14px', borderRadius: 99, fontSize: 13, fontWeight: 800, color: '#FFE45E' }}>
            +{activeReveal.soulstonesAdded} Soulstones • {revealIndex + 1} / {currentPulls.length} (Tap Next)
          </div>
        </div>
      )}

      {/* BEAT 5: 10-PULL SUMMARY GRID */}
      {beat === 5 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: 'rgba(30,14,8,0.88)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
            zIndex: 44,
          }}
        >
          <div className="crk-title-stroke" style={{ fontSize: 28, marginBottom: 14 }}>
            Oven Pull Summary
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(5, minmax(56px, 118px))',
              gap: 10,
              maxWidth: 660,
              width: '100%',
            }}
          >
            {currentPulls.map((p, i) => {
              const def = COOKIE_MAP[p.cookieId];
              return (
                <div
                  key={i}
                  style={{
                    background: RARITY_COLORS[p.rarity].bg,
                    border: '3px solid #3A1F16',
                    borderRadius: 14,
                    padding: 6,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    textAlign: 'center',
                    boxShadow: '0 4px 0 #3A1F16',
                    animation: `popIn 0.25s ease-out ${i * 0.04}s both`,
                  }}
                >
                  <img
                    src={SPRITES[def.spriteId].icon}
                    alt={def.name}
                    style={{ width: '100%', aspectRatio: '1/1', objectFit: 'contain', borderRadius: 8 }}
                  />
                  <div style={{ fontSize: 9, fontWeight: 900, color: '#3A1F16', lineHeight: 1.1, marginTop: 2 }}>
                    {def.name.replace(' Cookie', '')}
                  </div>
                  <div style={{ fontSize: 8, fontWeight: 900, color: '#FFF6E6', background: '#3A1F16', borderRadius: 99, padding: '1px 5px', marginTop: 2 }}>
                    <Star size={8} style={{ verticalAlign: 'middle' }} /> {p.rarity}
                  </div>
                </div>
              );
            })}
          </div>
          <button className="crk-btn crk-btn-orange" style={{ marginTop: 20 }} onClick={() => setBeat(0)}>
            Done
          </button>
        </div>
      )}

      {/* Skip Cutscene button */}
      {beat >= 1 && beat <= 4 && (
        <button
          className="crk-btn crk-btn-gold"
          onClick={(e) => {
            e.stopPropagation();
            skipCutscene();
          }}
          style={{ position: 'absolute', top: 'calc(68px + env(safe-area-inset-top))', right: 16, zIndex: 50, fontSize: 12 }}
        >
          <SkipForward size={15} /> Skip
        </button>
      )}
    </div>
  );
};
