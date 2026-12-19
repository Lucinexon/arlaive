import { COOKIE_MAP } from '../data/cookies';
import { PVE_STAGES } from '../data/items';
import {
  ArenaOpponent,
  BattleMode,
  BattleResult,
  CombatUnitStats,
  CookieProgress,
  Position,
  Rarity,
} from '../types/game';
import { computeCookieStats, defaultProgress } from './stats';
import { soundEngine } from '../audio/soundEngine';

export interface StatusEffect {
  type:
    | 'def_up'
    | 'slow'
    | 'taunt'
    | 'hot'
    | 'atk_down'
    | 'dot'
    | 'bleed'
    | 'damage_focus'
    | 'ink_mark'
    | 'debuff_immune'
    | 'cd_speed'
    | 'drowsy'
    | 'parry'
    | 'anti_heal'
    | 'time_bomb'
    | 'freeze'
    | 'frostbite'
    | 'silence'
    | 'invuln'
    | 'burn';
  duration: number;
  value: number; // magnitude or stacks
  sourceId?: string;
}

export interface CombatUnit {
  uid: string;
  cookieId?: string;
  name: string;
  spriteId: string;
  awakenedSpriteId?: string;
  rarity: Rarity | 'Enemy' | 'Boss' | 'Summon';
  team: 'ally' | 'enemy';
  position: Position;
  isBoss?: boolean;
  isSummon?: boolean;
  summonLife?: number;

  // Logical battlefield coordinates (virtual 1280 x 720 space)
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  facing: 1 | -1;

  maxHp: number;
  hp: number;
  shield: number;
  atk: number;
  def: number;
  crit: number;
  atkSpd: number;
  cdReduce: number;
  dmgResist: number;
  skillLevel: number;

  atkTimer: number;
  skillCooldownMax: number;
  skillCooldown: number;
  alive: boolean;

  // Animation state
  animState: 'idle' | 'run' | 'attack' | 'skill' | 'hurt' | 'dead' | 'airborne';
  animTimer: number;
  squashX: number;
  squashY: number;
  flashTimer: number;
  untargetableTimer: number;

  // Special passives & mechanics
  caramelStacks: number; // Mille-Feuille
  glacialWardTimer: number; // Glacier Mint
  rebirthUsed: boolean; // Solar Saffron
  mirageUsed: boolean; // Obsidian Meringue
  awakened: boolean; // Obsidian Meringue Abyssal Form
  fateThreads: number; // Obsidian Meringue (0..10)
  obsidianCastCount: number;

  statuses: StatusEffect[];

  // Analytics
  damageDealt: number;
  healingDone: number;
  damageTaken: number;
  skillsCast: number;
}

export interface FloatingText {
  id: number;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  size: number;
  life: number;
  maxLife: number;
  isCrit?: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  shape: 'circle' | 'shard' | 'star' | 'slash';
  angle?: number;
}

export interface Projectile {
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  speed: number;
  color: string;
  radius: number;
  life: number;
  maxLife: number;
  isBeam?: boolean;
}

export interface CutInEvent {
  cookieId: string;
  name: string;
  skillName: string;
  spriteId: string;
  rarity: Rarity;
  color: string;
  accentColor: string;
  timer: number;
  maxTimer: number;
  isUltimatePhase2?: boolean;
}

export interface DomainEffect {
  kind: 'scorched_sugar' | 'fractured_theater' | 'blizzard';
  team: 'ally' | 'enemy';
  timer: number;
  maxTimer: number;
}

export interface BattleConfig {
  mode: BattleMode;
  allyTeamIds: string[];
  allyRoster: Record<string, CookieProgress>;
  allyTreasures: string[];
  opponent?: ArenaOpponent;
  pveStageId?: number;
  headless?: boolean;
}

export class BattleEngine {
  public mode: BattleMode;
  public units: CombatUnit[] = [];
  public floatingTexts: FloatingText[] = [];
  public particles: Particle[] = [];
  public projectiles: Projectile[] = [];
  public domains: DomainEffect[] = [];
  public cutIn: CutInEvent | null = null;

  public time = 0;
  public maxTime = 120;
  public hitStop = 0;
  public shakeTrauma = 0;
  public skyDim = 0; // 0..1
  public skyTint = '#000000';
  public feverActive = false;
  public waveIndex = 0;
  public totalWaves = 1;
  public waveBannerTimer = 0;
  public finished = false;
  public result: BattleResult | null = null;

  public allyTreasures: string[];
  public swanUsed = false;
  public branchTimer = 14;
  private opponent?: ArenaOpponent;
  private pveStageId?: number;
  private headless: boolean;
  private textSeq = 1;
  private queuedSkills: string[] = [];

  constructor(config: BattleConfig) {
    this.mode = config.mode;
    this.allyTreasures = config.allyTreasures;
    this.opponent = config.opponent;
    this.pveStageId = config.pveStageId;
    this.headless = Boolean(config.headless);

    this.spawnTeam(config.allyTeamIds, config.allyRoster, 'ally', config.allyTreasures);

    if (config.mode === 'arena' && config.opponent) {
      const oppRoster: Record<string, CookieProgress> = {};
      for (const id of config.opponent.teamIds) {
        oppRoster[id] = {
          owned: true,
          level: config.opponent.teamLevel,
          stars: config.opponent.teamStars,
          soulstones: 0,
          skillLevel: config.opponent.teamLevel,
          toppings: ['raspberry', 'almond', 'choco', null, null],
        };
      }
      this.spawnTeam(config.opponent.teamIds, oppRoster, 'enemy', config.opponent.treasures);
    } else if (config.mode === 'pve') {
      const stage = PVE_STAGES.find((s) => s.id === (config.pveStageId ?? 1)) ?? PVE_STAGES[0];
      this.totalWaves = stage.waves.length;
      this.waveIndex = 0;
      this.spawnPveWave(stage.id, 0);
    }
  }

