# Storage setup

## On the platform

- No buckets are defined by this project.
- Student photographs are referenced by URL (`students.photo_url`), so any HTTPS image host works.
- The only files the app itself creates are export archives, written to **private** storage and
  handed to the administrator as a short-lived signed URL.

## Requirements if you host your own images

| Requirement | Detail |
| --- | --- |
| HTTPS | The app is served over HTTPS; mixed content is blocked by browsers. |
| CORS | Not needed for `<img>` tags, needed if you fetch the file in JavaScript. |
| Access | Student photographs are personal data: prefer signed URLs over public buckets. |
| Size | 400×400 to 800×800 JPEG/WebP is plenty; the UI crops to a square avatar. |

## Replacing the platform for exports

The export centre stores its generated bundle privately and signs a URL on demand. On your own
infrastructure the equivalent is:

1. Write the artefact to a private bucket with a non-guessable key.
2. Keep the key on a record only administrators can read.
3. Sign a URL with a short expiry (the app uses 10 minutes) when the administrator clicks download.
4. Delete the artefact on a schedule; a stale export of the whole source and data should not live
   forever.

## What is never stored

- Card UIDs are stored (they are the identity), but no card secret keys.
- No passwords or tokens: authentication is handled by the platform.
- No uploaded files of any kind from students or guardians.
