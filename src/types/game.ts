export type Rarity = 'Common' | 'Rare' | 'Epic' | 'Legendary' | 'Ultimate';

export type CookieClass =
  | 'Charge'
  | 'Defense'
  | 'Magic'
  | 'Ambush'
  | 'Bomber'
  | 'Support'
  | 'Healing'
  | 'Ranged';

export type Position = 'Front' | 'Middle' | 'Rear';

export type ToppingType = 'raspberry' | 'choco' | 'almond' | 'apple';

export type ScreenId = 'kingdom' | 'cookies' | 'gacha' | 'arena' | 'pve' | 'battle';

export type BattleMode = 'arena' | 'pve';

export interface CookieDefinition {
  id: string;
  name: string;
  title: string;
  rarity: Rarity;
  cookieClass: CookieClass;
  position: Position;
  secondaryRole?: string;
  spriteId: string;
  awakenedSpriteId?: string;
  color: string;
  accentColor: string;
  glowColor: string;
  quote: string;
  lobbyQuotes: string[];
  baseHp: number;
  baseAtk: number;
  baseDef: number;
  baseCrit: number; // percentage e.g. 12
  baseAtkSpd: number; // attacks per second
  skillName: string;
  skillShort: string;
  skillDescription: string;
  skillCooldown: number; // seconds
  passiveName?: string;
  passiveDescription?: string;
  phase2SkillName?: string;
  phase2SkillDescription?: string;
}

export interface CookieProgress {
  owned: boolean;
  level: number; // 1..80
  stars: number; // 1..5
  soulstones: number;
  skillLevel: number; // 1..80
  toppings: (ToppingType | null)[]; // 5 slots
}

export interface TreasureDef {
  id: string;
  name: string;
  shortDesc: string;
  color: string;
  icon: string;
  atkBonus?: number; // %
  cdReduce?: number; // %
  reviveHpPct?: number; // %
  burstHealPct?: number; // %
  cooldown?: number; // seconds
}

export interface ArenaOpponent {
  id: string;
  playerName: string;
  guildName: string;
  tier: string;
  trophies: number;
  power: number;
  teamIds: string[];
  teamLevel: number;
  teamStars: number;
  treasures: string[];
}

export interface PveStage {
  id: number;
  name: string;
  subtitle: string;
  recommendedPower: number;
  waves: {
    enemies: {
      kind: 'cake_hound' | 'licorice_sovereign';
      name: string;
      hp: number;
      atk: number;
      def: number;
      position: Position;
      isBoss?: boolean;
    }[];
  }[];
  rewardCrystals: number;
}

export interface CombatUnitStats {
  id: string;
  name: string;
  spriteId: string;
  rarity: Rarity | 'Enemy' | 'Boss' | 'Summon';
  team: 'ally' | 'enemy';
  damageDealt: number;
  healingDone: number;
  damageTaken: number;
  skillsCast: number;
  alive: boolean;
  maxHp: number;
  hp: number;
}

export interface BattleResult {
  mode: BattleMode;
  victory: boolean;
  duration: number;
  opponentName: string;
  trophyDelta: number;
  medalsEarned: number;
  stageId?: number;
  units: CombatUnitStats[];
}

export interface GachaPullItem {
  cookieId: string;
  isNew: boolean;
  soulstonesAdded: number;
  rarity: Rarity;
  wasFakeOut: boolean;
  fakeFromRarity?: Rarity;
  promotedToStar?: number;
}