  private getSlotCoords(team: 'ally' | 'enemy', position: Position, indexInPos: number): { x: number; y: number } {
    const laneOffsetY = (indexInPos - 0.5) * 68;
    const baseLaneY = 505 + laneOffsetY;
    if (team === 'ally') {
      const baseX = position === 'Front' ? 405 : position === 'Middle' ? 285 : 165;
      return { x: baseX + (indexInPos % 2 === 0 ? 12 : -18), y: Math.max(430, Math.min(590, baseLaneY)) };
    } else {
      const baseX = position === 'Front' ? 875 : position === 'Middle' ? 995 : 1115;
      return { x: baseX + (indexInPos % 2 === 0 ? -12 : 18), y: Math.max(430, Math.min(590, baseLaneY)) };
    }
  }

  private spawnTeam(
    ids: string[],
    roster: Record<string, CookieProgress>,
    team: 'ally' | 'enemy',
    treasures: string[]
  ) {
    const posCounts: Record<Position, number> = { Front: 0, Middle: 0, Rear: 0 };
    ids.forEach((cid, idx) => {
      const def = COOKIE_MAP[cid];
      if (!def) return;
      const prog = roster[cid] ?? defaultProgress(true, 1);
      const st = computeCookieStats(cid, prog, treasures);
      const slot = this.getSlotCoords(team, def.position, posCounts[def.position]++);
      const startCd = Math.max(1.5, def.skillCooldown * 0.25 * (1 - st.cdReduce / 100));

      const unit: CombatUnit = {
        uid: `${team}_${cid}_${idx}`,
        cookieId: cid,
        name: def.name,
        spriteId: def.spriteId,
        awakenedSpriteId: def.awakenedSpriteId,
        rarity: def.rarity,
        team,
        position: def.position,
        x: slot.x,
        y: slot.y,
        baseX: slot.x,
        baseY: slot.y,
        facing: team === 'ally' ? 1 : -1,
        maxHp: st.maxHp,
        hp: st.maxHp,
        shield: def.id === 'glacier_mint' ? Math.round(st.maxHp * 0.18) : 0,
        atk: st.atk,
        def: st.def,
        crit: st.crit,
        atkSpd: st.atkSpd,
        cdReduce: st.cdReduce,
        dmgResist: st.dmgResist,
        skillLevel: prog.skillLevel,
        atkTimer: 0.4 + Math.random() * 0.4,
        skillCooldownMax: def.skillCooldown * (1 - st.cdReduce / 100),
        skillCooldown: startCd,
        alive: true,
        animState: 'idle',
        animTimer: 0,
        squashX: 1,
        squashY: 1,
        flashTimer: 0,
        untargetableTimer: 0,
        caramelStacks: 0,
        glacialWardTimer: def.id === 'glacier_mint' ? 10 : 0,
        rebirthUsed: false,
        mirageUsed: false,
        awakened: false,
        fateThreads: 0,
        obsidianCastCount: 0,
        statuses: [],
        damageDealt: 0,
        healingDone: 0,
        damageTaken: 0,
        skillsCast: 0,
      };
      this.units.push(unit);
    });
  }

  private spawnPveWave(stageId: number, waveIdx: number) {
    const stage = PVE_STAGES.find((s) => s.id === stageId) ?? PVE_STAGES[0];
    const wave = stage.waves[waveIdx];
    if (!wave) return;
    const posCounts: Record<Position, number> = { Front: 0, Middle: 0, Rear: 0 };
    wave.enemies.forEach((e, idx) => {
      const slot = this.getSlotCoords('enemy', e.position, posCounts[e.position]++);
      this.units.push({
        uid: `enemy_${waveIdx}_${idx}`,
        name: e.name,
        spriteId: e.kind,
        rarity: e.isBoss ? 'Boss' : 'Enemy',
        team: 'enemy',
        position: e.position,
        isBoss: e.isBoss,
        x: slot.x + 120,
        y: slot.y,
        baseX: slot.x,
        baseY: slot.y,
        facing: -1,
        maxHp: e.hp,
        hp: e.hp,
        shield: 0,
        atk: e.atk,
        def: e.def,
        crit: e.isBoss ? 18 : 8,
        atkSpd: e.isBoss ? 0.85 : 0.9,
        cdReduce: 0,
        dmgResist: e.isBoss ? 15 : 0,
        skillLevel: 1,
        atkTimer: 0.7 + idx * 0.2,
        skillCooldownMax: e.isBoss ? 9 : 14,
        skillCooldown: e.isBoss ? 5 : 10,
        alive: true,
        animState: 'run',
        animTimer: 0,
        squashX: 1,
        squashY: 1,
        flashTimer: 0,
        untargetableTimer: 0,
        caramelStacks: 0,
        glacialWardTimer: 0,
        rebirthUsed: false,
        mirageUsed: false,
        awakened: false,
        fateThreads: 0,
        obsidianCastCount: 0,
        statuses: [],
        damageDealt: 0,
        healingDone: 0,
        damageTaken: 0,
        skillsCast: 0,
      });
    });
    this.waveBannerTimer = 1.6;
  }

  public queueManualSkill(cookieId: string) {
    if (!this.queuedSkills.includes(cookieId)) {
      this.queuedSkills.push(cookieId);
    }
  }

  public getLiving(team: 'ally' | 'enemy'): CombatUnit[] {
    return this.units.filter((u) => u.team === team && u.alive);
  }

