/**
 * Fáza C: Založenie klienta (onboarding), verziovanie cieľov/modulov/plánu a práca s tokenom.
 *
 * Klient si vyberá moduly (technické kódy v hárku Moduly klienta), nikdy nie stĺpce.
 * Schéma sa pre konkrétneho klienta nemení.
 * Token klienta nikdy nepatrí do kódu ani repozitára — iba do PropertiesService.
 */

var CLIENT_TOKEN_PROPERTY_KEY = 'COACH_CLIENT_TOKEN';

function validateObjectAgainstSheetSchema(obj, sheetDef, contextLabel) {
  sheetDef.columns.forEach(function (colDef) {
    var val = Object.prototype.hasOwnProperty.call(obj, colDef.name) ? obj[colDef.name] : '';
    validateValueAgainstColumn(val, colDef, contextLabel);
  });
}

function getRequiredOnboardingSheets(ss) {
  var names = ['Profil klienta', 'Ciele klienta', 'Moduly klienta', 'Predpis tréningu'];
  var out = {};
  names.forEach(function (name) {
    var sheet = ss.getSheetByName(name);
    if (!sheet) {
      throw new Error('Chýba hárok "' + name + '". Najprv spusti generujKostru().');
    }
    out[name] = sheet;
  });
  return out;
}

function normalizeModuleSelection(modulesConfig, validFrom, isDemo, clientId) {
  var allCodes = getAllModuleCodes();
  var codeMap = {};
  allCodes.forEach(function (code) { codeMap[code] = true; });

  var enabledMap = {};
  if (Array.isArray(modulesConfig)) {
    modulesConfig.forEach(function (code) {
      if (!codeMap[code]) {
        throw new Error('Neznámy technický kód modulu: "' + code + '".');
      }
      enabledMap[code] = true;
    });
  } else if (modulesConfig && typeof modulesConfig === 'object') {
    Object.keys(modulesConfig).forEach(function (code) {
      if (!codeMap[code]) {
        throw new Error('Neznámy technický kód modulu: "' + code + '".');
      }
      enabledMap[code] = Boolean(modulesConfig[code]);
    });
  } else {
    throw new Error('Konfigurácia modules musí byť pole zapnutých kódov alebo mapa { code: boolean }.');
  }

  return allCodes.map(function (code) {
    var isEnabled = Object.prototype.hasOwnProperty.call(enabledMap, code) ? enabledMap[code] : false;
    return {
      client_id: clientId,
      module: code,
      enabled: isEnabled,
      valid_from: toIsoDate(validFrom),
      valid_to: '',
      is_demo: Boolean(isDemo),
    };
  });
}

function normalizeTrainingPlanRows(trainingPlan, clientId, defaultValidFrom, isDemo) {
  if (!trainingPlan) return [];
  var rows = [];
  var planVersion = Number(trainingPlan.plan_version || 1);
  if (!isFinite(planVersion) || planVersion < 1 || Math.floor(planVersion) !== planVersion) {
    throw new Error('Neplatná plan_version: ' + trainingPlan.plan_version);
  }
  var validFrom = toIsoDate(trainingPlan.valid_from || defaultValidFrom);
  var sessions = trainingPlan.sessions || [];
  var seenKeys = {};

  sessions.forEach(function (session) {
    var trainingName = session.training_name;
    if (!isFilled(trainingName)) {
      throw new Error('Tréningová jednotka v predpise nemá training_name.');
    }
    var exercises = session.exercises || [];
    exercises.forEach(function (ex, idx) {
      var row = {
        plan_version: planVersion,
        client_id: clientId,
        training_name: trainingName,
        exercise_id: ex.exercise_id,
        exercise_name: ex.exercise_name,
        exercise_order: isFilled(ex.exercise_order) ? ex.exercise_order : idx + 1,
        prescribed_sets: ex.prescribed_sets,
        rep_range_min: isFilled(ex.rep_range_min) ? ex.rep_range_min : '',
        rep_range_max: isFilled(ex.rep_range_max) ? ex.rep_range_max : '',
        weight_increment_kg: isFilled(ex.weight_increment_kg) ? ex.weight_increment_kg : '',
        machine_settings: isFilled(ex.machine_settings) ? ex.machine_settings : '',
        valid_from: validFrom,
        valid_to: isFilled(ex.valid_to) ? toIsoDate(ex.valid_to) : '',
        is_demo: Boolean(isDemo),
      };
      var key = buildCompositeKey(row, ['plan_version', 'client_id', 'training_name', 'exercise_id']);
      if (seenKeys[key]) {
        throw new Error('Duplicitný cvik v predpise tréningu: ' + key);
      }
      seenKeys[key] = true;
      rows.push(row);
    });
  });

  return rows;
}

