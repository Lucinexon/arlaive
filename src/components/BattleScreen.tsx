import React, { useEffect, useRef, useState } from 'react';
import { BarChart3, Pause, Play, X } from 'lucide-react';
import { BattleEngine, CombatUnit } from '../engine/battleEngine';
import { preloadBattleAssets, renderBattleFrame } from '../engine/battleRenderer';
import { COOKIE_MAP, RARITY_COLORS } from '../data/cookies';
import { TREASURE_DEFS } from '../data/items';
import assetManifest from '../data/assetManifest.json';
import { ArenaOpponent, BattleMode, BattleResult, CookieProgress } from '../types/game';
import { soundEngine } from '../audio/soundEngine';

const SPRITES = assetManifest.sprites as Record<string, { icon: string }>;

interface Props {
  mode: BattleMode;
  teamIds: string[];
  roster: Record<string, CookieProgress>;
  treasures: string[];
  opponent?: ArenaOpponent;
  pveStageId?: number;
  onExit: (result?: BattleResult) => void;
}

export const BattleScreen: React.FC<Props> = ({
  mode,
  teamIds,
  roster,
  treasures,
  opponent,
  pveStageId,
  onExit,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<BattleEngine | null>(null);
  const speedRef = useRef<number>(1.5);
  const autoRef = useRef<boolean>(true);
  const pausedRef = useRef<boolean>(false);

  const [speed, setSpeed] = useState<1 | 1.5 | 2>(1.5);
  const [autoMode, setAutoMode] = useState(true);
  const [paused, setPaused] = useState(false);
  const [hudUnits, setHudUnits] = useState<CombatUnit[]>([]);
  const [timerSec, setTimerSec] = useState(120);
  const [fever, setFever] = useState(false);
  const [result, setResult] = useState<BattleResult | null>(null);
  const [metricTab, setMetricTab] = useState<'damageDealt' | 'healingDone' | 'damageTaken'>('damageDealt');

  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);
  useEffect(() => {
    autoRef.current = autoMode;
  }, [autoMode]);
  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    preloadBattleAssets();
    const eng = new BattleEngine({
      mode,
      allyTeamIds: teamIds,
      allyRoster: roster,
      allyTreasures: treasures,
      opponent,
      pveStageId,
    });
    engineRef.current = eng;
    // Expose debug handle for automated QA verification
    (window as unknown as { __CRK_ENGINE__?: BattleEngine }).__CRK_ENGINE__ = eng;

    let rafId = 0;
    let last = performance.now();
    let hudAccum = 0;

    const loop = (now: number) => {
      const rawDt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (!pausedRef.current && !eng.finished) {
        const dt = rawDt * speedRef.current;
        eng.step(dt, autoRef.current);
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = canvas.clientWidth;
        const h = canvas.clientHeight;
        if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
          canvas.width = Math.round(w * dpr);
          canvas.height = Math.round(h * dpr);
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          renderBattleFrame(ctx, eng, w, h);
        }
      }

      hudAccum += rawDt;
      if (hudAccum >= 0.08) {
        hudAccum = 0;
        setHudUnits(eng.units.filter((u) => u.team === 'ally' && !u.isSummon).map((u) => ({ ...u })));
        setTimerSec(Math.max(0, Math.ceil(eng.maxTime - eng.time)));
        setFever(eng.feverActive);
        if (eng.finished && eng.result) {
          setResult(eng.result);
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      delete (window as unknown as { __CRK_ENGINE__?: BattleEngine }).__CRK_ENGINE__;
    };
  }, [mode, opponent, pveStageId]);

  const cycleSpeed = () => {
    soundEngine.uiTap();
    setSpeed((prev) => (prev === 1 ? 1.5 : prev === 1.5 ? 2 : 1));
  };

  const handleManualCast = (cookieId?: string) => {
    if (!cookieId || !engineRef.current) return;
    soundEngine.uiTap();
    engineRef.current.queueManualSkill(cookieId);
  };

  const formatTimer = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  };

  const maxMetric = result
    ? Math.max(1, ...result.units.map((u) => u[metricTab]))
    : 1;

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', background: '#3A1F16', overflow: 'hidden' }}>
      <canvas ref={canvasRef} style={{ width: '100%', height: '100%', display: 'block' }} />

      {/* TOP HUD */}
      <div className="top-hud">
        <div className="crk-pill" style={{ fontSize: 13 }}>
          {mode === 'arena' ? '⚔️ Arena' : '🔥 Trial'}
        </div>

        <div
          className="crk-pill"
          style={{
            background: fever ? 'rgba(217,43,75,0.92)' : 'rgba(38,19,13,0.82)',
            borderColor: fever ? '#FFE066' : '#3A1F16',
            fontSize: 16,
            padding: '5px 16px',
          }}
        >
          {fever ? 'FEVER • ' : ''}{formatTimer(timerSec)}
        </div>

        <div style={{ display: 'flex', gap: 6 }}>
          <button
            className="crk-btn crk-btn-gold"
            style={{ padding: '6px 10px', minHeight: 36 }}
            onClick={() => setPaused((v) => !v)}
            aria-label="Pause"
          >
            {paused ? <Play size={16} /> : <Pause size={16} />}
          </button>
          <button
            className="crk-btn crk-btn-crimson"
            style={{ padding: '6px 10px', minHeight: 36 }}
            onClick={() => onExit(undefined)}
            aria-label="Exit"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* BOTTOM SKILL PORTRAIT DOCK */}
      {!result && (
        <div
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            padding: '6px 10px calc(10px + env(safe-area-inset-bottom))',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            gap: 8,
            pointerEvents: 'none',
            zIndex: 25,
          }}
        >
          {/* Left: Auto & Speed Toggles */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, pointerEvents: 'auto' }}>
            <button
              className={`crk-btn ${autoMode ? 'crk-btn-gold' : 'crk-btn-cyan'}`}
              style={{ borderRadius: 999, width: 52, height: 52, padding: 0, fontSize: 11, minHeight: 52 }}
              onClick={() => {
                soundEngine.uiTap();
                setAutoMode((v) => !v);
              }}
            >
              {autoMode ? 'AUTO' : 'MAN'}
            </button>
            <button
              className="crk-btn crk-btn-orange"
              style={{ borderRadius: 999, width: 52, height: 52, padding: 0, fontSize: 12, minHeight: 52 }}
              onClick={cycleSpeed}
            >
              x{speed}
            </button>
          </div>

          {/* Center: 5 Cookie Skill Cards */}
          <div style={{ display: 'flex', gap: 'clamp(5px, 1.4vw, 12px)', pointerEvents: 'auto', justifyContent: 'center', flex: 1 }}>
            {hudUnits.map((u) => {
              const def = u.cookieId ? COOKIE_MAP[u.cookieId] : null;
              const cdPct = Math.max(0, Math.min(1, u.skillCooldown / Math.max(0.1, u.skillCooldownMax)));
              const hpPct = Math.max(0, Math.min(1, u.hp / Math.max(1, u.maxHp)));
              const isReady = u.alive && u.skillCooldown <= 0.05;
              return (
                <button
                  key={u.uid}
                  onClick={() => handleManualCast(u.cookieId)}
                  disabled={!u.alive}
                  style={{
                    position: 'relative',
                    width: 'clamp(50px, 11vw, 76px)',
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    cursor: u.alive ? 'pointer' : 'default',
                  }}
                >
                  <div
                    style={{
                      position: 'relative',
                      width: '100%',
                      aspectRatio: '1 / 1',
                      borderRadius: 14,
                      overflow: 'hidden',
                      border: `3px solid ${isReady ? '#5CE052' : '#3A1F16'}`,
                      background: def ? RARITY_COLORS[def.rarity].bg : '#5E3622',
                      boxShadow: isReady ? undefined : '0 4px 0 #3A1F16',
                      animation: isReady ? 'readyPulse 1.2s infinite' : undefined,
                      filter: u.alive ? undefined : 'grayscale(1) brightness(0.55)',
                    }}
                  >
                    <img
                      src={SPRITES[u.spriteId]?.icon ?? SPRITES.crisp_ginger.icon}
                      alt={u.name}
                      style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                    />
                    {u.alive && u.skillCooldown > 0.05 && (
                      <>
                        <div
                          style={{
                            position: 'absolute',
                            bottom: 0,
                            left: 0,
                            right: 0,
                            height: `${cdPct * 100}%`,
                            background: 'rgba(20,8,4,0.68)',
                          }}
                        />
                        <div
                          className="crk-title-stroke"
                          style={{
                            position: 'absolute',
                            inset: 0,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: 'clamp(16px, 3.2vw, 26px)',
                          }}
                        >
                          {Math.ceil(u.skillCooldown)}
                        </div>
                      </>
                    )}
                  </div>
                  {/* HP Bar */}
                  <div
                    style={{
                      width: '100%',
                      height: 8,
                      marginTop: 4,
                      borderRadius: 99,
                      background: '#3A1F16',
                      border: '1.5px solid #3A1F16',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: `${hpPct * 100}%`,
                        height: '100%',
                        background: hpPct > 0.3 ? '#5CE052' : '#FF4D6D',
                      }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: Treasure badges (hidden on tiny phone width if cramped) */}
          <div className="hide-mobile" style={{ display: 'flex', flexDirection: 'column', gap: 6, pointerEvents: 'auto' }}>
            {treasures.slice(0, 3).map((tid) => {
              const tr = TREASURE_DEFS.find((x) => x.id === tid);
              if (!tr) return null;
              return (
                <div
                  key={tid}
                  title={tr.name}
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 12,
                    background: 'rgba(38,19,13,0.85)',
                    border: `2.5px solid ${tr.color}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 20,
                  }}
                >
                  {tr.icon}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* POST-BATTLE ANALYTICS MODAL */}
      {result && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: 'rgba(24,10,12,0.78)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 14,
            zIndex: 60,
          }}
        >
          <div
            className="crk-panel crk-scroll"
            style={{
              width: '100%',
              maxWidth: 680,
              maxHeight: '90dvh',
              padding: 18,
              animation: 'popIn 0.35s ease-out',
            }}
          >
            <div style={{ textAlign: 'center', marginBottom: 12 }}>
              <div
                className="crk-title-stroke"
                style={{
                  fontSize: 'clamp(28px, 5vw, 40px)',
                  color: result.victory ? '#FFE45E' : '#FF758F',
                }}
              >
                {result.victory ? 'VICTORY!' : 'DEFEAT'}
              </div>
              <div style={{ fontSize: 13, fontWeight: 800, color: '#5E3622' }}>
                vs {result.opponentName} • {result.duration}s
                {result.mode === 'arena' && (
                  <> • 🏆 {result.trophyDelta >= 0 ? `+${result.trophyDelta}` : result.trophyDelta} • 🪙 +{result.medalsEarned}</>
                )}
              </div>
            </div>

            {/* Metric Tabs */}
            <div style={{ display: 'flex', gap: 6, justifyContent: 'center', marginBottom: 12, flexWrap: 'wrap' }}>
              {(
                [
                  ['damageDealt', 'Damage Dealt'],
                  ['healingDone', 'Healing Done'],
                  ['damageTaken', 'Damage Taken'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  className={`crk-btn ${metricTab === key ? 'crk-btn-orange' : 'crk-btn-cyan'}`}
                  style={{ fontSize: 11, padding: '5px 10px', minHeight: 34 }}
                  onClick={() => setMetricTab(key)}
                >
                  <BarChart3 size={13} /> {label}
                </button>
              ))}
            </div>

            {/* Horizontal Bar Chart */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 16 }}>
              {result.units
                .filter((u) => u.team === 'ally')
                .sort((a, b) => b[metricTab] - a[metricTab])
                .map((u) => {
                  const val = u[metricTab];
                  const pct = Math.max(2, Math.round((val / maxMetric) * 100));
                  return (
                    <div key={u.id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <img
                        src={SPRITES[u.spriteId]?.icon ?? SPRITES.crisp_ginger.icon}
                        alt={u.name}
                        style={{ width: 34, height: 34, objectFit: 'contain', borderRadius: 8, border: '2px solid #3A1F16', background: '#F6D8A8' }}
                      />
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, fontWeight: 900 }}>
                          <span>{u.name.replace(' Cookie', '')}</span>
                          <span>{val.toLocaleString()}</span>
                        </div>
                        <div style={{ height: 10, background: '#E2C69E', borderRadius: 99, border: '1.5px solid #3A1F16', overflow: 'hidden', marginTop: 2 }}>
                          <div
                            style={{
                              width: `${pct}%`,
                              height: '100%',
                              background:
                                metricTab === 'damageDealt'
                                  ? 'linear-gradient(90deg, #FF7A1A, #FF0054)'
                                  : metricTab === 'healingDone'
                                    ? 'linear-gradient(90deg, #5CE052, #00C9B1)'
                                    : 'linear-gradient(90deg, #38C6FF, #7B2CBF)',
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
            </div>

            <div style={{ display: 'flex', justifyContent: 'center', gap: 10 }}>
              <button className="crk-btn crk-btn-orange" onClick={() => onExit(result)}>
                Continue
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
