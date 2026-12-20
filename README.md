# Generátor Coach databázy (Google Apps Script V8)

Programový generátor Google Sheets databázy pre fitness coaching. Umožňuje opakovane a bezpečne zakladať databázu pre:

- **produkčný onboarding nového klienta** (`1 klient = 1 Google Sheet = 1 Coach Summary = 1 Gemini Notebook = 1 vlastný token`),
- **deterministický demo režim** z tej istej šablóny a tej istej schémy.

> Do referenčného demo zošita `Koučingová databáza klientov v2` tento kód nikdy nezapisuje.

## Architektúra (súbory v `apps-script/`)

| Súbor | Fáza | Účel |
|---|---|---|
| `01_schema.gs` | A | Deklaratívna schéma `COACH_DB_SCHEMA` (12 hárkov, 225 stĺpcov, 21 modulov, typy, kľúče, validácie) — jediný zdroj pravdy. |
| `02_skeleton.gs` | B | Idempotentný generátor kostry `generujKostru(ss, options)`. Druhé spustenie = 0 mutácií. Nesúlad hlavičky okamžite zastaví beh. |
| `03_onboarding.gs` | C | `zaloziKlienta(config, ss)`, verziovanie cieľa/modulov/plánu (`pridajVerziuCiela`, `zmenModulKlienta`, `pridajVerziuTreningovehoPlanu`) a práca s tokenom cez `PropertiesService`. |
| `04_demo_generator.gs` | D | Seedovaný generátor demo dát `generujDemoData(ss, options)` (Mulberry32) + strážna validácia `validujTreningoveSerie`. |
| `05_analytics_and_reports.gs` | E | Dynamický prepočet polí, 7-dňových priemerov z vyplnených hodnôt, day score, adherencie a `Týždenný report` (`prepocitajVsetko`). |
| `06_coach_summary.gs` | F | `generujCoachSummary(ss, clientId, options)` — kompaktný text pre Gemini Notebook + štruktúrované riadky + strážna izolácia klienta (`overIzolaciuCoachSummary`). |
| `07_main.gs` | — | Menu `Coach DB` v Google Sheets a vstupné body pre Apps Script editor. |

## Kľúčové pravidlá

- **Prázdna hodnota nie je nula**: `''` znamená nezapísané a vypúšťa sa z priemerov; `0` je platný údaj.
- **Spánok** patrí k dátumu rána zobudenia.
- **Dokončenie tréningu, trvanie a RPE** patria výhradne do `Tréningové jednotky`.
- **Verziovanie**: ciele a moduly majú `valid_from` / `valid_to`, zmena cieľa spätne neprepíše staré týždne.
- **Nový split = nová `plan_version`**: starý split a staré tréningy ostávajú.
- **Token klienta** nikdy nepatrí do kódu ani do git repozitára — nastavuje sa cez `nastavKlientskyToken(token)` do `PropertiesService.getScriptProperties()`.

## Použitie v Google Apps Script

1. Vytvor nový prázdny Google Sheet a otvor **Rozšírenia → Apps Script**.
2. Skopíruj všetky `.gs` súbory a `appsscript.json` z priečinka `apps-script/`.
3. Pre produkčného klienta:
   - spusti `spustitGenerovanieKostry()`,
   - nastav klientský token v *Project Settings → Script Properties* (kľúč `COACH_CLIENT_TOKEN`) alebo jednorazovo cez `nastavKlientskyToken(...)`,
   - zavolaj `zaloziKlienta(config)` s profilom, cieľom (`kcal_training_day`, `kcal_rest_day`), zoznamom zapnutých modulov a tréningovým plánom.
4. Pre testovací demo zošit:
   - spusti `spustitDemoRezimu()` (vytvorí kostru, 3 fiktívnych demo klientov, 8 týždňov dát, prepočíta reporty a vygeneruje izolované Coach Summary).

## Lokálne testy a kontrolné brány

```bash
npm test              # všetky brány A–F (Node built-in test runner, bez externých závislostí)
npm run test:a        # Brána A (schéma)
npm run test:b        # Brána B (idempotencia kostry)
npm run test:c        # Brána C (onboarding a verziovanie)
npm run test:d        # Brána D (demo dáta a strážna kontrola sérií)
npm run test:e        # Brána E (ručne spočítaný týždeň, priority, demo prepočet)
npm run test:f        # Brána F (Coach Summary izolácia a dĺžka)
npm run check:v2-parity  # read-only kontrola zhody hlavičiek voči v2 (vyžaduje gsheets CLI)
```

Testy spúšťajú **presne tie isté `.gs` súbory** cez `vm.Context` harness (`test/helpers/gas-runtime.js`) nad in-memory mockom `SpreadsheetApp` a `PropertiesService`.
