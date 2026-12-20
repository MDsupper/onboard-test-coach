/**
 * Fáza E: Počítané polia, týždenný report a prehľad bez pevných rozsahov.
 *
 * Pravidlá:
 * - Dynamické čítanie všetkých riadkov (getLastRow()), žiadne pevné demo rozsahy.
 * - Prázdna hodnota ('') nie je nula (0): do priemerov idú len vyplnené hodnoty (isFilled).
 * - Day score len zo zapnutých modulov daného dňa, normalizovaný na percento.
 * - Adherencia z jadra a zapnutých modulov (nie len z hmotnosti).
 * - Zmena cieľa alebo modulu spätne neprepíše hodnotenie starých týždňov.
 * - Týždenný report: jeden hlavný problém a jeden fokus podľa striktnej priority:
 *   1. konzistentnosť zápisu, 2. bolesť (4+/10 aspoň 2 dni), 3. kroky, 4. spánok, 5. výživa.
 */

var COMPLETENESS_FIELDS = {
  weight: function (r) { return isFilled(r.weight_kg); },
  steps: function (r) { return isFilled(r.steps); },
  sleep: function (r) { return isFilled(r.sleep_duration_min); },
  nutrition: function (r) { return isFilled(r.kcal) && isFilled(r.protein_g); },
  training: function (r) { return isFilled(r.planned_activity_type) || isFilled(r.training_id); },
  water: function (r) { return isFilled(r.water_ml); },
  energy: function (r) { return isFilled(r.energy_level); },
  fatigue: function (r) { return isFilled(r.fatigue_level); },
  stress: function (r) { return isFilled(r.stress_level); },
  mood: function (r) { return isFilled(r.mood_level); },
  hunger: function (r) { return isFilled(r.hunger_level); },
  soreness: function (r) { return isFilled(r.soreness_level); },
  resting_hr: function (r) { return isFilled(r.resting_hr_bpm); },
  alcohol: function (r) { return isFilled(r.alcohol_units); },
  caffeine: function (r) { return isFilled(r.caffeine_mg); },
  menstruation: function (r) { return isFilled(r.menstruation); },
};

function meanOfFilled(values) {
  var sum = 0;
  var count = 0;
  for (var i = 0; i < values.length; i += 1) {
    if (typeof values[i] === 'number' && !isNaN(values[i])) {
      sum += values[i];
      count += 1;
    }
  }
  if (count === 0) return null;
  return sum / count;
}

function getActiveGoalForDate(goals, clientId, isoDate) {
  var matches = goals.filter(function (g) {
    return g.client_id === clientId && isDateInValidityRange(isoDate, g.valid_from, g.valid_to);
  });
  if (matches.length === 0) return null;
  matches.sort(function (a, b) { return b.valid_from.localeCompare(a.valid_from); });
  return matches[0];
}

function getActiveModulesForDate(moduleRows, clientId, isoDate) {
  var byCode = {};
  moduleRows.forEach(function (m) {
    if (m.client_id !== clientId) return;
    if (!isDateInValidityRange(isoDate, m.valid_from, m.valid_to)) return;
    if (!byCode[m.module] || m.valid_from >= byCode[m.module].valid_from) {
      byCode[m.module] = m;
    }
  });
  var enabledMap = {};
  Object.keys(byCode).forEach(function (code) {
    enabledMap[code] = byCode[code].enabled === true;
  });
  return enabledMap;
}

function isCoreRecordLogged(row) {
  return (
    isFilled(row.weight_kg) ||
    isFilled(row.steps) ||
    isFilled(row.sleep_duration_min) ||
    isFilled(row.kcal) ||
    isFilled(row.protein_g)
  );
}

