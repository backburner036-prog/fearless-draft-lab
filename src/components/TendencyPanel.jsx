/* TendencyPanel — S2 from the design wireframe (docs/design/wireframe.md).
 * Week 1: read-only tables from the extracted aggregate JSON.
 * Weeks 2-4: this panel becomes the live sidebar next to the draft board. */

function pct0(x) {
  return `${(x * 100).toFixed(0)}%`
}

function pct1(x) {
  return `${(x * 100).toFixed(1)}%`
}

function ChampTable({ rows, limit = 10, showWins = true, usedSet }) {
  return (
    <table className="champ-table">
      <thead>
        <tr>
          <th>#</th>
          <th>Champion</th>
          <th>Picks</th>
          <th>Pick rate</th>
          {showWins ? <th>Win rate</th> : null}
        </tr>
      </thead>
      <tbody>
        {rows.slice(0, limit).map((r, i) => (
          <tr key={r.champion} className={usedSet?.has(r.champion) ? 'used' : ''}>
            <td>{i + 1}</td>
            <td className="champ-name">
              {r.champion}
              {usedSet?.has(r.champion) ? ' — used' : ''}
            </td>
            <td>{r.picks}</td>
            <td>{pct0(r.pick_rate)}</td>
            {showWins ? (
              <td className={r.win_rate >= 0.55 ? 'wr-high' : r.win_rate <= 0.45 ? 'wr-low' : ''}>
                {pct1(r.win_rate)}
                {r.low_sample ? ' *' : ''}
              </td>
            ) : null}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function FirstPickTable({ rows, usedSet }) {
  return (
    <table className="champ-table">
      <thead>
        <tr>
          <th>#</th>
          <th>Champion</th>
          <th>First picks</th>
          <th>Share</th>
          <th>Win rate</th>
        </tr>
      </thead>
      <tbody>
        {rows.slice(0, 3).map((r, i) => (
          <tr key={r.champion} className={usedSet?.has(r.champion) ? 'used' : ''}>
            <td>{i + 1}</td>
            <td className="champ-name">
              {r.champion}
              {usedSet?.has(r.champion) ? ' — used' : ''}
            </td>
            <td>{r.picks}</td>
            <td>{pct0(r.pick_rate)}</td>
            <td className={r.win_rate >= 0.55 ? 'wr-high' : r.win_rate <= 0.45 ? 'wr-low' : ''}>
              {pct1(r.win_rate)}
              {r.low_sample ? ' *' : ''}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

// Role pool: per role, the opponent's most-played champions (top 3).
// A player's role is the mode of the mapped roles of the champions they
// play, so flex picks count toward the role their player fills.
function RolePool({ rolePool, usedSet }) {
  const roles = ['Top', 'Jungle', 'Mid', 'ADC', 'Support']
  return (
    <div className="role-pool">
      {roles.map((role) => (
        <div key={role} className="role-pool-row">
          <strong>{role}</strong>
          <span>
            {(rolePool[role] ?? []).slice(0, 3).map((c) => (
              <span
                key={c.champion}
                className={`pool-chip${usedSet?.has(c.champion) ? ' used' : ''}`}
              >
                {c.champion} ({c.picks}, {pct1(c.win_rate)})
              </span>
            ))}
          </span>
        </div>
      ))}
    </div>
  )
}

function TendencyPanel({ champions, cloud9, compact, opponent, usedSet, draft, cloud9Draft, draftLoading, draftError, onRetryDraft }) {
  // Compact mode (Week 2 sidebar, S2): opponent top picks + sample size only.
  if (compact && opponent) {
    return (
      <section className="tendency-panel compact" aria-label="Opponent tendency panel">
        <h3>Opponent tendencies — {opponent.team}</h3>
        <p className="panel-sub">
          {opponent.games} games · {opponent.wins}W–{opponent.games - opponent.wins}L · win rate{' '}
          {pct1(opponent.win_rate)}
        </p>
        <h4>Top picks</h4>
        <ChampTable rows={opponent.top_picks} limit={5} usedSet={usedSet} />
        {draft?.first_picks ? (
          <>
            <h4>First pick</h4>
            <FirstPickTable rows={draft.first_picks} usedSet={usedSet} />
            <p className="panel-note">
              First pick = the team&apos;s first pick action in the draft,
              from the GRID per-game draft feed (n = {draft.draft_games} games).
            </p>
          </>
        ) : draftError ? (
          <div className="load-error" role="alert">
            <p className="panel-note">
              First-pick and role-pool data failed to load (network drop, or
              this page is stale after a redeploy) — {opponent.team} does
              have this data; it just did not arrive. Top picks above are
              unaffected.
            </p>
            <div className="load-error-actions">
              <button type="button" className="btn ghost" onClick={onRetryDraft}>
                Retry
              </button>
              <button
                type="button"
                className="btn ghost"
                onClick={() => window.location.reload()}
              >
                Reload page
              </button>
            </div>
          </div>
        ) : draftLoading ? (
          <p className="panel-note">Loading first-pick data…</p>
        ) : (
          <p className="panel-note">
            No first-pick data for {opponent.team} — the draft-order feed in
            this dataset slice covers Cloud9 Kia and the teams it faced.
          </p>
        )}
        {draft?.role_pool ? (
          <>
            <h4>Role pool</h4>
            <RolePool rolePool={draft.role_pool} usedSet={usedSet} />
          </>
        ) : null}
        <p className="panel-note">
          n = {opponent.games} games. Rows dim when the champion is already
          picked or banned in this draft.
        </p>
      </section>
    )
  }
  return (
    <section className="tendency-panel" aria-label="Opponent tendency panel">
      <h2>Opponent tendencies</h2>
      <p className="panel-note">
        Pick = champion played in a game (max once per game, so pick rate =
        share of games). Win rate = share of those games won. * = fewer than
        10 picks (low sample).
      </p>

      <div className="panel-grid">
        <div className="panel-card">
          <h3>Most picked — all teams</h3>
          <ChampTable rows={champions} limit={15} />
        </div>

        <div className="panel-card">
          <h3>Cloud9 Kia — champion pool</h3>
          <p className="panel-sub">
            {cloud9.games} games · {cloud9.wins}W–
            {cloud9.games - cloud9.wins}L · win rate{' '}
            {pct1(cloud9.win_rate)}
          </p>
          <ChampTable rows={cloud9.champion_pool} limit={15} />
        </div>
      </div>

      <div className="panel-card">
        <h3>Cloud9 Kia — champion pool per player</h3>
        <div className="player-grid">
          {cloud9.player_pools.map((p) => (
            <div key={p.player} className="player-card">
              <div className="player-head">
                <strong>{p.player}</strong>
                <span>
                  {p.games}G · {p.wins}W · {pct1(p.win_rate)} ·{' '}
                  {p.champions_played} champs
                </span>
              </div>
              <div className="player-pool">
                {p.pool.slice(0, 5).map((c) => (
                  <span key={c.champion} className="pool-chip">
                    {c.champion} ({c.picks}, {pct1(c.win_rate)})
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {cloud9Draft?.first_picks ? (
        <div className="panel-card">
          <h3>Cloud9 Kia — first pick</h3>
          <p className="panel-sub">
            First pick = the team&apos;s first pick action in the draft, from
            the GRID per-game draft feed (n = {cloud9Draft.draft_games} games).
          </p>
          <FirstPickTable rows={cloud9Draft.first_picks} />
        </div>
      ) : null}

      {cloud9Draft?.role_pool ? (
        <div className="panel-card">
          <h3>Cloud9 Kia — role pool</h3>
          <p className="panel-sub">
            Most-played champion per role. A player&apos;s role is the mode of
            the mapped roles of the champions they play, so flex picks count
            toward the role their player fills.
          </p>
          <RolePool rolePool={cloud9Draft.role_pool} />
        </div>
      ) : null}

      <div className="panel-card">
        <h3>Cloud9 Kia — most-faced opponents</h3>
        <table className="champ-table">
          <thead>
            <tr>
              <th>Opponent</th>
              <th>Games</th>
              <th>C9 win rate vs</th>
              <th>Their most-picked vs C9</th>
              <th>C9 most-picked vs them</th>
            </tr>
          </thead>
          <tbody>
            {cloud9.opponents.slice(0, 8).map((o) => (
              <tr key={o.team}>
                <td className="champ-name">{o.team}</td>
                <td>{o.games_vs_c9}</td>
                <td>{pct1(o.c9_win_rate_vs)}</td>
                <td>
                  {o.their_top_picks_vs_c9
                    .map((c) => `${c.champion} (${c.picks})`)
                    .join(', ')}
                </td>
                <td>
                  {o.c9_top_picks_vs_them
                    .map((c) => `${c.champion} (${c.picks})`)
                    .join(', ')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

export default TendencyPanel
