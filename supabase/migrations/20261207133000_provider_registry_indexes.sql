create index if not exists messages_model_idx on public.messages(model_id);
create index if not exists provider_keys_provider_idx on public.provider_keys(provider_id);
create index if not exists routing_rules_group_idx on public.routing_rules(preferred_group_id);
create index if not exists usage_logs_model_idx on public.usage_logs(model_id);
create index if not exists usage_logs_provider_idx on public.usage_logs(provider_id);
