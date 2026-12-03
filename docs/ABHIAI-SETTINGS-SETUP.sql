-- Only for a fresh, dedicated AbhiAI Supabase project. Never run on attendance projects.
-- This schema intentionally does not contain users, chat histories or messages.
begin;
create table if not exists public.provider_settings (
 provider text primary key check (provider in ('openrouter','gemini','nvidia','groq','cerebras','openai')),
 model text not null check (length(model) between 1 and 200),
 encrypted_key text not null check (length(encrypted_key) between 60 and 17000),
 enabled boolean not null default false,
 updated_at timestamptz not null default now()
);
alter table public.provider_settings enable row level security;
revoke all on public.provider_settings from public, anon, authenticated;
grant select,insert,update,delete on public.provider_settings to service_role;
create table if not exists public.guest_daily_usage (
 day date primary key,
 used integer not null check (used between 0 and 100)
);
alter table public.guest_daily_usage enable row level security;
revoke all on public.guest_daily_usage from public, anon, authenticated;
grant select,insert,update on public.guest_daily_usage to service_role;
create or replace function public.reserve_guest_request()
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
 insert into public.guest_daily_usage as q (day,used)
 values ((now() at time zone 'UTC')::date,1)
 on conflict (day) do update set used=q.used+1 where q.used<100;
 return found;
end;
$$;
revoke all on function public.reserve_guest_request() from public, anon, authenticated;
grant execute on function public.reserve_guest_request() to service_role;
commit;
