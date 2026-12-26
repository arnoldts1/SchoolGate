# Storage

The application stores **no files of its own**. Student photographs are stored as URLs
(`students.photo_url`, `permissions.photo_url`, `movement_records.photo_url`), and the platform
serves those URLs directly.

There are therefore no storage buckets to define, and `database/schema.sql` creates none.

## What this means for a migration

| Case | What to do |
| --- | --- |
| Photos are external URLs | Nothing. Keep the URL columns as `text`. |
| You want photos inside your own storage | Create a bucket (for example `student-photos`), upload the files, and replace `photo_url` with the object's public or signed URL. |
| Photos are private | Use signed URLs with a short expiry, exactly as the export centre does for its archive: store the object key, sign on read. |

## Bucket policy guidance (Supabase / S3 equivalent)

- `student-photos` — read for staff roles, write for administrator and leader only.
- Never make a bucket public that contains photographs of minors.
- Keep object keys non-guessable (`<student-uuid>/<random>.jpg`); the URL is not the permission
  check.

## The one file this app does produce

The Full Project Export centre writes the generated archive to private platform storage and hands
the administrator a signed URL that expires. That archive is never public, is not indexed, and is
readable only through an administrator-only record. The same pattern applies if you add uploads
after migrating.
