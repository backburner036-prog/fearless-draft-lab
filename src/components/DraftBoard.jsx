/* DraftBoard — wireframe §5.2. Blue board + Red board: 5 pick slots (role
 * labelled, filled in pick order) + 5 ban slots each. The active turn's slot
 * pulses (CSS) with a YOUR PICK / ENEMY label. */
import { PICK_ROLES } from '../engine/draft.js'
import { ROLE_COLORS } from '../data/champion-roles.js'
import { monogram } from '../utils/champions.js'

function PickSlot({ champion, role, index, active, activeLabel }) {
  return (
    <div className={`pick-slot${active ? ' active' : ''}${champion ? ' filled' : ''}`}>
      {active ? <span className="slot-turn-label">{activeLabel}</span> : null}
      {champion ? (
        <>
          <span className="slot-mono" style={{ background: ROLE_COLORS[champion.role] }}>
            {monogram(champion.champion)}
          </span>
          <span className="slot-name">{champion.champion}</span>
          <span className="slot-role">{role}</span>
        </>
      ) : (
        <>
          <span className="slot-empty">{role.slice(0, 3).toUpperCase()}</span>
          <span className="slot-role">Pick {index + 1}</span>
        </>
      )}
    </div>
  )
}

function BanSlot({ champion, active }) {
  return (
    <div className={`ban-slot${active ? ' active' : ''}${champion ? ' filled' : ''}`}>
      {champion ? (
        <>
          <span className="ban-mono">{monogram(champion.champion)}</span>
          <span className="ban-x" aria-hidden="true">✕</span>
        </>
      ) : (
        <span className="ban-empty">—</span>
      )}
    </div>
  )
}

function TeamBoard({ side, picks, bans, activePickIndex, activeBanIndex, activeLabel, isUser }) {
  const label = side === 'blue' ? 'BLUE' : 'RED'
  return (
    <div className={`team-board team-${side}`}>
      <h3>
        <span className="team-dot" /> {label} SIDE {isUser ? <span className="you-tag">YOU</span> : <span className="enemy-tag">ENEMY</span>}
      </h3>
      <div className="ban-row" aria-label={`${label} bans`}>
        {Array.from({ length: 5 }, (_, i) => (
          <BanSlot key={i} champion={bans[i]} active={activeBanIndex === i} />
        ))}
      </div>
      <div className="pick-column">
        {PICK_ROLES.map((role, i) => (
          <PickSlot
            key={role}
            champion={picks[i]}
            role={role}
            index={i}
            active={activePickIndex === i}
            activeLabel={activeLabel}
          />
        ))}
      </div>
    </div>
  )
}

export default function DraftBoard({ picks, bans, step, userSide }) {
  // Which slot is being filled right now (by pick/ban count so far).
  const activePickIndex = step && step.kind === 'pick'
    ? (step.side === 'blue' ? picks.blue.length : picks.red.length)
    : -1
  const activeBanIndex = step && step.kind === 'ban'
    ? (step.side === 'blue' ? bans.blue.length : bans.red.length)
    : -1
  const activeLabel = step
    ? step.side === userSide
      ? step.kind === 'pick' ? 'YOUR PICK' : 'YOUR BAN'
      : step.kind === 'pick' ? 'ENEMY PICK' : 'ENEMY BAN'
    : ''
  return (
    <div className="draft-boards">
      <TeamBoard
        side="blue"
        picks={picks.blue}
        bans={bans.blue}
        activePickIndex={step?.side === 'blue' ? activePickIndex : -1}
        activeBanIndex={step?.side === 'blue' ? activeBanIndex : -1}
        activeLabel={activeLabel}
        isUser={userSide === 'blue'}
      />
      <TeamBoard
        side="red"
        picks={picks.red}
        bans={bans.red}
        activePickIndex={step?.side === 'red' ? activePickIndex : -1}
        activeBanIndex={step?.side === 'red' ? activeBanIndex : -1}
        activeLabel={activeLabel}
        isUser={userSide === 'red'}
      />
    </div>
  )
}
