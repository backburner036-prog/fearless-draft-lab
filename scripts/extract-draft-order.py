#!/usr/bin/env python3
"""Extract draft-order aggregates for Fearless Draft Lab (Week 4, item 1).

Question: do the GRID data carry pick/ban ORDER (first pick, ban rate)?
Answer found 7 Dec 2026: the meta CSVs do NOT — rosters.csv has no pick
order and no bans at all. The order lives ONLY in the per-series GRID event
feeds (lol/events_{seriesId}_grid.jsonl.zst): each game's `draftActions`
list in the final full state is ordered by sequenceNumber and holds
ban/pick + drafter team + champion name.

This script reads those .zst feeds (kept OUTSIDE the repo, e.g. /tmp — raw
GRID data must NEVER be committed) for every Cloud9 Kia series and writes
AGGREGATE JSON into src/data/draft-order.json:
  - first_picks / first_bans / top_bans per team (C9 Kia + every team it
    faced — the same 53 series files cover both sides of each series),
  - role_pool per team per role, from rosters.csv + the champion->role map
    (no .zst needed for this part, so it covers every team with >=10 games).

A pick = one draftActions entry of type "pick". A first pick = a team's
first "pick" action in a game. Win rate on a first pick = share of those
games the first-picking team won (winner from games.csv).

Usage:
    python3 scripts/extract-draft-order.py [--meta-dir DIR] [--zst-dir DIR]
        [--series-csv FILE] [--out FILE]
Defaults: --meta-dir ../cloud9-grid-data/meta, --zst-dir /tmp/cloud9-zst,
--series-csv /tmp/lol-series.csv, --out src/data/draft-order.json.
"""

import argparse
import csv
import json
import os
import re
import sys
from collections import Counter, defaultdict
from datetime import datetime, timezone

try:
    import zstandard
except ImportError:
    print("ERROR: zstandard module missing. Install it first, e.g.:")
    print("  python3 -m pip install --target=/tmp/zstd-lib zstandard")
    print("  PYTHONPATH=/tmp/zstd-lib python3 scripts/extract-draft-order.py")
    sys.exit(1)

CLOUD9_KIA_ID = "47351"
MIN_GAMES_ROLE_POOL = 10


