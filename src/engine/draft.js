/* Draft engine — Fearless Draft Lab, Week 2 (model v2 in Week 4).
 * Standard LoL draft order (wireframe §1) + a data-grounded win-rate
 * model (see the "Win-rate model v2" comment below): shrunk champion win
 * rates, game-number aware, plus a measured Blue-side baseline. The model
 * lives ONLY in `championEdge()` / `computeWinRate()` / `winRateImpact()`
 * — no component reads champion scores directly, so the model is one
 * swappable unit. Validated by scripts/backtest-winrate.mjs.
 */

export const PHASES = ['Ban 1', 'Pick 1', 'Ban 2', 'Pick 2']
export const PHASE_LENGTH = 30 // seconds per phase step (wireframe §5.7)
// Pick slots are filled in PICK ORDER, not by role: slot i holds the team's
// i-th pick, whatever its real role is (QC Major, Week 2 fix). The label
// shown for a filled slot is champion.role (see roleOf), never this list.
export const PICK_ROLES = ['Top', 'Jungle', 'Mid', 'ADC', 'Support']

// Roles appearing 2+ times in one team's picks, e.g. [{ role: 'Top',
// count: 3, champions: ['Rumble', 'Nasus', 'Camille'] }]. The engine never
// rejects such a draft — the board + summary only warn about it (QC Major).
export function duplicateRoles(picks) {
  const byRole = new Map()
  for (const c of picks ?? []) {
    const role = c.role ?? 'Mid'
    if (!byRole.has(role)) byRole.set(role, [])
    byRole.get(role).push(c.champion)
  }
  return [...byRole.entries()]
    .filter(([, champs]) => champs.length >= 2)
    .map(([role, champions]) => ({ role, count: champions.length, champions }))
}

// Ban B,R,B,R,B,R -> Pick B,R,R,B,B,R -> Ban R,B,R,B -> Pick R,B,B,R
// = 10 bans + 10 picks.
export const DRAFT_ORDER = [
  { kind: 'ban', side: 'blue' },
  { kind: 'ban', side: 'red' },
  { kind: 'ban', side: 'blue' },
  { kind: 'ban', side: 'red' },
  { kind: 'ban', side: 'blue' },
  { kind: 'ban', side: 'red' },
  { kind: 'pick', side: 'blue' },
  { kind: 'pick', side: 'red' },
  { kind: 'pick', side: 'red' },
  { kind: 'pick', side: 'blue' },
  { kind: 'pick', side: 'blue' },
  { kind: 'pick', side: 'red' },
  { kind: 'ban', side: 'red' },
  { kind: 'ban', side: 'blue' },
  { kind: 'ban', side: 'red' },
  { kind: 'ban', side: 'blue' },
  { kind: 'pick', side: 'red' },
  { kind: 'pick', side: 'blue' },
  { kind: 'pick', side: 'blue' },
  { kind: 'pick', side: 'red' },
]

export function phaseOf(stepIndex) {
  if (stepIndex < 6) return 0
  if (stepIndex < 12) return 1
  if (stepIndex < 16) return 2
  return 3
}

export function stepLabel(step) {
  return `${step.kind === 'ban' ? 'Ban' : 'Pick'} — ${step.side === 'blue' ? 'Blue' : 'Red'}`
}

