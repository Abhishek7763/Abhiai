create index if not exists messages_model_idx on public.messages(model_id);
create index if not exists provider_keys_provider_idx on public.provider_keys(provider_id);
create index if not exists routing_rules_group_idx on public.routing_rules(preferred_group_id);
create index if not exists usage_logs_model_idx on public.usage_logs(model_id);
create index if not exists usage_logs_provider_idx on public.usage_logs(provider_id);

insert into public.model_groups (slug,label,description) values
('abhi-default','AbhiAI Default','Dynamic general-purpose capability profile'),
('abhi-code','AbhiCode','Coding and software engineering'),
('abhi-think','AbhiThink','Reasoning and complex problem solving'),
('abhi-learn','AbhiLearn','Learning, explanation and study'),
('abhi-vision','AbhiVision','Vision and image understanding'),
('abhi-image','AbhiImage','Image generation'),
('abhi-research','AbhiResearch','Research and multi-source analysis'),
('abhi-fast','AbhiFast','Fast low-cost responses')
on conflict (slug) do nothing;