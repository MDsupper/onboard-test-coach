/**
 * Fáza A: Schéma ako kód (jediný zdroj pravdy).
 *
 * Všetky hlavičky, validácie, dokumentácia v README, generátor kostry,
 * onboarding, demo generátor, analytika aj testy sa odvodzujú z COACH_DB_SCHEMA.
 */

var MODULE_CODES = [
  'weight',
  'steps',
  'sleep',
  'training',
  'nutrition',
  'water',
  'energy',
  'fatigue',
  'stress',
  'mood',
  'hunger',
  'soreness',
  'pain',
  'resting_hr',
  'alcohol',
  'caffeine',
  'menstruation',
  'navel_cm',
  'body_measurements',
  'activity',
  'sets_rir',
];

var ENUM_SEX = ['Muž', 'Žena', 'Iné'];
var ENUM_GOAL_TYPE = ['Chudnutie', 'Udržanie a sila', 'Nabranie svalov', 'Zdravie a kondícia'];
var ENUM_UNITS = ['metrické', 'imperiálne'];
var ENUM_PLANNED_ACTIVITY = ['Silový', 'Kardio', 'Oddych', 'Aktívna regenerácia', 'Iné'];
var ENUM_NUTRITION_SOURCE = ['Vážené', 'Odhad', 'Odhad / reštaurácia', 'Jedálniček'];
var ENUM_SOURCE = ['PWA', 'Manuálne', 'Import', 'Demo'];
var ENUM_SYNC_STATUS = ['Uložené', 'synced', 'pending', 'error'];
var ENUM_SET_TYPE = ['Warm-up', 'Pracovná', 'Drop-set', 'Myo-rep', 'AMRAP'];