/* ---- Win-rate model v2 (Week 4, data-grounded) ----
 *
 * Replaces the Week 2 temporary power-score model. Every number below is
 * measured from the GRID meta aggregates in src/data/ (1,739 LoL games),
 * and the calibration is validated by scripts/backtest-winrate.mjs — see
 * the BACKTEST section at the bottom of this comment before quoting any
 * accuracy figure.
 *
 * INPUTS
 *  - Per-champion overall win rate (src/data/champions.json): picks/wins
 *    across all 1,739 games.
 *  - Per-champion win rate per game number (src/data/champions-by-game-
 *    number.json): the same, split by Game 1..5. Game-number stats capture
 *    the Fearless pool-shrink effect directly: a champion's Game 3/5 win
 *    rate is measured on Fearless-depleted pools, where the strongest
 *    champions of Games 1-2 are already locked out.
 *  - Side baseline: Blue wins 52.85% of all 1,739 games (919/1,739), so a
 *    draft starts at Blue 52.85% / Red 47.15% before any pick is made.
 *
 * FORMULA (Blue win %, clamped to 5..95)
 *   blue = 52.85
 *        + PICK_WEIGHT * (meanQ(blue picks) - meanQ(red picks))
 *        + 0.5 * (PICK_WEIGHT / 5) * (sumQ(blue bans) - sumQ(red bans))
 * where Q(c, g) = shrunk win rate of champion c for game number g, minus
 * 0.5 (so Q is a fraction, e.g. +0.05 for a 55% champion):
 *   Q uses the game-number win rate, shrunk toward 50% with a 10-game
 *   prior — (wins_g + 5) / (picks_g + 10) — but only when the champion
 *   was picked >= 20 times in that game number; otherwise it falls back
 *   to the overall win rate shrunk with a 20-game prior,
 *   (wins + 10) / (picks + 20). Low-sample champions therefore cannot
 *   dominate the meter (a 7-pick 71% champion shrinks to ~59%).
 * PICK_WEIGHT (percentage points of win% per 1.00 of mean-Q edge) is the
 * model's single free parameter, calibrated by the backtest.
 *
 * BAN TERM (heuristic, labelled as such): banning a champion denies it to
 * the enemy. A ban is worth HALF a pick: the enemy would only have used
 * that champion in roughly one of its five slots, so denial is 0.5x the
 * value of picking it yourself. The meta CSVs carry no bans, so this term
 * is NOT testable in the backtest (it contributes 0 there) — it is a
 * documented judgement call, not a measured effect.
 *
 * DROPPED from the Week 2 model (with reasons):
 *  - Pick-rate term (pr * 5): popularity is not strength. A champion can
 *    be picked a lot because it is safe/blindable, not because it wins.
 *  - Same-team synergy bonus: invented, no data behind it.
 *
 * BACKTEST (scripts/backtest-winrate.mjs, 142 Cloud9 Kia games, 90W-52L;
 * 141 predictable — 1 game has a blank champion name in the source data)
 *   PICK_WEIGHT = 50, chosen on the OUT-OF-SAMPLE time split (train =
 *   1,386 games before 15 Feb 2026, test = 71 later C9 games), because
 *   in-sample accuracy keeps rising with weight (70.2% at 300) while
 *   out-of-sample collapses (54.9% at 300) — that gap is overfitting.
 *   Out-of-sample accuracy 66.2% (47/71), Brier 0.241, vs baselines
 *   always-C9 59.2% (42/71) and coin flip 50%. Game-number-aware stats
 *   beat overall-only stats out-of-sample (66.2% vs 63.4%).
 *   In-sample accuracy 63.8% (90/141), Brier 0.239, vs always-C9 63.4%
 *   and always-Blue 52.8%. Fearless check (in-sample): Game 1 67.9%
 *   (36/53), Game 2+ 61.4% (54/88); Game 3 is the weak spot, 55.6%
 *   (15/27). Bans are not in the meta data, so the ban term is
 *   untested (it contributes 0 in the backtest).
 */

// Blue side win rate across all 1,739 LoL games in the dataset (919/1,739).
export const SIDE_BLUE_BASE = 52.85
// Percentage points of win% per 1.00 of mean champion-edge (mean Q over a
// team's 5 picks). Calibrated by scripts/backtest-winrate.mjs: 50 wins the
// out-of-sample time split (66.2%); larger weights only win in-sample.
export const PICK_WEIGHT = 50
// A champion's game-number win rate is trusted only with >= 20 picks in
// that game number; below that the overall win rate is used instead.
export const MIN_PICKS_GAME_NUMBER = 20
// Ban denial is worth half a pick (heuristic — see the comment above).
export const BAN_WEIGHT = 0.5

// Shrunk win rate of a champion: (wins + prior/2) / (picks + prior),
// i.e. shrunk toward 50%. `stats` = { picks, wins }.
function shrunkWinRate(stats, prior) {
  if (!stats || typeof stats.picks !== 'number' || typeof stats.wins !== 'number') {
    return 0.5
  }
  return (stats.wins + prior / 2) / (stats.picks + prior)
}

// Champion edge Q(c, g): shrunk win rate minus 0.5, as a fraction.
// `champ` carries overall { picks, wins } (from champions.json);
// `gameStats` is the { picks, wins } row for this game number from
// champions-by-game-number.json (null/undefined = use overall only).
export function championEdge(champ, gameStats) {
  if (
    gameStats &&
    typeof gameStats.picks === 'number' &&
    gameStats.picks >= MIN_PICKS_GAME_NUMBER
  ) {
    return shrunkWinRate(gameStats, 10) - 0.5
  }
  return shrunkWinRate(champ, 20) - 0.5
}

