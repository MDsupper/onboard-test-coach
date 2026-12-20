/**
 * Fáza F: Coach Summary — kompaktný kontextový súhrn jedného klienta pre Gemini Notebook.
 *
 * - Gemini Notebook číta len Coach Summary daného klienta, nikdy surovú databázu.
 * - Striktne izoluje všetky údaje na jediný client_id (žiadne cudzie ID ani mená).
 * - Obsahuje: profil, aktuálny cieľ, zapnuté moduly, posledných 28 dní v dôležitých poliach,
 *   týždenné reporty, tréningový súhrn, aktuálne váhy, bolesti a spúšťače, jeden fokus.
 */

function overIzolaciuCoachSummary(text, rows, clientId, allProfiles) {
  var leaks = [];
  var safeText = String(text || '');
  var serializedRows = JSON.stringify(rows || []);

  (rows || []).forEach(function (r) {
    if (r.client_id !== clientId) {
      leaks.push('Cudzí client_id v riadku Coach Summary: ' + r.client_id);
    }
  });

  (allProfiles || []).forEach(function (p) {
    if (p.client_id === clientId) return;
    if (p.client_id && (safeText.indexOf(p.client_id) !== -1 || serializedRows.indexOf(p.client_id) !== -1)) {
      leaks.push('Únik cudzieho client_id: ' + p.client_id);
    }
    if (p.name && (safeText.indexOf(p.name) !== -1 || serializedRows.indexOf(p.name) !== -1)) {
      leaks.push('Únik cudzieho mena: ' + p.name);
    }
  });

  return {
    ok: leaks.length === 0,
    leaks: leaks,
  };
}

function summarizeLast28Days(clientDaily) {
  if (clientDaily.length === 0) {
    return { periodStart: '', periodEnd: '', rows: [], avgWeight: '', avgSteps: '', avgSleep: '', avgProtein: '', avgKcal: '', loggedDays: 0 };
  }
  var periodEnd = clientDaily[clientDaily.length - 1].date;
  var periodStart = addDaysIso(periodEnd, -27);
  var rows28 = clientDaily.filter(function (r) { return r.date >= periodStart && r.date <= periodEnd; });
  var w = meanOfFilled(rows28.map(function (r) { return r.weight_kg; }));
  var st = meanOfFilled(rows28.map(function (r) { return r.steps; }));
  var sl = meanOfFilled(rows28.map(function (r) { return r.sleep_duration_min; }));
  var pr = meanOfFilled(rows28.map(function (r) { return r.protein_g; }));
  var kc = meanOfFilled(rows28.map(function (r) { return r.kcal; }));
  var loggedDays = rows28.filter(function (r) { return isCoreRecordLogged(r); }).length;

  return {
    periodStart: periodStart,
    periodEnd: periodEnd,
    rows: rows28,
    avgWeight: w !== null ? roundTo(w, 1) : '',
    avgSteps: st !== null ? Math.round(st) : '',
    avgSleep: sl !== null ? Math.round(sl) : '',
    avgProtein: pr !== null ? Math.round(pr) : '',
    avgKcal: kc !== null ? Math.round(kc) : '',
    loggedDays: loggedDays,
  };
}

function collectCurrentExerciseWeights(clientSets, workoutById) {
  var latestByExercise = {};
  clientSets.forEach(function (s) {
    if (s.deleted === true || s.set_type !== 'Pracovná' || s.completed !== true) return;
    if (!isFilled(s.weight_kg) || !isFilled(s.reps)) return;
    var w = workoutById[s.training_id];
    var wDate = w ? w.date : '';
    var key = s.exercise_id;
    var prev = latestByExercise[key];
    if (!prev || wDate > prev.date || (wDate === prev.date && (s.weight_kg > prev.weight_kg || (s.weight_kg === prev.weight_kg && s.reps > prev.reps)))) {
      latestByExercise[key] = {
        exercise_id: s.exercise_id,
        exercise_name: s.exercise_name,
        weight_kg: s.weight_kg,
        reps: s.reps,
        estimated_1rm: isFilled(s.estimated_1rm) ? s.estimated_1rm : roundTo(s.weight_kg * (1 + s.reps / 30), 1),
        date: wDate,
        plan_version: s.plan_version,
      };
    }
  });
  return Object.keys(latestByExercise)
    .map(function (k) { return latestByExercise[k]; })
    .sort(function (a, b) { return a.exercise_name.localeCompare(b.exercise_name); });
}