var COACH_DB_SCHEMA = {
  schemaVersion: 2,
  locale: 'sk_SK',
  timeZone: 'Europe/Bratislava',
  validTypes: ['string', 'integer', 'number', 'boolean', 'date', 'datetime', 'time', 'enum'],
  modules: [
    { code: 'weight', label: 'Hmotnosť', core: true, category: 'core', dailyFields: ['weight_kg'] },
    { code: 'steps', label: 'Kroky', core: true, category: 'core', dailyFields: ['steps'] },
    { code: 'sleep', label: 'Spánok', core: true, category: 'core', dailyFields: ['sleep_duration_min', 'sleep_quality'] },
    { code: 'training', label: 'Tréning', core: true, category: 'core', dailyFields: ['planned_activity_type', 'training_id'] },
    { code: 'nutrition', label: 'Výživa', core: true, category: 'core', dailyFields: ['kcal', 'protein_g', 'carbs_g', 'fat_g', 'fiber_g', 'meal_code', 'nutrition_source', 'free_meal', 'overeating_trigger'] },
    { code: 'water', label: 'Voda', core: false, category: 'habit', dailyFields: ['water_ml'] },
    { code: 'energy', label: 'Energia', core: false, category: 'wellbeing', dailyFields: ['energy_level'] },
    { code: 'fatigue', label: 'Únava', core: false, category: 'wellbeing', dailyFields: ['fatigue_level'] },
    { code: 'stress', label: 'Stres', core: false, category: 'wellbeing', dailyFields: ['stress_level'] },
    { code: 'mood', label: 'Nálada', core: false, category: 'wellbeing', dailyFields: ['mood_level'] },
    { code: 'hunger', label: 'Hlad', core: false, category: 'wellbeing', dailyFields: ['hunger_level'] },
    { code: 'soreness', label: 'Svalovica', core: false, category: 'recovery', dailyFields: ['soreness_level'] },
    { code: 'pain', label: 'Bolesť', core: false, category: 'health', dailyFields: ['pain_level', 'pain_location'] },
    { code: 'resting_hr', label: 'Kľudový tep', core: false, category: 'biometrics', dailyFields: ['resting_hr_bpm'] },
    { code: 'alcohol', label: 'Alkohol', core: false, category: 'lifestyle', dailyFields: ['alcohol_units'] },
    { code: 'caffeine', label: 'Kofeín', core: false, category: 'lifestyle', dailyFields: ['caffeine_mg'] },
    { code: 'menstruation', label: 'Menštruácia', core: false, category: 'health', dailyFields: ['menstruation'] },
    { code: 'navel_cm', label: 'Obvod pupka', core: false, category: 'measurements', dailyFields: [] },
    { code: 'body_measurements', label: 'Telesné miery', core: false, category: 'measurements', dailyFields: [] },
    { code: 'activity', label: 'Doplnková aktivita', core: false, category: 'training', dailyFields: [] },
    { code: 'sets_rir', label: 'Série a RIR', core: false, category: 'training', dailyFields: [] },
  ],
  methodologyRules: [
    ['Prázdna hodnota vs. nula (0)', 'Prázdna hodnota nie je nula. Prázdna bunka = nezapísaný údaj (automaticky sa vypúšťa z priemerov a nepočíta sa ako splnené). Hodnota 0 = platný zapísaný údaj.'],
    ['Pravidlo spánku', 'Spánok patrí k dátumu rána zobudenia (napr. spánok zo stredy na štvrtok sa zapisuje k štvrtkovému dátumu).'],
    ['Dokončenie tréningu', 'Denný záznam neduplikuje dokončenie tréningu. Dokončenie, trvanie a RPE patria výhradne do hárku Tréningové jednotky.'],
    ['Verziovanie cieľov a modulov', 'Ciele a moduly sú verziované podľa dátumu platnosti (valid_from, valid_to). Zmena cieľa alebo modulu vytvára nový riadok a spätne neprepíše hodnotenie starých týždňov.'],
    ['Nový split = nová plan_version', 'Nový tréningový split sa zapisuje ako nová plan_version v hárku Predpis tréningu. Staré tréningy a starý split klientovi zostávajú.'],
    ['Coach Summary pre Gemini Notebook', 'Gemini Notebook číta len kompaktný Coach Summary daného klienta, nikdy surovú databázu ani údaje iného klienta.'],
    ['Bezpečnosť tokenu', 'Token klienta nikdy nie je v kóde ani v repozitári. Patrí výhradne do PropertiesService a do telefónu klienta.'],
    ['Rozšíriteľnosť', 'Výpočty a reporty čítajú dynamicky všetky dátové riadky podľa primárneho kľúča (ignorujú prázdne riadky s FALSE z checkboxov), bez pevných rozsahov obmedzených na demo riadky.'],
  ],
  sheets: [
    {
      name: 'README',
      purpose: 'Dokumentácia štruktúry databázy, metodických pravidiel a návodov na správu.',
      primaryKey: ['Hárok'],
      uniqueKeys: [['Hárok']],
      relations: 'Všetky hárky (referenčná dokumentácia)',
      columns: [
        { name: 'Hárok', type: 'string', required: true },
        { name: 'Účel', type: 'string', required: true },
        { name: 'Primárny/zložený kľúč', type: 'string', required: true },
        { name: 'Väzby na iné hárky', type: 'string', required: true },
      ],
    },
    {
      name: 'Prehľad',
      purpose: 'Rýchly koučingový prehľad aktívnych klientov, posledných metrík a stavu plnenia cieľov.',
      primaryKey: ['client_id'],
      uniqueKeys: [['client_id']],
      relations: 'Profil klienta, Ciele klienta, Denný záznam, Tréningové jednotky, Týždenný report',
      columns: [
        { name: 'client_id', type: 'string', required: true, foreignKey: { sheet: 'Profil klienta', column: 'client_id' } },
        { name: 'name', type: 'string', required: true, computed: true },
        { name: 'goal_type', type: 'enum', required: true, values: ENUM_GOAL_TYPE, computed: true },
        { name: 'active_goal_version', type: 'string', required: false, computed: true },
        { name: 'start_weight_kg', type: 'number', required: false, range: [30, 300], numberFormat: '0.0', computed: true },
        { name: 'current_weight_kg', type: 'number', required: false, range: [30, 300], numberFormat: '0.0', computed: true },
        { name: 'target_weight_kg', type: 'number', required: false, range: [30, 300], numberFormat: '0.0', computed: true },
        { name: 'weight_change_kg', type: 'number', required: false, numberFormat: '0.0', computed: true },
        { name: 'avg_steps_7d', type: 'integer', required: false, numberFormat: '0', computed: true },
        { name: 'avg_sleep_7d', type: 'integer', required: false, numberFormat: '0', computed: true },
        { name: 'workouts_last_7d', type: 'integer', required: false, numberFormat: '0', computed: true },
        { name: 'status', type: 'string', required: false, computed: true },
      ],
    },
    {
      name: 'Profil klienta',
      purpose: 'Kmeňové údaje klienta, základné parametre, cieľová hmotnosť a komunikačný tón kouča.',
      primaryKey: ['client_id'],
      uniqueKeys: [['client_id']],
      relations: 'Ciele klienta, Moduly klienta, Denný záznam, Telesné miery, Predpis tréningu, Tréningové jednotky, Cvik a série, Týždenný report, Coach Summary',
      columns: [
        { name: 'client_id', type: 'string', required: true },
        { name: 'name', type: 'string', required: true },
        { name: 'sex', type: 'enum', required: true, values: ENUM_SEX },
        { name: 'birth_year', type: 'integer', required: true, range: [1920, 2015], numberFormat: '0' },
        { name: 'height_cm', type: 'number', required: true, range: [100, 250], numberFormat: '0' },
        { name: 'start_weight_kg', type: 'number', required: true, range: [30, 300], numberFormat: '0.0' },
        { name: 'target_weight_kg', type: 'number', required: true, range: [30, 300], numberFormat: '0.0' },
        { name: 'goal_type', type: 'enum', required: true, values: ENUM_GOAL_TYPE },
        { name: 'training_days', type: 'string', required: true },
        { name: 'timezone', type: 'string', required: true },
        { name: 'units', type: 'enum', required: true, values: ENUM_UNITS },
        { name: 'coach_tone', type: 'string', required: false },
        { name: 'created_at', type: 'datetime', required: true, numberFormat: 'yyyy-mm-dd hh:mm:ss' },
        { name: 'updated_at', type: 'datetime', required: true, numberFormat: 'yyyy-mm-dd hh:mm:ss' },
        { name: 'is_demo', type: 'boolean', required: true },
      ],
    },
    {
      name: 'Ciele klienta',
      purpose: 'Verziované denné a týždenné ciele klienta (kroky, spánok v minútach, tréningy, bielkoviny, kcal zvlášť pre tréningový a rest deň).',
      primaryKey: ['goal_id'],
      uniqueKeys: [['goal_id'], ['client_id', 'valid_from']],
      relations: 'Profil klienta, Denný záznam, Týždenný report, Coach Summary',
      columns: [
        { name: 'goal_id', type: 'string', required: true },
        { name: 'client_id', type: 'string', required: true, foreignKey: { sheet: 'Profil klienta', column: 'client_id' } },
        { name: 'valid_from', type: 'date', required: true, numberFormat: 'yyyy-mm-dd' },
        { name: 'valid_to', type: 'date', required: false, numberFormat: 'yyyy-mm-dd' },
        { name: 'step_goal', type: 'integer', required: true, range: [0, 50000], numberFormat: '0' },
        { name: 'sleep_goal_min', type: 'integer', required: true, range: [180, 720], numberFormat: '0' },
        { name: 'training_sessions_per_week', type: 'integer', required: true, range: [0, 14], numberFormat: '0' },
        { name: 'kcal_training_day', type: 'integer', required: true, range: [800, 8000], numberFormat: '0' },
        { name: 'kcal_rest_day', type: 'integer', required: true, range: [800, 8000], numberFormat: '0' },
        { name: 'protein_g_goal', type: 'integer', required: true, range: [20, 400], numberFormat: '0' },
        { name: 'target_weight_kg', type: 'number', required: true, range: [30, 300], numberFormat: '0.0' },
        { name: 'created_at', type: 'datetime', required: true, numberFormat: 'yyyy-mm-dd hh:mm:ss' },
        { name: 'updated_at', type: 'datetime', required: true, numberFormat: 'yyyy-mm-dd hh:mm:ss' },
        { name: 'is_demo', type: 'boolean', required: true },
      ],
    },
    {
      name: 'Moduly klienta',
      purpose: 'Konfigurácia zapnutých/vypnutých modulov ako samostatné riadky s valid_from, valid_to a technickými kódmi.',
      primaryKey: ['client_id', 'module', 'valid_from'],
      uniqueKeys: [['client_id', 'module', 'valid_from']],
      relations: 'Profil klienta, Denný záznam, Týždenný report, Coach Summary',
      columns: [
        { name: 'client_id', type: 'string', required: true, foreignKey: { sheet: 'Profil klienta', column: 'client_id' } },
        { name: 'module', type: 'enum', required: true, values: MODULE_CODES },
        { name: 'enabled', type: 'boolean', required: true },
        { name: 'valid_from', type: 'date', required: true, numberFormat: 'yyyy-mm-dd' },
        { name: 'valid_to', type: 'date', required: false, numberFormat: 'yyyy-mm-dd' },
        { name: 'is_demo', type: 'boolean', required: true },
      ],
    },
    {
      name: 'Denný záznam',
      purpose: 'Denný log návykov a metrík. Prázdna hodnota nie je nula; spánok patrí k dátumu rána zobudenia; dokončenie tréningu sa tu neduplikuje.',
      primaryKey: ['client_id', 'date'],
      uniqueKeys: [['record_id'], ['client_id', 'date']],
      relations: 'Profil klienta, Ciele klienta, Moduly klienta, Tréningové jednotky (training_id), Týždenný report, Coach Summary',
      columns: [
        { name: 'record_id', type: 'string', required: true },
        { name: 'client_id', type: 'string', required: true, foreignKey: { sheet: 'Profil klienta', column: 'client_id' } },
        { name: 'date', type: 'date', required: true, numberFormat: 'yyyy-mm-dd' },
        { name: 'weight_kg', type: 'number', required: false, range: [30, 300], numberFormat: '0.0', module: 'weight' },
        { name: 'steps', type: 'integer', required: false, range: [0, 100000], numberFormat: '0', module: 'steps' },
        { name: 'sleep_duration_min', type: 'integer', required: false, range: [0, 1440], numberFormat: '0', module: 'sleep' },
        { name: 'sleep_quality', type: 'integer', required: false, range: [1, 5], numberFormat: '0', module: 'sleep' },
        { name: 'planned_activity_type', type: 'enum', required: false, values: ENUM_PLANNED_ACTIVITY, module: 'training' },
        { name: 'training_id', type: 'string', required: false, foreignKey: { sheet: 'Tréningové jednotky', column: 'training_id' }, module: 'training' },
        { name: 'note', type: 'string', required: false },
        { name: 'resting_hr_bpm', type: 'integer', required: false, range: [30, 220], numberFormat: '0', module: 'resting_hr' },
        { name: 'energy_level', type: 'integer', required: false, range: [1, 5], numberFormat: '0', module: 'energy' },
        { name: 'fatigue_level', type: 'integer', required: false, range: [1, 5], numberFormat: '0', module: 'fatigue' },
        { name: 'stress_level', type: 'integer', required: false, range: [1, 5], numberFormat: '0', module: 'stress' },
        { name: 'mood_level', type: 'integer', required: false, range: [1, 5], numberFormat: '0', module: 'mood' },
        { name: 'hunger_level', type: 'integer', required: false, range: [1, 5], numberFormat: '0', module: 'hunger' },
        { name: 'soreness_level', type: 'integer', required: false, range: [1, 5], numberFormat: '0', module: 'soreness' },
        { name: 'pain_level', type: 'integer', required: false, range: [0, 10], numberFormat: '0', module: 'pain' },
        { name: 'pain_location', type: 'string', required: false, module: 'pain' },
        { name: 'illness', type: 'string', required: false },
        { name: 'alcohol_units', type: 'number', required: false, range: [0, 50], numberFormat: '0.0', module: 'alcohol' },
        { name: 'caffeine_mg', type: 'integer', required: false, range: [0, 2000], numberFormat: '0', module: 'caffeine' },
        { name: 'water_ml', type: 'integer', required: false, range: [0, 10000], numberFormat: '0', module: 'water' },
        { name: 'menstruation', type: 'boolean', required: false, module: 'menstruation' },
        { name: 'kcal', type: 'integer', required: false, range: [0, 12000], numberFormat: '0', module: 'nutrition' },
        { name: 'protein_g', type: 'integer', required: false, range: [0, 600], numberFormat: '0', module: 'nutrition' },
        { name: 'carbs_g', type: 'integer', required: false, range: [0, 1500], numberFormat: '0', module: 'nutrition' },
        { name: 'fat_g', type: 'integer', required: false, range: [0, 500], numberFormat: '0', module: 'nutrition' },
        { name: 'fiber_g', type: 'integer', required: false, range: [0, 200], numberFormat: '0', module: 'nutrition' },
        { name: 'meal_code', type: 'string', required: false, module: 'nutrition' },
        { name: 'nutrition_source', type: 'enum', required: false, values: ENUM_NUTRITION_SOURCE, module: 'nutrition' },
        { name: 'free_meal', type: 'boolean', required: false, module: 'nutrition' },
        { name: 'overeating_trigger', type: 'string', required: false, module: 'nutrition' },
        { name: 'weight_7d_avg', type: 'number', required: false, numberFormat: '0.0', computed: true },
        { name: 'weight_change_7d', type: 'number', required: false, numberFormat: '0.0', computed: true },
        { name: 'weight_change_28d', type: 'number', required: false, numberFormat: '0.0', computed: true },
        { name: 'steps_7d_avg', type: 'integer', required: false, numberFormat: '0', computed: true },
        { name: 'sleep_7d_avg', type: 'integer', required: false, numberFormat: '0', computed: true },
        { name: 'protein_7d_avg', type: 'integer', required: false, numberFormat: '0', computed: true },
        { name: 'kcal_7d_avg', type: 'integer', required: false, numberFormat: '0', computed: true },
        { name: 'day_score_points', type: 'number', required: false, numberFormat: '0.0', computed: true },
        { name: 'day_score_max_points', type: 'number', required: false, numberFormat: '0.0', computed: true },
        { name: 'day_score_percent', type: 'number', required: false, numberFormat: '0.0', computed: true },
        { name: 'record_completeness_percent', type: 'number', required: false, numberFormat: '0.0', computed: true },
        { name: 'created_at', type: 'datetime', required: true, numberFormat: 'yyyy-mm-dd hh:mm:ss' },
        { name: 'updated_at', type: 'datetime', required: true, numberFormat: 'yyyy-mm-dd hh:mm:ss' },
        { name: 'source', type: 'enum', required: true, values: ENUM_SOURCE },
        { name: 'sync_status', type: 'enum', required: true, values: ENUM_SYNC_STATUS },
        { name: 'schema_version', type: 'integer', required: true, numberFormat: '0' },
        { name: 'deleted', type: 'boolean', required: true },
        { name: 'is_demo', type: 'boolean', required: true },
      ],
    },
    {
      name: 'Telesné miery',
      purpose: 'Periodické merania obvodov tela a telesného zloženia (pupok, pás, boky, hrudník, rameno, stehno, % tuku, fotky).',
      primaryKey: ['client_id', 'measurement_date'],
      uniqueKeys: [['record_id'], ['client_id', 'measurement_date']],
      relations: 'Profil klienta, Týždenný report, Coach Summary',
      columns: [
        { name: 'record_id', type: 'string', required: true },
        { name: 'client_id', type: 'string', required: true, foreignKey: { sheet: 'Profil klienta', column: 'client_id' } },
        { name: 'measurement_date', type: 'date', required: true, numberFormat: 'yyyy-mm-dd' },
        { name: 'navel_cm', type: 'number', required: false, range: [30, 250], numberFormat: '0.0', module: 'navel_cm' },
        { name: 'waist_cm', type: 'number', required: false, range: [30, 250], numberFormat: '0.0', module: 'body_measurements' },
        { name: 'hips_cm', type: 'number', required: false, range: [40, 250], numberFormat: '0.0', module: 'body_measurements' },
        { name: 'chest_cm', type: 'number', required: false, range: [40, 250], numberFormat: '0.0', module: 'body_measurements' },
        { name: 'arm_cm', type: 'number', required: false, range: [10, 80], numberFormat: '0.0', module: 'body_measurements' },
        { name: 'thigh_cm', type: 'number', required: false, range: [20, 120], numberFormat: '0.0', module: 'body_measurements' },
        { name: 'body_fat_percent', type: 'number', required: false, range: [3, 70], numberFormat: '0.0', module: 'body_measurements' },
        { name: 'photo_front_url', type: 'string', required: false, module: 'body_measurements' },
        { name: 'photo_side_url', type: 'string', required: false, module: 'body_measurements' },
        { name: 'photo_back_url', type: 'string', required: false, module: 'body_measurements' },
        { name: 'navel_change_cm', type: 'number', required: false, numberFormat: '0.0', computed: true },
        { name: 'created_at', type: 'datetime', required: true, numberFormat: 'yyyy-mm-dd hh:mm:ss' },
        { name: 'updated_at', type: 'datetime', required: true, numberFormat: 'yyyy-mm-dd hh:mm:ss' },
        { name: 'source', type: 'enum', required: true, values: ENUM_SOURCE },
        { name: 'sync_status', type: 'enum', required: true, values: ENUM_SYNC_STATUS },
        { name: 'deleted', type: 'boolean', required: true },
        { name: 'is_demo', type: 'boolean', required: true },
      ],
    },
    {
      name: 'Predpis tréningu',
      purpose: 'Verziovaný tréningový plán a rozpis cvikov, sérií, opakovaní a prírastkov váhy podľa plan_version.',
      primaryKey: ['plan_version', 'client_id', 'training_name', 'exercise_id'],
      uniqueKeys: [['plan_version', 'client_id', 'training_name', 'exercise_id']],
      relations: 'Profil klienta, Tréningové jednotky, Cvik a série',
      columns: [
        { name: 'plan_version', type: 'integer', required: true, range: [1, 100], numberFormat: '0' },
        { name: 'client_id', type: 'string', required: true, foreignKey: { sheet: 'Profil klienta', column: 'client_id' } },
        { name: 'training_name', type: 'string', required: true },
        { name: 'exercise_id', type: 'string', required: true },
        { name: 'exercise_name', type: 'string', required: true },
        { name: 'exercise_order', type: 'integer', required: true, range: [1, 50], numberFormat: '0' },
        { name: 'prescribed_sets', type: 'integer', required: true, range: [1, 20], numberFormat: '0' },
        { name: 'rep_range_min', type: 'integer', required: false, range: [1, 100], numberFormat: '0' },
        { name: 'rep_range_max', type: 'integer', required: false, range: [1, 100], numberFormat: '0' },
        { name: 'weight_increment_kg', type: 'number', required: false, range: [0, 50], numberFormat: '0.00' },
        { name: 'machine_settings', type: 'string', required: false },
        { name: 'valid_from', type: 'date', required: true, numberFormat: 'yyyy-mm-dd' },
        { name: 'valid_to', type: 'date', required: false, numberFormat: 'yyyy-mm-dd' },
        { name: 'is_demo', type: 'boolean', required: true },
      ],
    },
    {
      name: 'Tréningové jednotky',
      purpose: 'Jediný zdroj pravdy pre dokončenie tréningu, trvanie, celkový RPE a celkový objem jednotky.',
      primaryKey: ['training_id'],
      uniqueKeys: [['training_id']],
      relations: 'Profil klienta, Predpis tréningu, Denný záznam, Cvik a série, Týždenný report, Coach Summary',
      columns: [
        { name: 'training_id', type: 'string', required: true },
        { name: 'client_id', type: 'string', required: true, foreignKey: { sheet: 'Profil klienta', column: 'client_id' } },
        { name: 'date', type: 'date', required: true, numberFormat: 'yyyy-mm-dd' },
        { name: 'training_name', type: 'string', required: true },
        { name: 'plan_version', type: 'integer', required: true, range: [1, 100], numberFormat: '0' },
        { name: 'start_time', type: 'time', required: false, numberFormat: 'hh:mm' },
        { name: 'duration_min', type: 'integer', required: false, range: [0, 360], numberFormat: '0' },
        { name: 'session_rpe', type: 'number', required: false, range: [1, 10], numberFormat: '0.0' },
        { name: 'completed', type: 'boolean', required: true },
        { name: 'note', type: 'string', required: false },
        { name: 'working_sets_count', type: 'integer', required: false, numberFormat: '0', computed: true },
        { name: 'total_volume_kg', type: 'number', required: false, numberFormat: '0.0', computed: true },
        { name: 'created_at', type: 'datetime', required: true, numberFormat: 'yyyy-mm-dd hh:mm:ss' },
        { name: 'updated_at', type: 'datetime', required: true, numberFormat: 'yyyy-mm-dd hh:mm:ss' },
        { name: 'source', type: 'enum', required: true, values: ENUM_SOURCE },
        { name: 'sync_status', type: 'enum', required: true, values: ENUM_SYNC_STATUS },
        { name: 'deleted', type: 'boolean', required: true },
        { name: 'is_demo', type: 'boolean', required: true },
      ],
    },
    {
      name: 'Cvik a série',
      purpose: 'Detailný záznam jednotlivých sérií (cvik, séria, váha, opakovania, RIR, e1RM, progresia).',
      primaryKey: ['set_id'],
      uniqueKeys: [['set_id']],
      relations: 'Profil klienta, Tréningové jednotky (training_id), Predpis tréningu',
      columns: [
        { name: 'set_id', type: 'string', required: true },
        { name: 'training_id', type: 'string', required: true, foreignKey: { sheet: 'Tréningové jednotky', column: 'training_id' } },
        { name: 'client_id', type: 'string', required: true, foreignKey: { sheet: 'Profil klienta', column: 'client_id' } },
        { name: 'plan_version', type: 'integer', required: true, range: [1, 100], numberFormat: '0' },
        { name: 'exercise_id', type: 'string', required: true },
        { name: 'exercise_name', type: 'string', required: true },
        { name: 'exercise_order', type: 'integer', required: true, range: [1, 50], numberFormat: '0' },
        { name: 'machine_settings', type: 'string', required: false },
        { name: 'set_number', type: 'integer', required: true, range: [0, 50], numberFormat: '0' },
        { name: 'set_type', type: 'enum', required: true, values: ENUM_SET_TYPE },
        { name: 'weight_kg', type: 'number', required: false, range: [0, 1000], numberFormat: '0.0' },
        { name: 'reps', type: 'integer', required: false, range: [0, 200], numberFormat: '0' },
        { name: 'rir', type: 'number', required: false, range: [0, 10], numberFormat: '0.0' },
        { name: 'rest_seconds', type: 'integer', required: false, range: [0, 900], numberFormat: '0' },
        { name: 'completed', type: 'boolean', required: true },
        { name: 'pain_flag', type: 'boolean', required: true },
        { name: 'note', type: 'string', required: false },
        { name: 'volume_kg', type: 'number', required: false, numberFormat: '0.0', computed: true },
        { name: 'estimated_1rm', type: 'number', required: false, numberFormat: '0.0', computed: true },
        { name: 'suggested_next_weight_kg', type: 'number', required: false, numberFormat: '0.0', computed: true },
        { name: 'progression_status', type: 'string', required: false, computed: true },
        { name: 'created_at', type: 'datetime', required: true, numberFormat: 'yyyy-mm-dd hh:mm:ss' },
        { name: 'updated_at', type: 'datetime', required: true, numberFormat: 'yyyy-mm-dd hh:mm:ss' },
        { name: 'source', type: 'enum', required: true, values: ENUM_SOURCE },
        { name: 'sync_status', type: 'enum', required: true, values: ENUM_SYNC_STATUS },
        { name: 'deleted', type: 'boolean', required: true },
        { name: 'is_demo', type: 'boolean', required: true },
      ],
    },
    {
      name: 'Týždenný report',
      purpose: 'Agregované týždenné KPI za klienta a týždeň (priemery z vyplnených hodnôt, adherencia, jeden hlavný problém a jeden fokus).',
      primaryKey: ['client_id', 'week_start'],
      uniqueKeys: [['report_id'], ['client_id', 'week_start']],
      relations: 'Profil klienta, Ciele klienta, Denný záznam, Telesné miery, Tréningové jednotky, Coach Summary',
      columns: [
        { name: 'report_id', type: 'string', required: true },
        { name: 'client_id', type: 'string', required: true, foreignKey: { sheet: 'Profil klienta', column: 'client_id' } },
        { name: 'week_label', type: 'string', required: true, computed: true },
        { name: 'week_start', type: 'date', required: true, numberFormat: 'yyyy-mm-dd' },
        { name: 'week_end', type: 'date', required: true, numberFormat: 'yyyy-mm-dd', computed: true },
        { name: 'goal_id', type: 'string', required: false, foreignKey: { sheet: 'Ciele klienta', column: 'goal_id' }, computed: true },
        { name: 'weight_start_avg', type: 'number', required: false, numberFormat: '0.0', computed: true },
        { name: 'weight_end_avg', type: 'number', required: false, numberFormat: '0.0', computed: true },
        { name: 'weight_change', type: 'number', required: false, numberFormat: '0.0', computed: true },
        { name: 'navel_change_cm', type: 'number', required: false, numberFormat: '0.0', computed: true },
        { name: 'avg_steps', type: 'integer', required: false, numberFormat: '0', computed: true },
        { name: 'step_goal', type: 'integer', required: false, numberFormat: '0', computed: true },
        { name: 'training_count', type: 'integer', required: false, numberFormat: '0', computed: true },
        { name: 'planned_workouts', type: 'integer', required: false, numberFormat: '0', computed: true },
        { name: 'avg_sleep_min', type: 'integer', required: false, numberFormat: '0', computed: true },
        { name: 'sleep_goal_min', type: 'integer', required: false, numberFormat: '0', computed: true },
        { name: 'avg_protein_g', type: 'integer', required: false, numberFormat: '0', computed: true },
        { name: 'protein_g_goal', type: 'integer', required: false, numberFormat: '0', computed: true },
        { name: 'avg_kcal', type: 'integer', required: false, numberFormat: '0', computed: true },
        { name: 'kcal_goal_reference', type: 'integer', required: false, numberFormat: '0', computed: true },
        { name: 'logged_days', type: 'integer', required: false, range: [0, 7], numberFormat: '0', computed: true },
        { name: 'adherence_percent', type: 'number', required: false, range: [0, 100], numberFormat: '0.0', computed: true },
        { name: 'step_goal_percent', type: 'number', required: false, numberFormat: '0.0', computed: true },
        { name: 'pain_days_4plus', type: 'integer', required: false, range: [0, 7], numberFormat: '0', computed: true },
        { name: 'best_day', type: 'date', required: false, numberFormat: 'yyyy-mm-dd', computed: true },
        { name: 'best_day_score_percent', type: 'number', required: false, range: [0, 100], numberFormat: '0.0', computed: true },
        { name: 'main_problem', type: 'string', required: false, computed: true },
        { name: 'next_week_focus', type: 'string', required: false, computed: true },
        { name: 'created_at', type: 'datetime', required: true, numberFormat: 'yyyy-mm-dd hh:mm:ss' },
        { name: 'updated_at', type: 'datetime', required: true, numberFormat: 'yyyy-mm-dd hh:mm:ss' },
        { name: 'sync_status', type: 'enum', required: true, values: ENUM_SYNC_STATUS },
        { name: 'is_demo', type: 'boolean', required: true },
      ],
    },
    {
      name: 'Coach Summary',
      purpose: 'Kompaktný kontextový export pre Gemini Notebook; každý blok patrí len jednému client_id.',
      primaryKey: ['summary_id'],
      uniqueKeys: [['summary_id']],
      relations: 'Profil klienta, Ciele klienta, Moduly klienta, Denný záznam, Telesné miery, Tréningové jednotky, Cvik a série, Týždenný report',
      columns: [
        { name: 'summary_id', type: 'string', required: true },
        { name: 'client_id', type: 'string', required: true, foreignKey: { sheet: 'Profil klienta', column: 'client_id' } },
        { name: 'section', type: 'string', required: true },
        { name: 'period_start', type: 'date', required: false, numberFormat: 'yyyy-mm-dd' },
        { name: 'period_end', type: 'date', required: false, numberFormat: 'yyyy-mm-dd' },
        { name: 'metric_name', type: 'string', required: true },
        { name: 'metric_value', type: 'string', required: false },
        { name: 'target_or_baseline', type: 'string', required: false },
        { name: 'trend', type: 'string', required: false },
        { name: 'source_table', type: 'string', required: true },
        { name: 'generated_at', type: 'datetime', required: true, numberFormat: 'yyyy-mm-dd hh:mm:ss' },
        { name: 'is_demo', type: 'boolean', required: true },
      ],
    },
  ],
};

