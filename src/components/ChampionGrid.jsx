/* ChampionGrid — wireframe §5.1 + §6.3.
 * Role filter + search NEVER hide a locked / picked / banned champion:
 * those stay visible (dimmed) so the coach always sees the lost pool. */
import { useMemo } from 'react'
import { ROLES } from '../data/champion-roles.js'
import ChampionCard from './ChampionCard.jsx'

const KEEP_VISIBLE = new Set(['picked-blue', 'picked-red', 'banned', 'fearless-locked'])

export default function ChampionGrid({
  champions,
  cardState,
  selectedName,
  onSelect,
  locked,
  roleFilter,
  onRoleFilter,
  search,
  onSearch,
  highlightName,
}) {
  const visible = useMemo(() => {
    const q = search.trim().toLowerCase()
    return champions.filter((c) => {
      const state = cardState(c)
      if (KEEP_VISIBLE.has(state)) return true
      if (roleFilter !== 'All' && c.role !== roleFilter) return false
      if (q && !c.champion.toLowerCase().includes(q)) return false
      return true
    })
  }, [champions, cardState, roleFilter, search])

  return (
    <section className="champ-grid-panel" aria-label="Champion grid">
      <div className="grid-controls">
        <div className="role-filters" role="group" aria-label="Filter by role">
          {['All', ...ROLES].map((r) => (
            <button
              key={r}
              type="button"
              className={`filter-chip${roleFilter === r ? ' active' : ''}`}
              aria-pressed={roleFilter === r}
              onClick={() => onRoleFilter(r)}
            >
              {r}
            </button>
          ))}
        </div>
        <input
          className="grid-search"
          type="search"
          placeholder="Search champion…"
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          aria-label="Search champion"
        />
      </div>
      <p className="grid-count">
        Showing {visible.length} of {champions.length} champions
        {locked ? ` · ${locked} Fearless-locked` : ''}
      </p>
      <div className="champ-grid">
        {visible.map((c) => (
          <ChampionCard
            key={c.champion}
            champion={c}
            state={cardState(c)}
            onSelect={onSelect}
            highlight={highlightName === c.champion}
          />
        ))}
      </div>
      {selectedName ? <p className="grid-selected">Selected: <strong>{selectedName}</strong> — confirm below the board.</p> : null}
    </section>
  )
}
