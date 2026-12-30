# AGENTS.md — Fearless Draft Lab

Built by AKAS — Aksara Labs (https://aksaralabs.xyz). MIT licensed.

## What this is
A League of Legends Fearless Draft simulator with opponent pick/ban tendencies and live win-rate impact for coaches' pre-match preparation.

## Working here
- Read README.md first; it is the source of truth for how to run this.
- Run/verify: `npm install`, then `npm run dev` (http://localhost:5173). `npm run lint` and `npm run build` verify a change.
- Keep changes small and honest: no invented features, demos, or metrics.
- Never commit secrets: no API keys, tokens, passwords, or private keys.
  Configuration belongs in environment variables or a local, git-ignored
  `.env` (see `.env.example` where present).
- Update CHANGELOG.md (Unreleased) and FAQ.md when behaviour or setup changes.
- CI must be green before merging.