/**
 * Založí nového klienta do pripraveného zošita.
 * Ak client_id už existuje, zlyhá kontrolovane skôr než zapíše jediný riadok.
 */
function zaloziKlienta(config, ss) {
  var targetSs = ss || SpreadsheetApp.getActiveSpreadsheet();
  if (!targetSs) {
    throw new Error('Nie je dostupný cieľový Google Sheet.');
  }
  if (!config || typeof config !== 'object') {
    throw new Error('Chýba config objekt pre zaloziKlienta(config).');
  }

  var sheets = getRequiredOnboardingSheets(targetSs);
  var profileDef = getSheetSchema('Profil klienta');
  var goalDef = getSheetSchema('Ciele klienta');
  var moduleDef = getSheetSchema('Moduly klienta');
  var planDef = getSheetSchema('Predpis tréningu');

  var p = config.profile || config;
  var clientId = p.client_id;
  if (!isFilled(clientId) || typeof clientId !== 'string') {
    throw new Error('Chýba povinné client_id.');
  }

  var existingProfiles = readSheetObjects(sheets['Profil klienta'], profileDef);
  var alreadyExists = existingProfiles.some(function (row) { return row.client_id === clientId; });
  if (alreadyExists) {
    throw new Error('Klient s client_id "' + clientId + '" už existuje. Opakované založenie bolo odmietnuté.');
  }

  var isDemo = Boolean(config.is_demo !== undefined ? config.is_demo : p.is_demo);
  var goalConfig = config.goal;
  if (!goalConfig || typeof goalConfig !== 'object') {
    throw new Error('Chýba konfigurácia počiatočného cieľa (config.goal).');
  }
  var validFrom = toIsoDate(goalConfig.valid_from || config.valid_from || p.start_date);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(validFrom)) {
    throw new Error('Chýba platný dátum valid_from (YYYY-MM-DD) pre klienta "' + clientId + '".');
  }

  var createdAt = config.created_at || makeTimestamp(validFrom, '08:00:00');
  var updatedAt = config.updated_at || createdAt;

  var profileRow = {
    client_id: clientId,
    name: p.name,
    sex: p.sex,
    birth_year: p.birth_year,
    height_cm: p.height_cm,
    start_weight_kg: p.start_weight_kg,
    target_weight_kg: isFilled(p.target_weight_kg) ? p.target_weight_kg : goalConfig.target_weight_kg,
    goal_type: p.goal_type,
    training_days: p.training_days,
    timezone: p.timezone || COACH_DB_SCHEMA.timeZone,
    units: p.units || 'metrické',
    coach_tone: isFilled(p.coach_tone) ? p.coach_tone : '',
    created_at: createdAt,
    updated_at: updatedAt,
    is_demo: isDemo,
  };
  validateObjectAgainstSheetSchema(profileRow, profileDef, 'Profil klienta:' + clientId);

  if (!isFilled(goalConfig.kcal_training_day) || !isFilled(goalConfig.kcal_rest_day)) {
    throw new Error('Cieľ musí obsahovať oddelené kcal_training_day aj kcal_rest_day.');
  }

  var goalRow = {
    goal_id: goalConfig.goal_id || ('GOAL-' + clientId.replace(/^CL-/, '') + '-V1'),
    client_id: clientId,
    valid_from: validFrom,
    valid_to: isFilled(goalConfig.valid_to) ? toIsoDate(goalConfig.valid_to) : '',
    step_goal: goalConfig.step_goal,
    sleep_goal_min: goalConfig.sleep_goal_min,
    training_sessions_per_week: goalConfig.training_sessions_per_week,
    kcal_training_day: goalConfig.kcal_training_day,
    kcal_rest_day: goalConfig.kcal_rest_day,
    protein_g_goal: goalConfig.protein_g_goal,
    target_weight_kg: isFilled(goalConfig.target_weight_kg) ? goalConfig.target_weight_kg : profileRow.target_weight_kg,
    created_at: createdAt,
    updated_at: updatedAt,
    is_demo: isDemo,
  };
  validateObjectAgainstSheetSchema(goalRow, goalDef, 'Ciele klienta:' + goalRow.goal_id);

  var existingGoals = readSheetObjects(sheets['Ciele klienta'], goalDef);
  if (existingGoals.some(function (g) { return g.goal_id === goalRow.goal_id; })) {
    throw new Error('Cieľ s goal_id "' + goalRow.goal_id + '" už existuje.');
  }

  var moduleRows = normalizeModuleSelection(config.modules || {}, validFrom, isDemo, clientId);
  moduleRows.forEach(function (mr) {
    validateObjectAgainstSheetSchema(mr, moduleDef, 'Moduly klienta:' + clientId + ':' + mr.module);
  });

  var planRows = normalizeTrainingPlanRows(config.trainingPlan, clientId, validFrom, isDemo);
  planRows.forEach(function (pr) {
    validateObjectAgainstSheetSchema(pr, planDef, 'Predpis tréningu:' + clientId + ':' + pr.exercise_id);
  });

  // Zápis až po úspešnej validácii všetkých riadkov (žiadny polovičný onboarding)
  appendSchemaRows(sheets['Profil klienta'], profileDef, [profileRow]);
  appendSchemaRows(sheets['Ciele klienta'], goalDef, [goalRow]);
  appendSchemaRows(sheets['Moduly klienta'], moduleDef, moduleRows);
  if (planRows.length > 0) {
    appendSchemaRows(sheets['Predpis tréningu'], planDef, planRows);
  }

  return {
    client_id: clientId,
    goal_id: goalRow.goal_id,
    profileRows: 1,
    goalRows: 1,
    moduleRows: moduleRows.length,
    planRows: planRows.length,
  };
}

