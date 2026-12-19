import React, { useEffect, useState } from 'react';
import { COOKIE_MAP, RARITY_COLORS } from '../data/cookies';
import assetManifest from '../data/assetManifest.json';
import { CookieProgress } from '../types/game';
import { soundEngine } from '../audio/soundEngine';

const SPRITES = assetManifest.sprites as Record<string, { sprite: string; renderHeight: number }>;

interface Props {
  roster: Record<string, CookieProgress>;
  teamIds: string[];
  onNavigate: (screen: 'cookies' | 'gacha' | 'arena' | 'pve') => void;
}

interface Walker {
  id: string;
  x: number; // %
  y: number; // %
  facing: 1 | -1;
  hopping: boolean;
  quote: string | null;
}

export const KingdomLobby: React.FC<Props> = ({ roster, teamIds }) => {
  const ownedIds = Object.entries(roster)
    .filter(([, p]) => p.owned)
    .map(([id]) => id);
  const displayIds = (ownedIds.length >= 5 ? ownedIds : teamIds).slice(0, 7);

  const [walkers, setWalkers] = useState<Walker[]>(() =>
    displayIds.map((id, i) => ({
      id,
      x: 16 + ((i * 13) % 68),
      y: 62 + (i % 3) * 8,
      facing: i % 2 === 0 ? 1 : -1,
      hopping: false,
      quote: null,
    }))
  );

  // Keep walkers updated if user pulls new cookies
  useEffect(() => {
    setWalkers((prev) => {
      const existing = new Set(prev.map((w) => w.id));
      const next = [...prev];
      displayIds.forEach((id, i) => {
        if (!existing.has(id)) {
          next.push({
            id,
            x: 18 + ((i * 14) % 66),
            y: 63 + (i % 3) * 7,
            facing: 1,
            hopping: false,
            quote: null,
          });
        }
      });
      return next.slice(0, 8);
    });
  }, [displayIds.join(',')]);

  // Gentle idle wandering loop
  useEffect(() => {
    const timer = window.setInterval(() => {
      setWalkers((prev) =>
        prev.map((w) => {
          if (w.hopping || Math.random() < 0.45) return w;
          const dx = (Math.random() - 0.5) * 10;
          const nx = Math.max(12, Math.min(88, w.x + dx));
          return {
            ...w,
            x: nx,
            facing: dx >= 0 ? 1 : -1,
          };
        })
      );
    }, 2400);
    return () => window.clearInterval(timer);
  }, []);

  const handleTapCookie = (id: string) => {
    soundEngine.cookieHop();
    const def = COOKIE_MAP[id];
    const quote = def?.lobbyQuotes[Math.floor(Math.random() * def.lobbyQuotes.length)] ?? 'Hello!';
    setWalkers((prev) =>
      prev.map((w) => (w.id === id ? { ...w, hopping: true, quote } : w))
    );
    window.setTimeout(() => {
      setWalkers((prev) =>
        prev.map((w) => (w.id === id ? { ...w, hopping: false } : w))
      );
    }, 550);
    window.setTimeout(() => {
      setWalkers((prev) =>
        prev.map((w) => (w.id === id ? { ...w, quote: null } : w))
      );
    }, 2600);
  };

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        backgroundImage: `url(${assetManifest.backgrounds.kingdom_bg})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        overflow: 'hidden',
      }}
    >
      {/* Subtle sunlit warmth vignette */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: 'radial-gradient(circle at 50% 25%, rgba(255,244,214,0.14), rgba(58,31,22,0.22) 100%)',
          pointerEvents: 'none',
        }}
      />

      {/* Wandering Cookies on the sunlit plaza */}
      {walkers.map((w) => {
        const def = COOKIE_MAP[w.id];
        if (!def) return null;
        const spr = SPRITES[def.spriteId];
        const isUlt = def.rarity === 'Ultimate';
        const isLeg = def.rarity === 'Legendary';
        return (
          <button
            key={w.id}
            onClick={() => handleTapCookie(w.id)}
            aria-label={def.name}
            style={{
              position: 'absolute',
              left: `${w.x}%`,
              top: `${w.y}%`,
              transform: 'translate(-50%, -88%)',
              transition: 'left 2.2s ease-in-out',
              background: 'none',
              border: 'none',
              padding: 0,
              cursor: 'pointer',
              zIndex: Math.round(w.y),
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
            }}
          >
            {w.quote && (
              <div
                style={{
                  position: 'absolute',
                  bottom: '104%',
                  whiteSpace: 'nowrap',
                  background: '#FFF8EB',
                  color: '#3A1F16',
                  border: '2.5px solid #3A1F16',
                  borderRadius: 14,
                  padding: '5px 11px',
                  fontSize: 12,
                  fontWeight: 800,
                  boxShadow: '0 3px 0 #3A1F16',
                  animation: 'popIn 0.22s ease-out',
                  zIndex: 50,
                }}
              >
                {w.quote}
              </div>
            )}

            <img
              src={spr.sprite}
              alt={def.name}
              style={{
                height: isUlt ? 'clamp(96px, 16vw, 148px)' : isLeg ? 'clamp(88px, 14vw, 134px)' : 'clamp(76px, 12vw, 114px)',
                width: 'auto',
                objectFit: 'contain',
                transform: `scaleX(${w.facing})`,
                animation: w.hopping ? 'cookieHop 0.52s ease-out' : 'cookieBounce 2.6s ease-in-out infinite',
                filter: isUlt
                  ? 'drop-shadow(0 0 12px rgba(255,0,84,0.65)) drop-shadow(0 6px 4px rgba(58,31,22,0.4))'
                  : 'drop-shadow(0 6px 4px rgba(58,31,22,0.4))',
              }}
            />

            {/* Nameplate */}
            <div
              style={{
                marginTop: -6,
                background: 'rgba(58,31,22,0.82)',
                color: RARITY_COLORS[def.rarity].primary,
                border: `1.5px solid ${RARITY_COLORS[def.rarity].primary}`,
                borderRadius: 999,
                padding: '1px 8px',
                fontSize: 10,
                fontWeight: 800,
                whiteSpace: 'nowrap',
              }}
            >
              {def.name.replace(' Cookie', '')}
            </div>
          </button>
        );
      })}

      {/* Floating welcome badge */}
      <div
        className="crk-wood"
        style={{
          position: 'absolute',
          top: 'calc(66px + env(safe-area-inset-top))',
          left: 16,
          padding: '8px 14px',
          maxWidth: 260,
          pointerEvents: 'none',
        }}
      >
        <div className="crk-title-stroke" style={{ fontSize: 'clamp(16px, 2.4vw, 22px)' }}>
          Crumbspire Kingdom
        </div>
        <div style={{ fontSize: 11, color: '#F6D8A8', fontWeight: 700 }}>
          Tap any Cookie on the plaza to chat!
        </div>
      </div>
    </div>
  );
};
