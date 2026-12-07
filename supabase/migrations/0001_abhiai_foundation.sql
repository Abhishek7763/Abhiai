-- AbhiAI foundation schema.
-- Apply only to the intended Supabase project after it is active.
-- Every exposed table is protected with RLS.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.providers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  kind text not null check (kind in ('gateway','api-key','custom')),
  base_url text,
  enabled boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.models (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.providers(id) on delete cascade,
  model_key text not null,
  label text not null,
  capabilities text[] not null default '{}',
  enabled boolean not null default true,
  priority integer not null default 100,
  created_at timestamptz not null default now(),
  unique(provider_id, model_key)
);

create table if not exists public.model_groups (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  label text not null,
  description text,
  enabled boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.model_group_members (
  group_id uuid not null references public.model_groups(id) on delete cascade,
  model_id uuid not null references public.models(id) on delete cascade,
  priority integer not null default 100,
  primary key (group_id, model_id)
);

create table if not exists public.routing_rules (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  enabled boolean not null default true,
  required_capabilities text[] not null default '{}',
  preferred_group_id uuid references public.model_groups(id) on delete set null,
  max_input_tokens integer,
  max_output_tokens integer,
  priority integer not null default 100,
  created_at timestamptz not null default now()
);

create table if not exists public.usage_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  model_id uuid references public.models(id) on delete set null,
  provider_id uuid references public.providers(id) on delete set null,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  latency_ms integer,
  status text not null default 'success',
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.providers enable row level security;
alter table public.models enable row level security;
alter table public.model_groups enable row level security;
alter table public.model_group_members enable row level security;
alter table public.routing_rules enable row level security;
alter table public.usage_logs enable row level security;

create policy "profiles_self_select" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);

create policy "profiles_self_update" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy "usage_self_select" on public.usage_logs
  for select to authenticated using ((select auth.uid()) = user_id);

-- Provider/model administration is intentionally not exposed to ordinary users yet.
-- Admin policies will be added after the admin authorization model is finalized.
