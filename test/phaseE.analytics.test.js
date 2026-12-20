'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createMockSpreadsheet, loadGasContext } = require('./helpers/gas-runtime');

test('Brána E: ručne spočítaný príklad jedného týždňa presne sedí s výstupom', () => {
  const ss = createMockSpreadsheet(['Hárok1']);
  const { context } = loadGasContext({ spreadsheet: ss });
  context.generujKostru(ss, { validationRows: 50 });

  // Klient má zapnutých 6 modulov pre kompletnosť a skórovanie: weight, steps, sleep, nutrition, training, water (+ pain pre hlásenie bolesti)
  context.zaloziKlienta({
    is_demo: false,
    profile: {
      client_id: 'CL-MANUAL',
      name: 'Ručný Výpočet',
      sex: 'Muž',
      birth_year: 1990,
      height_cm: 180,
      start_weight_kg: 80.0,
      target_weight_kg: 78.0,
      goal_type: 'Chudnutie',
      training_days: 'Po, Št',
      timezone: 'Europe/Bratislava',
      units: 'metrické',
    },
    goal: {
      goal_id: 'GOAL-M-V1',
      valid_from: '2026-11-02', // Pondelok
      step_goal: 10000,
      sleep_goal_min: 450,
      training_sessions_per_week: 2,
      kcal_training_day: 2400,
      kcal_rest_day: 2000,
      protein_g_goal: 150,
      target_weight_kg: 78.0,
    },
    modules: ['weight', 'steps', 'sleep', 'nutrition', 'training', 'water', 'pain'],
  }, ss);

  // 1 dokončený tréning v pondelok
  context.appendSchemaRows(ss.getSheetByName('Tréningové jednotky'), 'Tréningové jednotky', [
    {
      training_id: 'TRN-M-01',
      client_id: 'CL-MANUAL',
      date: '2026-11-02',
      training_name: 'Full Body A',
      plan_version: 1,
      start_time: '18:00',
      duration_min: 60,
      session_rpe: 8,
      completed: true,
      note: '',
      working_sets_count: '',
      total_volume_kg: '',
      created_at: '2026-11-02 18:00:00',
      updated_at: '2026-11-02 19:00:00',
      source: 'PWA',
      sync_status: 'synced',
      deleted: false,
      is_demo: false,
    },
  ]);

  // 7 dní (2026-11-02 .. 2026-11-08):
  // Po: tréningový deň, plný zápis, všetky ciele splnené -> score 10/10 = 100 %, compl 6/6 = 100 %
  // Ut: rest deň, plný zápis, kroky 8000 (1/2), spánok 420 (1/2), bolesť 4 -> score 6/8 = 75 %, compl 6/6 = 100 %
  // St: rest deň, plný zápis, bolesť 5 -> score 8/8 = 100 %, compl 6/6 = 100 %
  // Št: plánovaný tréning NEODTRÉNOVANÝ, kroky 0 (PLATNÝ záznam!), water prázdne -> score 5/10 = 50 %, compl 5/6 = 83.3 %
  // Pi: rest deň, plný zápis, pain 0 -> score 8/8 = 100 %, compl 6/6 = 100 %
  // So: rest deň, plný zápis -> score 8/8 = 100 %, compl 6/6 = 100 %
  // Ne: úplne vynechaný deň (všetko '') -> score 0/8 = 0 %, compl 0/6 = 0 %
  const mkDay = (i, date, fields) => Object.assign({
    record_id: `REC-M-0${i}`,
    client_id: 'CL-MANUAL',
    date,
    weight_kg: '', steps: '', sleep_duration_min: '', sleep_quality: '',
    planned_activity_type: '', training_id: '', note: '', resting_hr_bpm: '',
    energy_level: '', fatigue_level: '', stress_level: '', mood_level: '',
    hunger_level: '', soreness_level: '', pain_level: '', pain_location: '',
    illness: '', alcohol_units: '', caffeine_mg: '', water_ml: '', menstruation: '',
    kcal: '', protein_g: '', carbs_g: '', fat_g: '', fiber_g: '', meal_code: '',
    nutrition_source: '', free_meal: '', overeating_trigger: '',
    weight_7d_avg: '', weight_change_7d: '', weight_change_28d: '',
    steps_7d_avg: '', sleep_7d_avg: '', protein_7d_avg: '', kcal_7d_avg: '',
    day_score_points: '', day_score_max_points: '', day_score_percent: '',
    record_completeness_percent: '',
    created_at: `${date} 21:00:00`, updated_at: `${date} 21:00:00`,
    source: 'PWA', sync_status: 'Uložené', schema_version: 2, deleted: false, is_demo: false,
  }, fields);

  context.appendSchemaRows(ss.getSheetByName('Denný záznam'), 'Denný záznam', [
    mkDay(1, '2026-11-02', { weight_kg: 80.0, steps: 12000, sleep_duration_min: 480, planned_activity_type: 'Silový', training_id: 'TRN-M-01', water_ml: 2500, kcal: 2400, protein_g: 160 }),
    mkDay(2, '2026-11-03', { weight_kg: 79.8, steps: 8000, sleep_duration_min: 420, planned_activity_type: 'Oddych', pain_level: 4, pain_location: 'Rameno', water_ml: 2000, kcal: 2000, protein_g: 150 }),
    mkDay(3, '2026-11-04', { weight_kg: 79.6, steps: 10000, sleep_duration_min: 450, planned_activity_type: 'Oddych', pain_level: 5, pain_location: 'Rameno', water_ml: 2200, kcal: 2000, protein_g: 150 }),
    mkDay(4, '2026-11-05', { weight_kg: 79.4, steps: 0, sleep_duration_min: 450, planned_activity_type: 'Silový', water_ml: '', kcal: 2400, protein_g: 150 }),
    mkDay(5, '2026-11-06', { weight_kg: 79.2, steps: 10000, sleep_duration_min: 450, planned_activity_type: 'Oddych', pain_level: 0, water_ml: 2100, kcal: 2000, protein_g: 150 }),
    mkDay(6, '2026-11-07', { weight_kg: 79.0, steps: 10000, sleep_duration_min: 450, planned_activity_type: 'Oddych', water_ml: 2100, kcal: 2000, protein_g: 150 }),
    mkDay(7, '2026-11-08', {}), // prázdny vynechaný deň
  ]);

  context.prepocitajVsetko(ss);

  const daily = context.readSheetObjects(ss.getSheetByName('Denný záznam'), 'Denný záznam');
  const reports = context.readSheetObjects(ss.getSheetByName('Týždenný report'), 'Týždenný report');

  // Ručne spočítané hodnoty:
  // Priemer váhy (6 vyplnených): (80.0+79.8+79.6+79.4+79.2+79.0)/6 = 79.5
  // Priemer krokov (6 vyplnených vrátane 0!): (12000+8000+10000+0+10000+10000)/6 = 8333.33 -> 8333
  // Priemer spánku (6 vyplnených): (480+420+450+450+450+450)/6 = 450
  // Priemer bielkovín (6 vyplnených): (160+150*5)/6 = 151.67 -> 152
  // Priemer kcal (6 vyplnených): (2400+2000+2000+2400+2000+2000)/6 = 2133.33 -> 2133
  // kcal_goal_reference = round((2*2400 + 5*2000)/7) = round(14800/7) = 2114
  // Day scores: [100, 75, 100, 50, 100, 100, 0]
  // Completeness: [100, 100, 100, 83.3, 100, 100, 0] -> týždenná adherencia = 583.3/7 = 83.3
  assert.equal(daily[0].day_score_percent, 100);
  assert.equal(daily[1].day_score_percent, 75);
  assert.equal(daily[3].day_score_percent, 50);
  assert.equal(daily[3].record_completeness_percent, 83.3);
  assert.equal(daily[6].record_completeness_percent, 0);
  assert.equal(daily[6].steps_7d_avg, 8333); // prázdna nedeľa nevyradila 0 zo štvrtka, sama sa vynechala!

  assert.equal(reports.length, 1);
  const r = reports[0];
  assert.equal(r.goal_id, 'GOAL-M-V1');
  assert.equal(r.weight_end_avg, 79.5);
  assert.equal(r.avg_steps, 8333); // Dôkaz: 0 sa započítala, '' sa nezapočítala!
  assert.equal(r.step_goal_percent, 83.3);
  assert.equal(r.avg_sleep_min, 450);
  assert.equal(r.avg_protein_g, 152);
  assert.equal(r.avg_kcal, 2133);
  assert.equal(r.kcal_goal_reference, 2114);
  assert.equal(r.training_count, 1);
  assert.equal(r.logged_days, 6);
  assert.equal(r.adherence_percent, 83.3);
  assert.equal(r.pain_days_4plus, 2);
  assert.equal(r.best_day_score_percent, 100);
  // Priorita 2 (bolesť) musí poraziť prioritu 3 (kroky 8333 < 8500)!
  assert.match(r.main_problem, /bolesť/i);
});

