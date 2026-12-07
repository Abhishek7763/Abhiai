"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";

type AdminData = {
  providers: any[];
  providerKeys: any[];
  models: any[];
  groups: any[];
  routingRules: any[];
  health: any[];
  auditLogs: any[];
  embeddingConfigs: any[];
};

const capabilities = ["chat", "reasoning", "coding", "vision", "image", "audio", "documents", "tools"];

export function AdminPanel({ email }: { email: string }) {
  const [data, setData] = useState<AdminData | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    const response = await fetch("/api/admin/control-plane", { cache: "no-store" });
    const payload = await response.json();
    if (!response.ok) {
      setError(payload.error ?? "Admin access denied.");
      return;
    }
    setData(payload);
  }

  useEffect(() => { load(); }, []);

  async function create(resource: string, values: Record<string, unknown>) {
    setError("");
    setNotice("");
    const response = await fetch("/api/admin/control-plane", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resource, ...values }),
    });
    const payload = await response.json();
    if (!response.ok) {
      setError(payload.error ?? "Admin action failed.");
      return;
    }
    setNotice(resource + " created.");
    await load();
  }

  async function updateResource(resource: string, id: string, values: Record<string, unknown>) {
    setError(""); setNotice("");
    const response = await fetch("/api/admin/control-plane", {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resource, id, values }),
    });
    const payload = await response.json();
    if (!response.ok) { setError(payload.error ?? "Admin update failed."); return; }
    setNotice(resource + " updated."); await load();
  }

  async function healthCheck(modelId: string) {
    setError(""); setNotice("");
    const response = await fetch("/api/admin/control-plane", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "health_check", modelId }),
    });
    const payload = await response.json();
    if (!response.ok) { setError(payload.error ?? "Model health check failed."); return; }
    setNotice(payload.healthy ? "Model health check passed." : "Model health check failed."); await load();
  }

  const providerOptions = useMemo(() => data?.providers ?? [], [data]);
  const modelOptions = useMemo(() => data?.models ?? [], [data]);

  if (!data) {
    return <main className="min-h-screen bg-[#050505] p-8 text-white">{error || "Loading admin control plane…"}</main>;
  }

  return (
    <main className="min-h-screen bg-[#050505] text-white">
      <div className="mx-auto max-w-7xl px-4 py-8 md:px-8">
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-6">
          <div>
            <a href="/" className="text-xs text-white/40">← AbhiAI</a>
            <h1 className="mt-2 text-3xl font-semibold">Admin Control Plane</h1>
            <p className="mt-1 text-sm text-white/40">{email}</p>
          </div>
          <button onClick={load} className="rounded-xl border border-white/10 px-4 py-2 text-sm">Refresh</button>
        </header>

        {(error || notice) && <div className="mt-5 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-sm text-white/65">{error || notice}</div>}

        <div className="mt-7 grid gap-5 lg:grid-cols-2">
          <ProviderForm onCreate={create} />
          <ProviderKeyForm providers={providerOptions} onCreate={create} />
          <ModelForm providers={providerOptions} onCreate={create} />
          <GroupForm onCreate={create} />
          <GroupMemberForm groups={data.groups} models={modelOptions} onCreate={create} />
          <RoutingForm groups={data.groups} onCreate={create} />
          <HealthForm models={modelOptions} onCreate={create} />
          <EmbeddingConfigForm onCreate={create} />
        </div>

        <section className="mt-8 grid gap-5 lg:grid-cols-2">
          <DataCard title="Providers" items={data.providers} render={(x) => x.name + " · " + x.slug + " · " + (x.enabled ? "enabled" : "disabled")} action={(x) => <button onClick={() => updateResource("provider", x.id, { enabled: !x.enabled })} className="rounded-lg border border-white/10 px-2 py-1">{x.enabled ? "Disable" : "Enable"}</button>} />
          <DataCard title="Models" items={data.models} render={(x) => x.label + " · " + x.model_key + " · " + (x.enabled ? "enabled" : "disabled") + " · priority " + x.priority} action={(x) => <button onClick={() => updateResource("model", x.id, { enabled: !x.enabled })} className="rounded-lg border border-white/10 px-2 py-1">{x.enabled ? "Disable" : "Enable"}</button>} />
          <DataCard title="Model groups" items={data.groups} render={(x) => x.label + " · " + x.slug} />
          <DataCard title="Routing rules" items={data.routingRules} render={(x) => x.name + " · priority " + x.priority} />
          <DataCard title="Model health" items={data.health} render={(x) => x.model_id + " · " + (x.healthy ? "healthy" : "unhealthy") + " · " + (x.latency_ms ?? "—") + "ms"} action={(x) => <button onClick={() => healthCheck(x.model_id)} className="rounded-lg border border-white/10 px-2 py-1">Test</button>} />
          <DataCard title="Audit log" items={data.auditLogs} render={(x) => x.action + " · " + new Date(x.created_at).toLocaleString()} />
          <DataCard title="Embedding configurations" items={data.embeddingConfigs} render={(x) => x.name + " · " + x.model + " · " + (x.dimensions ?? "dimension pending")} />
        </section>
      </div>
    </main>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5"><h2 className="font-medium">{title}</h2><div className="mt-4">{children}</div></section>;
}

