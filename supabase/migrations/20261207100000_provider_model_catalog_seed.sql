-- Initial production provider/model catalog. Credentials are references only; no secrets are stored here.
insert into public.providers (name, slug, kind, base_url, enabled) values
  ('OpenAI', 'openai', 'api-key', 'https://api.openai.com/v1', true),
  ('Google Gemini', 'gemini', 'api-key', 'https://generativelanguage.googleapis.com', true),
  ('OpenRouter', 'openrouter', 'gateway', 'https://openrouter.ai', true)
on conflict (slug) do update set
  name = excluded.name,
  kind = excluded.kind,
  base_url = excluded.base_url,
  enabled = excluded.enabled;

insert into public.provider_keys (provider_id, label, secret_ref, enabled)
select id, 'Primary OpenAI key reference', 'OPENAI_API_KEY', true from public.providers where slug='openai'
on conflict do nothing;
insert into public.provider_keys (provider_id, label, secret_ref, enabled)
select id, 'Primary Gemini key reference', 'GEMINI_API_KEY', true from public.providers where slug='gemini'
on conflict do nothing;
insert into public.provider_keys (provider_id, label, secret_ref, enabled)
select id, 'Primary OpenRouter key reference', 'OPENROUTER_API_KEY', true from public.providers where slug='openrouter'
on conflict do nothing;

insert into public.models (provider_id, model_key, label, capabilities, context_window, enabled, priority)
select p.id, v.model_key, v.label, v.capabilities, v.context_window, v.enabled, v.priority
from public.providers p
join (values
  ('openai','gpt-6.2-astra','GPT-6.2 Astra',array['chat','reasoning','coding','vision','documents','tools']::text[],1050000,true,10),
  ('openai','gpt-6.2-sol','GPT-6.2 Sol',array['chat','reasoning','coding','vision','documents','tools']::text[],1050000,true,20),
  ('openai','gpt-6.1-terra','GPT-6.1 Terra',array['chat','vision','documents','tools']::text[],1050000,true,30),
  ('openai','gpt-6-luna','GPT-6 Luna',array['chat','coding','vision','documents','tools']::text[],1050000,true,40),
  ('gemini','gemini-3.8-flash','Gemini 3.8 Flash',array['chat','reasoning','coding','vision','documents','tools']::text[],1000000,true,50),
  ('gemini','gemini-3.5-flash-lite','Gemini 3.5 Flash-Lite',array['chat','vision','documents','tools']::text[],1000000,true,60),
  ('openrouter','openai/gpt-5.2','OpenAI GPT-5.2 via OpenRouter',array['chat','reasoning','coding','vision','documents','tools']::text[],400000,true,70),
  ('openrouter','openai/gpt-5.4-image-2','GPT-5.4 Image 2 via OpenRouter',array['image','vision']::text[],272000,false,80)
) v(slug,model_key,label,capabilities,context_window,enabled,priority) on v.slug=p.slug
on conflict (provider_id, model_key) do update set
  label=excluded.label,
  capabilities=excluded.capabilities,
  context_window=excluded.context_window,
  enabled=excluded.enabled,
  priority=excluded.priority;

insert into public.model_group_members (group_id, model_id, priority)
select g.id, m.id, x.member_priority
from (values
  ('abhi-code','gpt-6.2-astra',10),('abhi-code','gpt-6.2-sol',20),('abhi-code','openai/gpt-5.2',30),
  ('abhi-think','gpt-6.2-astra',10),('abhi-think','gpt-6.2-sol',20),('abhi-think','gemini-3.8-flash',30),
  ('abhi-learn','gpt-6.2-sol',10),('abhi-learn','gpt-6.1-terra',20),('abhi-learn','gemini-3.8-flash',30),
  ('abhi-vision','gpt-6.1-terra',10),('abhi-vision','gpt-6.2-sol',20),('abhi-vision','gemini-3.8-flash',30),
  ('abhi-image','openai/gpt-5.4-image-2',10),
  ('abhi-research','gpt-6.2-astra',10),('abhi-research','gpt-6.2-sol',20),('abhi-research','gemini-3.8-flash',30),
  ('abhi-fast','gpt-6-luna',10),('abhi-fast','gemini-3.5-flash-lite',20),('abhi-fast','gpt-6.2-sol',30),
  ('abhi-default','gpt-6.2-sol',10),('abhi-default','gpt-6.1-terra',20),('abhi-default','gemini-3.8-flash',30),('abhi-default','gpt-6-luna',40)
) x(group_slug,model_key,member_priority)
join public.model_groups g on g.slug=x.group_slug
join public.models m on m.model_key=x.model_key
join public.providers p on p.id=m.provider_id and p.slug in ('openai','gemini','openrouter')
on conflict (group_id,model_id) do update set priority=excluded.priority;

insert into public.routing_rules
(name, enabled, required_capabilities, preferred_group_id, max_input_tokens, priority)
select v.name, true, v.required_capabilities, g.id, v.max_input_tokens, v.priority
from (values
  ('route-code',array['coding']::text[],'abhi-code',null,10),
  ('route-reasoning',array['reasoning']::text[],'abhi-think',null,20),
  ('route-vision',array['vision']::text[],'abhi-vision',null,30),
  ('route-image',array['image']::text[],'abhi-image',null,40),
  ('route-research',array['reasoning','tools']::text[],'abhi-research',null,50),
  ('route-documents',array['documents']::text[],'abhi-learn',null,60),
  ('route-fast',array['chat']::text[],'abhi-fast',16000,70),
  ('route-default',array[]::text[],'abhi-default',null,100)
) v(name,required_capabilities,group_slug,max_input_tokens,priority)
join public.model_groups g on g.slug=v.group_slug
where not exists (select 1 from public.routing_rules r where r.name=v.name);

insert into public.model_pricing (model_id,input_usd_per_million,output_usd_per_million,cached_input_usd_per_million,currency)
select m.id, v.input_price, v.output_price, v.cached_price, 'USD'
from (values
  ('openai','gpt-6.2-astra',8.00,40.00,0.40),
  ('openai','gpt-6.2-sol',2.00,10.00,0.10),
  ('openai','gpt-6.1-terra',1.00,5.00,0.05),
  ('openai','gpt-6-luna',0.10,0.50,0.01)
) v(provider_slug,model_key,input_price,output_price,cached_price)
join public.providers p on p.slug=v.provider_slug
join public.models m on m.provider_id=p.id and m.model_key=v.model_key
on conflict (model_id) do update set
  input_usd_per_million=excluded.input_usd_per_million,
  output_usd_per_million=excluded.output_usd_per_million,
  cached_input_usd_per_million=excluded.cached_input_usd_per_million,
  currency='USD',
  updated_at=now();

-- AbhiAI Default is intentionally only a dynamic group; no permanent single-model binding is introduced.
