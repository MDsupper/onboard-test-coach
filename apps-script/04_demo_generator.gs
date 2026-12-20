/**
 * Fáza D: Programový generátor demo dát s pevným semienkom.
 *
 * - Deterministický PRNG (Mulberry32) — rovnaké semienko = identické dáta.
 * - Každý demo záznam má is_demo = true.
 * - Demo klienti sú fiktívni (nie sú kópiou autora systému).
 * - Obsahuje: vynechaný zápis s prázdnymi bunkami (nie nuly),
 *   epizódu bolesti >= 2 dni (pain_level >= 4), zmenu cieľa v čase,
 *   nový split ako novú plan_version a vypnuté moduly s prázdnymi stĺpcami.
 * - Strážna validácia validujTreningoveSerie odmietne dokončený tréning s 0 pracovnými sériami.
 */

function createSeededRng(seed) {
  var state = (seed >>> 0) || 1;
  return function next() {
    state |= 0;
    state = (state + 0x6D2B79F5) | 0;
    var t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rngInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

function rngPick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

/**
 * Strážna validácia: každý dokončený tréning musí mať aspoň 1 pracovnú sériu.
 */
function validujTreningoveSerie(workouts, sets) {
  var workingCountByTraining = {};
  (sets || []).forEach(function (s) {
    if (s.deleted === true) return;
    if (s.set_type === 'Pracovná' && s.completed === true) {
      workingCountByTraining[s.training_id] = (workingCountByTraining[s.training_id] || 0) + 1;
    }
  });

  var missing = [];
  (workouts || []).forEach(function (w) {
    if (w.deleted === true) return;
    if (w.completed === true) {
      var cnt = workingCountByTraining[w.training_id] || 0;
      if (cnt === 0) {
        missing.push(w.training_id);
      }
    }
  });

  if (missing.length > 0) {
    throw new Error(
      'Chyba dát: dokončený tréning bez pracovných sérií (0 sérií): ' + missing.join(', ')
    );
  }
  return { valid: true, checkedWorkouts: (workouts || []).length };
}

function buildDemoClientBlueprints(startDate) {
  var changeDate = addDaysIso(startDate, 28);
  return [
    {
      client_id: 'CL-D01',
      shortCode: 'D01',
      profile: {
        client_id: 'CL-D01',
        name: 'Peter Novotný',
        sex: 'Muž',
        birth_year: 1986,
        height_cm: 179,
        start_weight_kg: 96.0,
        target_weight_kg: 86.0,
        goal_type: 'Chudnutie',
        training_days: 'Ut, Št (2x/týždeň: Full Body A, B)',
        timezone: 'Europe/Bratislava',
        units: 'metrické',
        coach_tone: 'Priamy a praktický',
      },
      goal: {
        goal_id: 'GOAL-D01-V1',
        valid_from: startDate,
        step_goal: 8000,
        sleep_goal_min: 450,
        training_sessions_per_week: 2,
        kcal_training_day: 2350,
        kcal_rest_day: 2100,
        protein_g_goal: 165,
        target_weight_kg: 86.0,
      },
      goalChange: {
        goal_id: 'GOAL-D01-V2',
        valid_from: changeDate,
        step_goal: 9500,
        sleep_goal_min: 450,
        training_sessions_per_week: 2,
        kcal_training_day: 2200,
        kcal_rest_day: 1950,
        protein_g_goal: 170,
        target_weight_kg: 86.0,
      },
      modules: [
        'weight', 'steps', 'sleep', 'training', 'nutrition', 'water',
        'energy', 'fatigue', 'stress', 'hunger', 'pain', 'resting_hr',
        'navel_cm', 'body_measurements',
      ],
      weightTrendPerWeek: -0.45,
      baseNavelCm: 103.0,
      navelTrendPer14d: -1.1,
      missedDayOffsets: [20],
      painEpisodes: {},
      freeMealOffsets: [12, 33],
      workoutSchedule: {
        1: 'Full Body A', // Ut
        3: 'Full Body B', // Št
      },
      trainingPlan: {
        plan_version: 1,
        valid_from: startDate,
        sessions: [
          {
            training_name: 'Full Body A',
            exercises: [
              { exercise_id: 'ex_goblet_squat', exercise_name: 'Goblet Squat', prescribed_sets: 3, rep_range_min: 8, rep_range_max: 10, weight_increment_kg: 2.5, startWeight: 18 },
              { exercise_id: 'ex_incline_db_press', exercise_name: 'Incline DB Press', prescribed_sets: 3, rep_range_min: 8, rep_range_max: 10, weight_increment_kg: 2.5, startWeight: 16 },
              { exercise_id: 'ex_lat_pulldown', exercise_name: 'Lat Pulldown', prescribed_sets: 3, rep_range_min: 10, rep_range_max: 12, weight_increment_kg: 2.5, startWeight: 45 },
            ],
          },
          {
            training_name: 'Full Body B',
            exercises: [
              { exercise_id: 'ex_leg_press', exercise_name: 'Leg Press', prescribed_sets: 3, rep_range_min: 10, rep_range_max: 12, weight_increment_kg: 5.0, startWeight: 110 },
              { exercise_id: 'ex_seated_cable_row', exercise_name: 'Seated Cable Row', prescribed_sets: 3, rep_range_min: 10, rep_range_max: 12, weight_increment_kg: 2.5, startWeight: 42.5 },
              { exercise_id: 'ex_db_shoulder_press', exercise_name: 'DB Shoulder Press', prescribed_sets: 3, rep_range_min: 8, rep_range_max: 10, weight_increment_kg: 2.5, startWeight: 12 },
            ],
          },
        ],
      },
      planChange: null,
    },
    {
      client_id: 'CL-D02',
      shortCode: 'D02',
      profile: {
        client_id: 'CL-D02',
        name: 'Zuzana Králová',
        sex: 'Žena',
        birth_year: 1991,
        height_cm: 168,
        start_weight_kg: 78.0,
        target_weight_kg: 68.0,
        goal_type: 'Chudnutie',
        training_days: 'Po, Št (2x/týždeň: Full Body A, B)',
        timezone: 'Europe/Bratislava',
        units: 'metrické',
        coach_tone: 'Empatický a podporný',
      },
      goal: {
        goal_id: 'GOAL-D02-V1',
        valid_from: startDate,
        step_goal: 8500,
        sleep_goal_min: 480,
        training_sessions_per_week: 2,
        kcal_training_day: 1950,
        kcal_rest_day: 1750,
        protein_g_goal: 135,
        target_weight_kg: 68.0,
      },
      goalChange: null,
      modules: [
        'weight', 'steps', 'sleep', 'training', 'nutrition', 'water',
        'energy', 'fatigue', 'stress', 'mood', 'hunger', 'pain',
        'menstruation', 'navel_cm', 'body_measurements',
      ],
      weightTrendPerWeek: -0.35,
      baseNavelCm: 89.5,
      navelTrendPer14d: -0.9,
      missedDayOffsets: [34],
      painEpisodes: {},
      freeMealOffsets: [6, 27, 48],
      menstruationOffsets: [8, 9, 10, 11, 36, 37, 38, 39],
      workoutSchedule: {
        0: 'Full Body A', // Po
        3: 'Full Body B', // Št
      },
      trainingPlan: {
        plan_version: 1,
        valid_from: startDate,
        sessions: [
          {
            training_name: 'Full Body A',
            exercises: [
              { exercise_id: 'ex_goblet_squat', exercise_name: 'Goblet Squat', prescribed_sets: 3, rep_range_min: 10, rep_range_max: 12, weight_increment_kg: 2.0, startWeight: 12 },
              { exercise_id: 'ex_db_bench_press', exercise_name: 'DB Bench Press', prescribed_sets: 3, rep_range_min: 10, rep_range_max: 12, weight_increment_kg: 2.0, startWeight: 8 },
              { exercise_id: 'ex_hip_thrust', exercise_name: 'Hip Thrust', prescribed_sets: 3, rep_range_min: 10, rep_range_max: 12, weight_increment_kg: 5.0, startWeight: 45 },
            ],
          },
          {
            training_name: 'Full Body B',
            exercises: [
              { exercise_id: 'ex_rdl_db', exercise_name: 'RDL (DB)', prescribed_sets: 3, rep_range_min: 10, rep_range_max: 12, weight_increment_kg: 2.0, startWeight: 12 },
              { exercise_id: 'ex_lat_pulldown', exercise_name: 'Lat Pulldown', prescribed_sets: 3, rep_range_min: 10, rep_range_max: 12, weight_increment_kg: 2.5, startWeight: 30 },
              { exercise_id: 'ex_face_pull', exercise_name: 'Face Pull', prescribed_sets: 3, rep_range_min: 12, rep_range_max: 15, weight_increment_kg: 2.5, startWeight: 15 },
            ],
          },
        ],
      },
      planChange: null,
    },
    {
      client_id: 'CL-D03',
      shortCode: 'D03',
      profile: {
        client_id: 'CL-D03',
        name: 'Jakub Šimko',
        sex: 'Muž',
        birth_year: 1995,
        height_cm: 183,
        start_weight_kg: 82.0,
        target_weight_kg: 83.0,
        goal_type: 'Udržanie a sila',
        training_days: 'Po, Ut, Št, Pi (4x/týždeň: Horná A, Dolná A, Horná B, Dolná B)',
        timezone: 'Europe/Bratislava',
        units: 'metrické',
        coach_tone: 'Analytický a vecný',
      },
      goal: {
        goal_id: 'GOAL-D03-V1',
        valid_from: startDate,
        step_goal: 10000,
        sleep_goal_min: 450,
        training_sessions_per_week: 4,
        kcal_training_day: 2900,
        kcal_rest_day: 2600,
        protein_g_goal: 175,
        target_weight_kg: 83.0,
      },
      goalChange: null,
      modules: [
        'weight', 'steps', 'sleep', 'training', 'nutrition', 'water',
        'energy', 'fatigue', 'stress', 'soreness', 'pain', 'resting_hr',
        'caffeine', 'navel_cm', 'body_measurements', 'activity', 'sets_rir',
      ],
      weightTrendPerWeek: 0.12,
      baseNavelCm: 84.0,
      navelTrendPer14d: 0.0,
      missedDayOffsets: [25], // Pi -> bez tréningu
      painEpisodes: {
        42: { level: 4, location: 'Pravé rameno', note: 'Bolesť pravého ramena 4/10 pri tlaku na lavičke, znížená váha.' },
        43: { level: 5, location: 'Pravé rameno', note: 'Bolesť pravého ramena 5/10 pretrváva, šetrenie ramena.' },
        44: { level: 2, location: 'Pravé rameno', note: 'Bolesť ustupuje (2/10), ľahká mobilita.' },
        45: { level: 0, location: '', note: 'Rameno bez bolesti (0/10).' },
      },
      freeMealOffsets: [19, 41],
      workoutSchedule: {
        0: 'Horná A', // Po
        1: 'Dolná A', // Ut
        3: 'Horná B', // Št
        4: 'Dolná B', // Pi
      },
      trainingPlan: {
        plan_version: 1,
        valid_from: startDate,
        sessions: [
          {
            training_name: 'Horná A',
            exercises: [
              { exercise_id: 'ex_bench_press', exercise_name: 'Bench Press', prescribed_sets: 3, rep_range_min: 6, rep_range_max: 8, weight_increment_kg: 2.5, startWeight: 75 },
              { exercise_id: 'ex_barbell_row', exercise_name: 'Barbell Row', prescribed_sets: 3, rep_range_min: 8, rep_range_max: 10, weight_increment_kg: 2.5, startWeight: 65 },
            ],
          },
          {
            training_name: 'Dolná A',
            exercises: [
              { exercise_id: 'ex_back_squat', exercise_name: 'Back Squat', prescribed_sets: 3, rep_range_min: 6, rep_range_max: 8, weight_increment_kg: 2.5, startWeight: 95 },
              { exercise_id: 'ex_leg_curl', exercise_name: 'Seated Leg Curl', prescribed_sets: 3, rep_range_min: 10, rep_range_max: 12, weight_increment_kg: 2.5, startWeight: 50 },
            ],
          },
          {
            training_name: 'Horná B',
            exercises: [
              { exercise_id: 'ex_ohp', exercise_name: 'Overhead Press', prescribed_sets: 3, rep_range_min: 8, rep_range_max: 10, weight_increment_kg: 2.5, startWeight: 45 },
              { exercise_id: 'ex_weighted_pullup', exercise_name: 'Lat Pulldown Heavy', prescribed_sets: 3, rep_range_min: 8, rep_range_max: 10, weight_increment_kg: 2.5, startWeight: 60 },
            ],
          },
          {
            training_name: 'Dolná B',
            exercises: [
              { exercise_id: 'ex_rdl_bb', exercise_name: 'Romanian Deadlift', prescribed_sets: 3, rep_range_min: 8, rep_range_max: 10, weight_increment_kg: 5.0, startWeight: 90 },
              { exercise_id: 'ex_split_squat', exercise_name: 'Bulgarian Split Squat', prescribed_sets: 3, rep_range_min: 8, rep_range_max: 10, weight_increment_kg: 2.0, startWeight: 18 },
            ],
          },
        ],
      },
      planChange: {
        plan_version: 2,
        valid_from: changeDate,
        sessions: [
          {
            training_name: 'Horná A',
            exercises: [
              { exercise_id: 'ex_incline_bb_press', exercise_name: 'Incline Bench Press', prescribed_sets: 3, rep_range_min: 6, rep_range_max: 8, weight_increment_kg: 2.5, startWeight: 62.5 },
              { exercise_id: 'ex_chest_supported_row', exercise_name: 'Chest Supported Row', prescribed_sets: 3, rep_range_min: 8, rep_range_max: 10, weight_increment_kg: 2.5, startWeight: 45 },
            ],
          },
          {
            training_name: 'Dolná A',
            exercises: [
              { exercise_id: 'ex_back_squat', exercise_name: 'Back Squat', prescribed_sets: 3, rep_range_min: 5, rep_range_max: 7, weight_increment_kg: 2.5, startWeight: 100 },
              { exercise_id: 'ex_leg_curl', exercise_name: 'Seated Leg Curl', prescribed_sets: 3, rep_range_min: 10, rep_range_max: 12, weight_increment_kg: 2.5, startWeight: 52.5 },
            ],
          },
          {
            training_name: 'Horná B',
            exercises: [
              { exercise_id: 'ex_db_incline_press', exercise_name: 'DB Incline Press', prescribed_sets: 3, rep_range_min: 8, rep_range_max: 10, weight_increment_kg: 2.5, startWeight: 26 },
              { exercise_id: 'ex_weighted_pullup', exercise_name: 'Lat Pulldown Heavy', prescribed_sets: 3, rep_range_min: 8, rep_range_max: 10, weight_increment_kg: 2.5, startWeight: 62.5 },
            ],
          },
          {
            training_name: 'Dolná B',
            exercises: [
              { exercise_id: 'ex_rdl_bb', exercise_name: 'Romanian Deadlift', prescribed_sets: 3, rep_range_min: 8, rep_range_max: 10, weight_increment_kg: 5.0, startWeight: 95 },
              { exercise_id: 'ex_leg_extension', exercise_name: 'Leg Extension', prescribed_sets: 3, rep_range_min: 12, rep_range_max: 15, weight_increment_kg: 2.5, startWeight: 55 },
            ],
          },
        ],
      },
    },
  ];
}

function getGoalForDateFromBlueprint(bp, isoDate) {
  if (bp.goalChange && isoDate >= bp.goalChange.valid_from) {
    return bp.goalChange;
  }
  return bp.goal;
}

function getPlanForDateFromBlueprint(bp, isoDate) {
  if (bp.planChange && isoDate >= bp.planChange.valid_from) {
    return bp.planChange;
  }
  return bp.trainingPlan;
}

/**
 * Generuje deterministické demo dáta pre 3 fiktívnych klientov na N týždňov.
 */
function generujDemoData(ss, options) {
  var targetSs = ss || SpreadsheetApp.getActiveSpreadsheet();
  if (!targetSs) {
    throw new Error('Nie je dostupný cieľový Google Sheet.');
  }
  var opts = options || {};
  var seed = opts.seed !== undefined ? Number(opts.seed) : 20261026;
  var startDate = toIsoDate(opts.startDate || '2026-10-26');
  var weeks = opts.weeks !== undefined ? Number(opts.weeks) : 8;
  var totalDays = weeks * 7;

  var rng = createSeededRng(seed);
  var blueprints = buildDemoClientBlueprints(startDate);
  var triggers = ['Spoločenská večera', 'Rodinná oslava', 'Reštaurácia po práci', 'Víkendová večera s priateľmi'];

  var dailyRows = [];
  var measurementRows = [];
  var workoutRows = [];
  var setRows = [];

  blueprints.forEach(function (bp) {
    zaloziKlienta({
      is_demo: true,
      profile: bp.profile,
      goal: bp.goal,
      modules: bp.modules,
      trainingPlan: bp.trainingPlan,
    }, targetSs);

    if (bp.goalChange) {
      pridajVerziuCiela(bp.client_id, Object.assign({ is_demo: true }, bp.goalChange), targetSs);
    }
    if (bp.planChange) {
      pridajVerziuTreningovehoPlanu(bp.client_id, bp.planChange, targetSs, true);
    }

    var enabledSet = {};
    bp.modules.forEach(function (m) { enabledSet[m] = true; });
    var hasMod = function (code) { return Boolean(enabledSet[code]); };

    var workoutSeq = 0;
    var measureSeq = 0;
    var missedSet = {};
    (bp.missedDayOffsets || []).forEach(function (o) { missedSet[o] = true; });
    var freeMealSet = {};
    (bp.freeMealOffsets || []).forEach(function (o) { freeMealSet[o] = true; });
    var mensSet = {};
    (bp.menstruationOffsets || []).forEach(function (o) { mensSet[o] = true; });

    for (var dayIdx = 0; dayIdx < totalDays; dayIdx += 1) {
      var date = addDaysIso(startDate, dayIdx);
      var dayOfWeek = dayIdx % 7; // startDate je pondelok -> 0=Po..6=Ne
      var activeGoal = getGoalForDateFromBlueprint(bp, date);
      var activePlan = getPlanForDateFromBlueprint(bp, date);
      var recordId = 'REC-' + bp.shortCode + '-' + String(dayIdx + 1).padStart(2, '0');
      var createdAt = makeTimestamp(date, '21:15:00');
      var isMissed = Boolean(missedSet[dayIdx]);
      var painInfo = bp.painEpisodes && bp.painEpisodes[dayIdx] ? bp.painEpisodes[dayIdx] : null;

      if (isMissed) {
        dailyRows.push({
          record_id: recordId,
          client_id: bp.client_id,
          date: date,
          weight_kg: '',
          steps: '',
          sleep_duration_min: '',
          sleep_quality: '',
          planned_activity_type: '',
          training_id: '',
          note: 'Vynechaný zápis — bez sledovania metrík (prázdne hodnoty, nie nuly).',
          resting_hr_bpm: '',
          energy_level: '',
          fatigue_level: '',
          stress_level: '',
          mood_level: '',
          hunger_level: '',
          soreness_level: '',
          pain_level: '',
          pain_location: '',
          illness: '',
          alcohol_units: '',
          caffeine_mg: '',
          water_ml: '',
          menstruation: '',
          kcal: '',
          protein_g: '',
          carbs_g: '',
          fat_g: '',
          fiber_g: '',
          meal_code: '',
          nutrition_source: '',
          free_meal: '',
          overeating_trigger: '',
          weight_7d_avg: '',
          weight_change_7d: '',
          weight_change_28d: '',
          steps_7d_avg: '',
          sleep_7d_avg: '',
          protein_7d_avg: '',
          kcal_7d_avg: '',
          day_score_points: '',
          day_score_max_points: '',
          day_score_percent: '',
          record_completeness_percent: '',
          created_at: createdAt,
          updated_at: createdAt,
          source: 'PWA',
          sync_status: 'Uložené',
          schema_version: 2,
          deleted: false,
          is_demo: true,
        });
        continue;
      }

      var trainingName = bp.workoutSchedule[dayOfWeek] || '';
      var isTrainingDay = Boolean(trainingName);
      var trainingId = '';

      if (isTrainingDay) {
        workoutSeq += 1;
        trainingId = 'TRN-' + bp.shortCode + '-' + String(workoutSeq).padStart(2, '0');
        var sessionDef = activePlan.sessions.find(function (s) { return s.training_name === trainingName; });
        var isPainWorkout = Boolean(painInfo && painInfo.level >= 4);
        var durationMin = rngInt(rng, 52, 66);
        var sessionRpe = isPainWorkout ? 6 : rngInt(rng, 7, 9);
        var workoutCreated = makeTimestamp(date, '17:30:00');
        var workoutUpdated = makeTimestamp(date, '18:35:00');

        workoutRows.push({
          training_id: trainingId,
          client_id: bp.client_id,
          date: date,
          training_name: trainingName,
          plan_version: activePlan.plan_version,
          start_time: '17:30',
          duration_min: durationMin,
          session_rpe: sessionRpe,
          completed: true,
          note: isPainWorkout ? 'Znížená záťaž kvôli bolesti ramena.' : (workoutSeq === 1 ? 'Úvodný tréning.' : ''),
          working_sets_count: '',
          total_volume_kg: '',
          created_at: workoutCreated,
          updated_at: workoutUpdated,
          source: 'PWA',
          sync_status: 'synced',
          deleted: false,
          is_demo: true,
        });

        var setSeq = 0;
        var weeksProgressed = Math.floor(dayIdx / 14);
        sessionDef.exercises.forEach(function (ex, exIdx) {
          var baseWeight = ex.startWeight + weeksProgressed * (ex.weight_increment_kg || 2.5);
          if (isPainWorkout && ex.exercise_id.indexOf('press') !== -1) {
            baseWeight = roundTo(baseWeight * 0.85, 1);
          }

          // 1 warm-up séria na prvom cviku
          if (exIdx === 0) {
            setSeq += 1;
            setRows.push({
              set_id: 'SET-' + bp.shortCode + '-' + String(workoutSeq).padStart(2, '0') + '-' + String(setSeq).padStart(2, '0'),
              training_id: trainingId,
              client_id: bp.client_id,
              plan_version: activePlan.plan_version,
              exercise_id: ex.exercise_id,
              exercise_name: ex.exercise_name,
              exercise_order: exIdx + 1,
              machine_settings: '',
              set_number: 0,
              set_type: 'Warm-up',
              weight_kg: roundTo(baseWeight * 0.6, 1),
              reps: 10,
              rir: 4,
              rest_seconds: 60,
              completed: true,
              pain_flag: false,
              note: '',
              volume_kg: '',
              estimated_1rm: '',
              suggested_next_weight_kg: '',
              progression_status: '',
              created_at: workoutCreated,
              updated_at: workoutUpdated,
              source: 'PWA',
              sync_status: 'synced',
              deleted: false,
              is_demo: true,
            });
          }

          // Pracovné série
          for (var sNum = 1; sNum <= ex.prescribed_sets; sNum += 1) {
            setSeq += 1;
            var reps = rngInt(rng, ex.rep_range_min, ex.rep_range_max);
            var setPain = Boolean(isPainWorkout && ex.exercise_id.indexOf('press') !== -1 && sNum === ex.prescribed_sets);
            setRows.push({
              set_id: 'SET-' + bp.shortCode + '-' + String(workoutSeq).padStart(2, '0') + '-' + String(setSeq).padStart(2, '0'),
              training_id: trainingId,
              client_id: bp.client_id,
              plan_version: activePlan.plan_version,
              exercise_id: ex.exercise_id,
              exercise_name: ex.exercise_name,
              exercise_order: exIdx + 1,
              machine_settings: '',
              set_number: sNum,
              set_type: 'Pracovná',
              weight_kg: roundTo(baseWeight, 1),
              reps: reps,
              rir: setPain ? 3 : rngInt(rng, 1, 2),
              rest_seconds: 120,
              completed: true,
              pain_flag: setPain,
              note: setPain ? 'Citlivosť pravého ramena.' : '',
              volume_kg: '',
              estimated_1rm: '',
              suggested_next_weight_kg: '',
              progression_status: '',
              created_at: workoutCreated,
              updated_at: workoutUpdated,
              source: 'PWA',
              sync_status: 'synced',
              deleted: false,
              is_demo: true,
            });
          }
        });
      }

      var weightNoise = (rng() - 0.5) * 0.7;
      var weightKg = roundTo(bp.profile.start_weight_kg + (dayIdx / 7) * bp.weightTrendPerWeek + weightNoise, 1);
      var steps = rngInt(rng, Math.round(activeGoal.step_goal * 0.72), Math.round(activeGoal.step_goal * 1.25));
      var sleepMin = rngInt(rng, activeGoal.sleep_goal_min - 55, activeGoal.sleep_goal_min + 35);
      var sleepQuality = sleepMin >= activeGoal.sleep_goal_min ? rngInt(rng, 4, 5) : rngInt(rng, 2, 4);

      var targetKcal = isTrainingDay ? activeGoal.kcal_training_day : activeGoal.kcal_rest_day;
      var isFreeMeal = Boolean(freeMealSet[dayIdx]);
      var kcal = isFreeMeal
        ? targetKcal + rngInt(rng, 300, 520)
        : targetKcal + rngInt(rng, -130, 130);
      var proteinG = isFreeMeal
        ? activeGoal.protein_g_goal - rngInt(rng, 5, 25)
        : activeGoal.protein_g_goal + rngInt(rng, -10, 15);
      var fatG = rngInt(rng, 55, isFreeMeal ? 95 : 75);
      var carbsG = Math.max(80, Math.round((kcal - proteinG * 4 - fatG * 9) / 4));
      var fiberG = rngInt(rng, 24, 36);

      dailyRows.push({
        record_id: recordId,
        client_id: bp.client_id,
        date: date,
        weight_kg: hasMod('weight') ? weightKg : '',
        steps: hasMod('steps') ? steps : '',
        sleep_duration_min: hasMod('sleep') ? sleepMin : '',
        sleep_quality: hasMod('sleep') ? sleepQuality : '',
        planned_activity_type: hasMod('training') ? (isTrainingDay ? 'Silový' : 'Oddych') : '',
        training_id: hasMod('training') ? trainingId : '',
        note: painInfo ? painInfo.note : (isFreeMeal ? 'Jedlo mimo plánu (spoločenská udalosť).' : ''),
        resting_hr_bpm: hasMod('resting_hr') ? rngInt(rng, 56, 66) : '',
        energy_level: hasMod('energy') ? rngInt(rng, 2, 5) : '',
        fatigue_level: hasMod('fatigue') ? rngInt(rng, 1, 4) : '',
        stress_level: hasMod('stress') ? rngInt(rng, 1, 5) : '',
        mood_level: hasMod('mood') ? rngInt(rng, 2, 5) : '',
        hunger_level: hasMod('hunger') ? rngInt(rng, 2, 4) : '',
        soreness_level: hasMod('soreness') ? (isTrainingDay ? rngInt(rng, 2, 4) : rngInt(rng, 1, 3)) : '',
        pain_level: hasMod('pain') ? (painInfo ? painInfo.level : '') : '',
        pain_location: hasMod('pain') ? (painInfo ? painInfo.location : '') : '',
        illness: '',
        alcohol_units: hasMod('alcohol') ? 0 : '',
        caffeine_mg: hasMod('caffeine') ? rngInt(rng, 80, 240) : '',
        water_ml: hasMod('water') ? rngInt(rng, 2100, 3100) : '',
        menstruation: hasMod('menstruation') ? Boolean(mensSet[dayIdx]) : '',
        kcal: hasMod('nutrition') ? kcal : '',
        protein_g: hasMod('nutrition') ? proteinG : '',
        carbs_g: hasMod('nutrition') ? carbsG : '',
        fat_g: hasMod('nutrition') ? fatG : '',
        fiber_g: hasMod('nutrition') ? fiberG : '',
        meal_code: hasMod('nutrition') ? (isFreeMeal ? '' : ('R' + rngInt(rng, 1, 3) + '+O' + rngInt(rng, 1, 3) + '+V' + rngInt(rng, 1, 3))) : '',
        nutrition_source: hasMod('nutrition') ? (isFreeMeal ? 'Odhad / reštaurácia' : 'Vážené') : '',
        free_meal: hasMod('nutrition') ? isFreeMeal : '',
        overeating_trigger: hasMod('nutrition') ? (isFreeMeal ? rngPick(rng, triggers) : '') : '',
        weight_7d_avg: '',
        weight_change_7d: '',
        weight_change_28d: '',
        steps_7d_avg: '',
        sleep_7d_avg: '',
        protein_7d_avg: '',
        kcal_7d_avg: '',
        day_score_points: '',
        day_score_max_points: '',
        day_score_percent: '',
        record_completeness_percent: '',
        created_at: createdAt,
        updated_at: createdAt,
        source: 'PWA',
        sync_status: 'Uložené',
        schema_version: 2,
        deleted: false,
        is_demo: true,
      });

      // Telesné miery každých 14 dní + posledný deň bloku
      if (dayIdx % 14 === 0 || dayIdx === totalDays - 1) {
        measureSeq += 1;
        var steps14 = dayIdx / 14;
        var mTs = makeTimestamp(date, '07:30:00');
        measurementRows.push({
          record_id: 'MEA-' + bp.shortCode + '-' + String(measureSeq).padStart(2, '0'),
          client_id: bp.client_id,
          measurement_date: date,
          navel_cm: hasMod('navel_cm') ? roundTo(bp.baseNavelCm + steps14 * bp.navelTrendPer14d, 1) : '',
          waist_cm: hasMod('body_measurements') ? roundTo(bp.baseNavelCm - 3.5 + steps14 * bp.navelTrendPer14d, 1) : '',
          hips_cm: hasMod('body_measurements') ? roundTo(bp.baseNavelCm + 2.0 + steps14 * (bp.navelTrendPer14d * 0.6), 1) : '',
          chest_cm: hasMod('body_measurements') ? roundTo(104.0 - steps14 * 0.2, 1) : '',
          arm_cm: hasMod('body_measurements') ? roundTo(36.0 + (bp.weightTrendPerWeek > 0 ? steps14 * 0.1 : -steps14 * 0.05), 1) : '',
          thigh_cm: hasMod('body_measurements') ? roundTo(60.0 + (bp.weightTrendPerWeek > 0 ? steps14 * 0.1 : -steps14 * 0.2), 1) : '',
          body_fat_percent: hasMod('body_measurements') ? roundTo((bp.profile.sex === 'Žena' ? 32.0 : 22.0) + steps14 * (bp.weightTrendPerWeek < 0 ? -0.5 : -0.1), 1) : '',
          photo_front_url: '',
          photo_side_url: '',
          photo_back_url: '',
          navel_change_cm: '',
          created_at: mTs,
          updated_at: mTs,
          source: 'PWA',
          sync_status: 'synced',
          deleted: false,
          is_demo: true,
        });
      }
    }
  });

  // Strážna kontrola PRED zápisom do Google Sheets
  validujTreningoveSerie(workoutRows, setRows);

  appendSchemaRows(targetSs.getSheetByName('Denný záznam'), 'Denný záznam', dailyRows);
  appendSchemaRows(targetSs.getSheetByName('Telesné miery'), 'Telesné miery', measurementRows);
  appendSchemaRows(targetSs.getSheetByName('Tréningové jednotky'), 'Tréningové jednotky', workoutRows);
  appendSchemaRows(targetSs.getSheetByName('Cvik a série'), 'Cvik a série', setRows);

  return {
    seed: seed,
    startDate: startDate,
    weeks: weeks,
    clients: blueprints.length,
    dailyRows: dailyRows.length,
    measurementRows: measurementRows.length,
    workoutRows: workoutRows.length,
    setRows: setRows.length,
  };
}