function getSheetSchema(sheetName) {
  for (var i = 0; i < COACH_DB_SCHEMA.sheets.length; i += 1) {
    if (COACH_DB_SCHEMA.sheets[i].name === sheetName) {
      return COACH_DB_SCHEMA.sheets[i];
    }
  }
  throw new Error('Neznámy hárok v schéme: ' + sheetName);
}

function getSheetHeaders(sheetName) {
  var sheetDef = getSheetSchema(sheetName);
  return sheetDef.columns.map(function (col) { return col.name; });
}

function getModuleDefinition(code) {
  for (var i = 0; i < COACH_DB_SCHEMA.modules.length; i += 1) {
    if (COACH_DB_SCHEMA.modules[i].code === code) {
      return COACH_DB_SCHEMA.modules[i];
    }
  }
  return null;
}

function getAllModuleCodes() {
  return COACH_DB_SCHEMA.modules.map(function (m) { return m.code; });
}

/**
 * Validuje samotnú definíciu schémy (Brána A).
 */
function validateSchemaDefinition(schema) {
  var s = schema || COACH_DB_SCHEMA;
  var errors = [];
  var validTypes = {};
  (s.validTypes || []).forEach(function (t) { validTypes[t] = true; });

  var moduleCodeSet = {};
  (s.modules || []).forEach(function (m) {
    if (!m.code || typeof m.code !== 'string') {
      errors.push('Modul nemá platný technický kód.');
      return;
    }
    if (moduleCodeSet[m.code]) {
      errors.push('Duplicitný kód modulu: ' + m.code);
    }
    moduleCodeSet[m.code] = true;
  });

  if (!Array.isArray(s.sheets) || s.sheets.length === 0) {
    errors.push('Schéma nemá žiadne hárky.');
    return { valid: false, errors: errors, sheetCount: 0, columnCount: 0 };
  }

  var sheetMap = {};
  var sheetColumnMap = {};
  var totalColumns = 0;

  s.sheets.forEach(function (sheetDef) {
    if (!sheetDef.name || typeof sheetDef.name !== 'string') {
      errors.push('Hárok nemá platný názov.');
      return;
    }
    if (sheetMap[sheetDef.name]) {
      errors.push('Duplicitný názov hárku: ' + sheetDef.name);
      return;
    }
    sheetMap[sheetDef.name] = sheetDef;

    if (!Array.isArray(sheetDef.columns) || sheetDef.columns.length === 0) {
      errors.push('Hárok "' + sheetDef.name + '" nemá žiadne stĺpce.');
      return;
    }

    var colMap = {};
    sheetDef.columns.forEach(function (col) {
      totalColumns += 1;
      if (!col.name || typeof col.name !== 'string') {
        errors.push('Hárok "' + sheetDef.name + '" obsahuje stĺpec bez názvu.');
        return;
      }
      if (colMap[col.name]) {
        errors.push('Duplicitný stĺpec "' + col.name + '" v hárku "' + sheetDef.name + '".');
      }
      colMap[col.name] = col;

      if (!validTypes[col.type]) {
        errors.push('Neplatný typ "' + col.type + '" pre stĺpec "' + sheetDef.name + '.' + col.name + '".');
      }
      if (typeof col.required !== 'boolean') {
        errors.push('Stĺpec "' + sheetDef.name + '.' + col.name + '" nemá explicitné boolean pole required.');
      }
      if (col.type === 'enum' && (!Array.isArray(col.values) || col.values.length === 0)) {
        errors.push('Enum stĺpec "' + sheetDef.name + '.' + col.name + '" nemá definovaný zoznam hodnôt.');
      }
      if (col.range && (!Array.isArray(col.range) || col.range.length !== 2 || col.range[0] > col.range[1])) {
        errors.push('Neplatný rozsah range pre "' + sheetDef.name + '.' + col.name + '".');
      }
      if (col.module && !moduleCodeSet[col.module]) {
        errors.push('Neznámy modul "' + col.module + '" na stĺpci "' + sheetDef.name + '.' + col.name + '".');
      }
    });
    sheetColumnMap[sheetDef.name] = colMap;

    if (!Array.isArray(sheetDef.primaryKey) || sheetDef.primaryKey.length === 0) {
      errors.push('Hárok "' + sheetDef.name + '" nemá definovaný primaryKey.');
    } else {
      sheetDef.primaryKey.forEach(function (pkCol) {
        var def = colMap[pkCol];
        if (!def) {
          errors.push('PK stĺpec "' + pkCol + '" neexistuje v hárku "' + sheetDef.name + '".');
        } else if (def.required !== true) {
          errors.push('PK stĺpec "' + sheetDef.name + '.' + pkCol + '" musí mať required: true.');
        }
      });
    }

    if (Array.isArray(sheetDef.uniqueKeys)) {
      sheetDef.uniqueKeys.forEach(function (uk) {
        if (!Array.isArray(uk) || uk.length === 0) {
          errors.push('Prázdny uniqueKey v hárku "' + sheetDef.name + '".');
          return;
        }
        uk.forEach(function (ukCol) {
          if (!colMap[ukCol]) {
            errors.push('uniqueKey stĺpec "' + ukCol + '" neexistuje v hárku "' + sheetDef.name + '".');
          }
        });
      });
    }
  });

  // Kontrola foreignKey referencií
  s.sheets.forEach(function (sheetDef) {
    (sheetDef.columns || []).forEach(function (col) {
      if (col.foreignKey) {
        var targetSheet = sheetColumnMap[col.foreignKey.sheet];
        if (!targetSheet) {
          errors.push('Neplatný foreignKey hárok "' + col.foreignKey.sheet + '" z "' + sheetDef.name + '.' + col.name + '".');
        } else if (!targetSheet[col.foreignKey.column]) {
          errors.push('Neplatný foreignKey stĺpec "' + col.foreignKey.sheet + '.' + col.foreignKey.column + '" z "' + sheetDef.name + '.' + col.name + '".');
        }
      }
    });
  });

  // Kontrola pravidla: Denný záznam neduplikuje dokončenie tréningu
  if (sheetColumnMap['Denný záznam']) {
    var forbiddenDailyCols = ['training_completed', 'duration_min', 'session_rpe'];
    forbiddenDailyCols.forEach(function (fc) {
      if (sheetColumnMap['Denný záznam'][fc]) {
        errors.push('Denný záznam nesmie obsahovať stĺpec "' + fc + '" (patrí len do Tréningové jednotky).');
      }
    });
  }

  return {
    valid: errors.length === 0,
    errors: errors,
    sheetCount: s.sheets.length,
    columnCount: totalColumns,
    moduleCount: (s.modules || []).length,
  };
}

