# AbhiAI Admin Control Plane

The admin control plane is server-only and is available at `/admin`.

## Authorization

Admin access is granted by either:

1. Supabase Auth `app_metadata.role` set to `admin` or `owner`.
2. A row in `public.admin_users` for the authenticated user's UUID with role `admin` or `owner`.

The application checks the verified Supabase user/session server-side. It does not trust browser headers for admin identity.

## Provider secrets

The database stores only a secret reference such as:

`ABHIAI_PROVIDER_GEMINI_PRIMARY_KEY`

The actual secret must exist only in the server environment. Never put raw provider keys in:

- GitHub
- database rows
- browser JavaScript
- localStorage
- chat messages
- audit metadata

## Admin resources

The control plane currently manages:

- providers
- provider key references
- models
- capabilities
- model groups
- group membership
- routing rules
- model health
- audit logs

The next infrastructure layer will add automatic provider health probes, model benchmarking, usage/cost intelligence, and smarter routing.

## First admin bootstrap

After the first user account exists, insert that user's UUID into `public.admin_users` from the Supabase SQL editor:

```sql
insert into public.admin_users(user_id, role)
values ('YOUR_AUTH_USER_UUID', 'owner')
on conflict (user_id) do update set role = excluded.role;
```

Use the UUID from Supabase Authentication > Users. Do not use an email address in this table.

## Important

No Vercel deployment is required for this branch. The control plane is designed to run server-side when the application is eventually hosted.
