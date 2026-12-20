'use strict';

/**
 * Read-only kontrola zhody názvov hárkov a hlavičiek medzi COACH_DB_SCHEMA
 * a referenčným zošitom „Koučingová databáza klientov v2“.
 *
 * Použitie:
 *   node scripts/check-v2-parity.js            # zavolá `gsheets readonly`
 *   <json> | node scripts/check-v2-parity.js --stdin
 *
 * Nikdy nič nezapisuje — pracuje výhradne read-only.
 */

const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const { loadGasContext } = require('../test/helpers/gas-runtime');

const V2_SPREADSHEET_ID = process.env.V2_SPREADSHEET_ID || '1PVUIAbueuEh5JVvA-ndkDq8lgnwCLBJb0nSm78lCbZw';

function runGsheetsReadonly(args) {
  const out = execFileSync('gsheets', ['readonly', ...args, '--json'], { encoding: 'utf8' });
  return JSON.parse(out);
}

function loadRemoteData() {
  if (process.argv.includes('--stdin')) {
    const raw = fs.readFileSync(0, 'utf8').replace(/^\uFEFF/, '');
    return JSON.parse(raw);
  }
  const sheetNames = runGsheetsReadonly(['list-sheets', V2_SPREADSHEET_ID]).map((s) => s.title);
  const headers = {};
  for (const name of sheetNames) {
    const data = runGsheetsReadonly(['read', V2_SPREADSHEET_ID, `'${name}'!1:1`]);
    headers[name] = (data && data[0]) ? data[0] : [];
  }
  return { sheetNames, headers };
}

function main() {
  const { context } = loadGasContext();
  const schema = context.COACH_DB_SCHEMA;
  const remote = loadRemoteData();

  const schemaSheets = schema.sheets.map((s) => s.name);
  let ok = true;

  if (JSON.stringify(schemaSheets) !== JSON.stringify(remote.sheetNames)) {
    ok = false;
    console.error('MISMATCH sheet list:', { schemaSheets, remoteNames: remote.sheetNames });
  } else {
    console.log(`OK sheet list (${schemaSheets.length} hárkov)`);
  }

  for (const sheetDef of schema.sheets) {
    const expected = sheetDef.columns.map((c) => c.name);
    const actual = remote.headers[sheetDef.name] || [];
    if (JSON.stringify(expected) !== JSON.stringify(actual)) {
      ok = false;
      console.error(`MISMATCH headers in "${sheetDef.name}":`, { expected, actual });
    } else {
      console.log(`OK "${sheetDef.name}" (${expected.length} stĺpcov)`);
    }
  }

  if (!ok) {
    process.exit(1);
  }
  console.log('ALL OK: schéma sa 100 % zhoduje s hlavičkami v2 (read-only kontrola).');
}

main();
