/* PhaseStepper — wireframe §5.7. 4 segments (Ban 1 → Pick 1 → Ban 2 →
 * Pick 2) + 30s phase timer (MM:SS); on expiry the top recommendation is
 * auto-picked and marked AUTO. Undo reverts exactly one step. */
import { PHASES, formatTimer, stepLabel } from '../engine/draft.js'

export default function PhaseStepper({
  phase,
  step,
  stepIndex,
  totalSteps,
  timerSecs,
  isUserTurn,
  isEnemyTurn,
  enemyPicking,
  onUndo,
  canUndo,
  onSimulateEnemy,
  onConfirm,
  selectedName,
  confirmLabel,
}) {
  return (
    <div className="phase-bar">
      <div className="phase-segments" aria-label="Draft phases">
        {PHASES.map((p, i) => (
          <div
            key={p}
            className={`phase-seg${i < phase ? ' done' : ''}${i === phase ? ' active' : ''}`}
          >
            {i < phase ? '✓ ' : ''}{p}
          </div>
        ))}
      </div>
      <div className="phase-status">
        <span className="step-info">
          Step {Math.min(stepIndex + 1, totalSteps)}/{totalSteps} ·{' '}
          {step ? stepLabel(step) : 'Draft complete'}
        </span>
        <span className={`phase-timer${timerSecs <= 10 && isUserTurn ? ' low' : ''}`} aria-label="Phase timer">
          ⏱ {formatTimer(timerSecs)}
        </span>
      </div>
      <div className="phase-actions">
        {isEnemyTurn ? (
          <>
            <span className="enemy-banner" role="status">
              {enemyPicking ? 'Enemy is picking…' : 'Enemy turn'}
            </span>
            <button
              type="button"
              className="btn ghost"
              onClick={onSimulateEnemy}
              disabled={!enemyPicking}
              title="The enemy moves on its own after 1.2s — this just skips the wait"
            >
              Skip enemy wait
            </button>
          </>
        ) : (
          <button
            type="button"
            className="btn primary"
            onClick={onConfirm}
            disabled={!selectedName || !step}
          >
            {confirmLabel}
          </button>
        )}
        <button type="button" className="btn ghost" onClick={onUndo} disabled={!canUndo}>
          Undo
        </button>
      </div>
    </div>
  )
}
