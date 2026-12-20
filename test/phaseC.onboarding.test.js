'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createMockSpreadsheet, loadGasContext } = require('./helpers/gas-runtime');

function makeSampleClientConfig(clientId = 'CL-TEST-01') {
  return {
    is_demo: false,
    profile: {
      client_id: clientId,
      name: 'Fiktívny Test Klient',
      sex: 'Muž',
      birth_year: 1990,
      height_cm: 182,
      start_weight_kg: 88.5,
      target_weight_kg: 82.0,
      goal_type: 'Chudnutie',
      training_days: 'Po, Št (2x/týždeň: Full Body A, B)',
      timezone: 'Europe/Bratislava',
      units: 'metrické',
      coach_tone: 'Vecný a podporný',
    },
    goal: {
      goal_id: `GOAL-${clientId}-V1`,
      valid_from: '2026-11-02',
      step_goal: 9000,
      sleep_goal_min: 450,
      training_sessions_per_week: 2,
      kcal_training_day: 2400,
      kcal_rest_day: 2100,
      protein_g_goal: 165,
      target_weight_kg: 82.0,
    },
    modules: ['weight', 'steps', 'sleep', 'training', 'nutrition', 'water', 'pain'],
    trainingPlan: {
      plan_version: 1,
      valid_from: '2026-11-02',
      sessions: [
        {
          training_name: 'Full Body A',
          exercises: [
            { exercise_id: 'ex_goblet_squat', exercise_name: 'Goblet Squat', prescribed_sets: 3, rep_range_min: 8, rep_range_max: 10, weight_increment_kg: 2.5 },
            { exercise_id: 'ex_lat_pulldown', exercise_name: 'Lat Pulldown', prescribed_sets: 3, rep_range_min: 10, rep_range_max: 12, weight_increment_kg: 2.5 },
          ],
        },
        {
          training_name: 'Full Body B',
          exercises: [
            { exercise_id: 'ex_leg_press', exercise_name: 'Leg Press', prescribed_sets: 3, rep_range_min: 10, rep_range_max: 12, weight_increment_kg: 5 },
          ],
        },
      ],
    },
  };
}

test('Brána C: zaloziKlienta vytvorí presne očakávané riadky a nemení hlavičky schémy', () => {
  const ss = createMockSpreadsheet(['Hárok1']);
  const { context } = loadGasContext({ spreadsheet: ss });
  context.generujKostru(ss, { validationRows: 50 });

  const cfg = makeSampleClientConfig('CL-TEST-01');
  const res = context.zaloziKlienta(cfg, ss);

  assert.equal(res.profileRows, 1);
  assert.equal(res.goalRows, 1);
  assert.equal(res.moduleRows, 21);
  assert.equal(res.planRows, 3);

  const profiles = context.readSheetObjects(ss.getSheetByName('Profil klienta'), 'Profil klienta');
  assert.equal(profiles.length, 1);
  assert.equal(profiles[0].client_id, 'CL-TEST-01');

  const goals = context.readSheetObjects(ss.getSheetByName('Ciele klienta'), 'Ciele klienta');
  assert.equal(goals.length, 1);
  assert.equal(goals[0].kcal_training_day, 2400);
  assert.equal(goals[0].kcal_rest_day, 2100);
  assert.equal(goals[0].valid_from, '2026-11-02');
  assert.equal(goals[0].valid_to, '');

  const mods = context.readSheetObjects(ss.getSheetByName('Moduly klienta'), 'Moduly klienta');
  assert.equal(mods.length, 21);
  assert.equal(mods.filter((m) => m.enabled === true).length, 7);
  assert.equal(mods.filter((m) => m.enabled === false).length, 14);
  const allCodes = Array.from(context.getAllModuleCodes());
  assert.deepEqual(Array.from(mods.map((m) => m.module)), allCodes);

  const plan = context.readSheetObjects(ss.getSheetByName('Predpis tréningu'), 'Predpis tréningu');
  assert.equal(plan.length, 3);
  assert.ok(plan.every((r) => r.plan_version === 1));

  // Schéma sa pre klienta nezmenila (druhý beh generujKostru = 0 mutácií)
  ss.resetMutationTracking();
  const check = context.generujKostru(ss, { validationRows: 50 });
  assert.equal(check.changed, false);
  assert.equal(ss._mutationCount, 0);
});

