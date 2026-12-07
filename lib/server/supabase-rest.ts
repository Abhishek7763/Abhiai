import "server-only";

type SupabaseRestOptions = {
  path: string;
  method?: "GET" | "POST" | "PATCH";
  body?: unknown;
  prefer?: string;
};

function getConfig() {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) throw new Error("Supabase server configuration is missing.");
  return { url, serviceKey };
}

export async function supabaseRest<T>({ path, method = "GET", body, prefer }: SupabaseRestOptions): Promise<T> {
  const { url, serviceKey } = getConfig();
  const response = await fetch(url + "/rest/v1/" + path, {
    method,
    headers: {
      apikey: serviceKey,
      Authorization: "Bearer " + serviceKey,
      "Content-Type": "application/json",
      Accept: "application/json",
      Prefer: prefer ?? "return=representation",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error("Supabase request failed (" + response.status + "): " + detail.slice(0, 400));
  }
  return (await response.json()) as T;
}
