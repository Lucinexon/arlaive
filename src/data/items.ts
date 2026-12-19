import { ArenaOpponent, PveStage, ToppingType, TreasureDef } from '../types/game';

export const TOPPING_DEFS: Record<
  ToppingType,
  { name: string; short: string; color: string; atkPct?: number; cdReduce?: number; dmgResist?: number; critPct?: number; setBonusLabel: string }
> = {
  raspberry: {
    name: 'Searing Raspberry',
    short: '+9% ATK',
    color: '#EF4444',
    atkPct: 9,
    setBonusLabel: '3/5 Set: +5% ATK • 5/5 Set: +12% ATK',
  },
  choco: {
    name: 'Swift Choco',
    short: '-5% CD',
    color: '#8B5CF6',
    cdReduce: 5,
    setBonusLabel: '3/5 Set: -4% CD • 5/5 Set: -10% CD',
  },
  almond: {
    name: 'Solid Almond',
    short: '+7% DMG Res',
    color: '#10B981',
    dmgResist: 7,
    setBonusLabel: '3/5 Set: +5% Res • 5/5 Set: +12% Res',
  },
  apple: {
    name: 'Juicy Apple Jelly',
    short: '+6% CRIT',
    color: '#F59E0B',
    critPct: 6,
    setBonusLabel: '3/5 Set: +5% CRIT • 5/5 Set: +12% CRIT',
  },
};

export const TREASURE_DEFS: TreasureDef[] = [
  {
    id: 'pilgrim_scroll',
    name: "Old Pilgrim's Scroll",
    shortDesc: 'All Allies +25% ATK',
    color: '#D97706',
    icon: '📜',
    atkBonus: 25,
  },
  {
    id: 'jelly_watch',
    name: 'Squishy Jelly Watch',
    shortDesc: 'Skill Cooldowns -20%',
    color: '#6366F1',
    icon: '⏱️',
    cdReduce: 20,
  },
  {
    id: 'sugar_swan',
    name: 'Sugar Swan Feather',
    shortDesc: 'Revives 1 fallen ally (50% HP)',
    color: '#EC4899',
    icon: '🪶',
    reviveHpPct: 50,
  },
  {
    id: 'sacred_branch',
    name: 'Sacred Sugar Branch',
    shortDesc: 'Burst heals team 22% HP every 14s',
    color: '#10B981',
    icon: '🌿',
    burstHealPct: 22,
    cooldown: 14,
  },
];

export const ARENA_TIERS = [
  { name: 'Chocolate III', min: 0, color: '#9B6B47' },
  { name: 'Bronze II', min: 300, color: '#C68B59' },
  { name: 'Silver I', min: 600, color: '#A8B5C2' },
  { name: 'Gold I', min: 950, color: '#F5B82E' },
  { name: 'Crystal III', min: 1300, color: '#4CC9F0' },
  { name: 'Diamond II', min: 1700, color: '#00F5D4' },
  { name: 'Master III', min: 2150, color: '#F72585' },
  { name: 'Grandmaster', min: 2600, color: '#FF0054' },
];

export function getArenaTier(trophies: number) {
  let tier = ARENA_TIERS[0];
  let nextMin = ARENA_TIERS[1].min;
  for (let i = 0; i < ARENA_TIERS.length; i++) {
    if (trophies >= ARENA_TIERS[i].min) {
      tier = ARENA_TIERS[i];
      nextMin = ARENA_TIERS[i + 1]?.min ?? ARENA_TIERS[i].min + 400;
    }
  }
  return { ...tier, nextMin };
}