test('Brána E: adherencia nie je len z hmotnosti a zmena cieľa spätne neprepíše starý týždeň', () => {
  const ss = createMockSpreadsheet(['Hárok1']);
  const { context } = loadGasContext({ spreadsheet: ss });
  context.generujKostru(ss, { validationRows: 50 });

  context.zaloziKlienta({
    is_demo: false,
    profile: {
      client_id: 'CL-HIST',
      name: 'História Cieľa',
      sex: 'Žena',
      birth_year: 1992,
      height_cm: 170,
      start_weight_kg: 70.0,
      target_weight_kg: 65.0,
      goal_type: 'Chudnutie',
      training_days: 'Po, Št',
      timezone: 'Europe/Bratislava',
      units: 'metrické',
    },
    goal: {
      goal_id: 'GOAL-H-V1',
      valid_from: '2026-11-02',
      step_goal: 8000,
      sleep_goal_min: 450,
      training_sessions_per_week: 2,
      kcal_training_day: 2100,
      kcal_rest_day: 1850,
      protein_g_goal: 130,
      target_weight_kg: 65.0,
    },
    modules: ['weight', 'steps', 'sleep', 'nutrition', 'water'],
  }, ss);

  // Klient zapisuje LEN hmotnosť všetkých 7 dní -> adherencia nesmie byť 100 %!
  const rows = [];
  for (let i = 0; i < 7; i += 1) {
    const date = context.addDaysIso('2026-11-02', i);
    rows.push({
      record_id: `REC-H-${i + 1}`,
      client_id: 'CL-HIST',
      date,
      weight_kg: 70.0,
      steps: '', sleep_duration_min: '', sleep_quality: '',
      planned_activity_type: '', training_id: '', note: '', resting_hr_bpm: '',
      energy_level: '', fatigue_level: '', stress_level: '', mood_level: '',
      hunger_level: '', soreness_level: '', pain_level: '', pain_location: '',
      illness: '', alcohol_units: '', caffeine_mg: '', water_ml: '', menstruation: '',
      kcal: '', protein_g: '', carbs_g: '', fat_g: '', fiber_g: '', meal_code: '',
      nutrition_source: '', free_meal: '', overeating_trigger: '',
      weight_7d_avg: '', weight_change_7d: '', weight_change_28d: '',
      steps_7d_avg: '', sleep_7d_avg: '', protein_7d_avg: '', kcal_7d_avg: '',
      day_score_points: '', day_score_max_points: '', day_score_percent: '',
      record_completeness_percent: '',
      created_at: `${date} 08:00:00`, updated_at: `${date} 08:00:00`,
      source: 'PWA', sync_status: 'Uložené', schema_version: 2, deleted: false, is_demo: false,
    });
  }
  context.appendSchemaRows(ss.getSheetByName('Denný záznam'), 'Denný záznam', rows);
  context.prepocitajVsetko(ss);

  const reportBefore = context.readSheetObjects(ss.getSheetByName('Týždenný report'), 'Týždenný report')[0];
  assert.equal(reportBefore.adherence_percent, 20); // 1/5 zapnutých modulov
  assert.equal(reportBefore.step_goal, 8000);
  assert.equal(reportBefore.goal_id, 'GOAL-H-V1');

  // Pridáme nový cieľ pre ďalší týždeň a znova prepočítame -> starý týždeň musí ostať nezmenený!
  context.pridajVerziuCiela('CL-HIST', {
    goal_id: 'GOAL-H-V2',
    valid_from: '2026-11-09',
    step_goal: 12000,
    sleep_goal_min: 480,
    training_sessions_per_week: 3,
    kcal_training_day: 1900,
    kcal_rest_day: 1700,
    protein_g_goal: 145,
    target_weight_kg: 65.0,
  }, ss);
  context.prepocitajVsetko(ss);

  const reportAfter = context.readSheetObjects(ss.getSheetByName('Týždenný report'), 'Týždenný report')[0];
  assert.equal(reportAfter.goal_id, 'GOAL-H-V1');
  assert.equal(reportAfter.step_goal, 8000);
  assert.equal(reportAfter.sleep_goal_min, 450);
  assert.equal(reportAfter.protein_g_goal, 130);
});

