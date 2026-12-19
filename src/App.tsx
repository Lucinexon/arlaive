import React, { useState } from 'react';
import { Castle, Sparkles, Users, Swords, Flame, Volume2, VolumeX } from 'lucide-react';
import { COOKIE_ROSTER } from './data/cookies';
import { INITIAL_ARENA_OPPONENTS } from './data/items';
import { ArenaOpponent, BattleMode, BattleResult, CookieProgress, GachaPullItem, ScreenId } from './types/game';
import { defaultProgress } from './engine/stats';
import { KingdomLobby } from './components/KingdomLobby';
import { GachaScreen } from './components/GachaScreen';
import { CookiesScreen } from './components/CookiesScreen';
import { ArenaScreen } from './components/ArenaScreen';
import { PveScreen } from './components/PveScreen';
import { BattleScreen } from './components/BattleScreen';
import { soundEngine } from './audio/soundEngine';

function buildInitialRoster(): Record<string, CookieProgress> {
  const r: Record<string, CookieProgress> = {};
  for (const c of COOKIE_ROSTER) {
    // Give tester a fun starter roster with Obsidian Meringue, Glacier Mint, Solar Saffron + Commons/Epics unlocked & leveled
    r[c.id] = {
      ...defaultProgress(true, c.rarity === 'Ultimate' ? 68 : c.rarity === 'Legendary' ? 64 : c.rarity === 'Epic' ? 58 : 50),
      stars: c.rarity === 'Common' ? 3 : 2,
      toppings:
        c.cookieClass === 'Defense'
          ? ['almond', 'almond', 'almond', null, null]
          : c.cookieClass === 'Healing' || c.cookieClass === 'Support'
            ? ['choco', 'choco', 'choco', null, null]
            : ['raspberry', 'raspberry', 'raspberry', null, null],
    };
  }
  return r;
}

