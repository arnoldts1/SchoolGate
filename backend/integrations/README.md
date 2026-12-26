# Integrations used by the source

| Integration | Called from | Purpose | Replacement |
| --- | --- | --- | --- |
| `Core.CreateFileSignedUrl` | `docs/API_DOCUMENTATION.md`<br>`src/lib/exportArchive.js`<br>`src/lib/snapshot/runSnapshot.js` | signed URL for the private export bundle | Supabase Storage signed URL |
| `Core.SendEmail` | `docs/API_DOCUMENTATION.md`<br>`src/lib/alerts.js` | security and permission email | Edge Function + email provider |
| `Core.UploadPrivateFile` | `docs/API_DOCUMENTATION.md` | signed URL for the private export bundle | Supabase Storage signed URL |

No other third-party API is called directly from the application code.