def read_csv(path):
    with open(path, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def rate(n, d):
    return round(n / d, 4) if d else 0.0


def load_role_map(repo_root):
    """Parse CHAMPION_ROLES out of src/data/champion-roles.js (single source)."""
    text = open(os.path.join(repo_root, "src", "data", "champion-roles.js"),
                encoding="utf-8").read()
    return dict(re.findall(r'"([^"]+)":\s*"(Top|Jungle|Mid|ADC|Support)"', text))


def champ_rows(counter, wins, total_games):
    rows = []
    for champ, p in counter.items():
        w = wins.get(champ, 0)
        rows.append({
            "champion": champ,
            "picks": p,
            "wins": w,
            "pick_rate": rate(p, total_games),
            "win_rate": rate(w, p),
            "low_sample": p < 10,
        })
    rows.sort(key=lambda r: (-r["picks"], -r["win_rate"], r["champion"]))
    return rows


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--meta-dir", default=None)
    ap.add_argument("--zst-dir", default="/tmp/cloud9-zst")
    ap.add_argument("--series-csv", default="/tmp/lol-series.csv")
    ap.add_argument("--out", default=None)
    args = ap.parse_args()

    repo_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    meta_dir = args.meta_dir or os.environ.get("STL_DATA_DIR") and os.path.join(
        os.environ["STL_DATA_DIR"], "meta") or os.path.join(
        repo_root, "..", "cloud9-grid-data", "meta")
    out_path = args.out or os.path.join(repo_root, "src", "data", "draft-order.json")

    games = [g for g in read_csv(os.path.join(meta_dir, "games.csv"))
             if g["title"] == "lol"]
    rosters = [r for r in read_csv(os.path.join(meta_dir, "rosters.csv"))
               if r["title"] == "lol"]
    teams = {r["team_id"]: r["name"] for r in read_csv(os.path.join(meta_dir, "teams.csv"))}

    game_by_id = {g["game_id"]: g for g in games if g["finished"] == "True"}
    # C9 Kia series ids, from the starter repo's lol/series.csv
    series_rows = read_csv(args.series_csv)
    c9_series = [r for r in series_rows if "Cloud9 Kia" in r["teams"]]
    print(f"C9 Kia series in series.csv: {len(c9_series)}")

    role_map = load_role_map(repo_root)
    print(f"role map: {len(role_map)} champions")

    # ---- draft order from .zst feeds (last full state per series) ----
    first_pick = defaultdict(Counter)   # team_id -> champion -> count
    first_pick_wins = defaultdict(Counter)
    first_ban = defaultdict(Counter)
    top_ban = defaultdict(Counter)
    team_games = Counter()              # team_id -> games with draft data
    games_parsed = 0
    games_expected = 0
    bad_series = []
    for row in c9_series:
        sid = row["series_id"]
        path = os.path.join(args.zst_dir, f"events_{sid}_grid.jsonl.zst")
        if not os.path.exists(path):
            bad_series.append((sid, "missing file"))
            continue
        last_state = None
        try:
            with zstandard.open(path, "rt", encoding="utf-8") as f:
                for line in f:
                    env = json.loads(line)
                    for ev in env.get("events", []):
                        if ev.get("includesFullState") and "seriesState" in ev:
                            last_state = ev["seriesState"]
        except Exception as e:  # noqa: BLE001 - report and continue
            bad_series.append((sid, f"read error: {e}"))
            continue
        if not last_state:
            bad_series.append((sid, "no full state"))
            continue
        for g in last_state.get("games", []):
            gid = g.get("id")
            meta_game = game_by_id.get(gid)
            if not meta_game:
                continue  # rolled-back/abandoned game, not in meta
            games_expected += 1
            actions = sorted(g.get("draftActions") or [],
                             key=lambda a: a.get("sequenceNumber", 0))
            picks = [a for a in actions if a.get("type") == "pick"]
            bans = [a for a in actions if a.get("type") == "ban"]
            if len(picks) != 10 or len(bans) != 10:
                bad_series.append((sid, f"game {gid}: {len(picks)} picks/{len(bans)} bans"))
                continue
            games_parsed += 1
            winner = meta_game["winner_team_id"]
            seen_pick, seen_ban = set(), set()
            for a in actions:
                tid = a["drafter"]["id"]
                champ = a["draftable"]["name"]
                team_games[tid] += 0  # counted below per game, not per action
                if a["type"] == "pick" and tid not in seen_pick:
                    seen_pick.add(tid)
                    first_pick[tid][champ] += 1
                    if tid == winner:
                        first_pick_wins[tid][champ] += 1
                if a["type"] == "ban":
                    top_ban[tid][champ] += 1
                    if tid not in seen_ban:
                        seen_ban.add(tid)
                        first_ban[tid][champ] += 1
            for tid in seen_pick:
                team_games[tid] += 1

    print(f"games with draft order parsed: {games_parsed}/{games_expected} "
          f"(meta C9 games: 142)")
    if bad_series:
        print(f"problems ({len(bad_series)}): {bad_series[:10]}")

    # ---- role pools from rosters.csv (all teams, no .zst needed) ----
    # A player's role is the MODE of the mapped roles of the champions they
    # play, so a flex pick (e.g. Senna support) still counts toward the role
    # its player fills. Grouping by champion role instead misfiles flexes.
    player_role_votes = defaultdict(Counter)
    for r in rosters:
        if r["participation_status"] != "active":
            continue
        player_role_votes[r["player_id"]][role_map.get(r["character_name"], "Mid")] += 1
    role_order = ("Top", "Jungle", "Mid", "ADC", "Support")
    player_role = {pid: sorted(votes.items(), key=lambda kv: (-kv[1], role_order.index(kv[0])))[0][0]
                   for pid, votes in player_role_votes.items()}
    pool_picks = defaultdict(lambda: defaultdict(Counter))  # team -> role -> champ -> n
    pool_wins = defaultdict(lambda: defaultdict(Counter))
    role_games = defaultdict(Counter)  # team -> games (roster rows / 5)
    for r in rosters:
        if r["participation_status"] != "active":
            continue
        tid, champ = r["team_id"], r["character_name"]
        role = player_role[r["player_id"]]
        pool_picks[tid][role][champ] += 1
        if r["team_id"] == game_by_id.get(r["game_id"], {}).get("winner_team_id"):
            pool_wins[tid][role][champ] += 1
    for r in rosters:
        if r["participation_status"] == "active":
            role_games[r["team_id"]][r["game_id"]] += 1
    team_game_count = {tid: len(games_set)
                       for tid, games_set in role_games.items()}

    # ---- assemble output ----
    out_teams = {}
    for tid, name in teams.items():
        games_n = team_game_count.get(tid, 0)
        if games_n < MIN_GAMES_ROLE_POOL and tid not in team_games:
            continue
        entry = {"team": name, "games": games_n}
        if tid in team_games:
            n = team_games[tid]
            entry["draft_games"] = n
            entry["first_picks"] = champ_rows(first_pick[tid],
                                              first_pick_wins[tid], n)
            entry["first_bans"] = champ_rows(first_ban[tid], Counter(), n)
            entry["top_bans"] = champ_rows(top_ban[tid], Counter(), n)
        role_pool = {}
        for role in ("Top", "Jungle", "Mid", "ADC", "Support"):
            rows = champ_rows(pool_picks[tid][role], pool_wins[tid][role], games_n)
            role_pool[role] = rows[:5]
        entry["role_pool"] = role_pool
        out_teams[name] = entry

    out = {
        "generated_at_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "source": ("Aggregate statistics derived from the Cloud9 x JetBrains "
                   "Sky's The Limit 2026 GRID starter data. First picks/bans: "
                   "per-game draftActions (ordered by sequenceNumber) in the "
                   "final full state of each Cloud9 Kia series feed "
                   "(lol/events_{seriesId}_grid.jsonl.zst, 53 series). Role "
                   "pools: meta rosters.csv; a player's role is the mode of "
                   "the mapped roles of the champions they play, so flex "
                   "picks count toward the role their player fills. Raw GRID "
                   "data is NOT in this repository."),
        "series_files": len(c9_series),
        "games_with_draft_order": games_parsed,
        "games_expected_in_meta": games_expected,
        "teams": out_teams,
    }
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(out, f, indent=1, ensure_ascii=False)
    print(f"wrote {out_path} ({os.path.getsize(out_path)} bytes, "
          f"{len(out_teams)} teams)")
    for name in ("Cloud9 Kia",):
        t = out_teams.get(name, {})
        print(f"{name}: draft_games={t.get('draft_games')} "
              f"first_picks top3={[(r['champion'], r['picks']) for r in t.get('first_picks', [])[:3]]}")


if __name__ == "__main__":
    main()
