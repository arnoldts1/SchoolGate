# Development

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Vite dev server with hot reload |
| `npm run build` | production build into `dist/` |
| `npm run preview` | serve `dist/` locally |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript check of the JSX sources via `jsconfig.json` |
| `npm test` | structural tests (`node --test`) |
| `npm run verify-export` | validates this archive's contents |

## Where things live

```
src/
├── api/base44Client.js      the single SDK client instance
├── components/              UI, grouped by feature (students/, cards/, permissions/, gate/, ...)
│   └── ui/                  shadcn/ui primitives (generated, rarely edited)
├── hooks/                   useSettings, useIdleLogout, use-mobile
├── lib/                     domain logic, queries, audit, navigation, formatting
│   ├── domain.js            permission evaluation, UID normalisation, codes
│   ├── gateEngine.js        the scan → decision → record pipeline
│   ├── queries.js           data access helpers
│   └── navigation.js        roles, labels, nav items
├── pages/                   one file per route
├── App.jsx                  router + auth gate
└── index.css                design tokens (HSL custom properties)
```

## Conventions used throughout

- **Pages are thin.** A page loads data, lays out components, and delegates decisions to `src/lib`.
- **Domain rules live in `src/lib/domain.js`.** If you change how a permission is judged, change it
  there and both Gate Mode and Verify Permission follow.
- **Styling uses design tokens** (`bg-card`, `text-muted-foreground`, `font-heading`). Raw hex
  values are not used in components; tokens are defined in `src/index.css` and mapped in
  `tailwind.config.js`.
- **Icons** come from `lucide-react` only.
- **Data access** goes through `base44.entities.<Name>`; `src/lib/db.js` wraps the entity map so
  pages import `db.Student` instead of the client.
- **Sensitive writes** append to the audit log with `writeAudit(user, {...})` from
  `src/lib/audit.js`.

## Adding a page

1. Create `src/pages/YourPage.jsx` (default export, same name as the file).
2. Register a route in `src/App.jsx` inside the authenticated layout, wrapped in
   `<RequireRole allow={[...]}>`.
3. Add a nav entry in `src/lib/navigation.js` (`NAV_ITEMS`, with the roles that may see it).

## Adding a field

1. Add the property to `database/entities/<Entity>.jsonc`.
2. Surface it in the relevant form component and, if it is a list column, in the page's table.
3. If the field is personal data, check the entity's `rls` block before exposing it.

## Working offline

The app needs the platform API; there is no local mock server. If you must work without it, the
cleanest route is a `.env` pointing at a separate Base44 project used as a sandbox.
