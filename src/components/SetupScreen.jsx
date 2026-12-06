/* SetupScreen — S0. Pick side (Blue/Red), opponent preset, series format
 * (BO3/BO5), Fearless toggle, then Start Draft. */
export default function SetupScreen({ opponents, config, onChange, onStart, gamesByNumber }) {
  return (
    <section className="setup" aria-label="Draft setup">
      <h2>Set up the draft</h2>
      <p className="setup-sub">
        Pick a side, an opponent and a series format. Fearless mode locks every
        champion picked in an earlier game for the rest of the series.
      </p>

      <div className="setup-grid">
        <div className="setup-field">
          <span className="field-label">Your side</span>
          <div className="side-toggle" role="group" aria-label="Your side">
            <button
              type="button"
              className={`side-btn blue${config.side === 'blue' ? ' active' : ''}`}
              aria-pressed={config.side === 'blue'}
              onClick={() => onChange({ side: 'blue' })}
            >
              Blue side
            </button>
            <button
              type="button"
              className={`side-btn red${config.side === 'red' ? ' active' : ''}`}
              aria-pressed={config.side === 'red'}
              onClick={() => onChange({ side: 'red' })}
            >
              Red side
            </button>
          </div>
        </div>

        <div className="setup-field">
          <label className="field-label" htmlFor="opponent">Opponent</label>
          <select
            id="opponent"
            className="setup-select"
            value={config.opponentId}
            onChange={(e) => onChange({ opponentId: e.target.value })}
          >
            {opponents.map((o) => (
              <option key={o.id} value={o.id}>
                {o.team} — {o.games} games · {(o.win_rate * 100).toFixed(1)}% WR
              </option>
            ))}
          </select>
        </div>

        <div className="setup-field">
          <span className="field-label">Series format</span>
          <div className="side-toggle" role="group" aria-label="Series format">
            {['BO3', 'BO5'].map((f) => (
              <button
                key={f}
                type="button"
                className={`side-btn${config.format === f ? ' active' : ''}`}
                aria-pressed={config.format === f}
                onClick={() => onChange({ format: f })}
              >
                {f} — first to {f === 'BO3' ? 2 : 3}
              </button>
            ))}
          </div>
        </div>

        <div className="setup-field">
          <span className="field-label">Fearless mode</span>
          <button
            type="button"
            className={`fearless-toggle${config.fearless ? ' on' : ''}`}
            aria-pressed={config.fearless}
            onClick={() => onChange({ fearless: !config.fearless })}
          >
            <span className="toggle-knob" />
            {config.fearless ? 'Fearless ON — pool shrinks each game' : 'Fearless OFF — full pool every game'}
          </button>
        </div>
      </div>

      <div className="setup-facts">
        <span>Dataset: 1,739 LoL games · 156 champions</span>
        <span>Game 1: {gamesByNumber['1']} games · Game 5: {gamesByNumber['5']} games — late-series pool data is thin</span>
      </div>

      <button type="button" className="btn primary big" onClick={onStart}>
        Start Draft — Game 1
      </button>
    </section>
  )
}