function Input({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm outline-none" />;
}

function ProviderForm({ onCreate }: { onCreate: (r: string, v: any) => void }) {
  const [name,setName]=useState(""); const [slug,setSlug]=useState(""); const [baseUrl,setBaseUrl]=useState("");
  return <Card title="Add provider"><div className="space-y-2"><Input value={name} onChange={setName} placeholder="Provider name" /><Input value={slug} onChange={setSlug} placeholder="provider-slug" /><Input value={baseUrl} onChange={setBaseUrl} placeholder="https://api.example.com/v1" /><button onClick={()=>onCreate("provider",{name,slug,kind:"api-key",baseUrl})} className="rounded-xl bg-white px-4 py-2 text-sm text-black">Create provider</button></div></Card>;
}

function ProviderKeyForm({ providers,onCreate }: { providers:any[];onCreate:(r:string,v:any)=>void }) {
  const [providerId,setProviderId]=useState(""); const [label,setLabel]=useState(""); const [secretRef,setSecretRef]=useState("");
  return <Card title="Add provider key reference"><div className="space-y-2"><select value={providerId} onChange={e=>setProviderId(e.target.value)} className="w-full rounded-xl border border-white/10 bg-black px-3 py-2 text-sm"><option value="">Select provider</option>{providers.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><Input value={label} onChange={setLabel} placeholder="Primary key" /><Input value={secretRef} onChange={setSecretRef} placeholder="ABHIAI_PROVIDER_GEMINI_PRIMARY_KEY" /><p className="text-xs text-white/35">Only the environment variable name is stored here. Never paste the secret into GitHub or the browser.</p><button onClick={()=>onCreate("provider_key",{providerId,label,secretRef})} className="rounded-xl bg-white px-4 py-2 text-sm text-black">Save reference</button></div></Card>;
}

function ModelForm({providers,onCreate}:{providers:any[];onCreate:(r:string,v:any)=>void}) {
  const [providerId,setProviderId]=useState("");const [modelKey,setModelKey]=useState("");const [label,setLabel]=useState("");const [caps,setCaps]=useState<string[]>(["chat"]);const [contextWindow,setContextWindow]=useState("128000");
  const toggle=(c:string)=>setCaps(x=>x.includes(c)?x.filter(y=>y!==c):[...x,c]);
  return <Card title="Add model"><div className="space-y-2"><select value={providerId} onChange={e=>setProviderId(e.target.value)} className="w-full rounded-xl border border-white/10 bg-black px-3 py-2 text-sm"><option value="">Select provider</option>{providers.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><Input value={modelKey} onChange={setModelKey} placeholder="provider-model-id" /><Input value={label} onChange={setLabel} placeholder="Display name" /><Input value={contextWindow} onChange={setContextWindow} placeholder="Context window" /><div className="flex flex-wrap gap-2">{capabilities.map(c=><button type="button" key={c} onClick={()=>toggle(c)} className={"rounded-full border px-2 py-1 text-xs " + (caps.includes(c) ? "bg-white text-black" : "border-white/10 text-white/50")}>{c}</button>)}</div><button onClick={()=>onCreate("model",{providerId,modelKey,label,capabilities:caps,contextWindow:Number(contextWindow)})} className="rounded-xl bg-white px-4 py-2 text-sm text-black">Create model</button></div></Card>;
}

function GroupForm({onCreate}:{onCreate:(r:string,v:any)=>void}) {
  const [slug,setSlug]=useState("");const [label,setLabel]=useState("");const [description,setDescription]=useState("");
  return <Card title="Add model group"><div className="space-y-2"><Input value={slug} onChange={setSlug} placeholder="abhi-code" /><Input value={label} onChange={setLabel} placeholder="AbhiCode" /><Input value={description} onChange={setDescription} placeholder="Coding-focused model group" /><button onClick={()=>onCreate("group",{slug,label,description})} className="rounded-xl bg-white px-4 py-2 text-sm text-black">Create group</button></div></Card>;
}

function GroupMemberForm({groups,models,onCreate}:{groups:any[];models:any[];onCreate:(r:string,v:any)=>void}) {
  const [groupId,setGroupId]=useState("");const [modelId,setModelId]=useState("");
  return <Card title="Attach model to group"><div className="space-y-2"><select value={groupId} onChange={e=>setGroupId(e.target.value)} className="w-full rounded-xl border border-white/10 bg-black px-3 py-2 text-sm"><option value="">Select group</option>{groups.map(g=><option key={g.id} value={g.id}>{g.label}</option>)}</select><select value={modelId} onChange={e=>setModelId(e.target.value)} className="w-full rounded-xl border border-white/10 bg-black px-3 py-2 text-sm"><option value="">Select model</option>{models.map(m=><option key={m.id} value={m.id}>{m.label}</option>)}</select><button onClick={()=>onCreate("group_member",{groupId,modelId})} className="rounded-xl bg-white px-4 py-2 text-sm text-black">Attach</button></div></Card>;
}

function RoutingForm({groups,onCreate}:{groups:any[];onCreate:(r:string,v:any)=>void}) {
  const [name,setName]=useState("");const [groupId,setGroupId]=useState("");const [caps,setCaps]=useState("");
  return <Card title="Add routing rule"><div className="space-y-2"><Input value={name} onChange={setName} placeholder="Coding requests" /><select value={groupId} onChange={e=>setGroupId(e.target.value)} className="w-full rounded-xl border border-white/10 bg-black px-3 py-2 text-sm"><option value="">Preferred group</option>{groups.map(g=><option key={g.id} value={g.id}>{g.label}</option>)}</select><Input value={caps} onChange={setCaps} placeholder="coding,tools" /><button onClick={()=>onCreate("routing_rule",{name,preferredGroupId:groupId||null,requiredCapabilities:caps.split(",").map(x=>x.trim()).filter(Boolean)})} className="rounded-xl bg-white px-4 py-2 text-sm text-black">Create rule</button></div></Card>;
}

function HealthForm({models,onCreate}:{models:any[];onCreate:(r:string,v:any)=>void}) {
  const [modelId,setModelId]=useState(""); const [healthy,setHealthy]=useState("true"); const [latencyMs,setLatencyMs]=useState(""); const [errorRate,setErrorRate]=useState("0");
  return <Card title="Update model health"><div className="space-y-2"><select value={modelId} onChange={e=>setModelId(e.target.value)} className="w-full rounded-xl border border-white/10 bg-black px-3 py-2 text-sm"><option value="">Select model</option>{models.map(m=><option key={m.id} value={m.id}>{m.label}</option>)}</select><select value={healthy} onChange={e=>setHealthy(e.target.value)} className="w-full rounded-xl border border-white/10 bg-black px-3 py-2 text-sm"><option value="true">Healthy</option><option value="false">Unhealthy</option></select><Input value={latencyMs} onChange={setLatencyMs} placeholder="Latency ms" /><Input value={errorRate} onChange={setErrorRate} placeholder="Error rate 0–1" /><button onClick={()=>onCreate("health",{modelId,healthy:healthy==="true",latencyMs:latencyMs?Number(latencyMs):null,errorRate:Number(errorRate)})} className="rounded-xl bg-white px-4 py-2 text-sm text-black">Save health</button></div></Card>;
}

function EmbeddingConfigForm({onCreate}:{onCreate:(r:string,v:any)=>void}) {
  const [name,setName]=useState("");const [baseUrl,setBaseUrl]=useState("");const [model,setModel]=useState("");const [secretRef,setSecretRef]=useState("");const [dimensions,setDimensions]=useState("");const [validation,setValidation]=useState(""); const [health,setHealth]=useState("");
  async function validate(){
    setValidation("Validating…");
    const r=await fetch("/api/admin/embedding-config",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"validate",baseUrl,model,secretRef})});
    const d=await r.json();setValidation(r.ok?"Valid · "+d.dimensions+" dimensions":(d.error??"Validation failed."));
    if(r.ok&&!dimensions)setDimensions(String(d.dimensions));
  }
  async function checkHealth(){
    setHealth("Checking…");
    const r=await fetch("/api/admin/embedding-config",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"health"})});
    const d=await r.json();
    setHealth(r.ok ? `Healthy · ${d.model} · ${d.dimensions}d · ${d.latencyMs}ms` : (d.error ?? "Health check failed."));
  }
  return <Card title="Embedding model configuration"><div className="space-y-2">
    <Input value={name} onChange={setName} placeholder="Embedding provider name" />
    <Input value={baseUrl} onChange={setBaseUrl} placeholder="https://api.example.com/v1" />
    <Input value={model} onChange={setModel} placeholder="embedding-model-id" />
    <Input value={secretRef} onChange={setSecretRef} placeholder="ABHIAI_EMBEDDING_API_KEY_REF" />
    <Input value={dimensions} onChange={setDimensions} placeholder="Dimensions (optional; validate first)" />
    <p className="text-xs text-white/35">Only the server environment reference is stored. The raw embedding key never enters GitHub or the browser.</p>
    <div className="flex items-center gap-2"><button onClick={validate} className="rounded-xl border border-white/10 px-4 py-2 text-sm">Validate</button><span className="text-xs text-white/40">{validation}</span></div>
    <button onClick={()=>onCreate("embedding_config",{name,baseUrl,model,secretRef,dimensions:dimensions?Number(dimensions):null})} className="rounded-xl bg-white px-4 py-2 text-sm text-black">Save embedding config</button>
  </div></Card>;
}

function DataCard({title,items,render,action}:{title:string;items:any[];render:(x:any)=>string;action?:(x:any)=>ReactNode}) {
  return <Card title={title}><div className="max-h-64 space-y-2 overflow-auto">{items.length ? items.map((x,i)=><div key={x.id??x.model_id??i} className="flex items-center justify-between gap-3 rounded-xl border border-white/5 bg-black/20 p-3 text-xs text-white/60"><span>{render(x)}</span>{action?.(x)}</div>) : <p className="text-sm text-white/30">No records.</p>}</div></Card>;
}
