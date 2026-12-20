'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createMockSpreadsheet, loadGasContext } = require('./helpers/gas-runtime');

function setupDemoSpreadsheet(seed = 20261026) {
  const ss = createMockSpreadsheet(['Hárok1']);
  const { context } = loadGasContext({ spreadsheet: ss });
  context.generujKostru(ss, { validationRows: 500 });
  const summary = context.generujDemoData(ss, { seed, startDate: '2026-10-26', weeks: 8 });
  return { ss, context, summary };
}

test('Brána D: počty riadkov, is_demo=TRUE, párovanie training_id 1:1 a žiadne duplicitné ID', () => {
  const { ss, context, summary } = setupDemoSpreadsheet(20261026);

  assert.equal(summary.clients, 3);
  assert.equal(summary.dailyRows, 168); // 3 * 56
  assert.equal(summary.measurementRows, 15); // 3 * 5
  assert.equal(summary.workoutRows, 63); // 16 + 16 + 31 (1 piatok vynechaný)
  assert.ok(summary.setRows > 300);

  const daily = context.readSheetObjects(ss.getSheetByName('Denný záznam'), 'Denný záznam');
  const workouts = context.readSheetObjects(ss.getSheetByName('Tréningové jednotky'), 'Tréningové jednotky');
  const sets = context.readSheetObjects(ss.getSheetByName('Cvik a série'), 'Cvik a série');
  const goals = context.readSheetObjects(ss.getSheetByName('Ciele klienta'), 'Ciele klienta');
  const plans = context.readSheetObjects(ss.getSheetByName('Predpis tréningu'), 'Predpis tréningu');
  const measures = context.readSheetObjects(ss.getSheetByName('Telesné miery'), 'Telesné miery');
  const profiles = context.readSheetObjects(ss.getSheetByName('Profil klienta'), 'Profil klienta');
  const mods = context.readSheetObjects(ss.getSheetByName('Moduly klienta'), 'Moduly klienta');

  // Všetky demo záznamy majú is_demo === true
  for (const [label, rows] of [
    ['Profil', profiles], ['Ciele', goals], ['Moduly', mods],
    ['Denný', daily], ['Miery', measures], ['Predpis', plans],
    ['Tréningy', workouts], ['Série', sets],
  ]) {
    assert.ok(rows.every((r) => r.is_demo === true), `Nie všetky riadky v ${label} majú is_demo = true`);
  }

  // Žiadne duplicitné ID
  assert.equal(new Set(daily.map((r) => r.record_id)).size, daily.length);
  assert.equal(new Set(daily.map((r) => `${r.client_id}|${r.date}`)).size, daily.length);
  assert.equal(new Set(workouts.map((w) => w.training_id)).size, workouts.length);
  assert.equal(new Set(sets.map((s) => s.set_id)).size, sets.length);
  assert.equal(new Set(measures.map((m) => m.record_id)).size, measures.length);

  // Párovanie training_id 1:1 medzi Denný záznam a Tréningové jednotky
  const dailyTrnIds = daily.filter((r) => r.training_id !== '').map((r) => r.training_id).sort();
  const workoutIds = workouts.map((w) => w.training_id).sort();
  assert.deepEqual(Array.from(dailyTrnIds), Array.from(workoutIds));

  // Každý dokončený tréning má aspoň jednu pracovnú sériu
  for (const w of workouts) {
    if (w.completed === true) {
      const ws = sets.filter((s) => s.training_id === w.training_id && s.set_type === 'Pracovná' && s.completed === true);
      assert.ok(ws.length > 0, `Tréning ${w.training_id} nemá žiadne pracovné série`);
    }
  }
});

