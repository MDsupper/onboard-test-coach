'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function cloneValue(value) {
  if (value instanceof Date) {
    return new Date(value.getTime());
  }
  return value;
}

class MockDataValidationRule {
  constructor(spec) {
    this.type = spec.type;
    this.args = spec.args;
    this.allowInvalid = spec.allowInvalid;
    this.showDropdown = spec.showDropdown;
    this.helpText = spec.helpText;
  }

  getCriteriaType() {
    return this.type;
  }

  getCriteriaValues() {
    return this.args;
  }

  getAllowInvalid() {
    return this.allowInvalid;
  }
}

class MockDataValidationBuilder {
  constructor() {
    this._type = null;
    this._args = [];
    this._allowInvalid = false;
    this._showDropdown = true;
    this._helpText = '';
  }

  requireValueInList(values, showDropdown = true) {
    this._type = 'VALUE_IN_LIST';
    this._args = [Array.from(values), showDropdown];
    this._showDropdown = showDropdown;
    return this;
  }

  requireNumberBetween(start, end) {
    this._type = 'NUMBER_BETWEEN';
    this._args = [start, end];
    return this;
  }

  requireCheckbox() {
    this._type = 'CHECKBOX';
    this._args = [];
    return this;
  }

  requireDate() {
    this._type = 'DATE_IS_VALID_DATE';
    this._args = [];
    return this;
  }

  setAllowInvalid(allow) {
    this._allowInvalid = Boolean(allow);
    return this;
  }

  setHelpText(text) {
    this._helpText = String(text || '');
    return this;
  }

  build() {
    return new MockDataValidationRule({
      type: this._type,
      args: this._args,
      allowInvalid: this._allowInvalid,
      showDropdown: this._showDropdown,
      helpText: this._helpText,
    });
  }
}

class MockFilter {
  constructor(sheet, range) {
    this._sheet = sheet;
    this._range = range;
  }

  getRange() {
    return this._range;
  }

  remove() {
    this._sheet._spreadsheet._recordMutation('removeFilter', this._sheet.getName());
    this._sheet._filter = null;
  }
}

class MockRange {
  constructor(sheet, row, col, numRows, numCols) {
    this._sheet = sheet;
    this._row = row;
    this._col = col;
    this._numRows = numRows;
    this._numCols = numCols;
  }

  getRow() {
    return this._row;
  }

  getColumn() {
    return this._col;
  }

  getNumRows() {
    return this._numRows;
  }

  getNumColumns() {
    return this._numCols;
  }

  getLastRow() {
    return this._row + this._numRows - 1;
  }

  getLastColumn() {
    return this._col + this._numCols - 1;
  }

  getValues() {
    const out = [];
    for (let r = 0; r < this._numRows; r += 1) {
      const rowIdx = this._row - 1 + r;
      const srcRow = this._sheet._data[rowIdx] || [];
      const rowOut = [];
      for (let c = 0; c < this._numCols; c += 1) {
        const colIdx = this._col - 1 + c;
        rowOut.push(colIdx < srcRow.length ? cloneValue(srcRow[colIdx]) : '');
      }
      out.push(rowOut);
    }
    return out;
  }

  getValue() {
    return this.getValues()[0][0];
  }

  setValues(values) {
    if (!Array.isArray(values) || values.length !== this._numRows) {
      throw new Error(
        `setValues row count mismatch on ${this._sheet.getName()}: expected ${this._numRows}, got ${values ? values.length : 'null'}`
      );
    }
    this._sheet._ensureSize(this._row + this._numRows - 1, this._col + this._numCols - 1);
    for (let r = 0; r < this._numRows; r += 1) {
      const row = values[r];
      if (!Array.isArray(row) || row.length !== this._numCols) {
        throw new Error(
          `setValues col count mismatch on ${this._sheet.getName()} row ${r}: expected ${this._numCols}, got ${row ? row.length : 'null'}`
        );
      }
      const rowIdx = this._row - 1 + r;
      if (!this._sheet._data[rowIdx]) {
        this._sheet._data[rowIdx] = [];
      }
      for (let c = 0; c < this._numCols; c += 1) {
        this._sheet._data[rowIdx][this._col - 1 + c] = cloneValue(row[c]);
      }
    }
    this._sheet._spreadsheet._recordMutation('setValues', this._sheet.getName());
    return this;
  }

