/* Fearless Draft Lab — Week 2 app shell.
 * Screens: S0 Setup -> S1 Draft (20 steps) -> S5 Summary -> next game /
 * series end. State machine lives here; the engine lives in
 * src/engine/draft.js (swap the model there in Week 4, not here). */
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import championsRaw from './data/champions.json'
import byGameNumber from './data/champions-by-game-number.json'
import cloud9 from './data/cloud9-kia.json'
import meta from './data/meta.json'
import topTeams from './data/top-teams.json'
import { roleOf } from './data/champion-roles.js'
import {
  DRAFT_ORDER,
  PHASE_LENGTH,
  SIDE_BLUE_BASE,
  buildInsights,
  computeWinRate,
  enemyChoice,
  phaseOf,
  recommendChampion,
  winRateImpact,
} from './engine/draft.js'
import SetupScreen from './components/SetupScreen.jsx'
import DraftBoard from './components/DraftBoard.jsx'
import ChampionGrid from './components/ChampionGrid.jsx'
import PhaseStepper from './components/PhaseStepper.jsx'
import WinRateMeter from './components/WinRateMeter.jsx'
import FearlessTracker from './components/FearlessTracker.jsx'
// Week 5 polish: summary screen + the two largest aggregate datasets are
// loaded on demand (see below) instead of inflating the initial bundle.
const DraftSummary = lazy(() => import('./components/DraftSummary.jsx'))
import TendencyPanel from './components/TendencyPanel.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import './App.css'

const CHAMPIONS = championsRaw
  .filter((c) => c.champion)
  .map((c) => ({ ...c, role: roleOf(c.champion) }))
const POOL_TOTAL = CHAMPIONS.length // 155 (156 rows in JSON, one blank)

const OPPONENTS = [
  {
    id: 'cloud9-kia',
    team: cloud9.team,
    games: cloud9.games,
    wins: cloud9.wins,
    win_rate: cloud9.win_rate,
    top_picks: cloud9.champion_pool,
  },
  ...topTeams.map((t) => ({
    id: `team-${t.team_id}`,
    team: t.team,
    games: t.games,
    wins: t.wins,
    win_rate: t.win_rate,
    top_picks: t.top_picks,
  })),
]

const EMPTY_DRAFT = () => ({
  stepIndex: 0,
  picks: { blue: [], red: [] },
  bans: { blue: [], red: [] },
  log: [],
  // Empty draft starts at the model baseline: Blue wins 52.85% of games
  // with no picks (SIDE_BLUE_BASE), NOT 50/50 — the old 50 was a leftover
  // of the Week 2 placeholder model.
  blueWinPct: SIDE_BLUE_BASE,
  lastDelta: 0,
  autoSteps: [],
})

