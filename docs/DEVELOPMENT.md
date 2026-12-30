# Development — fearless-draft-lab

Fearless Draft Lab — LoL draft simulator with Fearless Draft rules, opponent tendencies & live win-rate impact. Cloud9 x JetBrains Sky's The Limit Hackathon 2026 (Category 2).

## Repository layout

Top-level entries in this repository:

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

## Stack

- Node.js (`package.json` present)
- Python sources present
- Static HTML entry point present

## Checks

CI runs the following commands (taken from the workflow files in this repo):

No workflow run commands were found; follow the README and run the project checks manually before opening a pull request.

Run the same checks locally before pushing. A pull request should only be merged when CI is green.

## Documentation

- [README](../README.md)
- [FAQ](../FAQ.md)
- [Agent guide](../AGENTS.md)
- [Changelog](../CHANGELOG.md)

Architecture notes have not been split into a separate document yet; the layout above is the current source of truth.

## Safety

- Never commit secrets, tokens, private keys, or `.env` files.
- Keep changes small and describe how they were verified in the pull request.
