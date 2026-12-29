--
-- Storage
-- This file declares the storage bucket and its policies.
--

-- `supabase db diff` ignores the rows of storage.buckets: a change here needs
-- a hand-written migration (see 20261223110000_harden_attachments_bucket.sql).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
    'attachments',
    'attachments',
    true,
    52428800,
    array[
        'image/png',
        'image/jpeg',
        'image/gif',
        'image/webp',
        'application/pdf',
        'text/plain',
        'text/csv',
        'application/octet-stream'
    ]
)
on conflict (id) do update set
    public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy "Attachments 1mt4rzk_0" on storage.objects for select to authenticated using (bucket_id = 'attachments');
create policy "Attachments 1mt4rzk_1" on storage.objects for insert to authenticated with check (bucket_id = 'attachments' and (select public.is_active_sale()));
create policy "Attachments 1mt4rzk_3" on storage.objects for delete to authenticated using (bucket_id = 'attachments' and (select public.is_active_sale()));

-- The knowledge base files are private: users open them with signed URLs.
-- No size limit of its own, so the storage's global limit applies.
-- Keep the types in sync with KNOWLEDGE_BASE_MIME_TYPES in
-- src/components/atomic-crm/knowledgeBase/fileTypes.ts.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
    'knowledge-base',
    'knowledge-base',
    false,
    null,
    array[
        'image/png',
        'image/jpeg',
        'image/gif',
        'image/webp',
        'video/mp4',
        'video/webm',
        'video/quicktime',
        'audio/mpeg',
        'audio/mp4',
        'audio/wav',
        'application/pdf',
        'text/plain',
        'text/csv',
        'application/octet-stream'
    ]
)
on conflict (id) do update set
    public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy "Knowledge base read" on storage.objects for select to authenticated using (bucket_id = 'knowledge-base');
create policy "Knowledge base insert" on storage.objects for insert to authenticated with check (bucket_id = 'knowledge-base' and (select public.is_active_sale()));
create policy "Knowledge base delete" on storage.objects for delete to authenticated using (bucket_id = 'knowledge-base' and (select public.is_active_sale()));