  setValue(value) {
    return this.setValues([[value]]);
  }

  clearContent() {
    for (let r = 0; r < this._numRows; r += 1) {
      const rowIdx = this._row - 1 + r;
      if (!this._sheet._data[rowIdx]) continue;
      for (let c = 0; c < this._numCols; c += 1) {
        this._sheet._data[rowIdx][this._col - 1 + c] = '';
      }
    }
    this._sheet._spreadsheet._recordMutation('clearContent', this._sheet.getName());
    return this;
  }

  setFontWeight(weight) {
    this._setStyleProp('fontWeight', weight);
    return this;
  }

  setBackground(color) {
    this._setStyleProp('background', color);
    return this;
  }

  setFontColor(color) {
    this._setStyleProp('fontColor', color);
    return this;
  }

  setWrap(wrap) {
    this._setStyleProp('wrap', Boolean(wrap));
    return this;
  }

  setVerticalAlignment(align) {
    this._setStyleProp('verticalAlignment', align);
    return this;
  }

  _setStyleProp(key, value) {
    for (let r = 0; r < this._numRows; r += 1) {
      for (let c = 0; c < this._numCols; c += 1) {
        const k = `${this._row - 1 + r}:${this._col - 1 + c}`;
        if (!this._sheet._styles[k]) this._sheet._styles[k] = {};
        this._sheet._styles[k][key] = value;
      }
    }
    this._sheet._spreadsheet._recordMutation(`style:${key}`, this._sheet.getName());
  }

  setDataValidation(rule) {
    const isCheckbox = rule && rule.getCriteriaType && rule.getCriteriaType() === 'CHECKBOX';
    if (isCheckbox) {
      this._sheet._ensureSize(this._row + this._numRows - 1, this._col + this._numCols - 1);
    }
    for (let r = 0; r < this._numRows; r += 1) {
      for (let c = 0; c < this._numCols; c += 1) {
        const rowIdx = this._row - 1 + r;
        const colIdx = this._col - 1 + c;
        const k = `${rowIdx}:${colIdx}`;
        if (rule) {
          this._sheet._validations[k] = rule;
          // Simulácia reálneho správania Google Sheets: checkbox validácia vloží FALSE do prázdnych buniek.
          if (isCheckbox) {
            if (!this._sheet._data[rowIdx]) this._sheet._data[rowIdx] = [];
            const cur = this._sheet._data[rowIdx][colIdx];
            if (cur === '' || cur === null || cur === undefined) {
              this._sheet._data[rowIdx][colIdx] = false;
            }
          }
        } else {
          delete this._sheet._validations[k];
        }
      }
    }
    this._sheet._spreadsheet._recordMutation('setDataValidation', this._sheet.getName());
    return this;
  }

  getDataValidations() {
    const out = [];
    for (let r = 0; r < this._numRows; r += 1) {
      const rowOut = [];
      for (let c = 0; c < this._numCols; c += 1) {
        const k = `${this._row - 1 + r}:${this._col - 1 + c}`;
        rowOut.push(this._sheet._validations[k] || null);
      }
      out.push(rowOut);
    }
    return out;
  }

  setNumberFormat(fmt) {
    for (let r = 0; r < this._numRows; r += 1) {
      for (let c = 0; c < this._numCols; c += 1) {
        const k = `${this._row - 1 + r}:${this._col - 1 + c}`;
        this._sheet._numberFormats[k] = fmt;
      }
    }
    this._sheet._spreadsheet._recordMutation('setNumberFormat', this._sheet.getName());
    return this;
  }

  getNumberFormats() {
    const out = [];
    for (let r = 0; r < this._numRows; r += 1) {
      const rowOut = [];
      for (let c = 0; c < this._numCols; c += 1) {
        const k = `${this._row - 1 + r}:${this._col - 1 + c}`;
        rowOut.push(this._sheet._numberFormats[k] || '');
      }
      out.push(rowOut);
    }
    return out;
  }