/**
 * Pridá novú verziu cieľa pre klienta bez spätného prepisu starých týždňov.
 * Predchádzajúcemu otvorenému cieľu uzavrie valid_to na (nový valid_from - 1 deň).
 */
function pridajVerziuCiela(clientId, newGoal, ss) {
  var targetSs = ss || SpreadsheetApp.getActiveSpreadsheet();
  var sheet = targetSs.getSheetByName('Ciele klienta');
  var goalDef = getSheetSchema('Ciele klienta');
  var goals = readSheetObjects(sheet, goalDef);

  var validFrom = toIsoDate(newGoal.valid_from);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(validFrom)) {
    throw new Error('Nový cieľ musí mať platný valid_from (YYYY-MM-DD).');
  }
  if (goals.some(function (g) { return g.goal_id === newGoal.goal_id; })) {
    throw new Error('goal_id "' + newGoal.goal_id + '" už existuje.');
  }
  if (goals.some(function (g) { return g.client_id === clientId && g.valid_from === validFrom; })) {
    throw new Error('Pre klienta "' + clientId + '" už existuje cieľ s valid_from ' + validFrom + '.');
  }

  var clientGoals = goals
    .filter(function (g) { return g.client_id === clientId; })
    .sort(function (a, b) { return a.valid_from.localeCompare(b.valid_from); });

  var updatedAt = newGoal.updated_at || makeTimestamp(validFrom, '08:00:00');
  var previousOpen = null;
  for (var i = clientGoals.length - 1; i >= 0; i -= 1) {
    if (!isFilled(clientGoals[i].valid_to) && clientGoals[i].valid_from < validFrom) {
      previousOpen = clientGoals[i];
      break;
    }
  }

  var isDemo = newGoal.is_demo !== undefined ? Boolean(newGoal.is_demo) : (previousOpen ? Boolean(previousOpen.is_demo) : false);
  var row = {
    goal_id: newGoal.goal_id,
    client_id: clientId,
    valid_from: validFrom,
    valid_to: isFilled(newGoal.valid_to) ? toIsoDate(newGoal.valid_to) : '',
    step_goal: newGoal.step_goal,
    sleep_goal_min: newGoal.sleep_goal_min,
    training_sessions_per_week: newGoal.training_sessions_per_week,
    kcal_training_day: newGoal.kcal_training_day,
    kcal_rest_day: newGoal.kcal_rest_day,
    protein_g_goal: newGoal.protein_g_goal,
    target_weight_kg: newGoal.target_weight_kg,
    created_at: newGoal.created_at || updatedAt,
    updated_at: updatedAt,
    is_demo: isDemo,
  };
  validateObjectAgainstSheetSchema(row, goalDef, 'Ciele klienta:' + row.goal_id);

  if (previousOpen) {
    var closedDate = addDaysIso(validFrom, -1);
    var validToCol = goalDef.columns.map(function (c) { return c.name; }).indexOf('valid_to') + 1;
    var updatedAtCol = goalDef.columns.map(function (c) { return c.name; }).indexOf('updated_at') + 1;
    sheet.getRange(previousOpen._rowIndex, validToCol, 1, 1).setValue(closedDate);
    sheet.getRange(previousOpen._rowIndex, updatedAtCol, 1, 1).setValue(updatedAt);
  }

  appendSchemaRows(sheet, goalDef, [row]);
  return row;
}

/**
 * Verziovaná zmena jedného modulu pre klienta (nikdy nemaže históriu).
 */
