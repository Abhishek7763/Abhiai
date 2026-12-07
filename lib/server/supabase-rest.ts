import "server-only";

type SupabaseRestOptions = {
  path: string;
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  prefer?: string;
};

function getConfig() {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, "");
  const secretKey =
    process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !secretKey) {
    throw new Error("Supabase server configuration is missing.");
  }

  return { url, secretKey };
}

export async function supabaseRest<T>({
  path,
  method = "GET",
  body,
  prefer,
}: SupabaseRestOptions): Promise<T> {
  const { url, secretKey } = getConfig();
  const response = await fetch(url + "/rest/v1/" + path, {
    method,
    headers: {
      apikey: secretKey,
      Authorization: "Bearer " + secretKey,
      "Content-Type": "application/json",
      Accept: "application/json",
      Prefer: prefer ?? "return=representation",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(
      "Supabase request failed (" + response.status + "): " + detail.slice(0, 400),
    );
  }

  return (await response.json()) as T;
}

export async function supabaseRpc<T>(name:string,body:Record<string,unknown>):Promise<T>{
  const {url,secretKey}=getConfig();
  const response=await fetch(url+"/rest/v1/rpc/"+name,{method:"POST",headers:{apikey:secretKey,Authorization:"Bearer "+secretKey,"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify(body),cache:"no-store"});
  if(!response.ok){const detail=await response.text().catch(()=>"" );throw new Error("Supabase RPC failed ("+response.status+"): "+detail.slice(0,400));}
  return await response.json() as T;
}
