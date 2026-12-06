/* DraftBoard — wireframe §5.2. Blue board + Red board: 5 pick slots (filled
 * in PICK ORDER, labelled with each champion's REAL role — QC Major, Week 2
 * fix: slot i is NOT PICK_ROLES[i]) + 5 ban slots each. A visible warning
 * flags a team with 2+ champions sharing one role. The active turn's slot
 * pulses (CSS) with a YOUR PICK / ENEMY label. */
import { PICK_ROLES, duplicateRoles } from '../engine/draft.js'
import { ROLE_COLORS } from '../data/champion-roles.js'
import { monogram } from '../utils/champions.js'

function PickSlot({ champion, index, active, activeLabel, duplicated }) {
  return (
    <div className={`pick-slot${active ? ' active' : ''}${champion ? ' filled' : ''}${duplicated ? ' dup-role' : ''}`}>
      {active ? <span className="slot-turn-label">{activeLabel}</span> : null}
      {champion ? (
        <>
          <span className="slot-mono" style={{ background: ROLE_COLORS[champion.role] }}>
            {monogram(champion.champion)}
          </span>
          <span className="slot-name">{champion.champion}</span>
          <span className="slot-role">{champion.role}</span>
        </>
      ) : (
        <>
          <span className="slot-empty">PICK {index + 1}</span>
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
  const dups = duplicateRoles(picks)
  const dupRoles = new Set(dups.map((d) => d.role))
  return (
    <div className={`team-board team-${side}`}>
      <h3>
        <span className="team-dot" /> {label} SIDE {isUser ? <span className="you-tag">YOU</span> : <span className="enemy-tag">ENEMY</span>}
      </h3>
      {dups.map((d) => (
        <p key={d.role} className="role-warning" role="alert">
          ⚠ {d.count}× {d.role} — {d.champions.join(', ')} share one role
        </p>
      ))}
      <div className="ban-row" aria-label={`${label} bans`}>
        {Array.from({ length: 5 }, (_, i) => (
          <BanSlot key={i} champion={bans[i]} active={activeBanIndex === i} />
        ))}
      </div>
      <div className="pick-column">
        {Array.from({ length: PICK_ROLES.length }, (_, i) => (
          <PickSlot
            key={i}
            champion={picks[i]}
            index={i}
            active={activePickIndex === i}
            activeLabel={activeLabel}
            duplicated={Boolean(picks[i]) && dupRoles.has(picks[i].role)}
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
