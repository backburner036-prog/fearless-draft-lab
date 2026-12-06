# Guidelines & Project Rules

- **Project**: React + Vite LoL Fearless Draft simulator.
- **Commands**:
  - `npm run build`: Production build.
  - `npm run lint`: Run oxlint.
- **Data & Security Rule**: NEVER commit raw GRID data files (`*.zst`, `*.jsonl`, `*.parquet`, `*.sqlite`, `*.duckdb`) or the data folder.
- **Fearless Draft Rule**: Champions used in earlier games of a series are locked in later games.
- **Code Changes**: Fixes must stay minimal with build + lint passing.