/**
 * Zdieľané pomocné funkcie (čistá UTC dátumová aritmetika, práca s prázdnymi hodnotami a hárkami).
 */
function isFilled(value) {
  return value !== '' && value !== null && value !== undefined;
}

function roundTo(value, decimals) {
  var d = typeof decimals === 'number' ? decimals : 1;
  var factor = Math.pow(10, d);
  return Math.round(value * factor) / factor;
}

function toIsoDate(value) {
  if (!isFilled(value)) return '';
  if (typeof value === 'string') {
    var trimmed = value.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
    if (/^\d{4}-\d{2}-\d{2}T/.test(trimmed)) return trimmed.slice(0, 10);
    return trimmed;
  }
  if (value instanceof Date) {
    if (typeof Utilities !== 'undefined' && Utilities.formatDate) {
      return Utilities.formatDate(value, COACH_DB_SCHEMA.timeZone, 'yyyy-MM-dd');
    }
    var y = value.getUTCFullYear();
    var m = String(value.getUTCMonth() + 1).padStart(2, '0');
    var d = String(value.getUTCDate()).padStart(2, '0');
    return y + '-' + m + '-' + d;
  }
  return String(value);
}

function parseIsoDateToUtcMs(isoDate) {
  var normalized = toIsoDate(isoDate);
  var match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(normalized);
  if (!match) {
    throw new Error('Neplatný ISO dátum (očakávaný YYYY-MM-DD): ' + isoDate);
  }
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

function formatUtcMsToIsoDate(utcMs) {
  var dt = new Date(utcMs);
  var y = dt.getUTCFullYear();
  var m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  var d = String(dt.getUTCDate()).padStart(2, '0');
  return y + '-' + m + '-' + d;
}

function addDaysIso(isoDate, days) {
  var ms = parseIsoDateToUtcMs(isoDate);
  return formatUtcMsToIsoDate(ms + days * 86400000);
}

function diffDaysIso(fromIso, toIso) {
  return Math.round((parseIsoDateToUtcMs(toIso) - parseIsoDateToUtcMs(fromIso)) / 86400000);
}

function getIsoWeekStart(isoDate) {
  var ms = parseIsoDateToUtcMs(isoDate);
  var day = new Date(ms).getUTCDay(); // 0=Ne, 1=Po, ..., 6=So
  var offset = day === 0 ? -6 : 1 - day;
  return formatUtcMsToIsoDate(ms + offset * 86400000);
}

function getIsoWeekLabel(isoDate) {
  var ms = parseIsoDateToUtcMs(isoDate);
  var dt = new Date(ms);
  var dayNum = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
  var yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  var weekNo = Math.ceil((((dt - yearStart) / 86400000) + 1) / 7);
  return dt.getUTCFullYear() + '-W' + String(weekNo).padStart(2, '0');
}

function normalizeBoolean(value) {
  if (value === true || value === 'TRUE' || value === 'true') return true;
  if (value === false || value === 'FALSE' || value === 'false') return false;
  return '';
}

function normalizeTimestamp(value) {
  if (!isFilled(value)) return '';
  if (typeof value === 'string') return value.trim();
  if (value instanceof Date) {
    if (typeof Utilities !== 'undefined' && Utilities.formatDate) {
      return Utilities.formatDate(value, COACH_DB_SCHEMA.timeZone, 'yyyy-MM-dd HH:mm:ss');
    }
    return value.toISOString().replace('T', ' ').slice(0, 19);
  }
  return String(value);
}

function makeTimestamp(isoDate, timePart) {
  return toIsoDate(isoDate) + ' ' + (timePart || '12:00:00');
}

function trimTrailingEmpty(row) {
  var end = row.length;
  while (end > 0 && (row[end - 1] === '' || row[end - 1] === null || row[end - 1] === undefined)) {
    end -= 1;
  }
  return row.slice(0, end);
}

function normalizeCellForSchemaColumn(value, colDef) {
  if (!isFilled(value)) return '';
  if (colDef.type === 'date') return toIsoDate(value);
  if (colDef.type === 'datetime') return normalizeTimestamp(value);
  if (colDef.type === 'boolean') return normalizeBoolean(value);
  if (colDef.type === 'integer' || colDef.type === 'number') {
    var num = typeof value === 'number' ? value : Number(String(value).replace(',', '.'));
    return isNaN(num) ? '' : num;
  }
  return value;
}

function getPrimaryKeyColumnIndices(sheetDef) {
  var headers = sheetDef.columns.map(function (c) { return c.name; });
  return (sheetDef.primaryKey || []).map(function (pkName) {
    var idx = headers.indexOf(pkName);
    if (idx === -1) {
      throw new Error('PK stĺpec "' + pkName + '" neexistuje v schéme hárku "' + sheetDef.name + '".');
    }
    return idx;
  });
}

function rowHasPrimaryKey(row, pkIndices) {
  if (!pkIndices || pkIndices.length === 0) return false;
  for (var i = 0; i < pkIndices.length; i += 1) {
    if (!isFilled(row[pkIndices[i]])) {
      return false;
    }
  }
  return true;
}

function findNextDataRow(sheet, sheetDefOrName) {
  var sheetDef = typeof sheetDefOrName === 'string' ? getSheetSchema(sheetDefOrName) : sheetDefOrName;
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return 2;

  var pkIndices = getPrimaryKeyColumnIndices(sheetDef);
  var maxPkCol = 0;
  for (var i = 0; i < pkIndices.length; i += 1) {
    if (pkIndices[i] + 1 > maxPkCol) maxPkCol = pkIndices[i] + 1;
  }
  var values = sheet.getRange(2, 1, lastRow - 1, maxPkCol).getValues();
  for (var r = values.length - 1; r >= 0; r -= 1) {
    if (rowHasPrimaryKey(values[r], pkIndices)) {
      return r + 3;
    }
  }
  return 2;
}

function readSheetObjects(sheet, sheetDefOrName) {
  var sheetDef = typeof sheetDefOrName === 'string' ? getSheetSchema(sheetDefOrName) : sheetDefOrName;
  if (!sheet) {
    throw new Error('Hárok neexistuje: ' + sheetDef.name);
  }
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];
  var headers = sheetDef.columns.map(function (c) { return c.name; });
  var pkIndices = getPrimaryKeyColumnIndices(sheetDef);
  var values = sheet.getRange(2, 1, lastRow - 1, headers.length).getValues();
  var out = [];
  for (var r = 0; r < values.length; r += 1) {
    var row = values[r];
    if (!rowHasPrimaryKey(row, pkIndices)) continue;
    var obj = {};
    for (var i = 0; i < sheetDef.columns.length; i += 1) {
      var colDef = sheetDef.columns[i];
      obj[colDef.name] = normalizeCellForSchemaColumn(row[i], colDef);
    }
    obj._rowIndex = r + 2;
    out.push(obj);
  }
  return out;
}

