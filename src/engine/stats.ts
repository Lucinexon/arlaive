import { COOKIE_MAP } from '../data/cookies';
import { TOPPING_DEFS, TREASURE_DEFS } from '../data/items';
import { CookieProgress, ToppingType } from '../types/game';

export interface ComputedStats {
  maxHp: number;
  atk: number;
  def: number;
  crit: number; // %
  atkSpd: number;
  cdReduce: number; // %
  dmgResist: number; // %
  power: number;
  activeSetBonuses: string[];
}

export function computeCookieStats(
  cookieId: string,
  progress: CookieProgress,
  teamTreasures: string[] = []
): ComputedStats {
  const def = COOKIE_MAP[cookieId];
  const lvlMult = 1 + (progress.level - 1) * 0.068;
  const starMult = 1 + (progress.stars - 1) * 0.14;
  const mult = lvlMult * starMult;

  let atkPct = 0;
  let cdReduce = 0;
  let dmgResist = 0;
  let critAdd = 0;

  const counts: Record<ToppingType, number> = {
    raspberry: 0,
    choco: 0,
    almond: 0,
    apple: 0,
  };

  for (const t of progress.toppings) {
    if (!t) continue;
    counts[t]++;
    const td = TOPPING_DEFS[t];
    atkPct += td.atkPct ?? 0;
    cdReduce += td.cdReduce ?? 0;
    dmgResist += td.dmgResist ?? 0;
    critAdd += td.critPct ?? 0;
  }

  const activeSetBonuses: string[] = [];
  if (counts.raspberry >= 5) {
    atkPct += 12;
    activeSetBonuses.push('5x Raspberry (+12% ATK)');
  } else if (counts.raspberry >= 3) {
    atkPct += 5;
    activeSetBonuses.push('3x Raspberry (+5% ATK)');
  }
  if (counts.choco >= 5) {
    cdReduce += 10;
    activeSetBonuses.push('5x Choco (-10% CD)');
  } else if (counts.choco >= 3) {
    cdReduce += 4;
    activeSetBonuses.push('3x Choco (-4% CD)');
  }
  if (counts.almond >= 5) {
    dmgResist += 12;
    activeSetBonuses.push('5x Almond (+12% Res)');
  } else if (counts.almond >= 3) {
    dmgResist += 5;
    activeSetBonuses.push('3x Almond (+5% Res)');
  }
  if (counts.apple >= 5) {
    critAdd += 12;
    activeSetBonuses.push('5x Apple (+12% CRIT)');
  } else if (counts.apple >= 3) {
    critAdd += 5;
    activeSetBonuses.push('3x Apple (+5% CRIT)');
  }

  for (const tid of teamTreasures) {
    const tr = TREASURE_DEFS.find((x) => x.id === tid);
    if (!tr) continue;
    if (tr.atkBonus) atkPct += tr.atkBonus;
    if (tr.cdReduce) cdReduce += tr.cdReduce;
  }

  const maxHp = Math.round(def.baseHp * mult);
  const atk = Math.round(def.baseAtk * mult * (1 + atkPct / 100));
  const defense = Math.round(def.baseDef * mult);
  const crit = Math.min(85, Math.round(def.baseCrit + critAdd));
  const cappedCd = Math.min(55, cdReduce);
  const cappedRes = Math.min(55, dmgResist);

  const skillBonus = 1 + (progress.skillLevel - 1) * 0.015;
  const rarityWeight =
    def.rarity === 'Ultimate'
      ? 1.38
      : def.rarity === 'Legendary'
        ? 1.24
        : def.rarity === 'Epic'
          ? 1.12
          : def.rarity === 'Rare'
            ? 1.03
            : 1.0;

  const power = Math.round(
    (maxHp * 0.28 + atk * 3.8 + defense * 1.9 + crit * 65 + cappedRes * 50) * skillBonus * rarityWeight
  );

  return {
    maxHp,
    atk,
    def: defense,
    crit,
    atkSpd: def.baseAtkSpd,
    cdReduce: cappedCd,
    dmgResist: cappedRes,
    power,
    activeSetBonuses,
  };
}

export function computeTeamPower(
  teamIds: string[],
  roster: Record<string, CookieProgress>,
  treasures: string[]
): number {
  let total = 0;
  for (const id of teamIds) {
    const p = roster[id];
    if (!p) continue;
    total += computeCookieStats(id, p, treasures).power;
  }
  return total;
}

export function defaultProgress(owned = false, level = 1): CookieProgress {
  return {
    owned,
    level,
    stars: 1,
    soulstones: 0,
    skillLevel: level,
    toppings: [null, null, null, null, null],
  };
}