  createFilter() {
    this._sheet._filter = new MockFilter(this._sheet, this);
    this._sheet._spreadsheet._recordMutation('createFilter', this._sheet.getName());
    return this._sheet._filter;
  }

  autoResizeColumn() {
    return this;
  }
}

class MockSheet {
  constructor(spreadsheet, name) {
    this._spreadsheet = spreadsheet;
    this._name = name;
    this._data = [];
    this._frozenRows = 0;
    this._filter = null;
    this._maxRows = 1000;
    this._maxCols = 26;
    this._validations = {};
    this._numberFormats = {};
    this._styles = {};
    this._colWidths = {};
  }

  _ensureSize(minRows, minCols) {
    if (minRows > this._maxRows) this._maxRows = minRows;
    if (minCols > this._maxCols) this._maxCols = minCols;
  }

  getName() {
    return this._name;
  }

  setName(name) {
    this._name = name;
    this._spreadsheet._recordMutation('setName', name);
    return this;
  }

  getMaxRows() {
    return this._maxRows;
  }

  getMaxColumns() {
    return this._maxCols;
  }

  insertColumnsAfter(afterPosition, howMany) {
    this._maxCols += howMany;
    this._spreadsheet._recordMutation('insertColumnsAfter', this._name);
    return this;
  }

  insertRowsAfter(afterPosition, howMany) {
    this._maxRows += howMany;
    this._spreadsheet._recordMutation('insertRowsAfter', this._name);
    return this;
  }

  getLastRow() {
    for (let r = this._data.length - 1; r >= 0; r -= 1) {
      const row = this._data[r];
      if (!row) continue;
      if (row.some((v) => v !== '' && v !== null && v !== undefined)) {
        return r + 1;
      }
    }
    return 0;
  }

  getLastColumn() {
    let maxCol = 0;
    for (let r = 0; r < this._data.length; r += 1) {
      const row = this._data[r];
      if (!row) continue;
      for (let c = row.length - 1; c >= 0; c -= 1) {
        if (row[c] !== '' && row[c] !== null && row[c] !== undefined) {
          if (c + 1 > maxCol) maxCol = c + 1;
          break;
        }
      }
    }
    return maxCol;
  }

  getRange(row, col, numRows = 1, numCols = 1) {
    if (row < 1 || col < 1 || numRows < 1 || numCols < 1) {
      throw new Error(`Invalid getRange(${row}, ${col}, ${numRows}, ${numCols}) on ${this._name}`);
    }
    return new MockRange(this, row, col, numRows, numCols);
  }

  appendRow(values) {
    const nextRow = this.getLastRow() + 1;
    this.getRange(nextRow, 1, 1, values.length).setValues([values]);
    return this;
  }

  setFrozenRows(rows) {
    this._frozenRows = rows;
    this._spreadsheet._recordMutation('setFrozenRows', this._name);
    return this;
  }

  getFrozenRows() {
    return this._frozenRows;
  }

  getFilter() {
    return this._filter;
  }

  setColumnWidth(col, width) {
    this._colWidths[col] = width;
    return this;
  }

  clearContents() {
    this._data = [];
    this._spreadsheet._recordMutation('clearContents', this._name);
    return this;
  }

  deleteRows(rowPosition, howMany) {
    this._data.splice(rowPosition - 1, howMany);
    this._spreadsheet._recordMutation('deleteRows', this._name);
    return this;
  }
}

class MockSpreadsheet {
  constructor(initialSheetNames = ['Hárok1']) {
    this._sheets = initialSheetNames.map((n) => new MockSheet(this, n));
    this._timeZone = 'UTC';
    this._locale = 'en_US';
    this._mutationCount = 0;
    this._mutations = [];
  }

  _recordMutation(type, target) {
    this._mutationCount += 1;
    this._mutations.push({ type, target });
  }

  resetMutationTracking() {
    this._mutationCount = 0;
    this._mutations = [];
  }

  getSheets() {
    return this._sheets.slice();
  }

  getSheetByName(name) {
    return this._sheets.find((s) => s.getName() === name) || null;
  }

  insertSheet(name) {
    if (this.getSheetByName(name)) {
      throw new Error(`Sheet already exists: ${name}`);
    }
    const sheet = new MockSheet(this, name);
    this._sheets.push(sheet);
    this._recordMutation('insertSheet', name);
    return sheet;
  }