function zmenModulKlienta(clientId, moduleCode, enabled, validFrom, ss, isDemo) {
  var targetSs = ss || SpreadsheetApp.getActiveSpreadsheet();
  if (!getModuleDefinition(moduleCode)) {
    throw new Error('Neznámy technický kód modulu: "' + moduleCode + '".');
  }
  var sheet = targetSs.getSheetByName('Moduly klienta');
  var modDef = getSheetSchema('Moduly klienta');
  var rows = readSheetObjects(sheet, modDef);
  var newValidFrom = toIsoDate(validFrom);

  var matching = rows
    .filter(function (r) { return r.client_id === clientId && r.module === moduleCode; })
    .sort(function (a, b) { return a.valid_from.localeCompare(b.valid_from); });

  if (matching.some(function (r) { return r.valid_from === newValidFrom; })) {
    throw new Error('Modul "' + moduleCode + '" pre klienta "' + clientId + '" už má záznam s valid_from ' + newValidFrom + '.');
  }

  var prevOpen = null;
  for (var i = matching.length - 1; i >= 0; i -= 1) {
    if (!isFilled(matching[i].valid_to) && matching[i].valid_from < newValidFrom) {
      prevOpen = matching[i];
      break;
    }
  }
  if (prevOpen) {
    var validToCol = modDef.columns.map(function (c) { return c.name; }).indexOf('valid_to') + 1;
    sheet.getRange(prevOpen._rowIndex, validToCol, 1, 1).setValue(addDaysIso(newValidFrom, -1));
  }

  var newRow = {
    client_id: clientId,
    module: moduleCode,
    enabled: Boolean(enabled),
    valid_from: newValidFrom,
    valid_to: '',
    is_demo: isDemo !== undefined ? Boolean(isDemo) : (prevOpen ? Boolean(prevOpen.is_demo) : false),
  };
  validateObjectAgainstSheetSchema(newRow, modDef, 'Moduly klienta:' + clientId + ':' + moduleCode);
  appendSchemaRows(sheet, modDef, [newRow]);
  return newRow;
}

/**
 * Nový tréningový split = nová plan_version; staré tréningy a starý split klientovi zostávajú.
 */
function pridajVerziuTreningovehoPlanu(clientId, newPlan, ss, isDemo) {
  var targetSs = ss || SpreadsheetApp.getActiveSpreadsheet();
  var sheet = targetSs.getSheetByName('Predpis tréningu');
  var planDef = getSheetSchema('Predpis tréningu');
  var existing = readSheetObjects(sheet, planDef);

  var newVersion = Number(newPlan.plan_version);
  var newValidFrom = toIsoDate(newPlan.valid_from);
  if (!isFinite(newVersion) || newVersion < 1 || Math.floor(newVersion) !== newVersion) {
    throw new Error('Neplatná plan_version: ' + newPlan.plan_version);
  }
  if (existing.some(function (r) { return r.client_id === clientId && Number(r.plan_version) === newVersion; })) {
    throw new Error('Klient "' + clientId + '" už má plan_version ' + newVersion + '.');
  }

  var demoFlag = isDemo !== undefined ? Boolean(isDemo) : false;
  var newRows = normalizeTrainingPlanRows(newPlan, clientId, newValidFrom, demoFlag);
  if (newRows.length === 0) {
    throw new Error('Nový tréningový plán musí obsahovať aspoň jeden cvik.');
  }
  newRows.forEach(function (pr) {
    validateObjectAgainstSheetSchema(pr, planDef, 'Predpis tréningu:' + clientId + ':' + pr.exercise_id);
  });

  var validToCol = planDef.columns.map(function (c) { return c.name; }).indexOf('valid_to') + 1;
  var closeDate = addDaysIso(newValidFrom, -1);
  existing.forEach(function (r) {
    if (r.client_id === clientId && !isFilled(r.valid_to) && r.valid_from < newValidFrom) {
      sheet.getRange(r._rowIndex, validToCol, 1, 1).setValue(closeDate);
    }
  });

  appendSchemaRows(sheet, planDef, newRows);
  return { client_id: clientId, plan_version: newVersion, rowsAdded: newRows.length };
}

/**
 * Správa klientského tokenu výhradne cez PropertiesService (nikdy v kóde ani v repozitári).
 */
function nastavKlientskyToken(token) {
  if (!isFilled(token) || typeof token !== 'string' || token.trim().length < 16) {
    throw new Error('Token musí byť neprázdny reťazec s dĺžkou aspoň 16 znakov.');
  }
  PropertiesService.getScriptProperties().setProperty(CLIENT_TOKEN_PROPERTY_KEY, token.trim());
  return true;
}

function ziskajKlientskyToken() {
  return PropertiesService.getScriptProperties().getProperty(CLIENT_TOKEN_PROPERTY_KEY);
}

function overKlientskyToken(candidateToken) {
  var expected = ziskajKlientskyToken();
  if (!expected || !isFilled(candidateToken)) return false;
  var a = String(expected);
  var b = String(candidateToken);
  if (a.length !== b.length) return false;
  var diff = 0;
  for (var i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function odstranKlientskyToken() {
  PropertiesService.getScriptProperties().deleteProperty(CLIENT_TOKEN_PROPERTY_KEY);
  return true;
}