export default function App() {
  const [screen, setScreen] = useState('setup')
  const [config, setConfig] = useState({
    side: 'blue',
    opponentId: 'cloud9-kia',
    format: 'BO3',
    fearless: true,
  })
  const [gameNumber, setGameNumber] = useState(1)
  const [games, setGames] = useState([]) // completed (recorded) games
  const [draft, setDraft] = useState(EMPTY_DRAFT)
  const [selected, setSelected] = useState(null)
  const [roleFilter, setRoleFilter] = useState('All')
  const [search, setSearch] = useState('')
  const [timerSecs, setTimerSecs] = useState(PHASE_LENGTH)
  const [enemyPicking, setEnemyPicking] = useState(false)
  const [canUndo, setCanUndo] = useState(false)
  const [highlightName, setHighlightName] = useState(null)
  // Lazily-loaded aggregate datasets (Week 5 code-split): draft-order.json
  // (~260 KB, first-pick/role-pool) is only needed once a draft starts;
  // matchups.json is only needed for summary insights. Dynamic import()
  // keeps both out of the initial chunk; until they arrive the UI shows a
  // loading note / insights without the matchup kind, then re-renders.
  // QC Week 5 Minor-1: a failed chunk fetch (offline, stale page after a
  // redeploy) is a distinct state from "still loading" and from "team has
  // no data" — the UI must say it failed and offer retry/reload instead
  // of a permanent "Loading…" or a false "no first-pick data" claim.
  const [draftOrderData, setDraftOrderData] = useState(null)
  const [draftOrderError, setDraftOrderError] = useState(false)
  const [draftOrderAttempt, setDraftOrderAttempt] = useState(0)
  const [matchupsData, setMatchupsData] = useState(null)
  const [matchupsError, setMatchupsError] = useState(false)
  const historyRef = useRef([])
  const enemyTimeoutRef = useRef(null)

  const baseOpponent = useMemo(
    () => OPPONENTS.find((o) => o.id === config.opponentId) ?? OPPONENTS[0],
    [config.opponentId],
  )
  const opponent = useMemo(
    () => ({
      ...baseOpponent,
      draft: draftOrderData?.teams[baseOpponent.team] ?? null,
    }),
    [baseOpponent, draftOrderData],
  )

  useEffect(() => {
    if (screen === 'setup' || draftOrderData) return
    let cancelled = false
    import('./data/draft-order.json')
      .then((m) => {
        if (cancelled) return
        setDraftOrderData(m.default)
        setDraftOrderError(false)
      })
      .catch(() => { if (!cancelled) setDraftOrderError(true) })
    return () => { cancelled = true }
  }, [screen, draftOrderData, draftOrderAttempt])

  const retryDraftOrder = useCallback(() => {
    setDraftOrderError(false)
    setDraftOrderAttempt((n) => n + 1)
  }, [])

  useEffect(() => {
    if (screen !== 'summary' || matchupsData) return
    let cancelled = false
    import('./data/matchups.json')
      .then((m) => {
        if (cancelled) return
        setMatchupsData(m.default)
        setMatchupsError(false)
      })
      .catch(() => { if (!cancelled) setMatchupsError(true) })
    return () => { cancelled = true }
  }, [screen, matchupsData])
  const maxGames = config.format === 'BO3' ? 3 : 5
  const winsNeeded = config.format === 'BO3' ? 2 : 3

  // Fearless locks: every champion PICKED in an earlier game of this series.
  const lockedByGame = useMemo(() => {
    const out = {}
    for (const g of games) {
      out[g.number] = [...g.picks.blue, ...g.picks.red].map((c) => c.champion)
    }
    return out
  }, [games])
  const lockedSet = useMemo(() => {
    if (!config.fearless) return new Set()
    return new Set(Object.values(lockedByGame).flat())
  }, [config.fearless, lockedByGame])
  const poolRemaining = POOL_TOTAL - lockedSet.size

  const seriesScore = useMemo(() => {
    const s = { blue: 0, red: 0 }
    for (const g of games) if (g.winner) s[g.winner] += 1
    return s
  }, [games])
  const seriesOver =
    seriesScore.blue >= winsNeeded ||
    seriesScore.red >= winsNeeded ||
    games.length >= maxGames
  const seriesWinner =
    seriesScore.blue > seriesScore.red
      ? 'blue'
      : seriesScore.red > seriesScore.blue
        ? 'red'
        : null
  const currentRecorded = games.some((g) => g.number === gameNumber)

  // Per-champion { picks, wins } rows for the current game number, for the
  // Week 4 win-rate model (game-number-aware champion edges; Fearless
  // pool-shrink is measured in these stats, see src/engine/draft.js).
  const gameStatsByChamp = useMemo(() => {
    const m = {}
    for (const c of byGameNumber[String(gameNumber)] ?? []) m[c.champion] = c
    return m
  }, [gameNumber])
  const winRateOpts = useMemo(() => ({ gameStatsByChamp }), [gameStatsByChamp])

  const step = DRAFT_ORDER[draft.stepIndex] ?? null
  const isUserTurn = step ? step.side === config.side : false
  const isEnemyTurn = step ? step.side !== config.side : false
  const phase = phaseOf(Math.min(draft.stepIndex, DRAFT_ORDER.length - 1))

  const usedNames = useMemo(() => {
    const s = new Set()
    for (const c of [...draft.picks.blue, ...draft.picks.red, ...draft.bans.blue, ...draft.bans.red]) {
      s.add(c.champion)
    }
    return s
  }, [draft])

  const available = useMemo(
    () => CHAMPIONS.filter((c) => !usedNames.has(c.champion) && !lockedSet.has(c.champion)),
    [usedNames, lockedSet],
  )

  const cardState = useCallback(
    (c) => {
      if (draft.picks.blue.some((p) => p.champion === c.champion)) return 'picked-blue'
      if (draft.picks.red.some((p) => p.champion === c.champion)) return 'picked-red'
      if (
        draft.bans.blue.some((p) => p.champion === c.champion) ||
        draft.bans.red.some((p) => p.champion === c.champion)
      ) return 'banned'
      if (lockedSet.has(c.champion)) return 'fearless-locked'
      if (selected?.champion === c.champion) return 'selected'
      if (!isUserTurn || screen !== 'draft') return 'disabled'
      return 'default'
    },
    [draft, lockedSet, selected, isUserTurn, screen],
  )

  // Latest-action refs so timeouts/intervals never use a stale closure.
  // Declared BEFORE applyAction: Minor-5 moves the history push + next-state
  // computation out of the setDraft updater (StrictMode double-invokes
  // updaters, so a push inside one ran twice and setScreen ran inside it
  // too). applyAction now reads draftRef.current once and commits once.
  const applyActionRef = useRef(null)
  const availableRef = useRef(available)
  availableRef.current = available
  const draftRef = useRef(draft)
  draftRef.current = draft

  /* ---- core draft action ---- */
  const applyAction = useCallback(
    (champion, { auto = false } = {}) => {
      const prev = draftRef.current
      const cur = DRAFT_ORDER[prev.stepIndex]
      if (!cur) return
      if (usedNames.has(champion.champion) || lockedSet.has(champion.champion)) return
      historyRef.current.push({
        stepIndex: prev.stepIndex,
        picks: prev.picks,
        bans: prev.bans,
        log: prev.log,
        blueWinPct: prev.blueWinPct,
        lastDelta: prev.lastDelta,
        autoSteps: prev.autoSteps,
      })
      const impact = winRateImpact(
        { kind: cur.kind, side: cur.side, champion },
        { picks: prev.picks, bans: prev.bans },
        winRateOpts,
      )
      const picks = {
        blue: [...prev.picks.blue],
        red: [...prev.picks.red],
      }
      const bans = { blue: [...prev.bans.blue], red: [...prev.bans.red] }
      if (cur.kind === 'pick') picks[cur.side].push(champion)
      else bans[cur.side].push(champion)
      const nextIndex = prev.stepIndex + 1
      const next = {
        stepIndex: nextIndex,
        picks,
        bans,
        log: [impact.label + (auto ? ' (AUTO)' : ''), ...prev.log].slice(0, 3),
        blueWinPct: computeWinRate(picks, bans, winRateOpts),
        lastDelta: impact.delta,
        autoSteps: auto ? [...prev.autoSteps, prev.stepIndex] : prev.autoSteps,
      }
      if (nextIndex >= DRAFT_ORDER.length) setScreen('summary')
      setDraft(next)
      setSelected(null)
      setCanUndo(true)
    },
    [usedNames, lockedSet, winRateOpts],
  )
  applyActionRef.current = applyAction

  const undo = useCallback(() => {
    const prev = historyRef.current.pop()
    if (!prev) return
    setDraft(prev)
    setSelected(null)
    setCanUndo(false)
    setTimerSecs(PHASE_LENGTH)
  }, [])

  /* ---- enemy simulation: auto after 1.2s, or immediately on demand ---- */
  useEffect(() => {
    if (screen !== 'draft' || !isEnemyTurn || !step) return
    setEnemyPicking(true)
    enemyTimeoutRef.current = setTimeout(() => {
      const champ = enemyChoice(step, availableRef.current, opponent.top_picks, gameStatsByChamp)
      if (champ) applyActionRef.current(champ)
      setEnemyPicking(false)
    }, 1200)
    return () => {
      clearTimeout(enemyTimeoutRef.current)
      setEnemyPicking(false)
    }
  }, [screen, isEnemyTurn, step, draft.stepIndex, opponent, gameStatsByChamp])

  const simulateEnemyNow = useCallback(() => {
    if (!isEnemyTurn || !step) return
    clearTimeout(enemyTimeoutRef.current)
    const champ = enemyChoice(step, availableRef.current, opponent.top_picks, gameStatsByChamp)
    if (champ) applyActionRef.current(champ)
    setEnemyPicking(false)
  }, [isEnemyTurn, step, opponent, gameStatsByChamp])

  /* ---- phase timer: 30s on the user's turn, auto-pick on expiry ---- */
  useEffect(() => {
    if (screen !== 'draft' || !isUserTurn) {
      setTimerSecs(PHASE_LENGTH)
      return
    }
    setTimerSecs(PHASE_LENGTH)
    const id = setInterval(() => setTimerSecs((t) => Math.max(0, t - 1)), 1000)
    return () => clearInterval(id)
  }, [screen, isUserTurn, draft.stepIndex])

  useEffect(() => {
    if (screen !== 'draft' || !isUserTurn || timerSecs !== 0) return
    const champ = recommendChampion(availableRef.current, gameStatsByChamp)
    if (champ) applyActionRef.current(champ, { auto: true })
  }, [timerSecs, screen, isUserTurn, gameStatsByChamp])

  /* ---- flow ---- */
  const startGame = useCallback((n) => {
    historyRef.current = []
    setDraft(EMPTY_DRAFT())
    setSelected(null)
    setCanUndo(false)
    setRoleFilter('All')
    setSearch('')
    setGameNumber(n)
    setScreen('draft')
  }, [])

  const startDraft = useCallback(() => {
    setGames([])
    startGame(1)
  }, [startGame])

  const recordWinner = useCallback(
    (winner) => {
      const rec = {
        number: gameNumber,
        picks: draft.picks,
        bans: draft.bans,
        blueWinPct: draft.blueWinPct,
        winner,
      }
      setGames((prev) => {
        const idx = prev.findIndex((g) => g.number === gameNumber)
        if (idx >= 0) {
          const next = [...prev]
          next[idx] = rec
          return next
        }
        return [...prev, rec]
      })
    },
    [gameNumber, draft],
  )

  const nextGame = useCallback(() => {
    if (gameNumber < maxGames) startGame(gameNumber + 1)
  }, [gameNumber, maxGames, startGame])

  const backToSetup = useCallback(() => {
    setGames([])
    setScreen('setup')
  }, [])

  const insights = useMemo(() => {
    if (screen !== 'summary') return []
    const enemySide = config.side === 'blue' ? 'red' : 'blue'
    return buildInsights({
      opponent,
      gameNumber,
      gameNumberData: byGameNumber[String(gameNumber)] ?? [],
      sampleSize: meta.games_by_game_number[String(gameNumber)] ?? 0,
      used: usedNames,
      userPicks: draft.picks[config.side],
      enemyPicks: draft.picks[enemySide],
      firstPicks: opponent.draft?.first_picks ?? null,
      // 'error'/'loading' keep insights from claiming "no first-pick data"
      // when the chunk merely failed or has not arrived yet (Minor-1).
      firstPicksState: draftOrderData
        ? 'ready'
        : draftOrderError
          ? 'error'
          : 'loading',
      matchups: matchupsData?.pairs ?? {},
      matchupsState: matchupsData ? 'ready' : matchupsError ? 'error' : 'loading',
      lockedSet,
      lockedCount: config.fearless ? lockedSet.size : 0,
      poolTotal: POOL_TOTAL,
      bestAvailable: recommendChampion(available, gameStatsByChamp),
      blueWinPct: draft.blueWinPct,
      gameStatsByChamp,
      userSide: config.side,
    })
  }, [screen, opponent, gameNumber, usedNames, draft, config.side, config.fearless, available, gameStatsByChamp, lockedSet, matchupsData, draftOrderData, draftOrderError, matchupsError])

  const exportText = useCallback(
    (full) => {
      const lines = [
        `Fearless Draft Lab — ${config.format} vs ${opponent.team} (Fearless ${config.fearless ? 'ON' : 'OFF'})`,
        `Game ${gameNumber}: Blue ${draft.blueWinPct.toFixed(1)}% vs Red ${(100 - draft.blueWinPct).toFixed(1)}%`,
        `Blue picks: ${draft.picks.blue.map((c) => c.champion).join(', ')}`,
        `Red picks: ${draft.picks.red.map((c) => c.champion).join(', ')}`,
        `Blue bans: ${draft.bans.blue.map((c) => c.champion).join(', ')}`,
        `Red bans: ${draft.bans.red.map((c) => c.champion).join(', ')}`,
        'How to win:',
        ...insights.map((i) => ` - [${i.kind}] ${i.text}`),
      ]
      if (full) {
        lines.push('', `Series score: Blue ${seriesScore.blue}–${seriesScore.red} Red`)
        for (const g of games) {
          lines.push(
            `Game ${g.number}: winner ${g.winner ?? 'not recorded'} · Blue ${g.blueWinPct.toFixed(1)}% · Blue: ${g.picks.blue.map((c) => c.champion).join(', ')} · Red: ${g.picks.red.map((c) => c.champion).join(', ')}`,
          )
        }
      }
      return lines.join('\n')
    },
    [config, opponent, gameNumber, draft, insights, seriesScore, games],
  )

  const copyText = useCallback(async (text) => {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = text
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
    }
  }, [])

  const onChipClick = useCallback((name) => {
    setHighlightName(name)
    const el = document.getElementById(`champ-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`)
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setTimeout(() => setHighlightName(null), 2500)
  }, [])

  const confirmLabel = step && selected
    ? `Confirm ${step.kind === 'ban' ? 'Ban' : 'Pick'} ${selected.champion}`
    : 'Select a champion'

  return (
    <div className="app">
      <header className="app-header">
        <div className="logo-mark" aria-hidden="true">F</div>
        <div className="app-header-title">
          <h1>Fearless Draft Lab</h1>
          <p className="subtitle">
            LoL draft simulator · Fearless Draft rules · opponent tendencies ·
            live win-rate impact
          </p>
        </div>
        <span className="badge">Sky&apos;s The Limit · Category 2</span>
      </header>

      {screen !== 'setup' && (
        <div className="series-bar">
          <span>vs <strong>{opponent.team}</strong></span>
          <span>{config.format} · first to {winsNeeded}</span>
          <span>Game {gameNumber}/{maxGames}</span>
          <span>Series: Blue {seriesScore.blue}–{seriesScore.red} Red</span>
          <span>Fearless {config.fearless ? 'ON' : 'OFF'}</span>
          <span>You play <strong>{config.side === 'blue' ? 'Blue' : 'Red'}</strong></span>
        </div>
      )}

      {screen === 'setup' && (
        <SetupScreen
          opponents={OPPONENTS}
          config={config}
          onChange={(patch) => setConfig((c) => ({ ...c, ...patch }))}
          onStart={startDraft}
          gamesByNumber={meta.games_by_game_number}
        />
      )}

      {screen === 'draft' && (
        <>
          <PhaseStepper
            phase={phase}
            step={step}
            stepIndex={draft.stepIndex}
            totalSteps={DRAFT_ORDER.length}
            timerSecs={timerSecs}
            isUserTurn={isUserTurn}
            isEnemyTurn={isEnemyTurn}
            enemyPicking={enemyPicking}
            onUndo={undo}
            canUndo={canUndo && !isEnemyTurn}
            onSimulateEnemy={simulateEnemyNow}
            onConfirm={() => selected && applyAction(selected)}
            selectedName={selected?.champion}
            confirmLabel={confirmLabel}
          />
          <div className="draft-layout">
            <DraftBoard picks={draft.picks} bans={draft.bans} step={step} userSide={config.side} />
            <ChampionGrid
              champions={CHAMPIONS}
              cardState={cardState}
              selectedName={selected?.champion}
              onSelect={(c) => {
                if (isUserTurn) setSelected(c)
              }}
              locked={config.fearless ? lockedSet.size : 0}
              roleFilter={roleFilter}
              onRoleFilter={setRoleFilter}
              search={search}
              onSearch={setSearch}
              highlightName={highlightName}
            />
            <aside className="sidebar">
              <WinRateMeter blueWinPct={draft.blueWinPct} deltaLog={draft.log} lastDelta={draft.lastDelta} />
              <TendencyPanel
                compact
                opponent={opponent}
                usedSet={usedNames}
                draft={opponent.draft}
                cloud9Draft={draftOrderData?.teams['Cloud9 Kia'] ?? null}
                draftLoading={!draftOrderData && !draftOrderError}
                draftError={draftOrderError && !draftOrderData}
                onRetryDraft={retryDraftOrder}
              />
              <FearlessTracker
                fearlessOn={config.fearless}
                gameNumber={gameNumber}
                maxGames={maxGames}
                lockedByGame={lockedByGame}
                poolTotal={POOL_TOTAL}
                poolRemaining={poolRemaining}
                gameResults={Object.fromEntries(games.map((g) => [g.number, g.winner]))}
                onChipClick={onChipClick}
              />
            </aside>
          </div>
        </>
      )}

      {screen === 'summary' && (
        <ErrorBoundary
          key={`summary-${gameNumber}`}
          title="Draft summary failed to load"
          message="The summary screen could not be downloaded (network drop, or this page is stale after a redeploy). Reloading fetches the current version; going back to setup starts a fresh series."
          onBackToSetup={backToSetup}
        >
        <Suspense fallback={<p className="panel-note">Loading summary…</p>}>
        <DraftSummary
          gameNumber={gameNumber}
          picks={draft.picks}
          bans={draft.bans}
          blueWinPct={draft.blueWinPct}
          insights={insights}
          winner={games.find((g) => g.number === gameNumber)?.winner ?? null}
          onRecordWinner={recordWinner}
          seriesOver={seriesOver}
          seriesScore={seriesScore}
          seriesWinner={seriesWinner}
          games={games}
          onNextGame={nextGame}
          onExport={(full) => copyText(exportText(full))}
          onNewDraft={startDraft}
          onBackToSetup={backToSetup}
          canNextGame={currentRecorded && !seriesOver}
        />
        </Suspense>
        </ErrorBoundary>
      )}

      <footer className="app-footer">
        <p>
          Tendency data: aggregate statistics derived from the official GRID
          starter meta CSVs for this hackathon (1,739 games, 156 champions).
          Raw GRID data is NOT in this repository. Win-rate impact uses the
          Week 4 data-grounded model (shrunk champion win rates, game-number
          aware, Blue baseline 52.85%): backtested 66.2% out-of-sample on
          Cloud9 Kia games (see scripts/backtest-winrate.mjs).
        </p>
        <p>
          Built with React 19.3.1 + Vite 8.4.0 · Node ≥ 20 · Original
          monogram marks only — no Riot/Cloud9 artwork.
        </p>
      </footer>
    </div>
  )
}
