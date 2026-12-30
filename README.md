# Fearless Draft Lab

Docs: [FAQ](FAQ.md) · [AGENTS.md](AGENTS.md) · [CHANGELOG](CHANGELOG.md)

[![Licence: MIT](https://img.shields.io/badge/licence-MIT-blue.svg)](LICENSE) [![Deploy demo to GitHub Pages](https://github.com/backburner036-prog/fearless-draft-lab/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/backburner036-prog/fearless-draft-lab/actions/workflows/deploy-pages.yml)

A League of Legends draft simulator with **Fearless Draft** rules, opponent
pick/ban tendencies, and live win-rate impact — built for coaches' pre-match
preparation.

Entry for **Cloud9 x JetBrains: Sky's The Limit Hackathon 2026** (Category 2:
LoL Macro Scouting & Draft Management System).

- **Live demo (no login): https://backburner036-prog.github.io/fearless-draft-lab/**
- Devpost: https://cloud9.devpost.com/ (paste-ready description:
  [`docs/devpost-description.md`](docs/devpost-description.md))
- Methodology: [`METHODOLOGY.md`](METHODOLOGY.md) · AI/JetBrains workflow:
  [`AI_SHOWCASE.md`](AI_SHOWCASE.md)
- Submission deadline: 12 Jan 2027 11:00 PT (13 Jan 2027 02:00 WIB)

## What it does

1. **Interactive draft simulator** — pick/ban phases, blue/red side, BO3/BO5
   series tracking. *(Week 2 — live: standard 20-step LoL order, enemy
   simulation, 30s phase timer with auto-pick, 1-step undo)*
2. **Fearless Draft mode** — champions picked in earlier games of a series are
   locked out of later games, with the champion pool visibly shrinking in
   Game 3 / Game 5. *(Week 2 — live: per-game lock tracker, pool counter,
   Next Game flow)*
3. **Opponent tendency panel** — pick/ban rates per champion, first-pick
   tendencies, role pools, derived from pro-match data. *(Week 1 — live,
   compact sidebar in Week 2)*
4. **Live win-rate impact** — predicted win % that updates with every
   pick/ban. *(Week 4 — data-grounded model: shrunk champion win rates,
   game-number aware, Blue baseline 52.85%; backtested 66.2% out-of-sample
   on Cloud9 Kia games, scripts/backtest-winrate.mjs)*
5. **"How to Win" insights** — data-backed counter-strategy suggestions
   computed from the actual draft. *(Week 4 — full data-driven generator,
   7 kinds: first-pick, matchup, fearless, model, tendency, meta, sample;
   Fearless-locked champions are never suggested)*
6. **Export** — copy a text report of the game or the full series (picks,
   bans, win rate, insights) for prep notes.

## Stack (locked, Week 1)

| Tool | Version |
| --- | --- |
| Node.js | ≥ 20 (tested 24.22.1) |
| React | 19.3.1 (exact) |
| React DOM | 19.3.1 (exact) |
| Vite | 8.4.0 (exact) |
| @vitejs/plugin-react | 6.3.0 (exact) |
| oxlint | 1.95.0 (exact, `npm run lint`) |
| Python (extraction only) | 3.12, stdlib only — no extra packages |

All versions are pinned exact in `package.json` and `package-lock.json`.

## Run it

```bash
npm install
npm run dev      # dev server, http://localhost:5173
npm run build    # production build into dist/
npm run preview  # serve the production build
npm run extract  # regenerate src/data/*.json from the GRID meta CSVs
npm run lint     # oxlint
```

## Data

Tendency data is derived from the official GRID starter data for this
hackathon (https://github.com/cloud9esports/stl-hackathon-2026-grid-starter).
**The GRID data files are NOT included in this repository** — they are
licensed only for building the hackathon project and must never be
redistributed. Clone the starter repo next to this project and point the
build at it via `STL_DATA_DIR` (see `.gitignore`).

### Data pipeline (Week 1)

`scripts/extract-tendencies.py` reads only the small `meta/` CSVs
(`games.csv`, `rosters.csv`, `teams.csv`, `players.csv`) — no `.zst` file is
ever decompressed — and writes aggregate JSON into `src/data/`:

| File | Contents |
| --- | --- |
| `meta.json` | Totals, patch list, date range, Cloud9 Kia record |
| `champions.json` | Pick rate + win rate per champion (all teams) |
| `champions-by-game-number.json` | Same, split by series game 1–5 (Fearless relevance) |
| `cloud9-kia.json` | C9 Kia champion pool, per-player pools, most-faced opponents |
| `top-teams.json` | 15 most active teams + their top picks |
| `draft-order.json` | First pick / first ban / top bans / role pools per team (from the GRID per-game `draftActions` feed, 142/142 Cloud9 Kia games valid) |
| `matchups.json` | 338 same-role champion-vs-champion pairs (n ≥ 8) |

Definitions: a pick = one active roster row; a win = the picker's team won
the game. A champion can be picked at most once per game, so pick rate =
games with that pick / total games.

Current snapshot (26 Nov 2026): **1,739 finished LoL games** (15 Jan 2025 –
13 Oct 2026, 28 patches, 156 champions, 45 teams). Cloud9 Kia:
**90W–52L (63.4%)** over 142 games. Most picked overall: Xin Zhao 28.8%,
Rumble 27.5%, Ezreal 24.3%. Cloud9 Kia's most picked: Corki (24, 75% WR),
Ezreal (22), Renekton (21).

## Methodology (summary)

Win-rate model v2: Blue baseline **52.85%** (919/1,739 games), champion
edges from win rates shrunk toward 50% (game-number aware, so Fearless
pool-shrink is measured in the data), one calibrated parameter. Backtest
out-of-sample (time split 15 Feb 2026): **66.2% (47/71), Brier 0.241** vs
59.2% always-Cloud9. The ban-denial term is a labelled heuristic (the meta
data carries no bans, so it cannot be backtested), and Game 3 is the
model's weak spot (55.6%). Full write-up, limitations included:
[`METHODOLOGY.md`](METHODOLOGY.md).

## Built with JetBrains

- **WebStorm** — IDE for the codebase; project files committed in `.idea/`
  (activated offline, licence valid until 31 Jan 2027).
- **Junie CLI** — JetBrains AI coding agent, run headless (BYOK); project
  rules in `.junie/guidelines.md` (build/lint commands, never-commit-raw-
  GRID rule, Fearless locking rule).
- No `.air/` folder: JetBrains Air was not part of this workflow, so it is
  not claimed. Full story: [`AI_SHOWCASE.md`](AI_SHOWCASE.md).

## Status

Weeks 1–5 done: stack + tendency extraction (W1), draft engine + Fearless
mode (W2), visual polish vs mockup (W3), First Pick/Role Pool + data-
grounded win-rate model + 7-kind insight generator (W4), bundle
code-split (initial JS 548 kB → 361 kB) + public GitHub Pages demo +
write-ups (W5). Demo deploys automatically from `main` via
`.github/workflows/deploy-pages.yml`.

## Licence

MIT — see [`LICENSE`](LICENSE). Original monogram marks only; no
Riot/Cloud9 artwork. Aggregate statistics derived from GRID starter data;
raw GRID data is not included and must not be redistributed.

**Docs:** [Development guide](docs/DEVELOPMENT.md)

**Docs:** [Troubleshooting](docs/TROUBLESHOOTING.md)