  deleteSheet(sheet) {
    const idx = this._sheets.indexOf(sheet);
    if (idx === -1) {
      throw new Error(`Sheet not found for deletion: ${sheet && sheet.getName ? sheet.getName() : sheet}`);
    }
    if (this._sheets.length === 1) {
      throw new Error('Cannot delete the only sheet');
    }
    this._sheets.splice(idx, 1);
    this._recordMutation('deleteSheet', sheet.getName());
  }

  getSpreadsheetTimeZone() {
    return this._timeZone;
  }

  setSpreadsheetTimeZone(tz) {
    this._timeZone = tz;
    this._recordMutation('setSpreadsheetTimeZone', tz);
  }

  getSpreadsheetLocale() {
    return this._locale;
  }

  setSpreadsheetLocale(loc) {
    this._locale = loc;
    this._recordMutation('setSpreadsheetLocale', loc);
  }
}

function createMockPropertiesStore(initial = {}) {
  const store = Object.assign({}, initial);
  return {
    getProperty(key) {
      return Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null;
    },
    setProperty(key, value) {
      store[key] = String(value);
      return this;
    },
    deleteProperty(key) {
      delete store[key];
      return this;
    },
    getProperties() {
      return Object.assign({}, store);
    },
  };
}

function formatDateWithPattern(date, _tz, pattern) {
  const pad = (n) => String(n).padStart(2, '0');
  const y = date.getUTCFullYear();
  const m = pad(date.getUTCMonth() + 1);
  const d = pad(date.getUTCDate());
  const hh = pad(date.getUTCHours());
  const mm = pad(date.getUTCMinutes());
  const ss = pad(date.getUTCSeconds());
  if (pattern === 'yyyy-MM-dd') return `${y}-${m}-${d}`;
  if (pattern === 'HH:mm') return `${hh}:${mm}`;
  if (pattern === 'yyyy-MM-dd HH:mm:ss') return `${y}-${m}-${d} ${hh}:${mm}:${ss}`;
  return `${y}-${m}-${d}T${hh}:${mm}:${ss}Z`;
}

function loadGasContext(options = {}) {
  const appsScriptDir = path.resolve(__dirname, '..', '..', 'apps-script');
  const files = fs
    .readdirSync(appsScriptDir)
    .filter((f) => f.endsWith('.gs'))
    .sort();

  const propsStore = createMockPropertiesStore(options.initialProperties || {});
  const logs = [];
  const activeSpreadsheet = options.spreadsheet || null;

  const sandbox = {
    console,
    Date,
    Math,
    JSON,
    Object,
    Array,
    String,
    Number,
    Boolean,
    RegExp,
    Error,
    Map,
    Set,
    isNaN,
    isFinite,
    parseInt,
    parseFloat,
    SpreadsheetApp: {
      getActiveSpreadsheet() {
        return activeSpreadsheet;
      },
      newDataValidation() {
        return new MockDataValidationBuilder();
      },
      getUi() {
        return {
          createMenu() {
            const menu = {
              addItem() { return menu; },
              addSeparator() { return menu; },
              addToUi() { return menu; },
            };
            return menu;
          },
          alert(msg) {
            logs.push(`ALERT: ${msg}`);
          },
        };
      },
    },
    PropertiesService: {
      getScriptProperties() {
        return propsStore;
      },
    },
    Utilities: {
      formatDate: formatDateWithPattern,
    },
    Logger: {
      log(msg) {
        logs.push(String(msg));
      },
    },
  };

  const context = vm.createContext(sandbox);
  for (const file of files) {
    const fullPath = path.join(appsScriptDir, file);
    const code = fs.readFileSync(fullPath, 'utf8');
    vm.runInContext(code, context, { filename: file });
  }

  return {
    context,
    propsStore,
    logs,
    files,
  };
}

function createMockSpreadsheet(initialSheetNames) {
  return new MockSpreadsheet(initialSheetNames);
}

module.exports = {
  createMockSpreadsheet,
  loadGasContext,
  MockSpreadsheet,
  MockSheet,
  MockRange,
  MockDataValidationRule,
};