test('Brána D: demo dáta obsahujú vynechaný deň (prázdne nie nuly), bolesť >= 2 dni, zmenu cieľa, plan_version 2 a prázdne vypnuté moduly', () => {
  const { ss, context } = setupDemoSpreadsheet(20261026);
  const daily = context.readSheetObjects(ss.getSheetByName('Denný záznam'), 'Denný záznam');
  const goals = context.readSheetObjects(ss.getSheetByName('Ciele klienta'), 'Ciele klienta');
  const plans = context.readSheetObjects(ss.getSheetByName('Predpis tréningu'), 'Predpis tréningu');
  const mods = context.readSheetObjects(ss.getSheetByName('Moduly klienta'), 'Moduly klienta');

  // Vynechané zápisy majú '' a nie 0
  const missed = daily.filter((r) => r.note.startsWith('Vynechaný zápis'));
  assert.equal(missed.length, 3);
  for (const m of missed) {
    assert.strictEqual(m.weight_kg, '');
    assert.strictEqual(m.steps, '');
    assert.strictEqual(m.sleep_duration_min, '');
    assert.strictEqual(m.kcal, '');
    assert.strictEqual(m.protein_g, '');
    assert.strictEqual(m.water_ml, '');
    assert.strictEqual(m.pain_level, '');
  }

  // Epizóda bolesti aspoň 2 dni (pain_level >= 4) + deň s pain_level === 0 (rozlíšenie 0 vs prázdne)
  const pain4Plus = daily.filter((r) => typeof r.pain_level === 'number' && r.pain_level >= 4);
  assert.ok(pain4Plus.length >= 2);
  const painZero = daily.filter((r) => r.pain_level === 0);
  assert.ok(painZero.length >= 1, 'Má existovať ukážkový záznam pain_level = 0');

  // Zmena cieľa v čase pre CL-D01
  const d01Goals = goals.filter((g) => g.client_id === 'CL-D01');
  assert.equal(d01Goals.length, 2);
  assert.ok(d01Goals[0].valid_to !== '');
  assert.equal(d01Goals[1].valid_to, '');

  // Nový split = nová plan_version pre CL-D03
  const d03Plans = plans.filter((p) => p.client_id === 'CL-D03');
  assert.ok(d03Plans.some((p) => p.plan_version === 1 && p.valid_to !== ''));
  assert.ok(d03Plans.some((p) => p.plan_version === 2 && p.valid_to === ''));

  // Vypnuté moduly majú výhradne prázdne stĺpce v Denný záznam
  const dailySchema = context.getSheetSchema('Denný záznam');
  for (const modDef of context.COACH_DB_SCHEMA.modules) {
    if (!modDef.dailyFields || modDef.dailyFields.length === 0) continue;
    const disabledClients = mods.filter((m) => m.module === modDef.code && m.enabled === false).map((m) => m.client_id);
    for (const cid of disabledClients) {
      const clientDaily = daily.filter((r) => r.client_id === cid);
      for (const field of modDef.dailyFields) {
        if (!dailySchema.columns.some((c) => c.name === field)) continue;
        for (const row of clientDaily) {
          assert.strictEqual(row[field], '', `Vypnutý modul ${modDef.code} má vyplnené pole ${field} u ${cid} (${row.date})`);
        }
      }
    }
  }
});

test('Brána D: deterministické semienko produkuje identické dáta a strážna validácia odmietne tréning s 0 sériami', () => {
  const run1 = setupDemoSpreadsheet(424242);
  const run2 = setupDemoSpreadsheet(424242);

  const d1 = run1.context.readSheetObjects(run1.ss.getSheetByName('Denný záznam'), 'Denný záznam');
  const d2 = run2.context.readSheetObjects(run2.ss.getSheetByName('Denný záznam'), 'Denný záznam');
  assert.deepEqual(
    JSON.parse(JSON.stringify(d1.map((r) => [r.record_id, r.weight_kg, r.steps, r.kcal]))),
    JSON.parse(JSON.stringify(d2.map((r) => [r.record_id, r.weight_kg, r.steps, r.kcal])))
  );

  // Negatívny test: dokončený tréning s 0 pracovnými sériami musí zlyhať
  assert.throws(
    () => run1.context.validujTreningoveSerie(
      [{ training_id: 'TRN-ZERO-01', completed: true, deleted: false }],
      [{ set_id: 'SET-WU-01', training_id: 'TRN-ZERO-01', set_type: 'Warm-up', completed: true, deleted: false }]
    ),
    /0 sérií|TRN-ZERO-01/
  );
});
