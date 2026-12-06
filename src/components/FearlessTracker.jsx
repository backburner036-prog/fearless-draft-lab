/* FearlessTracker — wireframe §5.5 / S4. Game tabs 1–5, remaining-pool
 * counter + shrinking progress bar, locked-champion chips per game.
 * Clicking a chip highlights the champion's card in the grid. */
export default function FearlessTracker({
  fearlessOn,
  gameNumber,
  maxGames,
  lockedByGame,
  poolTotal,
  poolRemaining,
  gameResults,
  onChipClick,
}) {
  const lockedTotal = poolTotal - poolRemaining
  return (
    <section className="fearless-tracker" aria-label="Fearless tracker">
      <h3>Fearless mode {fearlessOn ? <span className="gold-tag">ON</span> : <span className="off-tag">OFF</span>}</h3>
      {!fearlessOn ? (
        <p className="tracker-note">
          Fearless is off — champions stay available in every game of the series.
        </p>
      ) : (
        <>
          <div className="game-tabs" role="tablist" aria-label="Series games">
            {Array.from({ length: maxGames }, (_, i) => {
              const n = i + 1
              const result = gameResults[n]
              return (
                <span
                  key={n}
                  className={`game-tab${n === gameNumber ? ' active' : ''}${result ? ' done' : ''}`}
                  role="tab"
                  aria-selected={n === gameNumber}
                >
                  G{n}{result ? ` ${result === 'blue' ? 'B' : 'R'} ✓` : ''}
                </span>
              )
            })}
          </div>
          <p className="pool-counter">
            Pool remaining: <strong>{poolRemaining} / {poolTotal}</strong> champions
          </p>
          <div className="pool-bar" role="img" aria-label={`${poolRemaining} of ${poolTotal} champions still available`}>
            <div className="pool-bar-fill" style={{ width: `${(poolRemaining / poolTotal) * 100}%` }} />
          </div>
          {lockedTotal === 0 ? (
            <p className="tracker-note">No champions locked yet — picks from Game 1 lock for Game 2 onward.</p>
          ) : (
            Object.entries(lockedByGame).map(([g, champs]) => (
              champs.length > 0 ? (
                <div key={g} className="locked-game">
                  <span className="locked-game-label">Game {g} locked ({champs.length})</span>
                  <div className="locked-chips">
                    {champs.map((c) => (
                      <button
                        key={c}
                        type="button"
                        className="locked-chip"
                        onClick={() => onChipClick(c)}
                        title={`Locked in Game ${g} — click to highlight in grid`}
                      >
                        🔒 {c}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null
            ))
          )}
        </>
      )}
    </section>
  )
}