test('Brána E: rebríček priorít pre týždenný report a prepočet celých demo dát', () => {
  const { context } = loadGasContext();
  const mods = { steps: true, sleep: true, nutrition: true };
  const base = {
    logged_days: 7,
    adherence_percent: 95,
    pain_days_4plus: 0,
    avg_steps: 9000,
    step_goal: 9000,
    avg_sleep_min: 460,
    sleep_goal_min: 450,
    avg_protein_g: 160,
    protein_g_goal: 160,
    avg_kcal: 2200,
    kcal_goal_reference: 2200,
  };

  assert.match(context.determineMainProblemAndFocus({ ...base, logged_days: 4, pain_days_4plus: 3 }, mods).main_problem, /konzistentnosť/i);
  assert.match(context.determineMainProblemAndFocus({ ...base, pain_days_4plus: 2, avg_steps: 3000 }, mods).main_problem, /bolesť/i);
  assert.match(context.determineMainProblemAndFocus({ ...base, avg_steps: 6000, avg_sleep_min: 350 }, mods).main_problem, /kroky/i);
  assert.match(context.determineMainProblemAndFocus({ ...base, avg_sleep_min: 390, avg_protein_g: 90 }, mods).main_problem, /spánku|spánok/i);
  assert.match(context.determineMainProblemAndFocus({ ...base, avg_protein_g: 110 }, mods).main_problem, /bielkovín/i);
  assert.match(context.determineMainProblemAndFocus(base, mods).main_problem, /Bez kritického/i);

  // Kompletný prepočet nad 8-týždňovými demo dátami z Fázy D
  const ss = createMockSpreadsheet(['Hárok1']);
  context.generujKostru(ss, { validationRows: 500 });
  context.generujDemoData(ss, { seed: 20261026, startDate: '2026-10-26', weeks: 8 });
  const res = context.prepocitajVsetko(ss);
  assert.equal(res.dailyUpdated, 168);
  assert.equal(res.weeklyReports, 24); // 3 klienti * 8 týždňov
  assert.equal(res.overviewRows, 3);
});

