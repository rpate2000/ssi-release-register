"""Fictional settlement instruction release register, standard library only."""
import argparse, csv, json, random, sqlite3
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent
FIELDS = ("ticket", "venue", "tier", "opened", "effective", "prior_until", "maker", "checker", "approved", "authority", "verified")
VENUES = ("Cedar", "Ember", "Marsh", "Tern")
TIERS = ("Institutional", "Omnibus", "Segregated")


def decision(row, as_of=180, mode="standard"):
    """Choose one priority outcome; date intervals are inclusive."""
    if row["opened"] > as_of:
        return "Not filed yet"
    if row["effective"] < row["opened"]:
        return "Backdated"
    if row["prior_until"] >= row["effective"]:
        return "Overlap"
    if row["authority"] == 0:
        return "No authority"
    if row["maker"] == row["checker"]:
        return "Same approver"
    if not row["approved"] or row["approved"] > as_of:
        return "Awaiting approval"
    if row["approved"] < row["opened"]:
        return "Approval predates filing"
    if row["approved"] > row["effective"]:
        return "Approval after effective day"
    if not row["verified"] and (mode == "strict" or row["tier"] == "Omnibus"):
        return "Evidence required"
    if row["effective"] > as_of:
        return "Scheduled"
    return "Release eligible"


def generate(n, seed):
    rng = random.Random(seed)
    for i in range(n):
        venue, tier = rng.choice(VENUES), rng.choice(TIERS)
        opened = rng.randint(1, 180)
        effective = opened + rng.randint(1, 17)
        prior_until = effective - 1
        maker = rng.randint(1, 36)
        checker = 36 + rng.randint(1, 24)
        approved, authority, verified = opened + rng.randint(0, 1), 1, 1
        draw = rng.randrange(100)
        if draw < 4:
            effective = opened - 1
        elif draw < 11:
            prior_until = effective
        elif draw < 15:
            authority = 0
        elif draw < 19:
            checker = maker
        elif draw < 27:
            approved = 0
        elif draw < 29:
            approved = opened - 1
        elif draw < 33:
            approved = effective + 1
        elif draw < 53:
            verified = 0
        yield dict(zip(FIELDS, (f"CHANGE-{i+1:06}", venue, tier, opened, effective, prior_until, maker, checker, approved, authority, verified)))


def sql_audit(rows, as_of, mode):
    with sqlite3.connect(":memory:") as db:
        ddl = ", ".join(f"{k} {'TEXT' if k in FIELDS[:3] else 'INTEGER'} NOT NULL" for k in FIELDS)
        db.execute(f"CREATE TABLE requests({ddl})")
        db.executemany(f"INSERT INTO requests VALUES ({','.join('?' for _ in FIELDS)})", (tuple(r[k] for k in FIELDS) for r in rows))
        q = (ROOT/"sql/review.sql").read_text()
        return dict(db.execute(q, {"as_of": as_of, "mode": mode}).fetchall())


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--rows", type=int, default=180000)
    parser.add_argument("--seed", type=int, default=20261214)
    parser.add_argument("--out", type=Path)
    parser.add_argument("--demo", type=Path, help="Write a browser-readable JavaScript fixture")
    args = parser.parse_args()
    if args.rows < 1:
        parser.error("--rows must be positive")
    rows = list(generate(args.rows, args.seed))
    if args.out:
        with args.out.open("w", newline="", encoding="utf-8") as fp:
            writer = csv.DictWriter(fp, fieldnames=FIELDS)
            writer.writeheader()
            writer.writerows(rows)
    if args.demo:
        pack = {"fields": FIELDS, "records": [[r[k] for k in FIELDS] for r in rows], "seed": args.seed}
        args.demo.write_text("window.REGISTER_FIXTURE = "+json.dumps(pack, separators=(",", ":"))+";\n")
    for day in (60, 120, 180):
        for mode in ("standard", "strict"):
            wanted = Counter(decision(r, day, mode) for r in rows)
            result = sql_audit(rows, day, mode)
            assert wanted == result, (day, mode, wanted, result)
            print(json.dumps({"day": day, "policy": mode, "records": len(rows), "counts": dict(sorted(wanted.items()))}))


if __name__ == "__main__":
    main()
