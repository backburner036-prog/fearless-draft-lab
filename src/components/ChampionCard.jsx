/* ChampionCard — wireframe §5.1. States: default / hover (CSS) / selected /
 * picked-blue / picked-red / banned / fearless-locked / disabled.
 * Binding rule (§6.1): picked / banned / locked champions are DEAD buttons —
 * disabled, not just an error message. */
import { ROLE_COLORS } from '../data/champion-roles.js'
import { monogram, slug } from '../utils/champions.js'

const STATE_LABEL = {
  'picked-blue': 'BLUE',
  'picked-red': 'RED',
  banned: 'BANNED',
  'fearless-locked': 'LOCKED',
}

export default function ChampionCard({ champion, state, onSelect, highlight }) {
  const dead = state === 'picked-blue' || state === 'picked-red' || state === 'banned' || state === 'fearless-locked' || state === 'disabled'
  const badge = STATE_LABEL[state]
  return (
    <button
      type="button"
      id={`champ-${slug(champion.champion)}`}
      className={`champ-card state-${state}${highlight ? ' highlight' : ''}`}
      disabled={dead}
      onClick={() => onSelect(champion)}
      aria-label={`${champion.champion}, ${champion.role}, state ${state}`}
      aria-pressed={state === 'selected'}
      title={`${champion.champion} — ${champion.role} · WR ${(champion.win_rate * 100).toFixed(1)}% · PR ${(champion.pick_rate * 100).toFixed(0)}%`}
    >
      <span className="champ-mono" style={{ background: ROLE_COLORS[champion.role] }}>
        {monogram(champion.champion)}
      </span>
      <span className="champ-name">{champion.champion}</span>
      <span className="champ-role">{champion.role}</span>
      <span className="champ-pr">{(champion.pick_rate * 100).toFixed(0)}%</span>
      {state === 'fearless-locked' ? <span className="champ-lock" aria-hidden="true">🔒</span> : null}
      {state === 'banned' ? <span className="champ-ban-x" aria-hidden="true">✕</span> : null}
      {badge ? <span className="champ-badge">{badge}</span> : null}
    </button>
  )
}