function meanEdge(picks, gameStatsByChamp) {
  if (!picks || picks.length === 0) return 0
  let sum = 0
  for (const c of picks) {
    sum += championEdge(c, gameStatsByChamp?.[c.champion])
  }
  return sum / picks.length
}

function sumEdge(bans, gameStatsByChamp) {
  let sum = 0
  for (const c of bans ?? []) {
    sum += championEdge(c, gameStatsByChamp?.[c.champion])
  }
  return sum
}

// Blue win % (0-100) from the current draft state.
// `opts` = { gameStatsByChamp, pickWeight } — per-champion { picks, wins }
// rows for the current game number, or null to use overall stats only;
// pickWeight overrides the calibrated PICK_WEIGHT (used by the backtest
// grid search; the app always uses the default).
export function computeWinRate(picks, bans, opts = {}) {
  const g = opts.gameStatsByChamp ?? null
  const w = opts.pickWeight ?? PICK_WEIGHT
  let blue = SIDE_BLUE_BASE
  blue += w * (meanEdge(picks.blue, g) - meanEdge(picks.red, g))
  blue += BAN_WEIGHT * (w / 5) * (sumEdge(bans.blue, g) - sumEdge(bans.red, g))
  return Math.min(95, Math.max(5, blue))
}

// One action's impact on Blue win %: { delta, label }.
// `state` = { picks: {blue, red}, bans: {blue, red} } BEFORE the action.
// `opts` is forwarded to computeWinRate (game-number stats).
export function winRateImpact(action, state, opts = {}) {
  const before = computeWinRate(state.picks, state.bans, opts)
  const picks = {
    blue: [...state.picks.blue],
    red: [...state.picks.red],
  }
  const bans = { blue: [...state.bans.blue], red: [...state.bans.red] }
  if (action.kind === 'pick') picks[action.side].push(action.champion)
  else bans[action.side].push(action.champion)
  const after = computeWinRate(picks, bans, opts)
  const delta = after - before
  const verb = action.kind === 'pick' ? 'Pick' : 'Ban'
  const team = action.side === 'blue' ? 'Blue' : 'Red'
  return {
    delta,
    label: `${verb} ${action.champion.champion} → ${team} ${delta >= 0 ? '+' : ''}${delta.toFixed(1)}%`,
  }
}

// Highest-edge available champion — used for auto-pick on timer expiry
// and as the enemy's fallback when it has no tendency preference.
export function recommendChampion(available, gameStatsByChamp = null) {
  if (available.length === 0) return null
  return [...available].sort(
    (a, b) =>
      championEdge(b, gameStatsByChamp?.[b.champion]) -
      championEdge(a, gameStatsByChamp?.[a.champion]),
  )[0]
}

// Enemy AI (deterministic, stable): on a pick it takes its own most-picked
// champion that is still available, else the highest-edge one; on a ban it
// removes the highest-edge available champion.
export function enemyChoice(step, available, opponentTopPicks, gameStatsByChamp = null) {
  if (available.length === 0) return null
  if (step.kind === 'ban') return recommendChampion(available, gameStatsByChamp)
  const byName = new Map(available.map((c) => [c.champion, c]))
  const preferred = (opponentTopPicks ?? [])
    .filter((c) => byName.has(c.champion))
    .sort((a, b) => b.pick_rate - a.pick_rate)[0]
  if (preferred) return byName.get(preferred.champion)
  return recommendChampion(available, gameStatsByChamp)
}

export function formatPct(x, decimals = 1) {
  return `${(x * 100).toFixed(decimals)}%`
}

export function formatDelta(delta) {
  return `${delta >= 0 ? '+' : ''}${delta.toFixed(1)}%`
}

