# Troubleshooting — fearless-draft-lab

Fearless Draft Lab — LoL draft simulator with Fearless Draft rules, opponent tendencies & live win-rate impact. Cloud9 x JetBrains Sky's The Limit Hackathon 2026 (Category 2).

## First checks

- Confirm you are on the default branch (`main`) and have the latest changes.
- Read the README setup section end to end before changing code; most failures are a skipped setup step.
- Never paste secrets, tokens, private keys, or `.env` contents into an issue, log, or chat. Redact them first.

## Stack notes

- Node.js — check `package.json` scripts and the lockfile before reinstalling dependencies.
- Python — use a fresh virtual environment and the Python version named in CI/README.
- Static HTML — serve the folder over HTTP instead of opening files directly, so relative assets and fetch calls behave as in production.

## Reproduce CI locally

CI in this repository runs:

No workflow run commands were found; run the checks documented in the README.

If a check fails locally and in CI with the same output, fix that first. If it only fails in CI, compare versions (runtime, OS, dependency lockfile) between your machine and the workflow file under `.github/workflows/`.

## Repository layout

- `.github`
- `.gitignore`
- `.idea`
- `.junie`
- `AGENTS.md`
- `AI_SHOWCASE.md`
- `CHANGELOG.md`
- `FAQ.md`
- `LICENSE`
- `METHODOLOGY.md`
- `README.md`
- `docs`
- `index.html`
- `package-lock.json`
- `package.json`
- `public`
- `scripts`
- `src`
- `vite.config.js`

## Still stuck?

Open an issue with: what you ran, what you expected, the exact error output (secrets redacted), and your OS/runtime versions. Small, reproducible reports get fixed fastest.

## Documentation

- [README](../README.md)
- [Development](DEVELOPMENT.md)
- [FAQ](../FAQ.md)
- [Agent guide](../AGENTS.md)
- [Changelog](../CHANGELOG.md)
