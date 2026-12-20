/**
 * Fáza B: Idempotentný generátor kostry databázy z COACH_DB_SCHEMA.
 *
 * Vytvorí hárky, hlavičky, zmrazený prvý riadok, filtre, validácie, číselné formáty
 * a README dokumentáciu odvodenú priamo zo schémy.
 *
 * Druhé spustenie nič neduplikuje a nič neprepíše (0 mutácií).
 * Ak existujúci hárok má inú hlavičku, okamžite zastaví s jasnou chybou.
 */

var DEFAULT_VALIDATION_ROWS = 500;
var DEFAULT_PLACEHOLDER_SHEET_NAMES = ['Hárok1', 'Sheet1', 'List 1', 'List1'];

function buildDataValidationRule(colDef, opts) {
  if (typeof SpreadsheetApp === 'undefined' || !SpreadsheetApp.newDataValidation) {
    return null;
  }
  var includeCheckbox = Boolean(opts && opts.applyCheckboxesToEmptyRows);
  if (colDef.type === 'enum' && Array.isArray(colDef.values) && colDef.values.length > 0) {
    return SpreadsheetApp.newDataValidation()
      .requireValueInList(colDef.values, true)
      .setAllowInvalid(false)
      .build();
  }
  if ((colDef.type === 'integer' || colDef.type === 'number') && Array.isArray(colDef.range)) {
    return SpreadsheetApp.newDataValidation()
      .requireNumberBetween(colDef.range[0], colDef.range[1])
      .setAllowInvalid(false)
      .build();
  }
  if (colDef.type === 'boolean') {
    // V Google Sheets vkladá checkbox validácia do prázdnych buniek hodnotu FALSE,
    // čo porušuje pravidlo „prázdna hodnota nie je nula/FALSE“ a nafukuje getLastRow().
    // Preto ju na prázdne riadky kostry dávame len na výslovné želanie.
    if (!includeCheckbox) {
      return null;
    }
    return SpreadsheetApp.newDataValidation()
      .requireCheckbox()
      .setAllowInvalid(false)
      .build();
  }
  if (colDef.type === 'date') {
    return SpreadsheetApp.newDataValidation()
      .requireDate()
      .setAllowInvalid(false)
      .build();
  }
  return null;
}

function verifyExistingHeader(sheet, sheetDef) {
  var expected = sheetDef.columns.map(function (c) { return c.name; });
  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();
  if (lastRow === 0 || lastCol === 0) {
    return { status: 'empty', expected: expected, actual: [] };
  }
  var readCols = Math.max(lastCol, expected.length);
  var rawRow = sheet.getRange(1, 1, 1, readCols).getValues()[0];
  var actual = trimTrailingEmpty(rawRow).map(function (v) { return String(v); });
  if (actual.length === 0) {
    return { status: 'empty', expected: expected, actual: [] };
  }

  var maxLen = Math.max(expected.length, actual.length);
  for (var i = 0; i < maxLen; i += 1) {
    if (expected[i] !== actual[i]) {
      throw new Error(
        'Nesúlad hlavičky v hárku "' + sheetDef.name + '" v stĺpci ' + (i + 1) +
        ': očakávané="' + (expected[i] !== undefined ? expected[i] : '<koniec>') + '"' +
        ', nájdené="' + (actual[i] !== undefined ? actual[i] : '<koniec>') + '". ' +
        'Generátor bol zastavený bez prepísania dát.'
      );
    }
  }
  return { status: 'match', expected: expected, actual: actual };
}

function ensureColumnCapacity(sheet, requiredCols) {
  var currentMaxCols = sheet.getMaxColumns();
  if (currentMaxCols < requiredCols) {
    sheet.insertColumnsAfter(currentMaxCols, requiredCols - currentMaxCols);
  }
}

function applyHeaderAndStyling(sheet, sheetDef) {
  var headers = sheetDef.columns.map(function (c) { return c.name; });
  ensureColumnCapacity(sheet, headers.length);
  var headerRange = sheet.getRange(1, 1, 1, headers.length);
  headerRange.setValues([headers]);
  headerRange.setFontWeight('bold');
  headerRange.setBackground('#1F2937');
  headerRange.setFontColor('#FFFFFF');
  headerRange.setWrap(true);
}

function applyValidationsAndFormats(sheet, sheetDef, validationRows, opts) {
  if (sheetDef.name === 'README') {
    return;
  }
  for (var i = 0; i < sheetDef.columns.length; i += 1) {
    var colDef = sheetDef.columns[i];
    var colIndex = i + 1;
    var rule = buildDataValidationRule(colDef, opts);
    if (rule) {
      sheet.getRange(2, colIndex, validationRows, 1).setDataValidation(rule);
    }
    if (colDef.numberFormat) {
      sheet.getRange(2, colIndex, validationRows, 1).setNumberFormat(colDef.numberFormat);
    }
  }
}

function buildReadmeRowsFromSchema(schema) {
  var rows = [];
  schema.sheets.forEach(function (sheetDef) {
    rows.push([
      sheetDef.name,
      sheetDef.purpose,
      sheetDef.primaryKey.join(' + '),
      sheetDef.relations || '',
    ]);
  });
  rows.push(['', '', '', '']);
  rows.push(['Metodické pravidlo / Návod', 'Popis a postup', '', '']);
  schema.methodologyRules.forEach(function (pair) {
    rows.push([pair[0], pair[1], '', '']);
  });
  rows.push(['', '', '', '']);
  rows.push(['Katalóg modulov (technický kód)', 'Názov', 'Jadro', 'Stĺpce v Dennom zázname']);
  schema.modules.forEach(function (mod) {
    rows.push([
      mod.code,
      mod.label,
      mod.core ? 'Áno' : 'Nie',
      (mod.dailyFields || []).join(', '),
    ]);
  });
  return rows;
}