test('Regresný test (Google Sheets FALSE checkboxy): 500 prázdnych riadkov s FALSE a prázdnym PK nesmie rozbiť read, append, idempotenciu ani prepocitajVsetko', () => {
  const ss = createMockSpreadsheet(['Hárok1']);
  const { context } = loadGasContext({ spreadsheet: ss });

  // Simulácia reálneho Google Sheets: 500 riadkov s checkbox validáciou vyplnených FALSE.
  context.generujKostru(ss, { validationRows: 500, applyCheckboxesToEmptyRows: true });

  const dailySheet = ss.getSheetByName('Denný záznam');
  assert.equal(dailySheet.getLastRow(), 501, 'Mock má verne simulovať 500 riadkov s FALSE (riadky 2..501)');

  const deletedCol = context.getSheetHeaders('Denný záznam').indexOf('deleted') + 1;
  const isDemoCol = context.getSheetHeaders('Denný záznam').indexOf('is_demo') + 1;
  assert.strictEqual(dailySheet.getRange(2, deletedCol, 1, 1).getValue(), false);
  assert.strictEqual(dailySheet.getRange(501, isDemoCol, 1, 1).getValue(), false);

  // 1) readSheetObjects musí ignorovať všetkých 500 riadkov bez primárneho kľúča
  for (const sheetDef of context.COACH_DB_SCHEMA.sheets) {
    if (sheetDef.name === 'README') continue;
    const rows = context.readSheetObjects(ss.getSheetByName(sheetDef.name), sheetDef);
    assert.equal(rows.length, 0, `Hárok "${sheetDef.name}" nesmie vrátiť riadky s FALSE a prázdnym PK`);
  }

  // 2) Druhé spustenie generujKostru zostáva idempotentné (0 mutácií)
  ss.resetMutationTracking();
  const second = context.generujKostru(ss, { validationRows: 500, applyCheckboxesToEmptyRows: true });
  assert.equal(second.changed, false);
  assert.equal(ss._mutationCount, 0);

  // 3) appendSchemaRows musí zapisovať od riadku 2 (nie od 502!)
  assert.equal(context.findNextDataRow(dailySheet, 'Denný záznam'), 2);
  context.generujDemoData(ss, { seed: 20261026, startDate: '2026-10-26', weeks: 8 });

  const dailyAfterDemo = context.readSheetObjects(dailySheet, 'Denný záznam');
  assert.equal(dailyAfterDemo.length, 168);
  assert.equal(dailyAfterDemo[0]._rowIndex, 2, 'Prvý demo záznam musí začínať na riadku 2, nie za 500 FALSE riadkami');
  assert.equal(dailyAfterDemo[167]._rowIndex, 169);

  // Ďalší append do hárku, kde sú za dátami ešte FALSE riadky (170..501), musí pokračovať na riadku 170
  assert.equal(context.findNextDataRow(dailySheet, 'Denný záznam'), 170);

  // 4) prepocitajVsetko a Coach Summary musia prebehnúť bez chyby neplatného dátumu
  const calc = context.prepocitajVsetko(ss);
  assert.equal(calc.dailyUpdated, 168);
  assert.equal(calc.weeklyReports, 24);
  assert.equal(calc.overviewRows, 3);

  const summary = context.generujCoachSummary(ss, 'CL-D01');
  assert.equal(summary.isolation.ok, true);
  assert.ok(summary.length >= 500 && summary.length <= 12000);
});