function objectToSchemaRow(obj, sheetDef) {
  return sheetDef.columns.map(function (col) {
    var val = Object.prototype.hasOwnProperty.call(obj, col.name) ? obj[col.name] : '';
    if (val === null || val === undefined) return '';
    return val;
  });
}

function appendSchemaRows(sheet, sheetDefOrName, objects) {
  var sheetDef = typeof sheetDefOrName === 'string' ? getSheetSchema(sheetDefOrName) : sheetDefOrName;
  if (!objects || objects.length === 0) return 0;
  var rows = objects.map(function (obj) { return objectToSchemaRow(obj, sheetDef); });
  var startRow = findNextDataRow(sheet, sheetDef);
  sheet.getRange(startRow, 1, rows.length, sheetDef.columns.length).setValues(rows);
  return rows.length;
}

function replaceSheetDataRows(sheet, sheetDefOrName, objects) {
  var sheetDef = typeof sheetDefOrName === 'string' ? getSheetSchema(sheetDefOrName) : sheetDefOrName;
  var existingLastRow = sheet.getLastRow();
  var colCount = sheetDef.columns.length;
  if (existingLastRow > 1) {
    sheet.getRange(2, 1, existingLastRow - 1, colCount).clearContent();
  }
  if (!objects || objects.length === 0) return 0;
  var rows = objects.map(function (obj) { return objectToSchemaRow(obj, sheetDef); });
  sheet.getRange(2, 1, rows.length, colCount).setValues(rows);
  return rows.length;
}

