# Public assets

This project has no `public/` folder. The app ships no logos, icons or static images of its own:

- The favicon and web manifest referenced by `index.html` are served by the platform
  (`https://base44.com/logo_v2.svg`, `/manifest.json`).
- Student photographs are external URLs stored on the student record, not files in this repository.
- All icons are vector components from `lucide-react`.

If you add files here, Vite copies them verbatim into `dist/` and serves them at the site root
(`public/logo.png` → `/logo.png`).