function calculateDayScore(row, goal, enabledMods, workoutById) {
  var points = 0;
  var maxPoints = 0;
  var isTrainingDay = isFilled(row.training_id) || row.planned_activity_type === 'Silový';

  if (enabledMods.weight) {
    maxPoints += 1;
    if (isFilled(row.weight_kg)) points += 1;
  }

  if (enabledMods.steps && goal && isFilled(goal.step_goal)) {
    maxPoints += 2;
    if (isFilled(row.steps)) {
      if (row.steps >= goal.step_goal) {
        points += 2;
      } else if (row.steps >= goal.step_goal * 0.8) {
        points += 1;
      }
    }
  }

  if (enabledMods.sleep && goal && isFilled(goal.sleep_goal_min)) {
    maxPoints += 2;
    if (isFilled(row.sleep_duration_min)) {
      if (row.sleep_duration_min >= goal.sleep_goal_min) {
        points += 2;
      } else if (row.sleep_duration_min >= goal.sleep_goal_min - 30) {
        points += 1;
      }
    }
  }

  if (enabledMods.nutrition && goal) {
    var hasProteinGoal = isFilled(goal.protein_g_goal);
    var kcalTarget = isTrainingDay ? goal.kcal_training_day : goal.kcal_rest_day;
    var hasKcalGoal = isFilled(kcalTarget);
    if (hasProteinGoal) {
      maxPoints += 1;
      if (isFilled(row.protein_g) && row.protein_g >= goal.protein_g_goal * 0.9) {
        points += 1;
      }
    }
    if (hasKcalGoal && kcalTarget > 0) {
      maxPoints += 1;
      if (isFilled(row.kcal) && Math.abs(row.kcal - kcalTarget) / kcalTarget <= 0.12) {
        points += 1;
      }
    }
  }

  if (enabledMods.training && isTrainingDay) {
    maxPoints += 2;
    var workout = isFilled(row.training_id) ? workoutById[row.training_id] : null;
    if (workout && workout.deleted !== true && workout.completed === true) {
      points += 2;
    }
  }

  if (enabledMods.water) {
    maxPoints += 1;
    if (isFilled(row.water_ml) && row.water_ml >= 2000) {
      points += 1;
    }
  }

  return {
    points: roundTo(points, 1),
    maxPoints: roundTo(maxPoints, 1),
    percent: maxPoints > 0 ? roundTo((points / maxPoints) * 100, 1) : '',
  };
}

function calculateRecordCompleteness(row, enabledMods) {
  var totalSlots = 0;
  var filledSlots = 0;
  Object.keys(COMPLETENESS_FIELDS).forEach(function (modCode) {
    if (!enabledMods[modCode]) return;
    totalSlots += 1;
    if (COMPLETENESS_FIELDS[modCode](row)) {
      filledSlots += 1;
    }
  });
  return totalSlots > 0 ? roundTo((filledSlots / totalSlots) * 100, 1) : '';
}

/**
 * Rebríček priorít pre týždenný report (jeden hlavný problém + jeden fokus):
 * 1. konzistentnosť zápisu
 * 2. bolesť (4+/10 aspoň 2 dni)
 * 3. kroky
 * 4. spánok
 * 5. výživa
 */