function buildCompositeKey(obj, keyCols) {
  return keyCols.map(function (col) {
    var val = obj[col];
    return isFilled(val) ? String(val) : '';
  }).join('||');
}

function isDateInValidityRange(isoDate, validFrom, validTo) {
  var d = toIsoDate(isoDate);
  var from = toIsoDate(validFrom);
  var to = toIsoDate(validTo);
  if (!from || d < from) return false;
  if (to && d > to) return false;
  return true;
}

function validateValueAgainstColumn(value, colDef, contextLabel) {
  if (!isFilled(value)) {
    if (colDef.required) {
      throw new Error('Chýba povinné pole "' + colDef.name + '" (' + contextLabel + ').');
    }
    return;
  }
  if (colDef.type === 'enum' && colDef.values.indexOf(value) === -1) {
    throw new Error(
      'Neplatná hodnota "' + value + '" pre pole "' + colDef.name + '" (' + contextLabel + '). Povolené: ' + colDef.values.join(', ')
    );
  }
  if (colDef.type === 'boolean' && typeof value !== 'boolean') {
    throw new Error('Pole "' + colDef.name + '" musí byť boolean (' + contextLabel + ').');
  }
  if (colDef.type === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(toIsoDate(value))) {
    throw new Error('Pole "' + colDef.name + '" musí byť dátum YYYY-MM-DD (' + contextLabel + ').');
  }
  if ((colDef.type === 'integer' || colDef.type === 'number')) {
    if (typeof value !== 'number' || isNaN(value)) {
      throw new Error('Pole "' + colDef.name + '" musí byť číslo (' + contextLabel + ').');
    }
    if (colDef.type === 'integer' && Math.floor(value) !== value) {
      throw new Error('Pole "' + colDef.name + '" musí byť celé číslo (' + contextLabel + ').');
    }
    if (colDef.range && (value < colDef.range[0] || value > colDef.range[1])) {
      throw new Error(
        'Hodnota ' + value + ' pre pole "' + colDef.name + '" je mimo rozsahu [' + colDef.range[0] + ', ' + colDef.range[1] + '] (' + contextLabel + ').'
      );
    }
  }
}
