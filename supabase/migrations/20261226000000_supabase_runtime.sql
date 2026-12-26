-- Supabase runtime support added for the independent SchoolGate application.
-- Keeps project snapshot files private and does not contain any student data.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'project-snapshots',
  'project-snapshots',
  false,
  52428800,
  array['application/json', 'application/zip', 'application/octet-stream']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "project snapshots administrator read" on storage.objects;
create policy "project snapshots administrator read"
on storage.objects for select
to authenticated
using (
  bucket_id = 'project-snapshots'
  and exists (
    select 1
    from public.user_profile
    where id = auth.uid()
      and staff_role = 'administrator'
  )
);