export function formatTimer(secs) {
  const m = Math.floor(secs / 60)
  const s = secs % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

/* ---- "How to Win" insights (Week 4: data-driven generator) ----
 * Every insight below is COMPUTED from the draft and the dataset — no
 * static text. Returns [{ kind, text }], up to 4, most relevant first.
 * Kinds (each backed by a different data source):
 *  - first-pick: opponent's first-pick tendency (draft-order.json —
 *    per-game draftActions). Falls back to the top-pick ban suggestion
 *    when the opponent has no draft-order data.
 *  - matchup: role-matched champion-vs-champion record (matchups.json,
 *    pairs with >= 8 games). The most extreme same-role matchup in this
 *    draft, from the user's side.
 *  - fearless: what the Fearless lock already took off the opponent's
 *    board (their top pick / first pick, now locked), or the best
 *    champion still available after the pool shrank.
 *  - model: win-rate decomposition from the Week 4 model — each side's
 *    mean champion edge and the final meter vs the 52.85% side baseline.
 *  - tendency: opponent's highest-win-rate champion still on the board.
 *  - meta / sample: Game-N meta leader + thin-data warning (supporting).
 * Inputs: opponent { team, top_picks }, firstPicks (opponent's
 * draft-order rows), gameNumberData (top champions for this game number),
 * sampleSize, used (picked/banned this game), userPicks / enemyPicks
 * (champion objects with role + win_rate/picks/wins), matchups (pairs
 * object from matchups.json), lockedSet (Fearless-locked champions),
 * lockedCount, poolTotal, bestAvailable (highest-edge champion still available),
 * blueWinPct, gameStatsByChamp, userSide.
 */
export function buildInsights({
  opponent,
  gameNumber,
  gameNumberData,
  sampleSize,
  used,
  userPicks,
  enemyPicks,
  firstPicks,
  firstPicksState = 'ready',
  matchups,
  matchupsState = 'ready',
  lockedSet,
  lockedCount,
  poolTotal,
  bestAvailable,
  blueWinPct,
  gameStatsByChamp,
  userSide,
}) {
  const insights = []
  const push = (kind, text) => insights.push({ kind, text })
  const top = opponent?.top_picks ?? []

  // 1. First pick — the opponent's most first-picked champion still open.
  // Fearless-locked champions are excluded: a champion picked in an
  // earlier game cannot be banned/picked now, so it must never be
  // suggested here (QC 6cdb578 Major-1).
  const fp = (firstPicks ?? []).find((c) => !used.has(c.champion) && !lockedSet?.has(c.champion))
  if (fp) {
    push(
      'first-pick',
      `Ban ${fp.champion} — ${opponent.team} first-picks it in ${formatPct(fp.pick_rate, 0)} of their games (${fp.picks} first picks, ${formatPct(fp.win_rate)} win rate on it${fp.low_sample ? ' — small sample' : ''}), and it is still on the board.`,
    )
  } else {
    const firstAvailable = top.find((c) => !used.has(c.champion) && !lockedSet?.has(c.champion))
    if (firstAvailable) {
      // Fallback when no first-pick row is usable: kind is 'tendency',
      // not 'first-pick' — the suggestion is about a general top pick,
      // and labelling it FIRST PICK would be misleading (QC 6cdb578
      // Minor-1). The reason must be honest (QC Week 5 Minor-1): only
      // claim "no first-pick data for this team" when the dataset loaded
      // and the team is genuinely absent; a failed/still-loading chunk
      // is labelled as such instead.
      const reason =
        firstPicksState === 'error'
          ? 'top pick — first-pick data failed to load, so this uses overall pick rate'
          : firstPicksState === 'loading'
            ? 'top pick — first-pick data still loading, so this uses overall pick rate'
            : 'top pick — no first-pick data for this team'
      push(
        'tendency',
        `Ban ${firstAvailable.champion} — ${opponent.team} picks it in ${formatPct(firstAvailable.pick_rate, 0)} of their games (${firstAvailable.picks} picks; ${reason}), and it is still on the board.`,
      )
    }
  }

  // 2. Matchup — most extreme same-role head-to-head in this draft.
  const pairs = matchups ?? {}
  const enemyByRole = new Map((enemyPicks ?? []).map((c) => [c.role, c]))
  let bestMatchup = null
  for (const u of userPicks ?? []) {
    const e = enemyByRole.get(u.role)
    if (!e) continue
    const key = userSide === 'blue' ? `${u.champion}|${e.champion}` : `${e.champion}|${u.champion}`
    const row = pairs[key]
    if (!row || row.games < 8) continue
    const userWr = userSide === 'blue' ? row.blue_win_rate : 1 - row.blue_win_rate
    const edge = Math.abs(userWr - 0.5)
    if (!bestMatchup || edge > bestMatchup.edge) {
      bestMatchup = { user: u, enemy: e, userWr, games: row.games, edge }
    }
  }
  if (bestMatchup) {
    const { user, enemy, userWr, games } = bestMatchup
    push(
      'matchup',
      userWr >= 0.5
        ? `Matchup edge — your ${user.champion} vs their ${enemy.champion} (${user.role}): ${user.champion} has won ${formatPct(userWr)} across ${games} games. Press this lane.`
        : `Matchup warning — your ${user.champion} vs their ${enemy.champion} (${user.role}): ${user.champion} has won only ${formatPct(userWr)} across ${games} games. Play safe and look for help elsewhere.`,
    )
  } else if (matchupsState === 'error') {
    // QC Week 5 Minor-1: a failed matchups chunk must not silently drop
    // the matchup insight — say it failed instead of implying there is
    // no matchup edge. ('loading' stays silent: it recomputes on arrival.)
    push(
      'matchup',
      'Matchup data failed to load, so no head-to-head lane insight is shown for this draft. Reload the page to retry.',
    )
  }

  // 3. Fearless — what the lock already denied the opponent, or the best
  // champion left after the pool shrank.
  const lockedTop = top.find((c) => lockedSet?.has(c.champion))
  const lockedFirst = (firstPicks ?? []).find((c) => lockedSet?.has(c.champion))
  const lockedStar = lockedFirst ?? lockedTop
  if (lockedStar && gameNumber > 1) {
    const stillOpen = top.find((c) => !used.has(c.champion) && !lockedSet?.has(c.champion))
    push(
      'fearless',
      `Fearless already denied ${opponent.team} their ${lockedStar.champion} (${formatPct(lockedStar.pick_rate, 0)} pick rate) — it was picked in an earlier game and is locked now.` +
        (stillOpen
          ? ` Their best remaining pick is ${stillOpen.champion} (${formatPct(stillOpen.pick_rate, 0)} pick rate).`
          : ''),
    )
  } else if (lockedCount > 0 && bestAvailable) {
    push(
      'fearless',
      `Fearless pool is down to ${poolTotal - lockedCount} champions (${lockedCount} locked from earlier games). Best champion still on the board: ${bestAvailable.champion} (${formatPct(bestAvailable.win_rate)} win rate across ${bestAvailable.picks} games).`,
    )
  }

  // 4. Model — mean champion edge per side, from the Week 4 model.
  const meanQ = (picks) => {
    if (!picks || picks.length === 0) return 0
    return picks.reduce((s, c) => s + championEdge(c, gameStatsByChamp?.[c.champion]), 0) / picks.length
  }
  const userMean = meanQ(userPicks)
  const enemyMean = meanQ(enemyPicks)
  const topUser = [...(userPicks ?? [])].sort(
    (a, b) =>
      championEdge(b, gameStatsByChamp?.[b.champion]) -
      championEdge(a, gameStatsByChamp?.[a.champion]),
  )[0]
  const topEnemy = [...(enemyPicks ?? [])].sort(
    (a, b) =>
      championEdge(b, gameStatsByChamp?.[b.champion]) -
      championEdge(a, gameStatsByChamp?.[a.champion]),
  )[0]
  if (topUser && topEnemy) {
    const userSidePct = userSide === 'blue' ? blueWinPct : 100 - blueWinPct
    push(
      'model',
      `Draft edge — your picks average ${(userMean * 100).toFixed(1)}pp vs their ${(enemyMean * 100).toFixed(1)}pp (${topUser.champion} is your strongest pick, ${topEnemy.champion} is theirs). Meter: your side ${userSidePct.toFixed(1)}% (side baseline 52.85% for Blue).`,
    )
  }

  // 5. Tendency — opponent's highest-win-rate champion still on the board.
  // Locked champions excluded (see §1).
  const strong = top
    .filter((c) => !used.has(c.champion) && !lockedSet?.has(c.champion) && c.win_rate >= 0.6 && c.picks >= 10)
    .sort((a, b) => b.win_rate - a.win_rate)[0]
  if (strong) {
    push(
      'tendency',
      `Watch ${strong.champion} — ${opponent.team} wins ${formatPct(strong.win_rate)} on it (${strong.picks} games). Deny it early if your comp cannot answer it.`,
    )
  }

  // 6. Meta — most-picked champion in this game number.
  // Locked champions excluded (see §1).
  const g1 = (gameNumberData ?? []).find((c) => !used.has(c.champion) && !lockedSet?.has(c.champion))
  if (g1 && gameNumberData.length > 0) {
    push(
      'meta',
      `Game ${gameNumber} meta: ${g1.champion} is the most-picked champion in Game ${gameNumber} (${formatPct(g1.pick_rate, 0)} pick rate, n = ${sampleSize} games).`,
    )
  }

  // 7. Thin data — late-series samples are small.
  if (sampleSize <= 30) {
    push(
      'sample',
      `Thin data warning: only ${sampleSize} Game ${gameNumber} games in the dataset — late-series tendencies are noisy, trust the draft over the numbers.`,
    )
  }
  return insights.slice(0, 4)
}
