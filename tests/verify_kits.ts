import { COOKIE_ROSTER } from '../src/data/cookies';
import { INITIAL_ARENA_OPPONENTS } from '../src/data/items';
import { BattleEngine } from '../src/engine/battleEngine';
import { defaultProgress } from '../src/engine/stats';

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(`ASSERT FAIL: ${msg}`);
}

const fullRoster: Record<string, ReturnType<typeof defaultProgress>> = {};
for (const c of COOKIE_ROSTER) {
  fullRoster[c.id] = { ...defaultProgress(true, 60), stars: 3 };
}

console.log('=== Testing ALL 15 Cookie Skills Individually ===');
for (const c of COOKIE_ROSTER) {
  const eng = new BattleEngine({
    mode: 'arena',
    allyTeamIds: [c.id, 'glazed_pretzel', 'matcha_roll'],
    allyRoster: fullRoster,
    allyTreasures: ['pilgrim_scroll', 'jelly_watch'],
    opponent: INITIAL_ARENA_OPPONENTS[0],
    headless: true,
  });
  const caster = eng.units.find((u) => u.cookieId === c.id && u.team === 'ally')!;
  assert(Boolean(caster), `Caster missing for ${c.id}`);
  caster.skillCooldown = 0;
  eng.executeSkill(caster);

  // Verify specific unique mechanics!
  if (c.id === 'salted_caramel') {
    assert(eng.units.some((u) => u.isSummon && u.alive), 'Salted Caramel did not summon Sugar Turret');
  }
  if (c.id === 'glacier_mint') {
    assert(eng.domains.some((d) => d.kind === 'blizzard'), 'Glacier Mint did not open Blizzard domain');
    assert(eng.getLiving('enemy').some((e) => e.statuses.some((s) => s.type === 'freeze')), 'Glacier Mint did not apply Freeze');
  }
  if (c.id === 'solar_saffron') {
    assert(eng.domains.some((d) => d.kind === 'scorched_sugar'), 'Solar Saffron did not open Scorched Sugar domain');
    // Test Rebirth Ember lethal damage passive
    caster.hp = 10;
    eng.applyDamage(null, caster, 99999, true, '#FFF', true);
    assert(caster.alive && caster.rebirthUsed, 'Solar Saffron Rebirth Ember did not trigger');
  }
  if (c.id === 'obsidian_meringue') {
    // Phase 2 trigger
    caster.fateThreads = 10;
    eng.executeSkill(caster);
    assert(eng.domains.some((d) => d.kind === 'fractured_theater'), 'Obsidian Meringue Phase 2 did not open Fractured Theater');
    // Test Mirage Husk passive
    caster.hp = 10;
    eng.applyDamage(eng.getLiving('enemy')[0], caster, 99999, true, '#FFF', true);
    assert(caster.alive && caster.mirageUsed && caster.awakened, 'Obsidian Meringue Mirage Husk + Awakened did not trigger');
  }

  for (const u of eng.units) {
    assert(!Number.isNaN(u.hp) && !Number.isNaN(u.shield), `NaN stat detected for ${u.name} after ${c.id}`);
  }
  console.log(`  [PASS] ${c.name} (${c.rarity} • ${c.cookieClass})`);
}

console.log('=== Running Full 5v5 Arena Match Simulation ===');
const match = new BattleEngine({
  mode: 'arena',
  allyTeamIds: ['solar_saffron', 'mille_feuille', 'obsidian_meringue', 'glacier_mint', 'chamomile_bell'],
  allyRoster: fullRoster,
  allyTreasures: ['pilgrim_scroll', 'jelly_watch', 'sugar_swan'],
  opponent: INITIAL_ARENA_OPPONENTS[1],
  headless: true,
});
let steps = 0;
while (!match.finished && steps < 4000) {
  match.step(0.05, true);
  steps++;
}
assert(match.finished && match.result !== null, 'Full Arena match did not finish');
console.log(`  [PASS] Arena finished in ${match.result!.duration}s — victory=${match.result!.victory}`);
console.log('ALL 15 COOKIE KITS + FULL ARENA MATCH PASSED!');
