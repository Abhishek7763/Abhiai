create or replace function public.is_admin()
returns boolean
language sql
stable
security invoker
set search_path = public
as $$
  select
    coalesce((auth.jwt() -> 'app_metadata' ->> 'role') in ('admin','owner'), false)
    or exists (
      select 1
      from public.admin_users
      where user_id = (select auth.uid())
        and role in ('admin','owner')
    )
$$;
