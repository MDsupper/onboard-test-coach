'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createMockSpreadsheet, loadGasContext } = require('./helpers/gas-runtime');

test('Brána B: v prázdnom zošite vznikne 12 hárkov s hlavičkami, zmrazením, filtrami a validáciami', () => {
  const ss = createMockSpreadsheet(['Hárok1']);
  const { context } = loadGasContext({ spreadsheet: ss });

  const res = context.generujKostru(ss, { validationRows: 50 });

  assert.equal(res.totalSheets, 12);
  assert.equal(res.createdSheets.length, 12);
  assert.equal(res.updatedSheets.length, 0);
  assert.equal(res.changed, true);
  assert.equal(ss.getSheetByName('Hárok1'), null, 'Prázdny predvolený hárok má byť odstránený');

  for (const sheetDef of context.COACH_DB_SCHEMA.sheets) {
    const sheet = ss.getSheetByName(sheetDef.name);
    assert.ok(sheet, `Chýba hárok ${sheetDef.name}`);
    assert.equal(sheet.getFrozenRows(), 1, `Hlavička nie je zmrazená na ${sheetDef.name}`);
    assert.ok(sheet.getFilter(), `Chýba filter na ${sheetDef.name}`);

    const expectedHeaders = sheetDef.columns.map((c) => c.name);
    const actualHeaders = sheet.getRange(1, 1, 1, expectedHeaders.length).getValues()[0];
    assert.deepEqual(Array.from(actualHeaders), Array.from(expectedHeaders), `Nesúlad hlavičky na ${sheetDef.name}`);
  }

  // Overenie validácií odvodených zo schémy
  const profileSheet = ss.getSheetByName('Profil klienta');
  const sexRule = profileSheet.getRange(2, 3, 1, 1).getDataValidations()[0][0];
  assert.ok(sexRule);
  assert.equal(sexRule.getCriteriaType(), 'VALUE_IN_LIST');
  assert.deepEqual(sexRule.getCriteriaValues()[0], ['Muž', 'Žena', 'Iné']);

  const modSheet = ss.getSheetByName('Moduly klienta');
  const modRule = modSheet.getRange(2, 2, 1, 1).getDataValidations()[0][0];
  assert.ok(modRule);
  assert.equal(modRule.getCriteriaValues()[0].length, 21);

  const readmeSheet = ss.getSheetByName('README');
  assert.ok(readmeSheet.getLastRow() >= 13, 'README musí obsahovať dokumentáciu odvodenú zo schémy');

  // Overenie, že checkbox validácia nevkladá FALSE do prázdnych riadkov kostry
  const dailySheet = ss.getSheetByName('Denný záznam');
  assert.equal(dailySheet.getLastRow(), 1, 'Prázdny Denný záznam nemá obsahovať FALSE riadky z checkboxov');
  const deletedColIdx = context.getSheetHeaders('Denný záznam').indexOf('deleted') + 1;
  assert.equal(dailySheet.getRange(2, deletedColIdx, 1, 1).getValue(), '');
  assert.equal(dailySheet.getRange(2, deletedColIdx, 1, 1).getDataValidations()[0][0], null);
});

test('Brána B: druhé spustenie skončí bez jedinej zmeny (0 mutácií, plná idempotencia)', () => {
  const ss = createMockSpreadsheet(['Sheet1']);
  const { context } = loadGasContext({ spreadsheet: ss });

  const first = context.generujKostru(ss, { validationRows: 50 });
  assert.equal(first.createdSheets.length, 12);

  ss.resetMutationTracking();
  const second = context.generujKostru(ss, { validationRows: 50 });

  assert.equal(second.changed, false);
  assert.equal(second.createdSheets.length, 0);
  assert.equal(second.updatedSheets.length, 0);
  assert.equal(second.unchangedSheets.length, 12);
  assert.equal(second.totalSheets, 12);
  assert.equal(ss._mutationCount, 0, `Druhé spustenie vykonalo neočakávané mutácie: ${JSON.stringify(ss._mutations)}`);
});

test('Brána B: existujúci hárok s inou hlavičkou zastaví generátor s jasnou chybou a nič neprepíše', () => {
  const ss = createMockSpreadsheet(['Profil klienta']);
  const profileSheet = ss.getSheetByName('Profil klienta');
  profileSheet.getRange(1, 1, 1, 3).setValues([['client_id', 'zle_meno', 'sex']]);
  ss.resetMutationTracking();

  const { context } = loadGasContext({ spreadsheet: ss });

  assert.throws(
    () => context.generujKostru(ss, { validationRows: 20 }),
    /Nesúlad hlavičky.*Profil klienta.*stĺpci 2/
  );
  assert.equal(ss._mutationCount, 0, 'Pri chybe hlavičky sa nesmie nič zapísať ani vytvoriť');
  assert.equal(profileSheet.getRange(1, 2, 1, 1).getValue(), 'zle_meno');
});
