/**
 * Vstupné body a menu pre Google Sheets (Apps Script V8).
 *
 * Bezpečnostná poznámka:
 * - Pred spustením nad produkčným zošitom si vždy over aktívny Spreadsheet.
 * - Token klienta sa nastavuje výhradne cez PropertiesService (Project Settings -> Script Properties),
 *   nikdy nie priamo v tomto súbore.
 */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Coach DB')
    .addItem('1. Vytvoriť / overiť kostru (idempotentne)', 'spustitGenerovanieKostry')
    .addItem('2. Prepočítať reporty a prehľad', 'spustitPrepocetReportov')
    .addSeparator()
    .addItem('DEMO: Naplniť demo dáta (len testovací zošit)', 'spustitDemoRezimu')
    .addToUi();
}

function spustitGenerovanieKostry() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var res = generujKostru(ss);
  Logger.log('generujKostru: ' + JSON.stringify(res));
  return res;
}

function spustitDemoRezimu() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var kostra = generujKostru(ss);
  var demo = generujDemoData(ss, { seed: 20261026, startDate: '2026-10-26', weeks: 8 });
  var calc = prepocitajVsetko(ss);
  var profiles = readSheetObjects(ss.getSheetByName('Profil klienta'), 'Profil klienta');
  var summaries = profiles.map(function (p) {
    var s = generujCoachSummary(ss, p.client_id);
    return { client_id: p.client_id, length: s.length, isolationOk: s.isolation.ok };
  });
  var out = { kostra: kostra, demo: demo, calc: calc, summaries: summaries };
  Logger.log('spustitDemoRezimu: ' + JSON.stringify(out));
  return out;
}

function spustitPrepocetReportov() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var res = prepocitajVsetko(ss);
  Logger.log('prepocitajVsetko: ' + JSON.stringify(res));
  return res;
}

function spustitCoachSummaryPreKlienta(clientId) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var res = generujCoachSummary(ss, clientId);
  Logger.log('Coach Summary (' + clientId + '): ' + res.length + ' znakov, izolácia OK=' + res.isolation.ok);
  return res;
}
