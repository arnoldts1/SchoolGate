# Tests

```bash
node --test tests/snapshot.test.mjs
```

`snapshot.test.mjs` checks this archive without a database or a network:

- `MANIFEST.json` lists every file that exists, with a matching size and SHA-256.
- Every page and component from the manifest is present on disk.
- The generated schema defines one table per entity plus `user_profile`, each with a primary key.
- Row-level security is enabled on every table and at least one policy exists per table.
- The audit log is append-only and the profile role guard exists.
- `.env.example` contains names only, and no secret patterns appear anywhere in the archive.

`legacy/` holds the tests written for the previous export layout.