export function App() {
  const [screen, setScreen] = useState<ScreenId>('kingdom');
  const [roster, setRoster] = useState<Record<string, CookieProgress>>(buildInitialRoster);
  const [teamIds, setTeamIds] = useState<string[]>([
    'solar_saffron',
    'mille_feuille',
    'obsidian_meringue',
    'glacier_mint',
    'chamomile_bell',
  ]);
  const [treasures, setTreasures] = useState<string[]>(['pilgrim_scroll', 'jelly_watch', 'sugar_swan']);
  const [crystals, setCrystals] = useState(999_999_999);
  const [cutters, setCutters] = useState(99_999);
  const [pityCount, setPityCount] = useState(0);
  const [trophies, setTrophies] = useState(1450);
  const [medals, setMedals] = useState(320);
  const [opponents, setOpponents] = useState<ArenaOpponent[]>(INITIAL_ARENA_OPPONENTS);
  const [muted, setMuted] = useState(false);

  const [battleConfig, setBattleConfig] = useState<{
    mode: BattleMode;
    opponent?: ArenaOpponent;
    pveStageId?: number;
  }>({ mode: 'pve', pveStageId: 1 });

  const go = (next: ScreenId) => {
    soundEngine.uiTap();
    setScreen(next);
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
  };

  const handlePullComplete = (results: GachaPullItem[], costCrystals: number, costCutters: number) => {
    // Auto-replenishing playtest economy
    setCrystals((prev) => Math.max(999_000_000, prev - costCrystals));
    setCutters((prev) => Math.max(99_000, prev - costCutters));
    const gotUlt = results.some((r) => r.rarity === 'Ultimate' || r.rarity === 'Legendary');
    setPityCount((prev) => (gotUlt ? 0 : Math.min(50, prev + results.length)));

    setRoster((prev) => {
      const next = { ...prev };
      for (const p of results) {
        const cur = next[p.cookieId];
        if (!cur) continue;
        const stones = cur.soulstones + p.soulstonesAdded;
        const promote = stones >= 40 && cur.stars < 5;
        next[p.cookieId] = {
          ...cur,
          owned: true,
          soulstones: promote ? stones - 40 : stones,
          stars: promote ? cur.stars + 1 : cur.stars,
        };
      }
      return next;
    });
  };

  const handleUpdateCookie = (id: string, next: CookieProgress) => {
    setRoster((prev) => ({ ...prev, [id]: next }));
  };

  const handleToggleTeam = (id: string) => {
    soundEngine.uiTap();
    setTeamIds((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((x) => x !== id) : prev;
      }
      if (prev.length >= 5) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const handleToggleTreasure = (id: string) => {
    soundEngine.uiTap();
    setTreasures((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const handleRefreshOpponents = () => {
    soundEngine.uiTap();
    setOpponents((prev) =>
      prev.map((opp, idx) => ({
        ...opp,
        trophies: Math.max(800, trophies + (idx - 1) * 320 + Math.floor(Math.random() * 140)),
        power: Math.round(opp.power * (0.94 + Math.random() * 0.12)),
      }))
    );
  };

  const handleBattleExit = (result?: BattleResult) => {
    if (result && result.mode === 'arena') {
      setTrophies((t) => Math.max(0, t + result.trophyDelta));
      setMedals((m) => m + result.medalsEarned);
    }
    setScreen(result?.mode === 'arena' ? 'arena' : result?.mode === 'pve' ? 'pve' : 'kingdom');
  };

  return (
    <div className="app-shell">
      {/* Persistent Top Currency Bar (hidden during live battle) */}
      {screen !== 'battle' && (
        <header className="top-hud">
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <div className="crk-pill">💎 {crystals.toLocaleString()}</div>
            <div className="crk-pill">🍪 {cutters.toLocaleString()}</div>
            <div className="crk-pill hide-mobile">🏆 {trophies}</div>
          </div>

          <button
            className="crk-btn crk-btn-gold"
            style={{ padding: '5px 10px', minHeight: 36, borderRadius: 999 }}
            onClick={handleToggleMute}
            aria-label="Toggle Audio"
          >
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
        </header>
      )}

      {/* Active Screen */}
      {screen === 'kingdom' && (
        <KingdomLobby roster={roster} teamIds={teamIds} onNavigate={go} />
      )}
      {screen === 'gacha' && (
        <GachaScreen
          crystals={crystals}
          cutters={cutters}
          pityCount={pityCount}
          onPullComplete={handlePullComplete}
        />
      )}
      {screen === 'cookies' && (
        <CookiesScreen
          roster={roster}
          teamIds={teamIds}
          treasures={treasures}
          onUpdateCookie={handleUpdateCookie}
          onToggleTeam={handleToggleTeam}
          onToggleTreasure={handleToggleTreasure}
        />
      )}
      {screen === 'arena' && (
        <ArenaScreen
          trophies={trophies}
          medals={medals}
          opponents={opponents}
          teamIds={teamIds}
          roster={roster}
          treasures={treasures}
          onRefresh={handleRefreshOpponents}
          onChallenge={(opp) => {
            soundEngine.uiTap();
            setBattleConfig({ mode: 'arena', opponent: opp });
            setScreen('battle');
          }}
        />
      )}
      {screen === 'pve' && (
        <PveScreen
          teamIds={teamIds}
          roster={roster}
          treasures={treasures}
          onStartStage={(stageId) => {
            soundEngine.uiTap();
            setBattleConfig({ mode: 'pve', pveStageId: stageId });
            setScreen('battle');
          }}
        />
      )}
      {screen === 'battle' && (
        <BattleScreen
          mode={battleConfig.mode}
          teamIds={teamIds}
          roster={roster}
          treasures={treasures}
          opponent={battleConfig.opponent}
          pveStageId={battleConfig.pveStageId}
          onExit={handleBattleExit}
        />
      )}

      {/* Persistent Bottom Navigation Bar */}
      {screen !== 'battle' && (
        <nav className="bottom-nav">
          <button
            className={`crk-btn ${screen === 'kingdom' ? 'crk-btn-orange' : 'crk-btn-gold'}`}
            onClick={() => go('kingdom')}
          >
            <Castle size={16} /> Kingdom
          </button>
          <button
            className={`crk-btn ${screen === 'cookies' ? 'crk-btn-orange' : 'crk-btn-cyan'}`}
            onClick={() => go('cookies')}
          >
            <Users size={16} /> Cookies
          </button>
          <button
            className={`crk-btn ${screen === 'gacha' ? 'crk-btn-orange' : 'crk-btn-magenta'}`}
            onClick={() => go('gacha')}
          >
            <Sparkles size={16} /> Gacha
          </button>
          <button
            className={`crk-btn ${screen === 'arena' ? 'crk-btn-orange' : 'crk-btn-crimson'}`}
            onClick={() => go('arena')}
          >
            <Swords size={16} /> Arena
          </button>
          <button
            className={`crk-btn ${screen === 'pve' ? 'crk-btn-orange' : 'crk-btn-green'}`}
            onClick={() => go('pve')}
          >
            <Flame size={16} /> Trials
          </button>
        </nav>
      )}
    </div>
  );
}

export default App;