function determineMainProblemAndFocus(metrics, enabledMods) {
  // 1. Konzistentnosť zápisu
  if (metrics.logged_days < 5 || (isFilled(metrics.adherence_percent) && metrics.adherence_percent < 70)) {
    return {
      main_problem: 'Nízka konzistentnosť zápisu (' + metrics.logged_days + '/7 dní, adherencia ' + metrics.adherence_percent + ' %)',
      next_week_focus: 'Zapísať základné denné metriky aspoň 6 zo 7 dní hneď ráno a večer.',
    };
  }

  // 2. Bolesť (4+/10 aspoň 2 dni)
  if (metrics.pain_days_4plus >= 2) {
    return {
      main_problem: 'Opakovaná bolesť 4+/10 (' + metrics.pain_days_4plus + ' dni v týždni)',
      next_week_focus: 'Upraviť zaťaženie pri bolestivých pohyboch a sledovať reakciu po každom tréningu.',
    };
  }

  // 3. Kroky
  if (enabledMods.steps && isFilled(metrics.avg_steps) && isFilled(metrics.step_goal) && metrics.step_goal > 0) {
    if (metrics.avg_steps < metrics.step_goal * 0.85) {
      return {
        main_problem: 'Kroky pod cieľom (' + metrics.avg_steps + ' vs ' + metrics.step_goal + ')',
        next_week_focus: 'Pridať krátku 15-minútovú chôdzu po obede alebo večeri každý deň.',
      };
    }
  }

  // 4. Spánok
  if (enabledMods.sleep && isFilled(metrics.avg_sleep_min) && isFilled(metrics.sleep_goal_min)) {
    if (metrics.avg_sleep_min < metrics.sleep_goal_min - 30) {
      return {
        main_problem: 'Nedostatok spánku (' + metrics.avg_sleep_min + ' min vs cieľ ' + metrics.sleep_goal_min + ' min)',
        next_week_focus: 'Posunúť večierku o 30 minút skôr a dodržať stály čas vstávania.',
      };
    }
  }

  // 5. Výživa (bielkoviny alebo kcal)
  if (enabledMods.nutrition) {
    if (isFilled(metrics.avg_protein_g) && isFilled(metrics.protein_g_goal) && metrics.avg_protein_g < metrics.protein_g_goal * 0.9) {
      return {
        main_problem: 'Nízky príjem bielkovín (' + metrics.avg_protein_g + ' g vs cieľ ' + metrics.protein_g_goal + ' g)',
        next_week_focus: 'Zahrnúť zdroj bielkovín do každého hlavného jedla, aby sa cieľ naplnil denne.',
      };
    }
    if (isFilled(metrics.avg_kcal) && isFilled(metrics.kcal_goal_reference) && metrics.kcal_goal_reference > 0) {
      var relDiff = Math.abs(metrics.avg_kcal - metrics.kcal_goal_reference) / metrics.kcal_goal_reference;
      if (relDiff > 0.12) {
        var dir = metrics.avg_kcal > metrics.kcal_goal_reference ? 'nad' : 'pod';
        return {
          main_problem: 'Kalorický príjem ' + dir + ' cieľom (' + metrics.avg_kcal + ' vs ' + metrics.kcal_goal_reference + ' kcal)',
          next_week_focus: 'Držať denný kalorický príjem v pásme ±10 % okolo cieľa.',
        };
      }
    }
  }

  return {
    main_problem: 'Bez kritického problému',
    next_week_focus: 'Udržať nastavený rytmus a plynule pokračovať podľa plánu.',
  };
}

function prepocitajTelesneMiery(ss) {
  var sheet = ss.getSheetByName('Telesné miery');
  var def = getSheetSchema('Telesné miery');
  var rows = readSheetObjects(sheet, def);
  if (rows.length === 0) return 0;

  var byClient = {};
  rows.forEach(function (r) {
    if (!byClient[r.client_id]) byClient[r.client_id] = [];
    byClient[r.client_id].push(r);
  });

  Object.keys(byClient).forEach(function (cid) {
    var list = byClient[cid].sort(function (a, b) {
      return a.measurement_date.localeCompare(b.measurement_date);
    });
    var prevNavel = null;
    list.forEach(function (r) {
      if (r.deleted === true || !isFilled(r.navel_cm)) {
        r.navel_change_cm = '';
        return;
      }
      if (prevNavel === null) {
        r.navel_change_cm = '';
      } else {
        r.navel_change_cm = roundTo(r.navel_cm - prevNavel, 1);
      }
      prevNavel = r.navel_cm;
    });
  });

  return replaceSheetDataRows(sheet, def, rows);
}

