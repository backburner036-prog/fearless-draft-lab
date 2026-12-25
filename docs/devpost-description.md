# Devpost description — Fearless Draft Lab (paste-ready)

> Copy everything below the line into the Devpost project description.
> Category: **LoL Macro Scouting & Draft Management** (Category 2).

---

## Fearless Draft Lab

**Live demo (no login): https://backburner036-prog.github.io/fearless-draft-lab/**
**Code: https://github.com/backburner036-prog/fearless-draft-lab**

Fearless Draft Lab is a League of Legends draft simulator built for
coaches' pre-match preparation under **Fearless Draft** rules — the
format where champions picked in earlier games of a series are locked
out of later games, so a Game 3 or Game 5 draft is played on a visibly
shrinking champion pool. Most draft tools ignore that constraint; this
one is built around it, and every number it shows is measured from real
pro-match data.

### What it does

- **Interactive draft simulator** — the standard 20-step LoL pick/ban
  order, play as Blue or Red, BO3/BO5 series tracking, a 30-second phase
  timer with auto-pick on expiry, one-step undo, and a "Skip enemy wait"
  button (the enemy moves on its own after 1.2 seconds; the button just
  skips the wait).
- **Fearless Draft mode** — champions picked in earlier games are locked
  out of later games, with a per-game lock tracker and a live pool
  counter so you can feel the pool shrink in Game 3 / Game 5.
- **Opponent tendency panel** — top picks, first-pick tendencies, and
  per-role champion pools for the opponent you select, derived from
  1,739 pro games of GRID data (Cloud9 Kia alone: 142 games, 90W–52L).
  First-pick data comes from the GRID per-game `draftActions` feed
  (142/142 Cloud9 Kia games valid).
- **Live win-rate impact** — a win-probability meter that updates with
  every pick and ban. The model is deliberately small and fully
  measured: Blue-side baseline 52.85% (919/1,739 games), champion edges
  from win rates shrunk toward 50% (game-number aware, so Fearless
  pool-shrink is in the data), one calibrated parameter. Backtested
  out-of-sample on Cloud9 Kia games: **66.2% accuracy (47/71, Brier
  0.241, time split 15 Feb 2026)** vs 59.2% for an always-Cloud9
  baseline. The ban-denial term is a labelled heuristic — the data
  carries no bans, so we say so instead of pretending otherwise.
- **"How to Win" insights** — after each draft, up to 4 computed
  counter-strategy cards from a 7-kind generator (first-pick tendency,
  role matchup, Fearless lock effect, model edge, opponent tendency,
  game-number meta, sample-size warning). Every number is calculated
  from your actual draft; Fearless-locked champions are never suggested.
- **Export** — copy a text report of the game (or the full series) with
  picks, bans, win rate, and insights, ready to paste into prep notes.

### Data honesty

Only **aggregate statistics** are in the repository (`src/data/*.json`).
Raw GRID data was processed outside the repo and is never committed —
enforced by a leak check before every push. Where the data cannot
support a number (e.g. the model's weak Game 3 accuracy of 55.6%), the
app and the methodology say so explicitly. First-pick coverage spans
41 teams — all 16 selectable opponents included — and a team outside
that coverage would get an explicit no-data note instead of invented
numbers. Full details: `METHODOLOGY.md` in the repo.

### Built with JetBrains

- **WebStorm** — the IDE for the React/Vite codebase; project files are
  committed in `.idea/` as proof of use (activated offline, licence
  valid until 31 Jan 2027).
- **Junie CLI** — JetBrains' AI coding agent, run headless in
  bring-your-own-key mode; its project rules live in
  `.junie/guidelines.md` (build/lint commands, the never-commit-raw-GRID
  rule, the Fearless locking rule). Every change had to keep
  `npm run build` passing and `npm run lint` at zero warnings.
- The build itself ran as a small AI agent crew (coordinator, code lane,
  independent QC lane that re-derived the backtest numbers instead of
  trusting reports) — the full story is in `AI_SHOWCASE.md`.

### Tech stack

React 19.3.1 · Vite 8.4.0 · oxlint 1.95.0 · Node 24 · Python 3.12
(stdlib only, data extraction) · GitHub Pages for the demo. All versions
pinned exact in `package.json`.

### Run it locally

```bash
npm install
npm run dev      # dev server, http://localhost:5173
npm run build    # production build into dist/
npm run preview  # serve the production build
npm run lint     # oxlint
```

### What's next

Player-specific tendency modelling, patch-window filtering, and a
learned opponent simulator to replace the current deterministic
tendency play.
