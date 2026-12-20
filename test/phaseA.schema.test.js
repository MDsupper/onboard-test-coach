'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGasContext } = require('./helpers/gas-runtime');

test('Brána A: schéma má 12 hárkov, bez duplicitných stĺpcov, každý hárok má PK a označené required polia', () => {
  const { context } = loadGasContext();
  const report = context.validateSchemaDefinition();

  assert.equal(report.valid, true, `Neplatná schéma: ${report.errors.join('; ')}`);
  assert.equal(report.sheetCount, 12);
  assert.equal(report.columnCount, 225);
  assert.equal(report.moduleCount, 21);

  const schema = context.COACH_DB_SCHEMA;
  for (const sheet of schema.sheets) {
    const names = sheet.columns.map((c) => c.name);
    assert.equal(new Set(names).size, names.length, `Duplicitný stĺpec v ${sheet.name}`);
    assert.ok(sheet.primaryKey.length > 0, `Chýba primaryKey v ${sheet.name}`);
    for (const pk of sheet.primaryKey) {
      const col = sheet.columns.find((c) => c.name === pk);
      assert.ok(col, `PK ${pk} chýba v ${sheet.name}`);
      assert.equal(col.required, true, `PK ${sheet.name}.${pk} musí byť required`);
    }
    for (const col of sheet.columns) {
      assert.equal(typeof col.required, 'boolean', `${sheet.name}.${col.name} nemá boolean required`);
    }
  }
});

test('Brána A: Denný záznam má kľúč client_id + date a neduplikuje dokončenie tréningu', () => {
  const { context } = loadGasContext();
  const daily = context.getSheetSchema('Denný záznam');
  assert.deepEqual(Array.from(daily.primaryKey), ['client_id', 'date']);

  const headers = Array.from(context.getSheetHeaders('Denný záznam'));
  assert.equal(headers.includes('training_completed'), false);
  assert.equal(headers.includes('duration_min'), false);
  assert.equal(headers.includes('session_rpe'), false);

  const workoutHeaders = Array.from(context.getSheetHeaders('Tréningové jednotky'));
  assert.equal(workoutHeaders.includes('completed'), true);
  assert.equal(workoutHeaders.includes('duration_min'), true);
  assert.equal(workoutHeaders.includes('session_rpe'), true);
});

test('Brána A: validateSchemaDefinition odhalí duplicitný stĺpec, chýbajúci kľúč a zakázaný duplicitný stĺpec tréningu', () => {
  const { context } = loadGasContext();
  const broken = JSON.parse(JSON.stringify(context.COACH_DB_SCHEMA));
  broken.sheets[2].columns.push({ name: 'client_id', type: 'string', required: true });
  broken.sheets[1].primaryKey = [];
  broken.sheets[5].columns.push({ name: 'duration_min', type: 'integer', required: false });

  const report = context.validateSchemaDefinition(broken);
  assert.equal(report.valid, false);
  assert.ok(report.errors.some((e) => e.includes('Duplicitný stĺpec')));
  assert.ok(report.errors.some((e) => e.includes('nemá definovaný primaryKey')));
  assert.ok(report.errors.some((e) => e.includes('duration_min')));
});

test('Brána A: Ciele klienta obsahujú oddelené kcal pre tréningový a rest deň a Moduly klienta majú technické kódy', () => {
  const { context } = loadGasContext();
  const goalsHeaders = Array.from(context.getSheetHeaders('Ciele klienta'));
  assert.equal(goalsHeaders.includes('kcal_training_day'), true);
  assert.equal(goalsHeaders.includes('kcal_rest_day'), true);
  assert.equal(goalsHeaders.includes('valid_from'), true);
  assert.equal(goalsHeaders.includes('valid_to'), true);

  const modSheet = context.getSheetSchema('Moduly klienta');
  const modCol = modSheet.columns.find((c) => c.name === 'module');
  assert.equal(modCol.type, 'enum');
  assert.deepEqual(Array.from(modCol.values), Array.from(context.getAllModuleCodes()));
});