/**
 * Vygeneruje Coach Summary (štruktúrované riadky do hárku + kompaktný text pre Gemini Notebook)
 * striktne pre jedného klienta.
 */
function generujCoachSummary(ss, clientId, options) {
  var targetSs = ss || SpreadsheetApp.getActiveSpreadsheet();
  if (!targetSs) {
    throw new Error('Nie je dostupný cieľový Google Sheet.');
  }
  var opts = options || {};
  var writeToSheet = opts.writeToSheet !== false;
  var singleClientMode = Boolean(opts.singleClientMode);

  var allProfiles = readSheetObjects(targetSs.getSheetByName('Profil klienta'), 'Profil klienta');
  var profile = allProfiles.find(function (p) { return p.client_id === clientId; });
  if (!profile) {
    throw new Error('Klient "' + clientId + '" neexistuje v hárku Profil klienta.');
  }

  // Striktne filtrujeme všetko LEN na clientId a nezmazané riadky
  var goals = readSheetObjects(targetSs.getSheetByName('Ciele klienta'), 'Ciele klienta')
    .filter(function (g) { return g.client_id === clientId; })
    .sort(function (a, b) { return a.valid_from.localeCompare(b.valid_from); });

  var moduleRows = readSheetObjects(targetSs.getSheetByName('Moduly klienta'), 'Moduly klienta')
    .filter(function (m) { return m.client_id === clientId; });

  var daily = readSheetObjects(targetSs.getSheetByName('Denný záznam'), 'Denný záznam')
    .filter(function (r) { return r.client_id === clientId && r.deleted !== true; })
    .sort(function (a, b) { return a.date.localeCompare(b.date); });

  var measures = readSheetObjects(targetSs.getSheetByName('Telesné miery'), 'Telesné miery')
    .filter(function (m) { return m.client_id === clientId && m.deleted !== true; })
    .sort(function (a, b) { return a.measurement_date.localeCompare(b.measurement_date); });

  var workouts = readSheetObjects(targetSs.getSheetByName('Tréningové jednotky'), 'Tréningové jednotky')
    .filter(function (w) { return w.client_id === clientId && w.deleted !== true; })
    .sort(function (a, b) { return a.date.localeCompare(b.date); });

  var sets = readSheetObjects(targetSs.getSheetByName('Cvik a série'), 'Cvik a série')
    .filter(function (s) { return s.client_id === clientId && s.deleted !== true; });

  var reports = readSheetObjects(targetSs.getSheetByName('Týždenný report'), 'Týždenný report')
    .filter(function (r) { return r.client_id === clientId; })
    .sort(function (a, b) { return a.week_start.localeCompare(b.week_start); });

  var workoutById = {};
  workouts.forEach(function (w) { workoutById[w.training_id] = w; });

  var lastDate = daily.length > 0 ? daily[daily.length - 1].date : (goals.length > 0 ? goals[goals.length - 1].valid_from : '2026-01-01');
  var generatedAt = opts.generatedAt || makeTimestamp(lastDate, '23:00:00');
  var activeGoal = getActiveGoalForDate(goals, clientId, lastDate) || (goals.length > 0 ? goals[goals.length - 1] : null);
  var enabledModMap = getActiveModulesForDate(moduleRows, clientId, lastDate);
  var enabledMods = Object.keys(enabledModMap).filter(function (k) { return enabledModMap[k]; }).sort();

  var s28 = summarizeLast28Days(daily);
  var completedWorkouts = workouts.filter(function (w) { return w.completed === true; });
  var totalVolume = roundTo(completedWorkouts.reduce(function (acc, w) {
    return acc + (typeof w.total_volume_kg === 'number' ? w.total_volume_kg : 0);
  }, 0), 1);
  var latestPlanVersion = workouts.length > 0 ? workouts[workouts.length - 1].plan_version : '';
  var exerciseWeights = collectCurrentExerciseWeights(sets, workoutById);

  var painEvents = daily.filter(function (r) {
    return typeof r.pain_level === 'number' && r.pain_level > 0;
  });
  var triggerCounts = {};
  daily.forEach(function (r) {
    if (isFilled(r.overeating_trigger)) {
      triggerCounts[r.overeating_trigger] = (triggerCounts[r.overeating_trigger] || 0) + 1;
    }
  });
  var lastReport = reports.length > 0 ? reports[reports.length - 1] : null;
  var latestMeasure = measures.length > 0 ? measures[measures.length - 1] : null;
  var firstMeasure = measures.length > 0 ? measures[0] : null;

  var summaryRows = [];
  var seq = 0;
  var shortCid = clientId.replace(/^CL-/, '');
  var addRow = function (section, periodStart, periodEnd, metricName, metricValue, target, trend, sourceTable) {
    seq += 1;
    summaryRows.push({
      summary_id: 'SUM-' + shortCid + '-' + String(seq).padStart(3, '0'),
      client_id: clientId,
      section: section,
      period_start: periodStart || '',
      period_end: periodEnd || '',
      metric_name: metricName,
      metric_value: isFilled(metricValue) ? String(metricValue) : '',
      target_or_baseline: isFilled(target) ? String(target) : '',
      trend: isFilled(trend) ? String(trend) : '',
      source_table: sourceTable,
      generated_at: generatedAt,
      is_demo: Boolean(profile.is_demo),
    });
  };

  // 1. Profil
  addRow('Profil', '', lastDate, 'Klient', profile.name, profile.client_id, profile.goal_type, 'Profil klienta');
  addRow('Profil', '', lastDate, 'Parametre', profile.sex + ', roč. ' + profile.birth_year + ', ' + profile.height_cm + ' cm', profile.start_weight_kg + ' -> ' + profile.target_weight_kg + ' kg', profile.coach_tone || '', 'Profil klienta');

  // 2. Aktuálny cieľ
  if (activeGoal) {
    addRow('Aktuálny cieľ', activeGoal.valid_from, activeGoal.valid_to || lastDate, 'Verzia cieľa', activeGoal.goal_id, 'Tréning ' + activeGoal.training_sessions_per_week + 'x/týždeň', '', 'Ciele klienta');
    addRow('Aktuálny cieľ', activeGoal.valid_from, activeGoal.valid_to || lastDate, 'Kroky / spánok / bielkoviny', activeGoal.step_goal + ' krokov | ' + activeGoal.sleep_goal_min + ' min | ' + activeGoal.protein_g_goal + ' g', 'Tréning ' + activeGoal.kcal_training_day + ' kcal / Rest ' + activeGoal.kcal_rest_day + ' kcal', '', 'Ciele klienta');
  }

  // 3. Zapnuté moduly
  addRow('Zapnuté moduly', '', lastDate, 'Aktívne moduly (' + enabledMods.length + ')', enabledMods.join(', '), '', '', 'Moduly klienta');

  // 4. Posledných 28 dní
  addRow('Posledných 28 dní', s28.periodStart, s28.periodEnd, 'Zapisovanie', s28.loggedDays + '/28 dní', 'Hmotnosť priemer: ' + s28.avgWeight + ' kg', latestMeasure && firstMeasure && isFilled(latestMeasure.navel_cm) && isFilled(firstMeasure.navel_cm) ? 'Pupok: ' + roundTo(latestMeasure.navel_cm - firstMeasure.navel_cm, 1) + ' cm' : '', 'Denný záznam');
  addRow('Posledných 28 dní', s28.periodStart, s28.periodEnd, 'Priemery 28d', 'Kroky: ' + s28.avgSteps + ' | Spánok: ' + s28.avgSleep + ' min | B: ' + s28.avgProtein + ' g | ' + s28.avgKcal + ' kcal', '', '', 'Denný záznam');

  // 5. Týždenné reporty (posledné až 8 týždňov)
  reports.slice(-8).forEach(function (r) {
    addRow('Týždenné reporty', r.week_start, r.week_end, r.week_label, 'Váha: ' + r.weight_end_avg + ' kg | Kroky: ' + r.avg_steps + ' | Tréningy: ' + r.training_count + '/' + r.planned_workouts + ' | Adherencia: ' + r.adherence_percent + ' %', r.goal_id, r.main_problem, 'Týždenný report');
  });

  // 6. Tréningový súhrn
  addRow('Tréningový súhrn', '', lastDate, 'Dokončené tréningy', completedWorkouts.length, 'Aktuálna plan_version: ' + latestPlanVersion, 'Celkový objem: ' + totalVolume + ' kg', 'Tréningové jednotky');

  // 7. Aktuálne váhy
  exerciseWeights.forEach(function (ex) {
    addRow('Aktuálne váhy', '', ex.date, ex.exercise_name, ex.weight_kg + ' kg x ' + ex.reps + ' rep', 'e1RM: ' + ex.estimated_1rm + ' kg', 'v' + ex.plan_version, 'Cvik a série');
  });

  // 8. Bolesti a spúšťače
  var painDesc = painEvents.length > 0
    ? painEvents.map(function (p) { return p.date + ': ' + p.pain_level + '/10 ' + (p.pain_location || ''); }).join('; ')
    : 'Žiadne hlásené epizódy bolesti.';
  var triggerDesc = Object.keys(triggerCounts).length > 0
    ? Object.keys(triggerCounts).map(function (t) { return t + ' (' + triggerCounts[t] + 'x)'; }).join(', ')
    : 'Žiadne zaznamenané spúšťače prejedania.';
  addRow('Bolesti a spúšťače', '', lastDate, 'Bolesti', painDesc, '', '', 'Denný záznam');
  addRow('Bolesti a spúšťače', '', lastDate, 'Spúšťače', triggerDesc, '', '', 'Denný záznam');

  // 9. Jeden fokus
  addRow('Jeden fokus', lastReport ? lastReport.week_start : '', lastReport ? lastReport.week_end : '', 'Hlavný problém', lastReport ? lastReport.main_problem : 'Bez reportu', '', '', 'Týždenný report');
  addRow('Jeden fokus', lastReport ? lastReport.week_start : '', lastReport ? lastReport.week_end : '', 'Fokus na ďalší týždeň', lastReport ? lastReport.next_week_focus : 'Pokračovať v konzistentnom zapisovaní.', '', '', 'Týždenný report');

  // Kompaktný čitateľný text pre Gemini Notebook
  var lines = [];
  lines.push('# Coach Summary — ' + profile.name + ' (' + profile.client_id + ')');
  lines.push('Generované: ' + generatedAt + (profile.is_demo ? ' | [DEMO]' : ''));
  lines.push('');

  lines.push('## 1. Profil klienta');
  lines.push('- Meno / ID: ' + profile.name + ' (' + profile.client_id + ')');
  lines.push('- Základ: ' + profile.sex + ', ročník ' + profile.birth_year + ', výška ' + profile.height_cm + ' cm');
  lines.push('- Cieľ: ' + profile.goal_type + ' | Hmotnosť: ' + profile.start_weight_kg + ' kg -> cieľ ' + profile.target_weight_kg + ' kg');
  lines.push('- Tréningové dni: ' + profile.training_days);
  if (profile.coach_tone) lines.push('- Tón koučingu: ' + profile.coach_tone);
  lines.push('');

  lines.push('## 2. Aktuálny cieľ');
  if (activeGoal) {
    lines.push('- Verzia: ' + activeGoal.goal_id + ' (od ' + activeGoal.valid_from + (activeGoal.valid_to ? ' do ' + activeGoal.valid_to : ', aktívny') + ')');
    lines.push('- Kroky: ' + activeGoal.step_goal + '/deň | Spánok: ' + activeGoal.sleep_goal_min + ' min/noc | Tréningy: ' + activeGoal.training_sessions_per_week + 'x/týždeň');
    lines.push('- Výživa: tréningový deň ' + activeGoal.kcal_training_day + ' kcal | rest deň ' + activeGoal.kcal_rest_day + ' kcal | bielkoviny ' + activeGoal.protein_g_goal + ' g');
  } else {
    lines.push('- Bez nastaveného cieľa.');
  }
  lines.push('');

  lines.push('## 3. Zapnuté moduly');
  lines.push('- ' + (enabledMods.length > 0 ? enabledMods.join(', ') : 'Žiadne'));
  lines.push('');

  lines.push('## 4. Posledných 28 dní (' + s28.periodStart + ' až ' + s28.periodEnd + ')');
  lines.push('- Zapísané dni: ' + s28.loggedDays + '/28 | Priem. hmotnosť: ' + s28.avgWeight + ' kg');
  lines.push('- Priem. kroky: ' + s28.avgSteps + ' | Priem. spánok: ' + s28.avgSleep + ' min | Bielkoviny: ' + s28.avgProtein + ' g | Kcal: ' + s28.avgKcal);
  if (latestMeasure && isFilled(latestMeasure.navel_cm)) {
    lines.push('- Posledný obvod pupka (' + latestMeasure.measurement_date + '): ' + latestMeasure.navel_cm + ' cm');
  }
  lines.push('');
  lines.push('Dátum | Váha | Kroky | Spánok | Kcal | B | Bolesť | Skóre');
  s28.rows.forEach(function (r) {
    lines.push(
      r.date + ' | ' +
      (isFilled(r.weight_kg) ? r.weight_kg : '-') + ' | ' +
      (isFilled(r.steps) ? r.steps : '-') + ' | ' +
      (isFilled(r.sleep_duration_min) ? r.sleep_duration_min : '-') + ' | ' +
      (isFilled(r.kcal) ? r.kcal : '-') + ' | ' +
      (isFilled(r.protein_g) ? r.protein_g : '-') + ' | ' +
      (isFilled(r.pain_level) ? r.pain_level : '-') + ' | ' +
      (isFilled(r.day_score_percent) ? r.day_score_percent + '%' : '-')
    );
  });
  lines.push('');

  lines.push('## 5. Týždenné reporty');
  reports.slice(-8).forEach(function (r) {
    lines.push(
      '- ' + r.week_label + ' (' + r.week_start + '..' + r.week_end + ', ' + r.goal_id + '): ' +
      'váha ' + r.weight_end_avg + ' kg (' + (r.weight_change >= 0 ? '+' : '') + r.weight_change + '), ' +
      'kroky ' + r.avg_steps + ', tréningy ' + r.training_count + '/' + r.planned_workouts + ', ' +
      'spánok ' + r.avg_sleep_min + ' min, B ' + r.avg_protein_g + ' g, ' +
      'adherencia ' + r.adherence_percent + '% | ' + r.main_problem
    );
  });
  lines.push('');

  lines.push('## 6. Tréningový súhrn');
  lines.push('- Dokončené tréningy: ' + completedWorkouts.length + ' | Aktuálna plan_version: ' + latestPlanVersion + ' | Celkový objem: ' + totalVolume + ' kg');
  lines.push('');

  lines.push('## 7. Aktuálne pracovné váhy');
  if (exerciseWeights.length > 0) {
    exerciseWeights.forEach(function (ex) {
      lines.push('- ' + ex.exercise_name + ': ' + ex.weight_kg + ' kg x ' + ex.reps + ' rep (e1RM ' + ex.estimated_1rm + ' kg, ' + ex.date + ', v' + ex.plan_version + ')');
    });
  } else {
    lines.push('- Zatiaľ bez odtrénovaných pracovných sérií.');
  }
  lines.push('');

  lines.push('## 8. Bolesti a spúšťače');
  lines.push('- Bolesti: ' + painDesc);
  lines.push('- Spúšťače: ' + triggerDesc);
  lines.push('');

  lines.push('## 9. Jeden fokus na ďalší týždeň');
  lines.push('- Hlavný problém: ' + (lastReport ? lastReport.main_problem : 'Bez reportu'));
  lines.push('- Fokus: ' + (lastReport ? lastReport.next_week_focus : 'Pokračovať v konzistentnom zapisovaní.'));

  var text = lines.join('\n');

  // Strážna kontrola izolácie klienta
  var isolation = overIzolaciuCoachSummary(text, summaryRows, clientId, allProfiles);
  if (!isolation.ok) {
    throw new Error('Porušenie izolácie Coach Summary pre ' + clientId + ': ' + isolation.leaks.join('; '));
  }

  if (writeToSheet) {
    var sheet = targetSs.getSheetByName('Coach Summary');
    var def = getSheetSchema('Coach Summary');
    var existing = readSheetObjects(sheet, def);
    var nextRows = singleClientMode
      ? summaryRows
      : existing.filter(function (r) { return r.client_id !== clientId; }).concat(summaryRows);
    replaceSheetDataRows(sheet, def, nextRows);
  }

  return {
    client_id: clientId,
    text: text,
    rows: summaryRows,
    length: text.length,
    isolation: isolation,
  };
}
