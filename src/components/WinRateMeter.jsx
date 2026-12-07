/* WinRateMeter — wireframe §5.3. Blue vs Red bar (width ∝ win%), big numbers
 * at both ends, delta in the middle, log of the last 3 changes. */
import { SIDE_BLUE_BASE, formatDelta } from '../engine/draft.js'

export default function WinRateMeter({ blueWinPct, deltaLog, lastDelta }) {
  const redWinPct = 100 - blueWinPct
  return (
    <section className="wr-meter" aria-label="Live win-rate meter">
      <h3>Live win rate</h3>
      <div className="wr-numbers">
        <span className="wr-num blue">{blueWinPct.toFixed(1)}%</span>
        <span className={`wr-delta${lastDelta >= 0 ? ' up' : ' down'}`}>
          {lastDelta === 0 ? '±0.0%' : `${lastDelta >= 0 ? '▲' : '▼'} ${formatDelta(lastDelta)}`}
        </span>
        <span className="wr-num red">{redWinPct.toFixed(1)}%</span>
      </div>
      <div className="wr-bar" role="img" aria-label={`Blue ${blueWinPct.toFixed(1)} percent, Red ${redWinPct.toFixed(1)} percent`}>
        <div className="wr-bar-blue" style={{ width: `${blueWinPct}%` }} />
        <div className="wr-bar-red" style={{ width: `${redWinPct}%` }} />
      </div>
      <div className="wr-labels">
        <span>BLUE</span>
        <span>RED</span>
      </div>
      <ul className="wr-log" aria-label="Last win-rate changes">
        {deltaLog.length === 0 ? (
          <li className="wr-log-empty">
            No picks yet — win rate starts at the Blue side baseline, {SIDE_BLUE_BASE.toFixed(1)}% / {(100 - SIDE_BLUE_BASE).toFixed(1)}%.
          </li>
        ) : (
          deltaLog.map((entry, i) => <li key={`${entry}-${i}`}>{entry}</li>)
        )}
      </ul>
    </section>
  )
}