function prepocitajSerieATreningy(ss) {
  var planSheet = ss.getSheetByName('Predpis tréningu');
  var workoutSheet = ss.getSheetByName('Tréningové jednotky');
  var setSheet = ss.getSheetByName('Cvik a série');

  var planDef = getSheetSchema('Predpis tréningu');
  var workoutDef = getSheetSchema('Tréningové jednotky');
  var setDef = getSheetSchema('Cvik a série');

  var plans = readSheetObjects(planSheet, planDef);
  var workouts = readSheetObjects(workoutSheet, workoutDef);
  var sets = readSheetObjects(setSheet, setDef);

  var workoutById = {};
  workouts.forEach(function (w) { workoutById[w.training_id] = w; });

  var planMap = {};
  plans.forEach(function (p) {
    var key = buildCompositeKey(p, ['plan_version', 'client_id', 'training_name', 'exercise_id']);
    planMap[key] = p;
  });

  var workingSetsByTraining = {};
  var volumeByTraining = {};

  sets.forEach(function (s) {
    if (s.deleted === true) {
      s.volume_kg = '';
      s.estimated_1rm = '';
      s.suggested_next_weight_kg = '';
      s.progression_status = '';
      return;
    }

    var isWorkingCompleted = s.set_type === 'Pracovná' && s.completed === true;
    if (isWorkingCompleted && isFilled(s.weight_kg) && isFilled(s.reps)) {
      s.volume_kg = roundTo(s.weight_kg * s.reps, 1);
      s.estimated_1rm = s.reps > 0 ? roundTo(s.weight_kg * (1 + s.reps / 30), 1) : 0;
      workingSetsByTraining[s.training_id] = (workingSetsByTraining[s.training_id] || 0) + 1;
      volumeByTraining[s.training_id] = (volumeByTraining[s.training_id] || 0) + s.volume_kg;
    } else {
      s.volume_kg = 0;
      s.estimated_1rm = 0;
    }

    if (!isWorkingCompleted || !isFilled(s.weight_kg)) {
      s.suggested_next_weight_kg = '';
      s.progression_status = '';
      return;
    }

    var workout = workoutById[s.training_id];
    if (s.pain_flag === true) {
      s.suggested_next_weight_kg = Math.round(s.weight_kg * 0.9 * 2) / 2;
      s.progression_status = 'Bolesť / Deload';
      return;
    }
    if (!workout || workout.completed !== true) {
      s.suggested_next_weight_kg = '';
      s.progression_status = 'Nedokončené';
      return;
    }

    var planKey = [s.plan_version, s.client_id, workout.training_name, s.exercise_id].join('||');
    var pres = planMap[planKey];
    var inc = pres && isFilled(pres.weight_increment_kg) ? pres.weight_increment_kg : (s.weight_kg >= 20 ? 2.5 : 1);

    if (pres && isFilled(pres.rep_range_max) && isFilled(s.reps) && s.reps >= pres.rep_range_max) {
      s.suggested_next_weight_kg = roundTo(s.weight_kg + inc, 2);
      s.progression_status = 'Zvýšiť váhu';
    } else if (pres && isFilled(pres.rep_range_min) && isFilled(s.reps) && s.reps < pres.rep_range_min) {
      s.suggested_next_weight_kg = s.weight_kg;
      s.progression_status = 'Pod cieľom';
    } else {
      s.suggested_next_weight_kg = s.weight_kg;
      s.progression_status = 'Držať váhu';
    }
  });

  workouts.forEach(function (w) {
    if (w.deleted === true) {
      w.working_sets_count = '';
      w.total_volume_kg = '';
      return;
    }
    w.working_sets_count = workingSetsByTraining[w.training_id] || 0;
    w.total_volume_kg = roundTo(volumeByTraining[w.training_id] || 0, 1);
  });

  if (sets.length > 0) {
    replaceSheetDataRows(setSheet, setDef, sets);
  }
  if (workouts.length > 0) {
    replaceSheetDataRows(workoutSheet, workoutDef, workouts);
  }
  return { setsUpdated: sets.length, workoutsUpdated: workouts.length };
}