function populateReadmeSheet(sheet, schema) {
  var rows = buildReadmeRowsFromSchema(schema);
  sheet.getRange(2, 1, rows.length, 4).setValues(rows);
  sheet.getRange(2, 1, rows.length, 4).setWrap(true);
}

/**
 * Hlavný generátor kostry databázy.
 * @param {Spreadsheet} [ss] Cieľový Google Sheet (predvolene aktívny).
 * @param {Object} [options] { validationRows?: number, schema?: Object, removeEmptyDefaultSheet?: boolean, applyCheckboxesToEmptyRows?: boolean }
 */
function generujKostru(ss, options) {
  var targetSs = ss || SpreadsheetApp.getActiveSpreadsheet();
  if (!targetSs) {
    throw new Error('Nie je dostupný cieľový Google Sheet.');
  }
  var opts = options || {};
  var schema = opts.schema || COACH_DB_SCHEMA;
  var validationRows = typeof opts.validationRows === 'number' ? opts.validationRows : DEFAULT_VALIDATION_ROWS;
  var removeEmptyDefault = opts.removeEmptyDefaultSheet !== false;
  var validationOpts = { applyCheckboxesToEmptyRows: Boolean(opts.applyCheckboxesToEmptyRows) };

  var validation = validateSchemaDefinition(schema);
  if (!validation.valid) {
    throw new Error('Schéma nie je platná: ' + validation.errors.join(' | '));
  }

  var actions = [];
  var createdSheets = [];
  var updatedSheets = [];
  var unchangedSheets = [];

  // Najprv overíme VŠETKY existujúce hlavičky, aby sa zošit nezmenil čiastočne pri chybe!
  schema.sheets.forEach(function (sheetDef) {
    var existing = targetSs.getSheetByName(sheetDef.name);
    if (existing) {
      verifyExistingHeader(existing, sheetDef);
    }
  });

  if (targetSs.getSpreadsheetLocale && targetSs.setSpreadsheetLocale && targetSs.getSpreadsheetLocale() !== schema.locale) {
    targetSs.setSpreadsheetLocale(schema.locale);
    actions.push('locale:' + schema.locale);
  }
  if (targetSs.getSpreadsheetTimeZone && targetSs.setSpreadsheetTimeZone && targetSs.getSpreadsheetTimeZone() !== schema.timeZone) {
    targetSs.setSpreadsheetTimeZone(schema.timeZone);
    actions.push('timeZone:' + schema.timeZone);
  }

  schema.sheets.forEach(function (sheetDef) {
    var sheet = targetSs.getSheetByName(sheetDef.name);
    if (!sheet) {
      sheet = targetSs.insertSheet(sheetDef.name);
      applyHeaderAndStyling(sheet, sheetDef);
      sheet.setFrozenRows(1);
      sheet.getRange(1, 1, 1, sheetDef.columns.length).createFilter();
      applyValidationsAndFormats(sheet, sheetDef, validationRows, validationOpts);
      if (sheetDef.name === 'README') {
        populateReadmeSheet(sheet, schema);
      }
      createdSheets.push(sheetDef.name);
      actions.push('create:' + sheetDef.name);
      return;
    }

    var check = verifyExistingHeader(sheet, sheetDef);
    var sheetModified = false;

    if (check.status === 'empty') {
      applyHeaderAndStyling(sheet, sheetDef);
      applyValidationsAndFormats(sheet, sheetDef, validationRows, validationOpts);
      if (sheetDef.name === 'README') {
        populateReadmeSheet(sheet, schema);
      }
      sheetModified = true;
      actions.push('init_header:' + sheetDef.name);
    }

    if (sheet.getFrozenRows() !== 1) {
      sheet.setFrozenRows(1);
      sheetModified = true;
      actions.push('freeze:' + sheetDef.name);
    }

    if (!sheet.getFilter()) {
      ensureColumnCapacity(sheet, sheetDef.columns.length);
      sheet.getRange(1, 1, 1, sheetDef.columns.length).createFilter();
      sheetModified = true;
      actions.push('filter:' + sheetDef.name);
    }

    if (sheetModified) {
      updatedSheets.push(sheetDef.name);
    } else {
      unchangedSheets.push(sheetDef.name);
    }
  });

  if (removeEmptyDefault) {
    var schemaNames = {};
    schema.sheets.forEach(function (s) { schemaNames[s.name] = true; });
    DEFAULT_PLACEHOLDER_SHEET_NAMES.forEach(function (placeholderName) {
      if (schemaNames[placeholderName]) return;
      var placeholder = targetSs.getSheetByName(placeholderName);
      if (placeholder && placeholder.getLastRow() === 0 && targetSs.getSheets().length > 1) {
        targetSs.deleteSheet(placeholder);
        actions.push('delete_placeholder:' + placeholderName);
      }
    });
  }

  return {
    totalSheets: targetSs.getSheets().length,
    createdSheets: createdSheets,
    updatedSheets: updatedSheets,
    unchangedSheets: unchangedSheets,
    actions: actions,
    changed: actions.length > 0,
  };
}