  public addText(x: number, y: number, text: string, color: string, size = 22, isCrit = false) {
    if (this.headless) return;
    this.floatingTexts.push({
      id: this.textSeq++,
      x: x + (Math.random() - 0.5) * 28,
      y,
      vy: isCrit ? -92 : -68,
      text,
      color,
      size,
      life: 0.95,
      maxLife: 0.95,
      isCrit,
    });
  }

  public spawnParticles(
    x: number,
    y: number,
    color: string,
    count = 10,
    shape: Particle['shape'] = 'circle',
    speed = 190
  ) {
    if (this.headless) return;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.75);
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 45,
        size: 4 + Math.random() * 7,
        color,
        life: 0.35 + Math.random() * 0.38,
        maxLife: 0.73,
        shape,
        angle: ang,
      });
    }
  }

  public addStatus(target: CombatUnit, status: StatusEffect) {
    const isDebuff = ['slow', 'atk_down', 'dot', 'bleed', 'drowsy', 'anti_heal', 'time_bomb', 'freeze', 'frostbite', 'silence', 'burn'].includes(status.type);
    if (isDebuff && target.statuses.some((s) => s.type === 'debuff_immune')) {
      this.addText(target.x, target.y - 125, 'IMMUNE', '#FFE066', 16);
      return;
    }
    const existing = target.statuses.find((s) => s.type === status.type);
    if (existing) {
      if (status.type === 'frostbite') {
        existing.value = Math.min(5, existing.value + status.value);
        existing.duration = Math.max(existing.duration, status.duration);
        if (existing.value >= 5) {
          existing.value = 0;
          const shatterDmg = Math.round(target.maxHp * 0.14);
          this.applyDamage(null, target, shatterDmg, true, '#00F5D4', true);
          this.addText(target.x, target.y - 150, 'SHATTER!', '#00F5D4', 28, true);
          this.spawnParticles(target.x, target.y - 70, '#9BF6FF', 22, 'shard', 290);
          this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.55);
        }
      } else {
        existing.duration = Math.max(existing.duration, status.duration);
        existing.value = Math.max(existing.value, status.value);
      }
    } else {
      target.statuses.push({ ...status });
    }
  }

  public applyHeal(healer: CombatUnit | null, target: CombatUnit, amount: number) {
    if (!target.alive) return;
    let mult = 1;
    if (target.statuses.some((s) => s.type === 'anti_heal')) mult *= 0.55;
    if (this.feverActive) mult *= 0.6;
    const finalHeal = Math.max(1, Math.round(amount * mult));
    const before = target.hp;
    target.hp = Math.min(target.maxHp, target.hp + finalHeal);
    const actual = target.hp - before;
    if (healer && actual > 0) healer.healingDone += actual;
    if (actual > 0) {
      this.addText(target.x, target.y - 115, `+${finalHeal.toLocaleString()}`, '#5CE052', 20);
      this.spawnParticles(target.x, target.y - 60, '#5CE052', 6, 'star', 90);
      if (!this.headless) soundEngine.heal();
    }
  }

  public applyDamage(
    attacker: CombatUnit | null,
    target: CombatUnit,
    rawDmg: number,
    isSkill = false,
    color = '#FFFFFF',
    ignoreResistPct = false,
    extraIgnoreResist = 0
  ): number {
    if (!target.alive) return 0;
    if (target.untargetableTimer > 0 && isSkill === false) return 0;
    if (target.statuses.some((s) => s.type === 'invuln')) {
      this.addText(target.x, target.y - 120, 'INVULN', '#FFE45E', 16);
      return 0;
    }

    // Damage Focus redirection (Mille-Feuille Knight)
    const redirector = this.units.find(
      (u) =>
        u.alive &&
        u.team === target.team &&
        u.uid !== target.uid &&
        u.statuses.some((s) => s.type === 'damage_focus')
    );
    if (redirector && rawDmg > 10) {
      const redirected = Math.round(rawDmg * 0.25);
      rawDmg -= redirected;
      redirector.hp = Math.max(1, redirector.hp - Math.round(redirected * 0.6));
      redirector.damageTaken += redirected;
    }

    let dmg = rawDmg;
    if (!ignoreResistPct) {
      const defFactor = 100 / (100 + Math.max(0, target.def * (target.statuses.some((s) => s.type === 'def_up') ? 1.2 : 1)) * 0.22);
      const effRes = Math.max(0, target.dmgResist - extraIgnoreResist);
      dmg = rawDmg * defFactor * (1 - effRes / 100);
    }

    // Balanced CRK combat pacing: keep matches exciting (18-40s) so cut-ins & domains shine
    if (this.mode === 'arena') dmg *= 0.36;
    if (this.feverActive && attacker) dmg *= 1.55;

    // Fractured Theater Domain boosts ally skill dmg
    if (isSkill && attacker && this.domains.some((d) => d.kind === 'fractured_theater' && d.team === attacker.team)) {
      dmg *= 1.25;
    }

    // Crit roll
    let isCrit = false;
    if (attacker) {
      let critChance = attacker.crit;
      if (attacker.statuses.some((s) => s.type === 'parry')) critChance += 40;
      if (Math.random() * 100 < critChance) {
        isCrit = true;
        const critMult = this.domains.some((d) => d.kind === 'scorched_sugar' && d.team === attacker.team) ? 1.95 : 1.6;
        dmg *= critMult;
      }
    }

    const finalDmg = Math.max(1, Math.round(dmg));

    // Shield absorb
    let remaining = finalDmg;
    if (target.shield > 0) {
      const absorbed = Math.min(target.shield, remaining);
      target.shield -= absorbed;
      remaining -= absorbed;
    }

    target.hp -= remaining;
    target.damageTaken += finalDmg;
    if (attacker) {
      attacker.damageDealt += finalDmg;
      if (attacker.statuses.some((s) => s.type === 'parry')) {
        this.applyHeal(attacker, attacker, Math.round(finalDmg * 0.35));
      }
    }

    // Mille-Feuille Caramel Armor stacks
    if (target.cookieId === 'mille_feuille' && target.statuses.some((s) => s.type === 'damage_focus')) {
      target.caramelStacks++;
      if (target.caramelStacks >= 8) {
        target.caramelStacks = 0;
        const foes = this.getLiving(target.team === 'ally' ? 'enemy' : 'ally');
        for (const f of foes) {
          this.applyDamage(target, f, Math.round(target.atk * 2.4), true, '#F59E0B');
        }
        this.addText(target.x, target.y - 150, 'BASTION BLAST!', '#FFE066', 24, true);
      }
    }

    // Black Sesame Ink Mark detonation on skill hit
    if (isSkill && attacker && target.statuses.some((s) => s.type === 'ink_mark') && attacker.cookieId !== 'black_sesame') {
      const inkDmg = Math.round(attacker.atk * 0.45);
      target.hp -= inkDmg;
      attacker.damageDealt += inkDmg;
      this.spawnParticles(target.x, target.y - 60, '#9C7CF2', 6, 'slash', 150);
    }

    target.flashTimer = 0.12;
    target.squashX = 0.86;
    target.squashY = 1.14;
    if (target.animState === 'idle') {
      target.animState = 'hurt';
      target.animTimer = 0.16;
    }

    this.addText(
      target.x,
      target.y - (isCrit ? 128 : 108),
      isCrit ? `${finalDmg.toLocaleString()}!` : finalDmg.toLocaleString(),
      isCrit ? '#FFE45E' : color,
      isCrit ? 28 : isSkill ? 23 : 19,
      isCrit
    );

    if (!this.headless && (isCrit || isSkill)) {
      soundEngine.hit(isCrit);
      if (isCrit) this.hitStop = Math.max(this.hitStop, 0.025);
    }

    // Handle lethal damage passives!
    if (target.hp <= 0) {
      // 1) Solar Saffron Rebirth Ember
      if (target.cookieId === 'solar_saffron' && !target.rebirthUsed) {
        target.rebirthUsed = true;
        target.hp = Math.round(target.maxHp * 0.35);
        target.skillCooldown = 0;
        this.addStatus(target, { type: 'invuln', duration: 1.5, value: 1 });
        this.addText(target.x, target.y - 160, 'REBIRTH EMBER!', '#FFD166', 28, true);
        this.spawnParticles(target.x, target.y - 70, '#FF922B', 28, 'star', 320);
        this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.65);
        return finalDmg;
      }

      // 2) Obsidian Meringue Mirage Husk + Awakened Abyssal Form!
      if (target.cookieId === 'obsidian_meringue' && !target.mirageUsed) {
        target.mirageUsed = true;
        target.awakened = true;
        if (target.awakenedSpriteId) target.spriteId = target.awakenedSpriteId;
        target.hp = Math.round(target.maxHp * 0.48);
        target.shield = Math.round(target.maxHp * 0.25);
        this.addStatus(target, { type: 'invuln', duration: 2.5, value: 1 });
        if (attacker) {
          const stolen = Math.round(attacker.atk * 0.2);
          attacker.atk = Math.max(50, attacker.atk - stolen);
          target.atk += stolen;
        }
        target.skillCooldown = 0;
        this.addText(target.x, target.y - 170, 'MIRAGE HUSK! AWAKENED!', '#FF0054', 28, true);
        this.spawnParticles(target.x, target.y - 80, '#FF0054', 36, 'shard', 360);
        this.shakeTrauma = 0.85;
        this.hitStop = 0.07;
        return finalDmg;
      }

      // 3) Sugar Swan Feather Treasure revive
      if (target.team === 'ally' && this.allyTreasures.includes('sugar_swan') && !this.swanUsed) {
        this.swanUsed = true;
        target.hp = Math.round(target.maxHp * 0.5);
        this.addStatus(target, { type: 'invuln', duration: 1.2, value: 1 });
        this.addText(target.x, target.y - 150, 'SWAN REVIVE!', '#EC4899', 24, true);
        this.spawnParticles(target.x, target.y - 65, '#FF99C8', 20, 'star', 240);
        return finalDmg;
      }

      target.hp = 0;
      target.alive = false;
      target.animState = 'dead';
      this.spawnParticles(target.x, target.y - 50, '#F6D8A8', 16, 'circle', 180);
    }

    return finalDmg;
  }

  public executeSkill(caster: CombatUnit) {
    if (!caster.alive) return;
    const foes = this.getLiving(caster.team === 'ally' ? 'enemy' : 'ally');
    const allies = this.getLiving(caster.team);
    if (foes.length === 0) return;

    // Truffle Velvet Time-Bomb premature detonation check!
    const bomb = caster.statuses.find((s) => s.type === 'time_bomb');
    if (bomb) {
      caster.statuses = caster.statuses.filter((s) => s.type !== 'time_bomb');
      this.applyDamage(null, caster, Math.round(bomb.value * 1.45), true, '#FF4DA6', false);
      this.addStatus(caster, { type: 'freeze', duration: 1.1, value: 1 });
      this.addText(caster.x, caster.y - 150, 'BOMB PUNISH!', '#FF4DA6', 24, true);
      this.spawnParticles(caster.x, caster.y - 65, '#F72585', 22, 'circle', 280);
    }

    caster.skillsCast++;
    caster.skillCooldown = caster.skillCooldownMax;
    caster.animState = 'skill';
    caster.animTimer = 0.55;
    caster.squashX = 1.18;
    caster.squashY = 0.85;

    // Increment Fate Threads on ALL Obsidian Meringue units on the field!
    for (const u of this.units) {
      if (u.alive && u.cookieId === 'obsidian_meringue') {
        u.fateThreads = Math.min(10, u.fateThreads + 1);
      }
    }

    if (!this.headless) {
      soundEngine.skillCast(caster.rarity);
    }

    // PvE Enemy / Boss Skills
    if (!caster.cookieId) {
      if (caster.isBoss) {
        this.addText(caster.x, caster.y - 170, 'LICORICE WAVE!', '#A855F7', 26, true);
        for (const f of foes) {
          this.applyDamage(caster, f, Math.round(caster.atk * 1.55), true, '#C084FC');
          this.addStatus(f, { type: 'dot', duration: 4, value: Math.round(caster.atk * 0.2) });
        }
        this.spawnParticles(foes[0].x, foes[0].y - 60, '#7B2CBF', 24, 'shard', 260);
        this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.5);
      } else {
        this.applyDamage(caster, foes[0], Math.round(caster.atk * 1.3), true, '#FCA5A5');
      }
      return;
    }

    const def = COOKIE_MAP[caster.cookieId];
    const lvlScale = 1 + (caster.skillLevel - 1) * 0.012;

    // Trigger Cut-In Banner for Epic/Legendary/Ultimate allies
    if (
      !this.headless &&
      caster.team === 'ally' &&
      (caster.rarity === 'Legendary' || caster.rarity === 'Ultimate' || caster.rarity === 'Epic')
    ) {
      const isPhase2 =
        caster.cookieId === 'obsidian_meringue' &&
        (caster.obsidianCastCount % 2 === 1 || caster.fateThreads >= 10);
      this.cutIn = {
        cookieId: caster.cookieId,
        name: caster.name,
        skillName: isPhase2 ? def.phase2SkillName ?? def.skillName : def.skillName,
        spriteId: caster.spriteId,
        rarity: caster.rarity,
        color: def.color,
        accentColor: def.accentColor,
        timer: isPhase2 ? 1.85 : caster.rarity === 'Legendary' ? 1.15 : 0.78,
        maxTimer: isPhase2 ? 1.85 : caster.rarity === 'Legendary' ? 1.15 : 0.78,
        isUltimatePhase2: isPhase2,
      };
    }

    switch (caster.cookieId) {
      case 'crisp_ginger': {
        caster.x += caster.facing * 60;
        for (const f of foes.slice(0, 3)) {
          this.applyDamage(caster, f, Math.round(caster.atk * 2.1 * lvlScale), true, '#FFE066');
          f.x += caster.facing * 26;
        }
        this.addStatus(caster, { type: 'def_up', duration: 5, value: 20 });
        this.spawnParticles(caster.x + caster.facing * 70, caster.y - 60, '#FFE066', 14, 'slash');
        break;
      }
      case 'sugardrop_archer': {
        const targets = foes.slice(0, 3);
        targets.forEach((t, i) => {
          this.projectiles.push({
            x: caster.x,
            y: caster.y - 75,
            targetX: t.x,
            targetY: t.y - 60,
            speed: 900,
            color: '#4CC9F0',
            radius: 7,
            life: 0.25 + i * 0.04,
            maxLife: 0.3,
          });
          this.applyDamage(caster, t, Math.round(caster.atk * 0.95 * lvlScale), true, '#4CC9F0');
          this.addStatus(t, { type: 'slow', duration: 4, value: 20 });
        });
        break;
      }
      case 'glazed_pretzel': {
        caster.shield += Math.round(caster.maxHp * 0.15);
        this.addStatus(caster, { type: 'taunt', duration: 3, value: 1 });
        this.addText(caster.x, caster.y - 135, 'TAUNT + SHIELD', '#FFE066', 18);
        this.spawnParticles(caster.x, caster.y - 50, '#F6D8A8', 16, 'circle', 160);
        break;
      }
      case 'matcha_roll': {
        for (const a of allies) {
          this.applyHeal(caster, a, Math.round(caster.atk * 1.45 * lvlScale));
          this.addStatus(a, { type: 'hot', duration: 4, value: Math.round(caster.atk * 0.35) });
          // Cleanse 1 debuff
          const di = a.statuses.findIndex((s) =>
            ['slow', 'atk_down', 'dot', 'bleed', 'anti_heal', 'burn', 'silence'].includes(s.type)
          );
          if (di >= 0) a.statuses.splice(di, 1);
        }
        break;
      }
      case 'popping_fizz': {
        for (const f of foes) {
          this.applyDamage(caster, f, Math.round(caster.atk * 1.85 * lvlScale), true, '#38C6FF');
          this.addStatus(f, { type: 'atk_down', duration: 5, value: 15 });
          this.addStatus(f, { type: 'dot', duration: 5, value: Math.round(caster.atk * 0.25) });
        }
        this.spawnParticles(foes[0].x, foes[0].y - 50, '#4CC9F0', 22, 'circle', 240);
        break;
      }
      case 'cinnamon_dagger': {
        const lowest = [...foes].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
        caster.untargetableTimer = 0.8;
        caster.x = lowest.x - caster.facing * 50;
        this.applyDamage(caster, lowest, Math.round(caster.atk * 2.6 * lvlScale), true, '#F4A236');
        this.addStatus(lowest, { type: 'bleed', duration: 4, value: Math.round(caster.atk * 0.32) });
        this.spawnParticles(lowest.x, lowest.y - 60, '#F4A236', 18, 'slash', 220);
        break;
      }
      case 'mille_feuille': {
        this.addStatus(caster, { type: 'damage_focus', duration: 6, value: 25 });
        caster.shield += Math.round(caster.maxHp * 0.2);
        caster.caramelStacks = 0;
        this.addText(caster.x, caster.y - 140, 'DAMAGE FOCUS!', '#FFD166', 20, true);
        break;
      }
      case 'black_sesame': {
        caster.untargetableTimer = 0.9;
        for (const f of foes) {
          for (let s = 0; s < 3; s++) {
            this.applyDamage(caster, f, Math.round(caster.atk * 0.95 * lvlScale), true, '#C084FC');
          }
          this.addStatus(f, { type: 'ink_mark', duration: 7, value: 1 });
          this.spawnParticles(f.x, f.y - 65, '#9C7CF2', 12, 'slash', 250);
        }
        this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.45);
        break;
      }
      case 'salted_caramel': {
        // Spawn persistent Sugar Turret summon (8s, inherits 60% ATK)
        const existingTurret = this.units.find((u) => u.team === caster.team && u.isSummon && u.alive);
        if (!existingTurret) {
          this.units.push({
            uid: `turret_${caster.team}_${Date.now()}`,
            name: 'Sugar Turret',
            spriteId: 'sugar_turret',
            rarity: 'Summon',
            team: caster.team,
            position: 'Front',
            isSummon: true,
            summonLife: 8,
            x: caster.x + caster.facing * 95,
            y: caster.y + 18,
            baseX: caster.x + caster.facing * 95,
            baseY: caster.y + 18,
            facing: caster.facing,
            maxHp: Math.round(caster.maxHp * 0.55),
            hp: Math.round(caster.maxHp * 0.55),
            shield: 0,
            atk: Math.round(caster.atk * 0.6),
            def: caster.def,
            crit: caster.crit,
            atkSpd: 2.1,
            cdReduce: 0,
            dmgResist: 10,
            skillLevel: 1,
            atkTimer: 0.25,
            skillCooldownMax: 99,
            skillCooldown: 99,
            alive: true,
            animState: 'idle',
            animTimer: 0,
            squashX: 1,
            squashY: 1,
            flashTimer: 0,
            untargetableTimer: 0,
            caramelStacks: 0,
            glacialWardTimer: 0,
            rebirthUsed: false,
            mirageUsed: false,
            awakened: false,
            fateThreads: 0,
            obsidianCastCount: 0,
            statuses: [],
            damageDealt: 0,
            healingDone: 0,
            damageTaken: 0,
            skillsCast: 0,
          });
        } else {
          existingTurret.summonLife = 8;
        }
        // Piercing molten beam
        this.projectiles.push({
          x: caster.x,
          y: caster.y - 60,
          targetX: caster.team === 'ally' ? 1220 : 60,
          targetY: caster.y - 60,
          speed: 0,
          color: '#FFB703',
          radius: 18,
          life: 0.35,
          maxLife: 0.35,
          isBeam: true,
        });
        for (const f of foes) {
          this.applyDamage(caster, f, Math.round(caster.atk * 2.15 * lvlScale), true, '#FFD166');
        }
        break;
      }
      case 'chamomile_bell': {
        for (const a of allies) {
          this.addStatus(a, { type: 'debuff_immune', duration: 3, value: 1 });
          this.addStatus(a, { type: 'cd_speed', duration: 6, value: 20 });
          this.applyHeal(caster, a, Math.round(caster.atk * 0.65 * lvlScale));
        }
        const highestAtk = [...foes].sort((a, b) => b.atk - a.atk)[0];
        this.addStatus(highestAtk, { type: 'drowsy', duration: 2.5, value: 1 });
        highestAtk.skillCooldown += 2.5;
        this.addText(highestAtk.x, highestAtk.y - 140, 'DROWSY!', '#FFF3B0', 22);
        this.spawnParticles(caster.x, caster.y - 70, '#FFE066', 16, 'star', 180);
        break;
      }
      case 'blood_orange': {
        this.addStatus(caster, { type: 'parry', duration: 2, value: 1 });
        for (const f of foes.slice(0, 3)) {
          for (let h = 0; h < 5; h++) {
            this.applyDamage(caster, f, Math.round(caster.atk * 0.56 * lvlScale), true, '#FF5C5C');
          }
          this.addStatus(f, { type: 'anti_heal', duration: 6, value: 45 });
        }
        this.spawnParticles(foes[0].x, foes[0].y - 60, '#FF4D4D', 20, 'slash', 260);
        break;
      }
      case 'truffle_velvet': {
        const targets = foes.slice(0, 3);
        targets.forEach((t) => {
          this.addStatus(t, {
            type: 'time_bomb',
            duration: 3.5,
            value: Math.round(caster.atk * 2.1 * lvlScale),
            sourceId: caster.uid,
          });
          this.addText(t.x, t.y - 135, 'BOMB!', '#FF4DA6', 20);
        });
        break;
      }
      case 'glacier_mint': {
        this.skyDim = 0.45;
        this.skyTint = '#083344';
        this.domains.push({ kind: 'blizzard', team: caster.team, timer: 4.5, maxTimer: 4.5 });
        this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.65);
        this.hitStop = 0.045;
        for (const f of foes) {
          this.applyDamage(caster, f, Math.round(caster.atk * 2.85 * lvlScale), true, '#00F5D4');
          this.addStatus(f, { type: 'freeze', duration: 1.8, value: 1 });
          f.skillCooldown += 2;
          this.addStatus(f, { type: 'frostbite', duration: 10, value: 2 });
          this.spawnParticles(f.x, f.y - 70, '#9BF6FF', 16, 'shard', 250);
        }
        break;
      }
      case 'solar_saffron': {
        caster.untargetableTimer = 0.8;
        caster.animState = 'airborne';
        this.skyDim = 0.42;
        this.skyTint = '#7C2D12';
        this.domains.push({ kind: 'scorched_sugar', team: caster.team, timer: 6, maxTimer: 6 });
        this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.72);
        this.hitStop = 0.055;
        for (const f of foes) {
          this.applyDamage(caster, f, Math.round(caster.atk * 3.1 * lvlScale), true, '#FFD166');
          this.addStatus(f, { type: 'burn', duration: 6, value: Math.round(caster.atk * 0.38) });
          this.spawnParticles(f.x, f.y - 60, '#FF922B', 20, 'star', 290);
        }
        break;
      }
      case 'obsidian_meringue': {
        const isPhase2 = caster.obsidianCastCount % 2 === 1 || caster.fateThreads >= 10;
        caster.obsidianCastCount++;
        if (isPhase2) {
          // PHASE 2: GRAND SHATTERING FINALE
          caster.fateThreads = 0;
          this.skyDim = 0.72;
          this.skyTint = '#240046';
          this.shakeTrauma = 1.0;
          this.hitStop = 0.08;
          this.domains.push({ kind: 'fractured_theater', team: caster.team, timer: 8, maxTimer: 8 });
          let totalDealt = 0;
          for (const f of foes) {
            totalDealt += this.applyDamage(
              caster,
              f,
              Math.round(caster.atk * 4.25 * lvlScale),
              true,
              '#FF0054',
              false,
              45 // ignores 45% DMG Resist
            );
            this.spawnParticles(f.x, f.y - 80, '#FF0054', 24, 'shard', 380);
            this.spawnParticles(f.x, f.y - 80, '#FFD166', 14, 'star', 310);
          }
          const healShare = Math.round((totalDealt * 0.25) / Math.max(1, allies.length));
          for (const a of allies) {
            this.applyHeal(caster, a, healShare);
          }
        } else {
          // PHASE 1: WOVEN ILLUSION
          this.skyDim = 0.48;
          this.skyTint = '#3C096C';
          this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.55);
          const highestAtk = [...foes].sort((a, b) => b.atk - a.atk)[0];
          this.addStatus(highestAtk, { type: 'silence', duration: 3.5, value: 1 });
          this.addStatus(highestAtk, { type: 'atk_down', duration: 4, value: 25 });
          this.addText(highestAtk.x, highestAtk.y - 150, 'SILENCED!', '#FF0054', 22, true);
          for (const f of foes) {
            for (let k = 0; k < 4; k++) {
              this.applyDamage(caster, f, Math.round(caster.atk * 0.78 * lvlScale), true, '#E0AAFF');
            }
            this.spawnParticles(f.x, f.y - 70, '#7B2CBF', 12, 'shard', 230);
          }
          const threadShield = Math.round(caster.maxHp * (0.1 + caster.fateThreads * 0.02));
          for (const a of allies) {
            a.shield += threadShield;
          }
        }
        break;
      }
    }
  }

  public step(dt: number, autoSkill = true) {
    if (this.finished) return;
    if (this.hitStop > 0) {
      this.hitStop -= dt;
      return;
    }

    this.time += dt;
    this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 1.9);
    this.skyDim = Math.max(0, this.skyDim - dt * 0.42);
    if (this.waveBannerTimer > 0) this.waveBannerTimer -= dt;
    if (this.cutIn) {
      this.cutIn.timer -= dt;
      if (this.cutIn.timer <= 0) this.cutIn = null;
    }

    // Arena Fever Time after 45s
    if (this.mode === 'arena' && !this.feverActive && this.time >= 45) {
      this.feverActive = true;
      this.addText(640, 260, 'FEVER TIME!', '#FF0054', 36, true);
    }

    // Sacred Sugar Branch treasure tick
    if (this.allyTreasures.includes('sacred_branch')) {
      this.branchTimer -= dt;
      if (this.branchTimer <= 0) {
        this.branchTimer = 14;
        for (const a of this.getLiving('ally')) {
          this.applyHeal(null, a, Math.round(a.maxHp * 0.22));
        }
      }
    }

    // Domains update
    for (let i = this.domains.length - 1; i >= 0; i--) {
      const d = this.domains[i];
      d.timer -= dt;
      if (d.timer <= 0) this.domains.splice(i, 1);
    }

    // Update units
    for (const u of this.units) {
      if (!u.alive) continue;

      if (u.isSummon && u.summonLife !== undefined) {
        u.summonLife -= dt;
        if (u.summonLife <= 0) {
          u.alive = false;
          continue;
        }
      }

      if (u.flashTimer > 0) u.flashTimer -= dt;
      if (u.untargetableTimer > 0) u.untargetableTimer -= dt;
      u.squashX += (1 - u.squashX) * Math.min(1, dt * 12);
      u.squashY += (1 - u.squashY) * Math.min(1, dt * 12);
      u.x += (u.baseX - u.x) * Math.min(1, dt * 7);
      if (u.animTimer > 0) {
        u.animTimer -= dt;
        if (u.animTimer <= 0) u.animState = 'idle';
      }

      // Passive Glacial Ward regen
      if (u.cookieId === 'glacier_mint') {
        u.glacialWardTimer -= dt;
        if (u.glacialWardTimer <= 0) {
          u.glacialWardTimer = 10;
          u.shield = Math.max(u.shield, Math.round(u.maxHp * 0.14));
        }
      }

      // Tick statuses
      for (let i = u.statuses.length - 1; i >= 0; i--) {
        const s = u.statuses[i];
        const prevSec = Math.floor(s.duration);
        s.duration -= dt;
        const currSec = Math.floor(s.duration);
        if (currSec < prevSec) {
          if (s.type === 'hot') this.applyHeal(null, u, s.value);
          if (s.type === 'dot' || s.type === 'bleed' || s.type === 'burn') {
            this.applyDamage(null, u, s.value, false, '#FF922B', true);
          }
        }
        if (s.duration <= 0) {
          if (s.type === 'time_bomb') {
            this.applyDamage(null, u, s.value, true, '#F72585', false);
            this.spawnParticles(u.x, u.y - 60, '#F72585', 16, 'circle', 220);
          }
          if (s.type === 'damage_focus' && u.caramelStacks > 0) {
            const foes = this.getLiving(u.team === 'ally' ? 'enemy' : 'ally');
            const mult = 0.8 + u.caramelStacks * 0.25;
            for (const f of foes) {
              this.applyDamage(u, f, Math.round(u.atk * mult), true, '#FFD166');
            }
            u.caramelStacks = 0;
          }
          u.statuses.splice(i, 1);
        }
      }

      if (!u.alive) continue;

      const stunned = u.statuses.some((s) => s.type === 'freeze' || s.type === 'drowsy');
      if (stunned) continue;

      // Cooldown tick
      let cdMult = 1;
      if (u.statuses.some((s) => s.type === 'cd_speed')) cdMult *= 1.2;
      u.skillCooldown = Math.max(0, u.skillCooldown - dt * cdMult);

      // Skill execution
      const silenced = u.statuses.some((s) => s.type === 'silence');
      const shouldCastManual = u.team === 'ally' && u.cookieId && this.queuedSkills.includes(u.cookieId);
      if (
        !u.isSummon &&
        !silenced &&
        u.skillCooldown <= 0 &&
        (u.team === 'enemy' || autoSkill || shouldCastManual)
      ) {
        if (shouldCastManual && u.cookieId) {
          this.queuedSkills = this.queuedSkills.filter((id) => id !== u.cookieId);
        }
        this.executeSkill(u);
        continue;
      }

      // Basic attack
      let spdMult = 1;
      if (u.statuses.some((s) => s.type === 'slow')) spdMult *= 0.8;
      if (this.domains.some((d) => d.kind === 'fractured_theater' && d.team !== u.team)) spdMult *= 0.78;
      u.atkTimer -= dt * spdMult;
      if (u.atkTimer <= 0) {
        const foes = this.getLiving(u.team === 'ally' ? 'enemy' : 'ally');
        if (foes.length > 0) {
          const taunter = foes.find((f) => f.statuses.some((s) => s.type === 'taunt'));
          const target = taunter ?? foes[0];
          const atkMult = u.statuses.some((s) => s.type === 'atk_down') ? 0.85 : 1;
          this.applyDamage(u, target, Math.round(u.atk * atkMult), false, u.team === 'ally' ? '#FFFFFF' : '#FFADAD');
          u.animState = 'attack';
          u.animTimer = 0.2;
          u.x += u.facing * 20;
          if (!this.headless && (u.position === 'Rear' || u.isSummon)) {
            this.projectiles.push({
              x: u.x,
              y: u.y - 68,
              targetX: target.x,
              targetY: target.y - 60,
              speed: 780,
              color: u.isSummon ? '#FFB703' : '#FFF6E6',
              radius: 5,
              life: 0.22,
              maxLife: 0.22,
            });
          }
          u.atkTimer = 1 / Math.max(0.4, u.atkSpd);
        }
      }
    }

    // Update particles, projectiles, floating texts
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 320 * dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      if (!pr.isBeam && pr.life > 0) {
        const frac = Math.min(1, dt * 8);
        pr.x += (pr.targetX - pr.x) * frac;
        pr.y += (pr.targetY - pr.y) * frac;
      }
      if (pr.life <= 0) this.projectiles.splice(i, 1);
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      ft.y += ft.vy * dt;
      ft.vy *= 0.94;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }

    // Check wave transition or battle end
    const livingAllies = this.getLiving('ally');
    const livingEnemies = this.getLiving('enemy');

    if (livingAllies.length === 0) {
      this.finish(false);
      return;
    }

    if (livingEnemies.length === 0) {
      if (this.mode === 'pve' && this.waveIndex + 1 < this.totalWaves) {
        this.waveIndex++;
        this.units = this.units.filter((u) => u.team === 'ally');
        this.spawnPveWave(this.pveStageId ?? 1, this.waveIndex);
        return;
      }
      this.finish(true);
      return;
    }

    if (this.time >= this.maxTime) {
      const allyPct = livingAllies.reduce((s, u) => s + u.hp, 0) / Math.max(1, livingAllies.reduce((s, u) => s + u.maxHp, 0));
      const enemyPct = livingEnemies.reduce((s, u) => s + u.hp, 0) / Math.max(1, livingEnemies.reduce((s, u) => s + u.maxHp, 0));
      this.finish(allyPct >= enemyPct);
    }
  }

  private finish(victory: boolean) {
    this.finished = true;
    if (!this.headless) {
      if (victory) soundEngine.victory();
      else soundEngine.defeat();
    }
    const unitStats: CombatUnitStats[] = this.units
      .filter((u) => !u.isSummon)
      .map((u) => ({
        id: u.cookieId ?? u.uid,
        name: u.name,
        spriteId: u.spriteId,
        rarity: u.rarity,
        team: u.team,
        damageDealt: u.damageDealt,
        healingDone: u.healingDone,
        damageTaken: u.damageTaken,
        skillsCast: u.skillsCast,
        alive: u.alive,
        maxHp: u.maxHp,
        hp: u.hp,
      }));

    this.result = {
      mode: this.mode,
      victory,
      duration: Math.round(this.time * 100) / 100,
      opponentName:
        this.mode === 'arena'
          ? this.opponent?.playerName ?? 'Rival Kingdom'
          : PVE_STAGES.find((s) => s.id === (this.pveStageId ?? 1))?.name ?? 'Trial Stage',
      trophyDelta: this.mode === 'arena' ? (victory ? 29 : -12) : 0,
      medalsEarned: this.mode === 'arena' ? (victory ? 16 : 6) : 0,
      stageId: this.pveStageId,
      units: unitStats,
    };
  }
}