function prepocitajDenneZaznamy(ss) {
  var dailySheet = ss.getSheetByName('Denný záznam');
  var goalSheet = ss.getSheetByName('Ciele klienta');
  var modSheet = ss.getSheetByName('Moduly klienta');
  var workoutSheet = ss.getSheetByName('Tréningové jednotky');

  var dailyDef = getSheetSchema('Denný záznam');
  var dailyRows = readSheetObjects(dailySheet, dailyDef);
  if (dailyRows.length === 0) return [];

  var goals = readSheetObjects(goalSheet, 'Ciele klienta');
  var moduleRows = readSheetObjects(modSheet, 'Moduly klienta');
  var workouts = readSheetObjects(workoutSheet, 'Tréningové jednotky');
  var workoutById = {};
  workouts.forEach(function (w) { workoutById[w.training_id] = w; });

  var byClient = {};
  dailyRows.forEach(function (r) {
    if (!byClient[r.client_id]) byClient[r.client_id] = [];
    byClient[r.client_id].push(r);
  });

  Object.keys(byClient).forEach(function (cid) {
    var list = byClient[cid].sort(function (a, b) { return a.date.localeCompare(b.date); });
    var weight7dByDate = {};

    list.forEach(function (row) {
      if (row.deleted === true) {
        row.weight_7d_avg = '';
        row.weight_change_7d = '';
        row.weight_change_28d = '';
        row.steps_7d_avg = '';
        row.sleep_7d_avg = '';
        row.protein_7d_avg = '';
        row.kcal_7d_avg = '';
        row.day_score_points = '';
        row.day_score_max_points = '';
        row.day_score_percent = '';
        row.record_completeness_percent = '';
        return;
      }

      var windowStart = addDaysIso(row.date, -6);
      var windowRows = list.filter(function (cand) {
        return cand.deleted !== true && cand.date >= windowStart && cand.date <= row.date;
      });

      var wAvg = meanOfFilled(windowRows.map(function (c) { return c.weight_kg; }));
      var stAvg = meanOfFilled(windowRows.map(function (c) { return c.steps; }));
      var slAvg = meanOfFilled(windowRows.map(function (c) { return c.sleep_duration_min; }));
      var prAvg = meanOfFilled(windowRows.map(function (c) { return c.protein_g; }));
      var kcAvg = meanOfFilled(windowRows.map(function (c) { return c.kcal; }));

      row.weight_7d_avg = wAvg !== null ? roundTo(wAvg, 1) : '';
      row.steps_7d_avg = stAvg !== null ? Math.round(stAvg) : '';
      row.sleep_7d_avg = slAvg !== null ? Math.round(slAvg) : '';
      row.protein_7d_avg = prAvg !== null ? Math.round(prAvg) : '';
      row.kcal_7d_avg = kcAvg !== null ? Math.round(kcAvg) : '';

      if (wAvg !== null) {
        weight7dByDate[row.date] = roundTo(wAvg, 1);
      }

      var findPriorAvg = function (daysBack) {
        var targetDate = addDaysIso(row.date, -daysBack);
        if (isFilled(weight7dByDate[targetDate])) return weight7dByDate[targetDate];
        for (var back = 1; back <= 6; back += 1) {
          var d = addDaysIso(targetDate, -back);
          if (isFilled(weight7dByDate[d])) return weight7dByDate[d];
        }
        return null;
      };

      var prev7 = findPriorAvg(7);
      var prev28 = findPriorAvg(28);
      row.weight_change_7d = (wAvg !== null && prev7 !== null) ? roundTo(row.weight_7d_avg - prev7, 1) : '';
      row.weight_change_28d = (wAvg !== null && prev28 !== null) ? roundTo(row.weight_7d_avg - prev28, 1) : '';

      var goal = getActiveGoalForDate(goals, cid, row.date);
      var enabledMods = getActiveModulesForDate(moduleRows, cid, row.date);
      var score = calculateDayScore(row, goal, enabledMods, workoutById);
      row.day_score_points = score.points;
      row.day_score_max_points = score.maxPoints;
      row.day_score_percent = score.percent;
      row.record_completeness_percent = calculateRecordCompleteness(row, enabledMods);
    });
  });

  replaceSheetDataRows(dailySheet, dailyDef, dailyRows);
  return dailyRows;
}

