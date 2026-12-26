# Tests

```bash
npm test        # node --test tests/
```

`export.test.js` is a structural suite written for this export. It checks the things that break a
hand-copied project:

| Test | What it protects |
| --- | --- |
| entity schemas valid | every `database/entities/*.jsonc` parses and declares all four access rules |
| relational schema complete | 12 tables, each with a primary key, no `drop table` |
| migration order | `001_` first, no empty migrations |
| package scripts | `dev`, `build`, `preview`, `test`, `verify-export`, `setup`, `check-env` exist |
| environment template | names only, no values, no `.env` in the archive |
| documentation | the core guides exist and are not stubs |
| NFC contract | UIDs are normalised before matching, in both `domain.js` and `gateEngine.js` |
| internal imports | every `@/…` and relative import resolves to a real file |

## What is not covered

The original application had **no automated test suite**, and this export does not invent one:
there are no unit tests for `gateEngine`, `domain.js` or the React components. Adding them is the
single highest-value engineering task for this codebase.

The first tests worth writing:

1. `evaluatePermission()` — approved/revoked/expired windows, grace minutes, timezone edges.
2. `gateEngine` scan pipeline — exit without permission, entry without an open movement, lost card.
3. Bulk CSV import — column mapping, duplicate student numbers, bad dates.

## Running the build check

`npm test` is fast and offline. The build check is separate:

```bash
npm ci
npm run build
npm run verify-export
```
