'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createMockSpreadsheet, loadGasContext } = require('./helpers/gas-runtime');

test('Brána F: Coach Summary každého demo klienta je striktne izolovaný, kompletný a má rozumnú dĺžku', () => {
  const ss = createMockSpreadsheet(['Hárok1']);
  const { context } = loadGasContext({ spreadsheet: ss });
  context.generujKostru(ss, { validationRows: 500 });
  context.generujDemoData(ss, { seed: 20261026, startDate: '2026-10-26', weeks: 8 });
  context.prepocitajVsetko(ss);

  const profiles = context.readSheetObjects(ss.getSheetByName('Profil klienta'), 'Profil klienta');
  assert.equal(profiles.length, 3);

  const requiredSections = [
    '## 1. Profil klienta',
    '## 2. Aktuálny cieľ',
    '## 3. Zapnuté moduly',
    '## 4. Posledných 28 dní',
    '## 5. Týždenné reporty',
    '## 6. Tréningový súhrn',
    '## 7. Aktuálne pracovné váhy',
    '## 8. Bolesti a spúšťače',
    '## 9. Jeden fokus na ďalší týždeň',
  ];

  for (const p of profiles) {
    const res = context.generujCoachSummary(ss, p.client_id);

    // Dĺžka pre zdroj Gemini Notebook
    assert.ok(res.length >= 500 && res.length <= 12000, `Neprimeraná dĺžka summary pre ${p.client_id}: ${res.length}`);
    assert.equal(res.isolation.ok, true);
    assert.deepEqual(Array.from(res.isolation.leaks), []);

    // Obsahuje vlastné ID a meno a všetkých 9 sekcií
    assert.ok(res.text.includes(p.client_id));
    assert.ok(res.text.includes(p.name));
    for (const sec of requiredSections) {
      assert.ok(res.text.includes(sec), `Chýba sekcia "${sec}" pre ${p.client_id}`);
    }

    // Neobsahuje žiadne cudzie client_id ani mená
    for (const other of profiles) {
      if (other.client_id === p.client_id) continue;
      assert.equal(res.text.includes(other.client_id), false, `Únik ${other.client_id} v texte ${p.client_id}`);
      assert.equal(res.text.includes(other.name), false, `Únik ${other.name} v texte ${p.client_id}`);
      assert.ok(res.rows.every((r) => r.client_id === p.client_id));
    }

    // Klient CL-D03 má mať v texte epizódu bolesti ramena aj verziu plánu v2
    if (p.client_id === 'CL-D03') {
      assert.match(res.text, /Pravé rameno/);
      assert.match(res.text, /plan_version: 2/);
    }
  }

  // Overenie, že v hárku Coach Summary sú uložené bloky pre všetkých 3 klientov oddelene
  const stored = context.readSheetObjects(ss.getSheetByName('Coach Summary'), 'Coach Summary');
  assert.ok(stored.length > 30);
  for (const p of profiles) {
    assert.ok(stored.filter((r) => r.client_id === p.client_id).length >= 10);
  }
});

test('Brána F: strážna kontrola overIzolaciuCoachSummary odhalí únik cudzieho ID alebo mena', () => {
  const { context } = loadGasContext();
  const profiles = [
    { client_id: 'CL-D01', name: 'Peter Novotný' },
    { client_id: 'CL-D02', name: 'Zuzana Králová' },
  ];
  const bad = context.overIzolaciuCoachSummary(
    'Poznámka o Zuzana Králová a CL-D02',
    [{ client_id: 'CL-D01' }],
    'CL-D01',
    profiles
  );
  assert.equal(bad.ok, false);
  assert.ok(bad.leaks.length >= 2);
});
