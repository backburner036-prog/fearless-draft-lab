#!/usr/bin/env python3
"""Extract role-matched champion-vs-champion aggregates (Week 4, item 3).

For every finished LoL game in the GRID meta CSVs, the two teams field one
champion per role (Top/Jungle/Mid/ADC/Support, via the champion->role map).
Each role slot is one head-to-head matchup: champion A (blue) vs champion B
(red). This script counts, per ordered pair (A, B), how many games A won.

Only pairs with >= 8 games are kept (thinner pairs are noise). Output is
AGGREGATE JSON only — safe to commit; raw GRID data stays out of the repo.

Usage:
    python3 scripts/extract-matchups.py [--meta-dir DIR] [--out FILE]
"""

import argparse
import csv
import json
import os
import re
from collections import Counter, defaultdict
from datetime import datetime, timezone

MIN_GAMES = 8


def read_csv(path):
    with open(path, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def load_role_map(repo_root):
    text = open(os.path.join(repo_root, "src", "data", "champion-roles.js"),
                encoding="utf-8").read()
    return dict(re.findall(r'"([^"]+)":\s*"(Top|Jungle|Mid|ADC|Support)"', text))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--meta-dir", default=None)
    ap.add_argument("--out", default=None)
    args = ap.parse_args()

    repo_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    meta_dir = args.meta_dir or os.path.join(repo_root, "..", "cloud9-grid-data", "meta")
    out_path = args.out or os.path.join(repo_root, "src", "data", "matchups.json")

    games = [g for g in read_csv(os.path.join(meta_dir, "games.csv"))
             if g["title"] == "lol" and g["finished"] == "True"]
    rosters = read_csv(os.path.join(meta_dir, "rosters.csv"))
    role_map = load_role_map(repo_root)

    game_by_id = {g["game_id"]: g for g in games}
    # A player's role is the MODE of the mapped roles of the champions they
    # play (a flex pick like Senna support still belongs to the support
    # player). Keying slots by champion role instead collides: two champions
    # mapping to one role leave another role empty (1,344 of 1,739 games).
    player_role_votes = defaultdict(Counter)
    for r in rosters:
        if r["participation_status"] != "active":
            continue
        player_role_votes[r["player_id"]][role_map.get(r["character_name"], "Mid")] += 1
    role_order = ("Top", "Jungle", "Mid", "ADC", "Support")
    player_role = {pid: sorted(votes.items(), key=lambda kv: (-kv[1], role_order.index(kv[0])))[0][0]
                   for pid, votes in player_role_votes.items()}
    # game_id -> side -> role -> champion
    slots = defaultdict(dict)
    for r in rosters:
        if r["participation_status"] != "active":
            continue
        g = game_by_id.get(r["game_id"])
        if not g:
            continue
        slots[r["game_id"]][(r["side"], player_role[r["player_id"]])] = \
            r["character_name"]

    wins = Counter()   # (champA, champB) -> games A won (A = blue side champ)
    total = Counter()  # (champA, champB) -> games
    used_games = 0
    # Games that contributed >= 1 pair. A game with a role collision
    # (two players mode-ing the same role) still contributes the pairs
    # of its complete roles, so it counts here even though it is not
    # "complete" (all 5 roles). games_used used to count only complete
    # games (1,726) while pairs came from 1,739 games — misleading
    # (QC 367ea53 Minor-1).
    contributing_games = 0
    for g in games:
        s = slots.get(g["game_id"], {})
        blue_id = g["team1_id"] if g["team1_side"] == "blue" else g["team2_id"]
        blue_won = g["winner_team_id"] == blue_id
        complete = True
        contributed = False
        for role in ("Top", "Jungle", "Mid", "ADC", "Support"):
            a, b = s.get(("blue", role)), s.get(("red", role))
            if not a or not b:
                complete = False
                break
            total[(a, b)] += 1
            contributed = True
            if blue_won:
                wins[(a, b)] += 1
        if complete:
            used_games += 1
        if contributed:
            contributing_games += 1

    pairs = {}
    for (a, b), n in total.items():
        if n < MIN_GAMES:
            continue
        w = wins[(a, b)]
        pairs[f"{a}|{b}"] = {"games": n, "blue_wins": w,
                            "blue_win_rate": round(w / n, 4)}
    out = {
        "generated_at_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "source": ("Aggregate statistics derived from the Cloud9 x JetBrains "
                   "Sky's The Limit 2026 GRID starter meta CSVs (games.csv + "
                   "rosters.csv). One observation per role slot per game: the "
                   "blue-side champion vs the red-side champion in the same "
                   "role. Only pairs with >= 8 games are kept. Raw GRID data "
                   "is NOT in this repository. games_used counts every game "
                   "that contributed >= 1 pair; games_complete_5_roles counts "
                   "only games with all 5 roles complete."),
        "games_used": contributing_games,
        "games_complete_5_roles": used_games,
        "games_partial": contributing_games - used_games,
        "min_games": MIN_GAMES,
        "pairs": pairs,
    }
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(out, f, indent=1, ensure_ascii=False)
    print(f"wrote {out_path} ({os.path.getsize(out_path)} bytes, "
          f"{len(pairs)} pairs from {contributing_games} games "
          f"({used_games} complete, {contributing_games - used_games} partial)")


if __name__ == "__main__":
    main()
