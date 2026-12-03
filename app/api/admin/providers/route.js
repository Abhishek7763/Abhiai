import {adminSessionAuthorized} from '../../../../lib/admin-auth.mjs';
import {runtimeEnv,ids,storageEnabled} from '../../../../lib/provider-store.mjs';
import {providerStatus} from '../../../../lib/provider-diagnostics.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(req){
  const headers={'Cache-Control':'no-store'};
  if(!adminSessionAuthorized(req))return Response.json({error:'Unauthorized'},{status:401,headers});
  try{return Response.json({databaseMode:storageEnabled(),...providerStatus(await runtimeEnv(),ids)},{headers})}
  catch{return Response.json({error:'Configuration unavailable'},{status:503,headers})}
}
