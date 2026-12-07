#!/usr/bin/env node
/* Backtest for the Week 4 win-rate model (src/engine/draft.js).
 *
 * Tests the model the way it is actually used: given the two teams' 5
 * picks (bans are NOT in the meta CSVs, so the ban term contributes 0
 * here — see the model comment in draft.js), predict the winner of each
 * of Cloud9 Kia's 142 historical games (90W-52L) and compare with the
 * real result.
 *
 * Two validations:
 *  1. IN-SAMPLE: champion stats from the full season (the same stats the
 *     app ships). The model has seen these games' picks in its inputs, so
 *     this is optimistic — it tests the model FORM, not generalization.
 *  2. OUT-OF-SAMPLE (time split): champion stats recomputed from games
 *     before the median C9 game date only, tested on the later half of
 *     C9 games. No leakage: a test game's picks never enter its stats.
 *
 * Also grid-searches PICK_WEIGHT and reports accuracy per weight, plus
 * accuracy by game number (Game 1 vs Game 2+ = Fearless games), Brier
 * score, and baselines (always-C9 63.38%, always-Blue 52.85%, coin flip).
 *
 * Usage: node scripts/backtest-winrate.mjs [--meta-dir DIR]
 * Defaults: --meta-dir ../cloud9-grid-data/meta (the sparse GRID clone).
 * Writes scripts/backtest-winrate-results.json.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { computeWinRate, PICK_WEIGHT } from '../src/engine/draft.js'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const metaDirFlag = args.indexOf('--meta-dir')
const META_DIR =
  metaDirFlag >= 0 ? args[metaDirFlag + 1] : join(ROOT, '..', 'cloud9-grid-data', 'meta')

const C9_ID = '47351'
const WEIGHTS = [0, 25, 50, 75, 100, 125, 150, 200, 300]

// Minimal CSV parser (handles quoted fields; team names carry no commas
// but player names and titles can be quoted).
function parseCsv(text) {
  const rows = []
  let row = []
  let field = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"'
          i++
        } else quoted = false
      } else field += ch
    } else if (ch === '"') quoted = true
    else if (ch === ',') {
      row.push(field)
      field = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      row.push(field)
      field = ''
      if (row.length > 1 || row[0] !== '') rows.push(row)
      row = []
    } else field += ch
  }
  if (field !== '' || row.length > 0) {
    row.push(field)
    rows.push(row)
  }
  const [header, ...data] = rows
  return data.map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ''])))
}

function loadJson(rel) {
  return JSON.parse(readFileSync(join(ROOT, rel), 'utf8'))
}

// Champion stats: { name: { picks, wins } } overall + per game number,
// aggregated from a list of games (used for the time-split training set).
function aggregateStats(games, rostersByGame) {
  const overall = new Map()
  const byGame = new Map() // gameNumber -> Map(name -> {picks, wins})
  for (const g of games) {
    const winner = g.winner_team_id
    for (const r of rostersByGame.get(g.game_id) ?? []) {
      const won = r.team_id === winner
      const o = overall.get(r.character_name) ?? { picks: 0, wins: 0 }
      o.picks++
      if (won) o.wins++
      overall.set(r.character_name, o)
      if (!byGame.has(g.game_number)) byGame.set(g.game_number, new Map())
      const m = byGame.get(g.game_number)
      const s = m.get(r.character_name) ?? { picks: 0, wins: 0 }
      s.picks++
      if (won) s.wins++
      m.set(r.character_name, s)
    }
  }
  return { overall, byGame }
}

function toChampObj(name, stats) {
  return { champion: name, picks: stats?.picks ?? 0, wins: stats?.wins ?? 0 }
}

function predict(game, rostersByGame, stats, weight, useGameNumber) {
  const rows = rostersByGame.get(game.game_id) ?? []
  const blue = []
  const red = []
  for (const r of rows) {
    const obj = toChampObj(r.character_name, stats.overall.get(r.character_name))
    if (r.side === 'blue') blue.push(obj)
    else red.push(obj)
  }
  if (blue.length !== 5 || red.length !== 5) return null
  const gStats = useGameNumber
    ? Object.fromEntries(
        [...(stats.byGame.get(game.game_number) ?? new Map()).entries()].map(
          ([name, s]) => [name, { picks: s.picks, wins: s.wins }],
        ),
      )
    : null
  const pct = computeWinRate(
    { blue, red },
    { blue: [], red: [] },
    { gameStatsByChamp: gStats, pickWeight: weight },
  )
  const blueId = game.team1_side === 'blue' ? game.team1_id : game.team2_id
  return { predictedBlue: pct > 50, actualBlue: game.winner_team_id === blueId, pct }
}

function score(predictions) {
  const n = predictions.length
  const correct = predictions.filter((p) => p.predictedBlue === p.actualBlue).length
  const brier =
    predictions.reduce((s, p) => s + (p.pct / 100 - (p.actualBlue ? 1 : 0)) ** 2, 0) / n
  return { n, correct, accuracy: correct / n, brier }
}

function main() {
  const games = parseCsv(readFileSync(join(META_DIR, 'games.csv'), 'utf8')).filter(
    (g) => g.title === 'lol' && g.finished === 'True',
  )
  const rosters = parseCsv(readFileSync(join(META_DIR, 'rosters.csv'), 'utf8')).filter(
    (r) => r.title === 'lol' && r.participation_status === 'active',
  )
  const rostersByGame = new Map()
  for (const r of rosters) {
    if (!rostersByGame.has(r.game_id)) rostersByGame.set(r.game_id, [])
    rostersByGame.get(r.game_id).push(r)
  }
  const c9Games = games
    .filter((g) => g.team1_id === C9_ID || g.team2_id === C9_ID)
    .sort((a, b) => a.started_at.localeCompare(b.started_at))
  console.log(`LoL games: ${games.length}, C9 Kia games: ${c9Games.length}`)

  // ---- baselines (no model) ----
  const c9Wins = c9Games.filter((g) => g.winner_team_id === C9_ID).length
  const blueWins = games.filter(
    (g) => g.winner_team_id === (g.team1_side === 'blue' ? g.team1_id : g.team2_id),
  ).length
  console.log(
    `Baselines: always-C9 ${(c9Wins / c9Games.length * 100).toFixed(1)}% ` +
      `(${c9Wins}/${c9Games.length}), always-Blue ${(blueWins / games.length * 100).toFixed(1)}% ` +
      `(${blueWins}/${games.length}), coin flip 50.0%`,
  )

  // ---- in-sample stats: the JSONs the app ships ----
  const championsJson = loadJson('src/data/champions.json')
  const byGameJson = loadJson('src/data/champions-by-game-number.json')
  const fullStats = {
    overall: new Map(championsJson.map((c) => [c.champion, { picks: c.picks, wins: c.wins }])),
    byGame: new Map(
      Object.entries(byGameJson).map(([gn, rows]) => [
        gn,
        new Map(rows.map((c) => [c.champion, { picks: c.picks, wins: c.wins }])),
      ]),
    ),
  }

  console.log('\nIN-SAMPLE (full-season stats), accuracy by PICK_WEIGHT:')
  const inSample = {}
  for (const w of WEIGHTS) {
    const preds = c9Games
      .map((g) => predict(g, rostersByGame, fullStats, w, true))
      .filter(Boolean)
    const s = score(preds)
    inSample[w] = s
    console.log(
      `  weight ${String(w).padStart(3)}: ${(s.accuracy * 100).toFixed(1)}% ` +
        `(${s.correct}/${s.n})  Brier ${s.brier.toFixed(3)}`,
    )
  }
  // Overall-only (no game-number stats) at the same weights, for comparison.
  console.log('IN-SAMPLE, overall stats only (no game-number split):')
  for (const w of [50, 100, 150]) {
    const preds = c9Games
      .map((g) => predict(g, rostersByGame, fullStats, w, false))
      .filter(Boolean)
    const s = score(preds)
    console.log(`  weight ${String(w).padStart(3)}: ${(s.accuracy * 100).toFixed(1)}% (${s.correct}/${s.n})  Brier ${s.brier.toFixed(3)}`)
  }
  const bestWeight = WEIGHTS.reduce((best, w) =>
    inSample[w].accuracy > inSample[best].accuracy ||
    (inSample[w].accuracy === inSample[best].accuracy && w < best)
      ? w
      : best,
  )
  console.log(`Best in-sample weight: ${bestWeight} (ties -> smallest). App default PICK_WEIGHT = ${PICK_WEIGHT}.`)
  console.log('NOTE: in-sample accuracy rises with weight because the stats contain')
  console.log('the tested games themselves — the weight is therefore chosen on the')
  console.log('OUT-OF-SAMPLE split below, not here.')

  // Splits at the CHOSEN weight are computed after the out-of-sample
  // section below (the weight is chosen there, not in-sample).

  // ---- out-of-sample: time split at the median C9 game date ----
  const cutoff = c9Games[Math.floor(c9Games.length / 2)].started_at
  const trainGames = games.filter((g) => g.started_at < cutoff)
  const testGames = c9Games.filter((g) => g.started_at >= cutoff)
  const trainStats = aggregateStats(trainGames, rostersByGame)
  console.log(`\nOUT-OF-SAMPLE (time split at ${cutoff.slice(0, 10)}): train ${trainGames.length} games, test ${testGames.length} C9 games`)
  const oos = {}
  for (const w of WEIGHTS) {
    const preds = testGames
      .map((g) => predict(g, rostersByGame, trainStats, w, true))
      .filter(Boolean)
    const s = score(preds)
    oos[w] = s
    console.log(
      `  weight ${String(w).padStart(3)}: ${(s.accuracy * 100).toFixed(1)}% ` +
        `(${s.correct}/${s.n})  Brier ${s.brier.toFixed(3)}`,
    )
  }
  const testC9Wins = testGames.filter((g) => g.winner_team_id === C9_ID).length
  console.log(
    `  Test-set baseline always-C9: ${(testC9Wins / testGames.length * 100).toFixed(1)}% (${testC9Wins}/${testGames.length})`,
  )
  // Weight selection: best OUT-OF-SAMPLE accuracy (ties -> smallest weight,
  // i.e. the most conservative model among equals). In-sample keeps rising
  // with weight (70.2% at 300) while out-of-sample collapses (54.9%) —
  // that gap IS the overfitting, so in-sample must not choose the weight.
  const chosenWeight = WEIGHTS.reduce((best, w) =>
    oos[w].accuracy > oos[best].accuracy ||
    (oos[w].accuracy === oos[best].accuracy && w < best)
      ? w
      : best,
  )
  console.log(
    `\nCHOSEN PICK_WEIGHT = ${chosenWeight} (best out-of-sample; ` +
      `in-sample at this weight: ${(inSample[chosenWeight].accuracy * 100).toFixed(1)}%, ` +
      `out-of-sample: ${(oos[chosenWeight].accuracy * 100).toFixed(1)}%). ` +
      `Set PICK_WEIGHT in src/engine/draft.js to this value.`,
  )
  // Out-of-sample, overall stats only (no game-number split) at the chosen
  // weight — isolates whether game-number awareness helps out-of-sample.
  const oosOverall = score(
    testGames.map((g) => predict(g, rostersByGame, trainStats, chosenWeight, false)).filter(Boolean),
  )
  console.log(
    `OUT-OF-SAMPLE at weight ${chosenWeight}, overall stats only: ` +
      `${(oosOverall.accuracy * 100).toFixed(1)}% (${oosOverall.correct}/${oosOverall.n}) ` +
      `vs game-number-aware ${(oos[chosenWeight].accuracy * 100).toFixed(1)}%`,
  )

  // Splits at the CHOSEN weight (in-sample, for the Fearless check).
  const chosenPreds = c9Games
    .map((g) => ({ g, p: predict(g, rostersByGame, fullStats, chosenWeight, true) }))
    .filter((x) => x.p)
  const byNumber = {}
  for (const { g, p } of chosenPreds) {
    const key = g.game_number
    byNumber[key] ??= []
    byNumber[key].push(p)
  }
  console.log(`\nIN-SAMPLE at chosen weight ${chosenWeight}, accuracy by game number:`)
  for (const k of Object.keys(byNumber).sort()) {
    const s = score(byNumber[k])
    console.log(`  Game ${k}: ${(s.accuracy * 100).toFixed(1)}% (${s.correct}/${s.n})`)
  }
  const g1 = chosenPreds.filter((x) => x.g.game_number === '1').map((x) => x.p)
  const g2plus = chosenPreds.filter((x) => x.g.game_number !== '1').map((x) => x.p)
  console.log(
    `  Game 1: ${(score(g1).accuracy * 100).toFixed(1)}% (${score(g1).correct}/${g1.length}) · ` +
      `Game 2+ (Fearless): ${(score(g2plus).accuracy * 100).toFixed(1)}% (${score(g2plus).correct}/${g2plus.length})`,
  )

  const results = {
    generated_at_utc: new Date().toISOString(),
    c9_games: c9Games.length,
    c9_wins: c9Wins,
    predictable_games: chosenPreds.length,
    dropped_game: '3ceca217-95a8-4a97-b045-a137440a5de7 (Team Liquid vs Cloud9 Kia, Game 3: blue side has 6 roster rows — Yuuji with a blank champion name, a data quirk — so the game has no clean 5v5 pick set)',
    baselines: {
      always_c9: c9Wins / c9Games.length,
      always_blue: blueWins / games.length,
      coin_flip: 0.5,
    },
    in_sample_by_weight: Object.fromEntries(
      Object.entries(inSample).map(([w, s]) => [w, { accuracy: s.accuracy, correct: s.correct, n: s.n, brier: s.brier }]),
    ),
    best_weight_in_sample: bestWeight,
    chosen_weight: chosenWeight,
    in_sample_at_chosen_weight: inSample[chosenWeight],
    in_sample_by_game_number: Object.fromEntries(
      Object.entries(byNumber).map(([k, preds]) => [k, score(preds)]),
    ),
    in_sample_game1_vs_fearless: {
      game1: score(g1),
      game2plus: score(g2plus),
    },
    out_of_sample: {
      cutoff,
      train_games: trainGames.length,
      test_games: testGames.length,
      by_weight: Object.fromEntries(
        Object.entries(oos).map(([w, s]) => [w, { accuracy: s.accuracy, correct: s.correct, n: s.n, brier: s.brier }]),
      ),
      overall_only_at_chosen_weight: oosOverall,
      baseline_always_c9: testC9Wins / testGames.length,
    },
  }
  writeFileSync(
    join(ROOT, 'scripts', 'backtest-winrate-results.json'),
    JSON.stringify(results, null, 1),
  )
  console.log('\nWrote scripts/backtest-winrate-results.json')
}

main()
