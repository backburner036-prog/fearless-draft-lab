# Methodology — Fearless Draft Lab

How the data, the win-rate model, and the insights work — including what
they cannot do. Category: **LoL Macro Scouting & Draft Management**
(Cloud9 x JetBrains: Sky's The Limit Hackathon 2026, Category 2).

Live demo: https://backburner036-prog.github.io/fearless-draft-lab/

## Data: aggregates only, raw GRID data never in the repo

All statistics come from the official GRID starter data for this
hackathon. **Only aggregate statistics are committed** (JSON in
`src/data/`); raw GRID files (`.zst`, `.jsonl`, `.parquet`, `.sqlite`,
`.duckdb`) were processed outside the repository and are never committed —
this is enforced by a leak check before every push.

Snapshot: **1,739 finished LoL games** (15 Jan 2025 – 13 Oct 2026,
28 patches, 156 champions, 45 teams). Cloud9 Kia: **90W–52L (63.4%)**
over 142 games.

| File | Contents | Source |
| --- | --- | --- |
| `meta.json` | Totals, patches, date range, Cloud9 Kia record | GRID meta CSVs |
| `champions.json` | Pick rate + win rate per champion (all teams) | GRID meta CSVs |
| `champions-by-game-number.json` | Same, split by series game 1–5 | GRID meta CSVs |
| `cloud9-kia.json` | Cloud9 Kia champion pool, per-player pools, most-faced opponents | GRID meta CSVs |
| `top-teams.json` | 15 most active teams + their top picks | GRID meta CSVs |
| `draft-order.json` | First pick / first ban / top bans / role pools per team | GRID per-game `draftActions` feed |
| `matchups.json` | 338 same-role champion-vs-champion pairs (n ≥ 8) | GRID meta CSVs |

Definitions: a pick = one active roster row; a win = the picker's team won
the game. A champion can be picked at most once per game, so pick rate =
games with that pick / total games.

### First Pick / Role Pool

The meta CSVs carry no pick order and no bans, so first-pick tendencies
cannot come from them. They come from the GRID per-series event feed:
each game has an ordered `draftActions` list (ban/pick, team, champion).
Parsing the Cloud9 Kia series gave **142/142 valid games** (10 picks +
10 bans each). The draft-order aggregate covers 41 teams (Cloud9 Kia
and the teams it faced in this slice), which includes all 16 opponents
selectable in the app, so every selectable opponent gets real
first-pick numbers; a team outside that coverage would get an explicit
no-data note instead of invented numbers. Role Pool is
computed from roster data — a player's role is the mode of the mapped
roles of the champions they play, so flex picks count toward the role
their player actually fills.

## Win-rate model v2

The live meter is a deliberately small, fully measured model
(`src/engine/draft.js`, validated by `scripts/backtest-winrate.mjs`).

- **Side baseline:** Blue wins **52.85%** of all games (919/1,739), so an
  empty draft starts at Blue 52.85% / Red 47.15%, not 50/50.
- **Champion edge:** each champion contributes its win rate shrunk toward
  50% — `(wins + prior/2) / (picks + prior)` — with a 20-game prior
  overall. Game-number-specific stats (10-game prior) are used only when
  the champion was picked ≥ 20 times in that game number. Game-number
  stats matter under Fearless rules: a champion's Game 3 win rate is
  measured on pools already depleted by Games 1–2 locks, so the
  pool-shrink effect is in the data rather than modelled separately.
  Shrinkage stops low-sample champions (e.g. 7 picks at 71%) from
  dominating the meter.
- **Formula:** `Blue% = 52.85 + 50 × (mean edge of Blue picks − mean edge
  of Red picks) + ban term`, clamped to 5–95. The single free parameter
  (pick weight 50) was chosen on the out-of-sample split, not in-sample.
- **Ban term (heuristic, labelled):** a ban is worth half a pick (denial
  value). The meta data carries no bans, so this term **cannot be
  backtested** — it is a documented judgement call, not a measured
  effect, and it contributes 0 in the backtest.

Deliberately dropped from the earlier placeholder model: a pick-rate
term (popularity is not strength) and an invented same-team synergy
bonus (no data behind it).

### Backtest

142 Cloud9 Kia games (141 predictable; 1 game has a blank champion name
in the source data), `scripts/backtest-winrate.mjs`:

| Evaluation | Accuracy | Baseline |
| --- | --- | --- |
| **Out-of-sample** (time split 15 Feb 2026; train 1,386 games, test 71) | **66.2% (47/71), Brier 0.241** | always-Cloud9 59.2% (42/71); coin flip 50% |
| In-sample (141 games) | 63.8% (90/141), Brier 0.239 | always-Cloud9 63.4%; always-Blue 52.8% |

Game-number-aware stats beat overall-only stats out-of-sample
(66.2% vs 63.4%). The pick weight was selected out-of-sample because
in-sample accuracy keeps rising with weight (70.2% at weight 300) while
out-of-sample collapses (54.9% at 300) — that overfitting gap is
reported, not hidden.

## "How to Win" insights

The summary screen shows up to 4 insights from a generator with
**7 computed kinds** — every number is calculated from the actual draft
and dataset, no static text:

1. **first-pick** — ban the opponent's most first-picked champion still
   on the board (from `draft-order.json`).
2. **matchup** — most extreme same-role head-to-head in this draft
   (`matchups.json`, n ≥ 8), from the user's side.
3. **fearless** — what the Fearless lock already denied the opponent, or
   the best champion left after the pool shrank.
4. **model** — mean champion edge per side and the final meter vs the
   52.85% Blue baseline.
5. **tendency** — opponent's highest-win-rate champion still open.
6. **meta** — most-picked champion in this game number.
7. **sample** — thin-data warning when the game-number sample is small.

Fearless-locked champions are excluded from every suggestion: the
generator never tells you to ban a champion that is already locked out.

## Limitations (honest list)

- **Ban term is a heuristic.** It is not measurable from the available
  data and is labelled as such in code and UI copy.
- **Game 3 is the weak spot:** 55.6% accuracy (15/27) in-sample, vs
  67.9% in Game 1 (36/53) and 61.4% in Game 2+ (54/88). Late-series
  samples are small (Game 4: 79 games, Game 5: 30), so late-series
  numbers are noisy — the UI warns about this.
- **Champion edges are not composition modelling.** The model averages
  individual champion strength; it does not capture synergy, counters
  beyond the matchup insight, player form, or patch-specific shifts
  beyond what the aggregates contain.
- **Draft-order coverage is 41 teams** (Cloud9 Kia + teams it faced),
  covering all 16 selectable opponents; a team outside that coverage
  would get an explicit "no first-pick data" note.
- **Enemy simulation is deterministic tendency play** (most-picked
  available champion; bans remove the highest-edge champion), not a
  learned opponent model.
- The backtest covers Cloud9 Kia games only — accuracy on other teams
  is unmeasured.

## Reproducing

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build into dist/
npm run lint     # oxlint, zero warnings expected
node scripts/backtest-winrate.mjs   # backtest above (needs the GRID starter meta CSVs locally, --meta-dir)
npm run extract  # regenerate src/data/*.json (needs the GRID starter data locally)
```