test('Brána C: opakovanie zaloziKlienta s rovnakým client_id zlyhá kontrolovane bez zmeny dát', () => {
  const ss = createMockSpreadsheet(['Hárok1']);
  const { context } = loadGasContext({ spreadsheet: ss });
  context.generujKostru(ss, { validationRows: 50 });

  const cfg = makeSampleClientConfig('CL-DUP-01');
  context.zaloziKlienta(cfg, ss);

  ss.resetMutationTracking();
  assert.throws(
    () => context.zaloziKlienta(cfg, ss),
    /už existuje/
  );
  assert.equal(ss._mutationCount, 0);
  assert.equal(ss.getSheetByName('Profil klienta').getLastRow(), 2);
  assert.equal(ss.getSheetByName('Ciele klienta').getLastRow(), 2);
  assert.equal(ss.getSheetByName('Moduly klienta').getLastRow(), 22);
  assert.equal(ss.getSheetByName('Predpis tréningu').getLastRow(), 4);
});

test('Brána C: neznámy modul zlyhá kontrolovane a verziovanie cieľa/plánu zachováva históriu', () => {
  const ss = createMockSpreadsheet(['Hárok1']);
  const { context } = loadGasContext({ spreadsheet: ss });
  context.generujKostru(ss, { validationRows: 50 });

  const badCfg = makeSampleClientConfig('CL-BAD-MOD');
  badCfg.modules.push('nonexistent_module');
  assert.throws(() => context.zaloziKlienta(badCfg, ss), /Neznámy technický kód modulu/);
  assert.equal(ss.getSheetByName('Profil klienta').getLastRow(), 1, 'Pri chybe sa nesmie zapísať čiastočný klient');

  const okCfg = makeSampleClientConfig('CL-VER-01');
  context.zaloziKlienta(okCfg, ss);

  context.pridajVerziuCiela('CL-VER-01', {
    goal_id: 'GOAL-CL-VER-01-V2',
    valid_from: '2026-11-30',
    step_goal: 10000,
    sleep_goal_min: 450,
    training_sessions_per_week: 2,
    kcal_training_day: 2250,
    kcal_rest_day: 1950,
    protein_g_goal: 170,
    target_weight_kg: 82.0,
  }, ss);

  const goals = context.readSheetObjects(ss.getSheetByName('Ciele klienta'), 'Ciele klienta');
  assert.equal(goals.length, 2);
  assert.equal(goals[0].valid_to, '2026-11-29');
  assert.equal(goals[1].valid_from, '2026-11-30');
  assert.equal(goals[1].valid_to, '');

  context.pridajVerziuTreningovehoPlanu('CL-VER-01', {
    plan_version: 2,
    valid_from: '2026-11-30',
    sessions: [
      {
        training_name: 'Upper A',
        exercises: [
          { exercise_id: 'ex_bench_press', exercise_name: 'Bench Press', prescribed_sets: 3, rep_range_min: 6, rep_range_max: 8, weight_increment_kg: 2.5 },
        ],
      },
    ],
  }, ss);

  const plans = context.readSheetObjects(ss.getSheetByName('Predpis tréningu'), 'Predpis tréningu');
  assert.equal(plans.length, 4);
  assert.equal(plans.filter((p) => p.plan_version === 1).length, 3);
  assert.ok(plans.filter((p) => p.plan_version === 1).every((p) => p.valid_to === '2026-11-29'));
  assert.equal(plans.filter((p) => p.plan_version === 2).length, 1);
  assert.equal(plans.filter((p) => p.plan_version === 2)[0].valid_to, '');
});

test('Brána C: klientský token sa ukladá a overuje výhradne cez PropertiesService', () => {
  const { context, propsStore } = loadGasContext();
  const fakeToken = 'test-only-placeholder-0000';

  assert.throws(() => context.nastavKlientskyToken('kratky'), /16 znakov/);
  assert.equal(context.nastavKlientskyToken(fakeToken), true);
  assert.equal(propsStore.getProperty('COACH_CLIENT_TOKEN'), fakeToken);
  assert.equal(context.overKlientskyToken(fakeToken), true);
  assert.equal(context.overKlientskyToken('wrong-placeholder-9999'), false);
  context.odstranKlientskyToken();
  assert.equal(context.ziskajKlientskyToken(), null);
});
