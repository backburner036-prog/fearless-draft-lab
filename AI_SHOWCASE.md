# AI Showcase — How Fearless Draft Lab Was Built

Fearless Draft Lab is an entry for **Cloud9 x JetBrains: Sky's The Limit
Hackathon 2026**, Category 2: **LoL Macro Scouting & Draft Management**.
This file documents, honestly, which AI and JetBrains tools were used, what
each one actually did, and where the evidence lives in this repository.

## JetBrains tooling (with in-repo evidence)

### WebStorm

- WebStorm was the IDE for the React/Vite codebase. The project was opened
  in WebStorm, activated offline, and its project files are committed in
  [`.idea/`](.idea/) (`.gitignore`, `cloud9-fearless-draft-lab.iml`,
  `modules.xml`, `vcs.xml`) as proof of use. The paths inside are portable
  (`$PROJECT_DIR$` / `$MODULE_DIR$` only — no machine-specific paths, no
  secrets).
- The JetBrains licence used for this project is valid until
  **31 January 2027**. No licence code or credential is stored in this
  repository, and none should ever be pasted into it.

### Junie (JetBrains AI coding agent)

- **Junie CLI** was run headless in bring-your-own-key (BYOK) mode against
  this project. Its project rules are committed in
  [`.junie/guidelines.md`](.junie/guidelines.md): build/lint commands, the
  hard rule that raw GRID data (`*.zst`, `*.jsonl`, `*.parquet`,
  `*.sqlite`, `*.duckdb`) is never committed, the Fearless Draft locking
  rule, and "minimal fixes, build + lint must pass".
- Those guidelines were not decoration: every change in this repo was
  expected to keep `npm run build` passing and `npm run lint` (oxlint) at
  zero warnings, and the raw-data rule was checked before every push with
  `git ls-files | grep -Ei '\.(zst|jsonl|parquet|sqlite|duckdb)$'`
  (must be empty).

### What was *not* used

- There is no `.air/` folder in this repo: JetBrains Air was not part of
  the workflow that produced this code, so we do not claim it. The
  JetBrains evidence is WebStorm (`.idea/`) + Junie CLI (`.junie/`).

## The agent crew workflow

The project was built over five weekly milestones by a small crew of AI
agents with separated roles, coordinated like a tiny engineering team:

| Role | Responsibility |
| --- | --- |
| Coordinator | Weekly plan, milestone scope, independent verification of every claim (re-ran builds, lint, and the backtest; checked commits actually landed on `origin/main`) |
| Code lane | Implementation: draft engine, Fearless mode, tendency extraction, win-rate model, insight generator, polish, demo hosting |
| QC lane | Independent quality control: re-derived numbers from source data instead of trusting reports, ran end-to-end draft scenarios, filed defects by severity |

Two rules shaped the whole build:

1. **No claim without tool evidence.** "Done" meant a build log, a lint
   result, a commit SHA verified on the remote, or a number recomputed
   from the data — never just an agent saying so.
2. **The builder never grades its own work.** The QC lane recomputed the
   win-rate backtest with an independent implementation and matched the
   reported figures exactly before giving a GO verdict; defects it found
   (for example, an insight suggesting a champion that Fearless rules had
   already locked) were fixed and re-verified from behaviour, not from
   diffs alone.

## What AI did, week by week

- **Week 1 — stack + data.** Locked the stack (React 19.3.1, Vite 8.4.0,
  oxlint 1.95.0, Node 24), extracted aggregate tendency statistics from the
  official GRID starter meta CSVs with a stdlib-only Python script, and
  shipped the opponent tendency panel. Raw GRID files never entered the
  repo — only aggregates in `src/data/`.
- **Week 2 — draft engine.** Standard 20-step LoL pick/ban order, enemy
  simulation, 30-second phase timer with auto-pick, one-step undo, and the
  Fearless lock tracker (champions picked in earlier games of a series are
  locked out of later games).
- **Week 3 — polish + QC.** Visual pass against the design mockup
  (`docs/design/mockup.html`), layout defects fixed under independent QC.
- **Week 4 — data-grounded model.** First Pick / Role Pool sections were
  implemented from the GRID per-game `draftActions` feed (142/142 Cloud9
  Kia games valid) instead of being cut or faked; the placeholder win-rate
  model was replaced with a measured one (Blue baseline 52.85%,
  919/1,739 games; out-of-sample backtest 66.2%, 47/71, Brier 0.241,
  time split 15 Feb 2026, vs 59.2% for an always-Cloud9 baseline); and the
  "How to Win" insight generator grew to 7 computed insight kinds. See
  [`METHODOLOGY.md`](METHODOLOGY.md).
- **Week 5 — polish, demo, write-up.** Bundle code-split (initial JS
  548 kB → 361 kB, Vite size warning gone, no warning-limit cheating),
  public demo on GitHub Pages, and these write-ups.

## Guardrails the AI worked under

- **Aggregate data only.** The repo contains derived statistics, never raw
  GRID data. Extraction happened outside the repo; only the resulting
  JSON aggregates in `src/data/` are committed.
- **No invented numbers.** Where the data could not support a feature
  (for example, pick order is absent from the meta CSVs), the team either
  found a real source (the `draftActions` feed) or labelled the gap in the
  UI — it never fabricated statistics. The one heuristic in the model (the
  ban-denial term) is labelled as a heuristic everywhere it appears.
- **Honest limitations.** Weak spots are documented, not hidden — see the
  limitations section of [`METHODOLOGY.md`](METHODOLOGY.md), including
  the model's weak Game 3 accuracy (55.6%).
- **No secrets in the repo.** Licence codes, tokens, and credentials were
  never committed or pasted into files or chat.
