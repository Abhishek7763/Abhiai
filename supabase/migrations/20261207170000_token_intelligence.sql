alter table public.usage_logs
  add column if not exists estimated_cost_usd numeric(14,8) not null default 0,
  add column if not exists token_mode text not null default 'balanced'
    check (token_mode in ('saver','balanced','quality'));

create index if not exists usage_logs_user_created_idx
  on public.usage_logs(user_id, created_at desc);

create index if not exists usage_logs_model_created_idx
  on public.usage_logs(model_id, created_at desc);

create table if not exists public.model_pricing (
  model_id uuid primary key references public.models(id) on delete cascade,
  input_usd_per_million numeric(14,8) not null default 0,
  output_usd_per_million numeric(14,8) not null default 0,
  cached_input_usd_per_million numeric(14,8),
  currency text not null default 'USD',
  effective_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.model_pricing enable row level security;
revoke all on table public.model_pricing from anon, authenticated;

create policy model_pricing_admin_read on public.model_pricing
for select to authenticated using ((select public.is_admin()));

create index if not exists model_pricing_effective_idx
  on public.model_pricing(effective_at desc);

create or replace view public.user_usage_summary as
select
  user_id,
  coalesce(sum(input_tokens),0)::bigint as input_tokens,
  coalesce(sum(output_tokens),0)::bigint as output_tokens,
  coalesce(sum(input_tokens + output_tokens),0)::bigint as total_tokens,
  coalesce(sum(estimated_cost_usd),0)::numeric(14,8) as estimated_cost_usd,
  count(*)::bigint as request_count
from public.usage_logs
where user_id is not null
group by user_id;

revoke all on public.user_usage_summary from anon, authenticated;
grant select on public.user_usage_summary to authenticated;

create policy user_usage_summary_self_read on public.user_usage_summary
for select to authenticated using (user_id = (select auth.uid()));
