# Scripts

| Script | Purpose |
| --- | --- |
| `verify-snapshot.mjs` | Recomputes every SHA-256 in `MANIFEST.json` and checks the folder structure |
| `check-environment.mjs` | Reports which environment variables the frontend still needs |
| `legacy/` | The scripts written for the previous export layout, preserved unchanged |

Run from the archive root:

```bash
node scripts/verify-snapshot.mjs
node scripts/check-environment.mjs
```
