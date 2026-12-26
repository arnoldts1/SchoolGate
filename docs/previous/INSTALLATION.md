# Installation

## 1. Prerequisites

| Requirement | Version | Check |
| --- | --- | --- |
| Node.js | 20 LTS or newer | `node -v` |
| npm | 10 or newer | `npm -v` |

Optional: `nvm` (Linux/macOS) or `nvm-windows` to match `.nvmrc`.

## 2. Install

Linux / macOS:

```bash
cd BOARDING_NFC_SYSTEM
nvm use            # optional, reads .nvmrc (20)
npm ci             # reproducible install from package-lock.json
```

Windows PowerShell:

```powershell
cd BOARDING_NFC_SYSTEM
npm ci
```

`npm ci` deletes `node_modules` and installs exactly the locked versions. If it fails with
`EUSAGE` because the lockfile is out of sync, run `npm install` once and keep the new lockfile.

## 3. Configure the environment

```bash
cp .env.example .env          # Linux/macOS
```
```powershell
Copy-Item .env.example .env   # Windows PowerShell
```

Fill in at least:

```
VITE_BASE44_APP_ID=<your project id>
VITE_BASE44_APP_BASE_URL=<platform api base url>
```

Verify:

```bash
npm run check-env
```

The script reads the variables the source actually references and reports any that are missing. It
never prints values.

## 4. First run

```bash
npm run dev
```

Open the printed URL (default `http://localhost:5173`). Sign in with an account that exists in the
platform project and carries a SchoolGate role (`staff_role`). An account without a role lands on
the "no access" screen by design.

## 5. Verify the installation

```bash
npm test               # structural tests over the archive
npm run verify-export  # required files, manifests, docs
npm run build          # production build must succeed
```

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| Blank page, console shows 401 | Missing/invalid `VITE_BASE44_APP_ID` | Fix `.env`, restart `npm run dev` |
| "No access" after login | Account has no `staff_role` | An administrator assigns a role in Users & roles |
| `npm ci` fails on the lockfile | `package.json` edited | `npm install`, commit the lockfile |
| Build fails on a missing module | Partial extraction of the archive | Re-extract the ZIP completely |
