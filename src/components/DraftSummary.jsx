/* DraftSummary — S5. Final 5v5 comps, final win rate, "How to Win" insight
 * cards, game-result recording, and Next Game / Export / New Draft /
 * Back to Setup. When the series is over: winner banner + per-game recap
 * + full-report export. */
import { useState } from 'react'
import { PICK_ROLES, duplicateRoles } from '../engine/draft.js'
import { monogram } from '../utils/champions.js'

const KIND_LABELS = {
  'first-pick': 'First pick',
  matchup: 'Matchup',
  fearless: 'Fearless',
  model: 'Model',
  tendency: 'Tendency',
  meta: 'Meta',
  sample: 'Sample',
}

function CompList({ side, picks }) {
  const dups = duplicateRoles(picks)
  const dupRoles = new Set(dups.map((d) => d.role))
  return (
    <div className={`summary-comp team-${side}`}>
      <h4>{side === 'blue' ? 'BLUE' : 'RED'} — {picks.length}/5</h4>
      {dups.map((d) => (
        <p key={d.role} className="role-warning" role="alert">
          ⚠ {d.count}× {d.role} — {d.champions.join(', ')} share one role
        </p>
      ))}
      <ul>
        {Array.from({ length: PICK_ROLES.length }, (_, i) => (
          <li key={i}>
            <span className={`comp-role${picks[i] && dupRoles.has(picks[i].role) ? ' dup-role' : ''}`}>
              {picks[i] ? picks[i].role : `Pick ${i + 1}`}
            </span>
            {picks[i] ? (
              <span className="comp-champ">{monogram(picks[i].champion)} {picks[i].champion}</span>
            ) : (
              <span className="comp-champ empty">—</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function DraftSummary({
  gameNumber,
  picks,
  bans,
  blueWinPct,
  insights,
  winner,
  onRecordWinner,
  seriesOver,
  seriesScore,
  seriesWinner,
  games,
  onNextGame,
  onExport,
  onNewDraft,
  onBackToSetup,
  canNextGame,
}) {
  const [copied, setCopied] = useState(false)
  const [copiedReport, setCopiedReport] = useState(false)

  const handleExport = async () => {
    await onExport()
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  const handleExportReport = async () => {
    await onExport(true)
    setCopiedReport(true)
    setTimeout(() => setCopiedReport(false), 2000)
  }

  return (
    <section className="summary" aria-label="Draft summary">
      {seriesOver ? (
        <div className="series-banner" role="status">
          🏆 Series complete — {seriesWinner === 'blue' ? 'BLUE' : 'RED'} wins the series {seriesScore.blue}–{seriesScore.red}
        </div>
      ) : (
        <h2>Game {gameNumber} draft complete</h2>
      )}
      <p className="summary-wr">
        Final win rate — Blue <strong>{blueWinPct.toFixed(1)}%</strong> · Red <strong>{(100 - blueWinPct).toFixed(1)}%</strong>
      </p>

      <div className="summary-comps">
        <CompList side="blue" picks={picks.blue} />
        <CompList side="red" picks={picks.red} />
      </div>

      <div className="summary-bans">
        <span>Blue bans: {bans.blue.map((c) => c.champion).join(', ') || '—'}</span>
        <span>Red bans: {bans.red.map((c) => c.champion).join(', ') || '—'}</span>
      </div>

      <div className="insight-cards" aria-label="How to win">
        <h3>How to win</h3>
        {insights.length === 0 ? (
          <p className="tracker-note">No insights available for this draft.</p>
        ) : (
          insights.map((insight, i) => (
            <p key={i} className="insight-card">
              <span className="insight-kind">{KIND_LABELS[insight.kind] ?? insight.kind}</span>
              {' '}💡 {insight.text}
            </p>
          ))
        )}
      </div>

      {!seriesOver && (
        <div className="result-record" aria-label="Record game result">
          <span className="field-label">Who won Game {gameNumber}?</span>
          <div className="side-toggle">
            <button
              type="button"
              className={`side-btn blue${winner === 'blue' ? ' active' : ''}`}
              aria-pressed={winner === 'blue'}
              onClick={() => onRecordWinner('blue')}
            >
              Blue won
            </button>
            <button
              type="button"
              className={`side-btn red${winner === 'red' ? ' active' : ''}`}
              aria-pressed={winner === 'red'}
              onClick={() => onRecordWinner('red')}
            >
              Red won
            </button>
          </div>
          <p className="tracker-note">Record the result before the next game — it decides the series winner.</p>
        </div>
      )}

      {seriesOver && games.length > 0 && (
        <div className="series-recap" aria-label="Series recap">
          <h3>Series recap</h3>
          <ul>
            {games.map((g) => (
              <li key={g.number}>
                Game {g.number}: Blue {g.blueWinPct.toFixed(1)}% · winner {g.winner === 'blue' ? 'Blue' : g.winner === 'red' ? 'Red' : 'not recorded'}
                {' '}· Blue: {g.picks.blue.map((c) => c.champion).join(', ')} · Red: {g.picks.red.map((c) => c.champion).join(', ')}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="summary-actions">
        {!seriesOver && (
          <button type="button" className="btn primary" onClick={onNextGame} disabled={!canNextGame}>
            Next Game →
          </button>
        )}
        <button type="button" className="btn ghost" onClick={handleExport}>
          {copied ? '✓ Copied!' : 'Export summary'}
        </button>
        {seriesOver && (
          <button type="button" className="btn ghost" onClick={handleExportReport}>
            {copiedReport ? '✓ Copied!' : 'Export full report'}
          </button>
        )}
        <button type="button" className="btn ghost" onClick={onNewDraft}>
          New Draft
        </button>
        <button type="button" className="btn ghost" onClick={onBackToSetup}>
          Back to Setup
        </button>
      </div>
    </section>
  )
}