function prepocitajTyzdenneReporty(ss, options) {
  var opts = options || {};
  var reportSheet = ss.getSheetByName('Týždenný report');
  var reportDef = getSheetSchema('Týždenný report');

  var profiles = readSheetObjects(ss.getSheetByName('Profil klienta'), 'Profil klienta');
  var goals = readSheetObjects(ss.getSheetByName('Ciele klienta'), 'Ciele klienta');
  var moduleRows = readSheetObjects(ss.getSheetByName('Moduly klienta'), 'Moduly klienta');
  var dailyRows = readSheetObjects(ss.getSheetByName('Denný záznam'), 'Denný záznam')
    .filter(function (r) { return r.deleted !== true; });
  var measures = readSheetObjects(ss.getSheetByName('Telesné miery'), 'Telesné miery')
    .filter(function (m) { return m.deleted !== true; });
  var workouts = readSheetObjects(ss.getSheetByName('Tréningové jednotky'), 'Tréningové jednotky')
    .filter(function (w) { return w.deleted !== true; });

  var profileById = {};
  profiles.forEach(function (p) { profileById[p.client_id] = p; });

  var weekKeysMap = {};
  dailyRows.forEach(function (r) {
    var ws = getIsoWeekStart(r.date);
    var key = r.client_id + '||' + ws;
    if (!weekKeysMap[key]) {
      weekKeysMap[key] = { client_id: r.client_id, week_start: ws, rows: [] };
    }
    weekKeysMap[key].rows.push(r);
  });

  var groups = Object.keys(weekKeysMap)
    .map(function (k) { return weekKeysMap[k]; })
    .sort(function (a, b) {
      if (a.client_id !== b.client_id) return a.client_id.localeCompare(b.client_id);
      return a.week_start.localeCompare(b.week_start);
    });

  var reports = [];
  var prevWeightAvgByClient = {};

  groups.forEach(function (grp) {
    var cid = grp.client_id;
    var weekStart = grp.week_start;
    var weekEnd = addDaysIso(weekStart, 6);
    var weekLabel = getIsoWeekLabel(weekStart);
    var profile = profileById[cid];
    var goal = getActiveGoalForDate(goals, cid, weekStart) || getActiveGoalForDate(goals, cid, weekEnd);
    var enabledMods = getActiveModulesForDate(moduleRows, cid, weekStart);

    var wRows = grp.rows.slice().sort(function (a, b) { return a.date.localeCompare(b.date); });
    var wByDate = {};
    wRows.forEach(function (r) { wByDate[r.date] = r; });

    var weightAvgVal = meanOfFilled(wRows.map(function (r) { return r.weight_kg; }));
    var weightEndAvg = weightAvgVal !== null ? roundTo(weightAvgVal, 1) : '';
    var weightStartAvg = isFilled(prevWeightAvgByClient[cid]) ? prevWeightAvgByClient[cid] : weightEndAvg;
    var weightChange = (isFilled(weightStartAvg) && isFilled(weightEndAvg))
      ? roundTo(weightEndAvg - weightStartAvg, 1)
      : '';
    if (isFilled(weightEndAvg)) {
      prevWeightAvgByClient[cid] = weightEndAvg;
    }

    var stepsAvgVal = meanOfFilled(wRows.map(function (r) { return r.steps; }));
    var avgSteps = stepsAvgVal !== null ? Math.round(stepsAvgVal) : '';

    var sleepAvgVal = meanOfFilled(wRows.map(function (r) { return r.sleep_duration_min; }));
    var avgSleepMin = sleepAvgVal !== null ? Math.round(sleepAvgVal) : '';

    var proteinAvgVal = meanOfFilled(wRows.map(function (r) { return r.protein_g; }));
    var avgProteinG = proteinAvgVal !== null ? Math.round(proteinAvgVal) : '';

    var kcalAvgVal = meanOfFilled(wRows.map(function (r) { return r.kcal; }));
    var avgKcal = kcalAvgVal !== null ? Math.round(kcalAvgVal) : '';

    var trainingCount = workouts.filter(function (w) {
      return w.client_id === cid && w.completed === true && w.date >= weekStart && w.date <= weekEnd;
    }).length;

    var plannedWorkouts = goal && isFilled(goal.training_sessions_per_week) ? goal.training_sessions_per_week : '';
    var kcalGoalRef = '';
    if (goal && isFilled(goal.kcal_training_day) && isFilled(goal.kcal_rest_day)) {
      var tDays = Math.min(7, Math.max(0, Number(goal.training_sessions_per_week || 0)));
      kcalGoalRef = Math.round((tDays * goal.kcal_training_day + (7 - tDays) * goal.kcal_rest_day) / 7);
    }

    var loggedDays = 0;
    var completenessSum = 0;
    var painDays4Plus = 0;
    var bestDay = '';
    var bestDayScore = -1;

    for (var i = 0; i < 7; i += 1) {
      var d = addDaysIso(weekStart, i);
      var dayRow = wByDate[d];
      if (!dayRow) continue;
      if (isCoreRecordLogged(dayRow)) {
        loggedDays += 1;
      }
      if (isFilled(dayRow.record_completeness_percent)) {
        completenessSum += Number(dayRow.record_completeness_percent);
      }
      if (typeof dayRow.pain_level === 'number' && dayRow.pain_level >= 4) {
        painDays4Plus += 1;
      }
      if (typeof dayRow.day_score_percent === 'number' && dayRow.day_score_percent > bestDayScore) {
        bestDayScore = dayRow.day_score_percent;
        bestDay = dayRow.date;
      }
    }

    var adherencePercent = roundTo(completenessSum / 7, 1);
    var stepGoal = goal && isFilled(goal.step_goal) ? goal.step_goal : '';
    var stepGoalPercent = (isFilled(avgSteps) && isFilled(stepGoal) && stepGoal > 0)
      ? roundTo((avgSteps / stepGoal) * 100, 1)
      : '';

    var weekMeasures = measures.filter(function (m) {
      return m.client_id === cid && m.measurement_date >= weekStart && m.measurement_date <= weekEnd && isFilled(m.navel_change_cm);
    });
    var navelChange = weekMeasures.length > 0 ? weekMeasures[weekMeasures.length - 1].navel_change_cm : '';

    var metrics = {
      logged_days: loggedDays,
      adherence_percent: adherencePercent,
      pain_days_4plus: painDays4Plus,
      avg_steps: avgSteps,
      step_goal: stepGoal,
      avg_sleep_min: avgSleepMin,
      sleep_goal_min: goal && isFilled(goal.sleep_goal_min) ? goal.sleep_goal_min : '',
      avg_protein_g: avgProteinG,
      protein_g_goal: goal && isFilled(goal.protein_g_goal) ? goal.protein_g_goal : '',
      avg_kcal: avgKcal,
      kcal_goal_reference: kcalGoalRef,
    };

    var focusResult = determineMainProblemAndFocus(metrics, enabledMods);
    var ts = opts.generatedAt || makeTimestamp(weekEnd, '22:00:00');
    var shortCid = cid.replace(/^CL-/, '');

    reports.push({
      report_id: 'RPT-' + shortCid + '-' + weekLabel,
      client_id: cid,
      week_label: weekLabel,
      week_start: weekStart,
      week_end: weekEnd,
      goal_id: goal ? goal.goal_id : '',
      weight_start_avg: weightStartAvg,
      weight_end_avg: weightEndAvg,
      weight_change: weightChange,
      navel_change_cm: navelChange,
      avg_steps: avgSteps,
      step_goal: stepGoal,
      training_count: trainingCount,
      planned_workouts: plannedWorkouts,
      avg_sleep_min: avgSleepMin,
      sleep_goal_min: metrics.sleep_goal_min,
      avg_protein_g: avgProteinG,
      protein_g_goal: metrics.protein_g_goal,
      avg_kcal: avgKcal,
      kcal_goal_reference: kcalGoalRef,
      logged_days: loggedDays,
      adherence_percent: adherencePercent,
      step_goal_percent: stepGoalPercent,
      pain_days_4plus: painDays4Plus,
      best_day: bestDay,
      best_day_score_percent: bestDayScore >= 0 ? roundTo(bestDayScore, 1) : '',
      main_problem: focusResult.main_problem,
      next_week_focus: focusResult.next_week_focus,
      created_at: ts,
      updated_at: ts,
      sync_status: 'synced',
      is_demo: profile ? Boolean(profile.is_demo) : false,
    });
  });

  replaceSheetDataRows(reportSheet, reportDef, reports);
  return reports;
}

