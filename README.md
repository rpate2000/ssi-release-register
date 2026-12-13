# Settlement Instruction Release Register

[Download the full source and test suite](ssi-release-register-source.zip). The archive preserves the folder layout used by the commands below; extract it before running them. The browser demo runs directly from this repository.


A reference-data release decision, not a settlement queue: **may a proposed settlement instruction enter use on a chosen review day, or is it blocked by effective dates, authority, independent approval, or verification evidence?**

[Open the interactive register](https://rpate2000.github.io/ssi-release-register/)

## Decision readout

Across **180,000 fictional proposed changes**, as of day 180:

| Review policy | Release eligible | Scheduled | Held |
|---|---:|---:|---:|
| Standard (verification required for omnibus) | 103,174 | 4,991 | 71,835 |
| Strict (verification required for all classes) | 80,462 | 3,910 | 95,628 |

The strict setting moves **23,793** requests to evidence hold: **22,712** from eligible and **1,081** from scheduled. Use that shift to size the evidence follow-up before choosing the stricter fictional policy. Do not interpret it as an industry recommendation.

The browser runs a reproducible **1,440-row sample**, not the larger batch. Its day-180 values are 863 eligible under standard policy and 668 under strict policy. Change the review day, filing lookback, venue, account class, evidence policy, or outcome. The adaptive **What changed?** box compares with the previous valid view, distinguishes scope and policy changes, and makes clear that the outcome filter changes displayed rows only. Select any row to inspect its evidence; the CSV exports all rows matching the displayed filter, not only the current page.

## What this demonstrates

| Skill | Working evidence |
|---|---|
| Settlement reference-data controls | [Ordered gate](register.py), including inclusive date boundaries, authority and maker/checker separation |
| SQL and independent reconciliation | [SQLite CASE audit](review.sql), with Python/SQL parity checks across historical dates and policies |
| Date-aware UAT | [Boundary and policy tests](test_register.py), including an approval not visible on the review day |
| Interactive evidence design and export | [Review application](app.js) and [combined-filter/export tests](demo.test.cjs) |

## Reproduce

```sh
python register.py --rows 180000 --out generated-changes.csv
python register.py --rows 1440 --demo docs/register-data.js
python -m unittest discover -s tests -v
node --test tests/demo.test.cjs
python -m http.server 8000 --directory docs
```

Generation uses local pseudorandom draws with seed **20261214**. Each row represents one fictional change proposal. The numeric date is an ordinal in a synthetic calendar; day 0 in the approval field means no recorded approval. Authority, maker/checker assignments, and verification evidence are fixed filing-time metadata. Approval visibility changes by review day; later approvals are not shown in the inspector or exported as having occurred. The stored prior interval is a per-proposal input, not a search over a full history of all prior versions.

Records and venue names are fictional and contain no client, routing, banking, or account data. The app does not create or release instructions or connect to any operational system. It does not model revocation, post-filing authority changes, market calendars, settlement transport, or production rules. Each result uses the first matching gate; downstream issues may also exist.

**Design fingerprint:** warm paper `#f7eee8`, muted mauve `#684956`, dark ink `#2d2333`. Serif registry masthead, evidence folio, ruled change ledger. The focal interaction is reviewing one dated change; outcome labels carry meaning without color.