export const INITIAL_ARENA_OPPONENTS: ArenaOpponent[] = [
  {
    id: 'opp_1',
    playerName: 'BriocheBrawler',
    guildName: 'Crumb Vanguard',
    tier: 'Crystal II',
    trophies: 1420,
    power: 168400,
    teamIds: ['glazed_pretzel', 'crisp_ginger', 'popping_fizz', 'sugardrop_archer', 'matcha_roll'],
    teamLevel: 48,
    teamStars: 2,
    treasures: ['pilgrim_scroll', 'jelly_watch', 'sacred_branch'],
  },
  {
    id: 'opp_2',
    playerName: 'CaramelNocturne',
    guildName: 'Ink & Sugar',
    tier: 'Diamond I',
    trophies: 1860,
    power: 284500,
    teamIds: ['mille_feuille', 'blood_orange', 'black_sesame', 'truffle_velvet', 'chamomile_bell'],
    teamLevel: 62,
    teamStars: 3,
    treasures: ['pilgrim_scroll', 'jelly_watch', 'sugar_swan'],
  },
  {
    id: 'opp_3',
    playerName: 'FrostOracle_99',
    guildName: 'Hollow Theater',
    tier: 'Master III',
    trophies: 2340,
    power: 448200,
    teamIds: ['solar_saffron', 'mille_feuille', 'obsidian_meringue', 'glacier_mint', 'chamomile_bell'],
    teamLevel: 76,
    teamStars: 4,
    treasures: ['pilgrim_scroll', 'jelly_watch', 'sugar_swan'],
  },
];

export const PVE_STAGES: PveStage[] = [
  {
    id: 1,
    name: '1-1 Sugarwood Trail',
    subtitle: 'Cake Hound Pack',
    recommendedPower: 85000,
    rewardCrystals: 3000,
    waves: [
      {
        enemies: [
          { kind: 'cake_hound', name: 'Cake Hound', hp: 5200, atk: 240, def: 90, position: 'Front' },
          { kind: 'cake_hound', name: 'Cake Hound', hp: 5200, atk: 240, def: 90, position: 'Front' },
          { kind: 'cake_hound', name: 'Berry Hound', hp: 4600, atk: 265, def: 80, position: 'Middle' },
        ],
      },
      {
        enemies: [
          { kind: 'cake_hound', name: 'CreamAlpha Hound', hp: 7800, atk: 320, def: 120, position: 'Front' },
          { kind: 'cake_hound', name: 'Cake Hound', hp: 5800, atk: 260, def: 95, position: 'Middle' },
          { kind: 'cake_hound', name: 'Cake Hound', hp: 5800, atk: 260, def: 95, position: 'Rear' },
        ],
      },
    ],
  },
  {
    id: 2,
    name: '1-2 Caramel Ramparts',
    subtitle: 'Ambush Gauntlet',
    recommendedPower: 185000,
    rewardCrystals: 5000,
    waves: [
      {
        enemies: [
          { kind: 'cake_hound', name: 'Cocoa Brute Hound', hp: 9200, atk: 360, def: 135, position: 'Front' },
          { kind: 'cake_hound', name: 'Berry Hound', hp: 7400, atk: 390, def: 105, position: 'Middle' },
          { kind: 'cake_hound', name: 'Berry Hound', hp: 7400, atk: 390, def: 105, position: 'Rear' },
        ],
      },
      {
        enemies: [
          { kind: 'cake_hound', name: 'Fudge Guard Hound', hp: 12500, atk: 420, def: 150, position: 'Front' },
          { kind: 'cake_hound', name: 'Fudge Guard Hound', hp: 12500, atk: 420, def: 150, position: 'Front' },
          { kind: 'cake_hound', name: 'Frost Hound', hp: 9800, atk: 460, def: 125, position: 'Rear' },
        ],
      },
    ],
  },
  {
    id: 3,
    name: '1-3 Licorice Citadel (BOSS)',
    subtitle: 'Licorice Sovereign',
    recommendedPower: 320000,
    rewardCrystals: 12000,
    waves: [
      {
        enemies: [
          { kind: 'cake_hound', name: 'Shadow Hound', hp: 11800, atk: 430, def: 140, position: 'Front' },
          { kind: 'cake_hound', name: 'Shadow Hound', hp: 11800, atk: 430, def: 140, position: 'Front' },
          { kind: 'cake_hound', name: 'Shadow Hound', hp: 9800, atk: 460, def: 120, position: 'Middle' },
        ],
      },
      {
        enemies: [
          { kind: 'cake_hound', name: 'Licorice Hound', hp: 13500, atk: 440, def: 145, position: 'Front' },
          { kind: 'licorice_sovereign', name: 'Licorice Sovereign', hp: 58000, atk: 720, def: 210, position: 'Middle', isBoss: true },
          { kind: 'cake_hound', name: 'Licorice Hound', hp: 12000, atk: 460, def: 130, position: 'Rear' },
        ],
      },
    ],
  },
];
