/* Draft engine — Fearless Draft Lab, Week 2.
 * Standard LoL draft order (wireframe §1) + a TEMPORARY win-rate model.
 *
 * TEMPORARY MODEL (wireframe §7): every champion gets a "power" score from
 * its aggregate win rate / pick rate, plus a tiny same-team synergy bonus.
 * The real model (Week 4) replaces ONLY `winRateImpact()` / `computeWinRate()`
 * — no component reads power scores directly, so the swap is one function.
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

/* ---- Temporary win-rate model (replace in Week 4) ---- */

// Power: how much a champion moves its team's win chance, in percentage
// points. Centred on 50% win rate; pick rate adds a small meta weight.
// Win rate is shrunk toward 50% with a 20-game prior, so a champion with
// 7 picks and a 71% win rate (e.g. Locke) does not dominate the meter.
export function powerOf(champ) {
  let wr = typeof champ.win_rate === 'number' ? champ.win_rate : 0.5
  if (typeof champ.picks === 'number' && typeof champ.wins === 'number') {
    wr = (champ.wins + 10) / (champ.picks + 20)
  }
  const pr = typeof champ.pick_rate === 'number' ? champ.pick_rate : 0
  return (wr - 0.5) * 40 + pr * 5
}

// Tiny same-team synergy: pairs of strong picks on one team (power >= 1
// after shrinkage, so low-sample noise cannot trigger it).
function synergyBonus(picks) {
  const strong = picks.filter((c) => powerOf(c) >= 1).length
  return (strong * (strong - 1)) / 2 * 0.35
}

// Blue win % (0-100) from the current draft state.
export function computeWinRate(picks, bans) {
  let blue = 50
  for (const c of picks.blue) blue += powerOf(c) * 0.55
  for (const c of picks.red) blue -= powerOf(c) * 0.55
  // Banning a strong champion denies it to the enemy: small swing.
  for (const c of bans.blue) blue += powerOf(c) * 0.2
  for (const c of bans.red) blue -= powerOf(c) * 0.2
  blue += synergyBonus(picks.blue) - synergyBonus(picks.red)
  return Math.min(95, Math.max(5, blue))
}

// One action's impact on Blue win %: { delta, label }.
// `state` = { picks: {blue, red}, bans: {blue, red} } BEFORE the action.
export function winRateImpact(action, state) {
  const before = computeWinRate(state.picks, state.bans)
  const picks = {
    blue: [...state.picks.blue],
    red: [...state.picks.red],
  }
  const bans = { blue: [...state.bans.blue], red: [...state.bans.red] }
  if (action.kind === 'pick') picks[action.side].push(action.champion)
  else bans[action.side].push(action.champion)
  const after = computeWinRate(picks, bans)
  const delta = after - before
  const verb = action.kind === 'pick' ? 'Pick' : 'Ban'
  const team = action.side === 'blue' ? 'Blue' : 'Red'
  return {
    delta,
    label: `${verb} ${action.champion.champion} → ${team} ${delta >= 0 ? '+' : ''}${delta.toFixed(1)}%`,
  }
}

// Highest-power available champion — used for auto-pick on timer expiry
// and as the enemy's fallback when it has no tendency preference.
export function recommendChampion(available) {
  if (available.length === 0) return null
  return [...available].sort((a, b) => powerOf(b) - powerOf(a))[0]
}

// Enemy AI (deterministic, stable): on a pick it takes its own most-picked
// champion that is still available, else the highest-power one; on a ban it
// removes the highest-power available champion.
export function enemyChoice(step, available, opponentTopPicks) {
  if (available.length === 0) return null
  if (step.kind === 'ban') return recommendChampion(available)
  const byName = new Map(available.map((c) => [c.champion, c]))
  const preferred = (opponentTopPicks ?? [])
    .filter((c) => byName.has(c.champion))
    .sort((a, b) => b.pick_rate - a.pick_rate)[0]
  if (preferred) return byName.get(preferred.champion)
  return recommendChampion(available)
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

/* ---- "How to Win" insights (data-driven, wireframe §5.4) ---- */
// opponent: { team, top_picks: [{champion, picks, pick_rate, win_rate}] }
// gameNumberData: top champions for the current game number, with sample size.
// used: Set of champion names already picked/banned in this game.
export function buildInsights({ opponent, gameNumber, gameNumberData, sampleSize, used, userPicks }) {
  const insights = []
  const top = opponent?.top_picks ?? []
  const firstAvailable = top.find((c) => !used.has(c.champion))
  if (firstAvailable) {
    insights.push(
      `Ban ${firstAvailable.champion} — ${opponent.team} picks it in ${formatPct(firstAvailable.pick_rate, 0)} of their games (${firstAvailable.picks} picks), and it is still on the board.`,
    )
  }
  const g1 = (gameNumberData ?? []).find((c) => !used.has(c.champion))
  if (g1 && gameNumberData.length > 0) {
    insights.push(
      `Game ${gameNumber} meta: ${g1.champion} is the most-picked champion in Game ${gameNumber} (${formatPct(g1.pick_rate, 0)} pick rate, n = ${sampleSize} games).`,
    )
  }
  const strong = top
    .filter((c) => !used.has(c.champion) && c.win_rate >= 0.6 && c.picks >= 10)
    .sort((a, b) => b.win_rate - a.win_rate)[0]
  if (strong) {
    insights.push(
      `Watch ${strong.champion} — ${opponent.team} wins ${formatPct(strong.win_rate)} on it (${strong.picks} games). Deny it early if your comp cannot answer it.`,
    )
  }
  const bestUser = [...(userPicks ?? [])]
    .sort((a, b) => b.win_rate - a.win_rate)[0]
  if (bestUser) {
    insights.push(
      `Your ${bestUser.champion} pick is strong — ${formatPct(bestUser.win_rate)} win rate across ${bestUser.picks} games in the dataset. Play around its power spike.`,
    )
  }
  if (sampleSize <= 30) {
    insights.push(
      `Thin data warning: only ${sampleSize} Game ${gameNumber} games in the dataset — late-series tendencies are noisy, trust the draft over the numbers.`,
    )
  }
  return insights.slice(0, 3)
}