function prepocitajPrehlad(ss) {
  var overviewSheet = ss.getSheetByName('Prehľad');
  var overviewDef = getSheetSchema('Prehľad');
  var profiles = readSheetObjects(ss.getSheetByName('Profil klienta'), 'Profil klienta');
  var goals = readSheetObjects(ss.getSheetByName('Ciele klienta'), 'Ciele klienta');
  var dailyRows = readSheetObjects(ss.getSheetByName('Denný záznam'), 'Denný záznam')
    .filter(function (r) { return r.deleted !== true; });
  var workouts = readSheetObjects(ss.getSheetByName('Tréningové jednotky'), 'Tréningové jednotky')
    .filter(function (w) { return w.deleted !== true && w.completed === true; });
  var reports = readSheetObjects(ss.getSheetByName('Týždenný report'), 'Týždenný report');

  var rows = profiles.map(function (p) {
    var cid = p.client_id;
    var cDaily = dailyRows.filter(function (r) { return r.client_id === cid; })
      .sort(function (a, b) { return a.date.localeCompare(b.date); });
    var latestDaily = cDaily.length > 0 ? cDaily[cDaily.length - 1] : null;
    var latestDate = latestDaily ? latestDaily.date : null;

    var activeGoal = latestDate ? getActiveGoalForDate(goals, cid, latestDate) : null;
    var cWeights = cDaily.filter(function (r) { return isFilled(r.weight_kg); });
    var currentWeight = cWeights.length > 0 ? cWeights[cWeights.length - 1].weight_kg : '';
    var weightChange = (isFilled(currentWeight) && isFilled(p.start_weight_kg))
      ? roundTo(currentWeight - p.start_weight_kg, 1)
      : '';

    var workoutsLast7d = 0;
    if (latestDate) {
      var from7d = addDaysIso(latestDate, -6);
      workoutsLast7d = workouts.filter(function (w) {
        return w.client_id === cid && w.date >= from7d && w.date <= latestDate;
      }).length;
    }

    var cReports = reports.filter(function (r) { return r.client_id === cid; })
      .sort(function (a, b) { return a.week_start.localeCompare(b.week_start); });
    var lastReport = cReports.length > 0 ? cReports[cReports.length - 1] : null;

    return {
      client_id: cid,
      name: p.name,
      goal_type: p.goal_type,
      active_goal_version: activeGoal ? activeGoal.goal_id : '',
      start_weight_kg: p.start_weight_kg,
      current_weight_kg: currentWeight,
      target_weight_kg: p.target_weight_kg,
      weight_change_kg: weightChange,
      avg_steps_7d: latestDaily ? latestDaily.steps_7d_avg : '',
      avg_sleep_7d: latestDaily ? latestDaily.sleep_7d_avg : '',
      workouts_last_7d: workoutsLast7d,
      status: lastReport ? lastReport.main_problem : 'Bez reportu',
    };
  });

  replaceSheetDataRows(overviewSheet, overviewDef, rows);
  return rows;
}

/**
 * Spustí kompletný prepočet všetkých odvodených polí, týždenných reportov a prehľadu.
 */
function prepocitajVsetko(ss, options) {
  var targetSs = ss || SpreadsheetApp.getActiveSpreadsheet();
  if (!targetSs) {
    throw new Error('Nie je dostupný cieľový Google Sheet.');
  }
  var measuresCount = prepocitajTelesneMiery(targetSs);
  var trainingRes = prepocitajSerieATreningy(targetSs);
  var dailyRows = prepocitajDenneZaznamy(targetSs);
  var reports = prepocitajTyzdenneReporty(targetSs, options);
  var overviewRows = prepocitajPrehlad(targetSs);

  return {
    measuresUpdated: measuresCount,
    setsUpdated: trainingRes.setsUpdated,
    workoutsUpdated: trainingRes.workoutsUpdated,
    dailyUpdated: dailyRows.length,
    weeklyReports: reports.length,
    overviewRows: overviewRows.length,
  };
}
