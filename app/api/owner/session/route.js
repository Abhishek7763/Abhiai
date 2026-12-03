import {ownerAuthorized,allowOwnerVerification} from '../../../../lib/owner-auth.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(req){
 const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
 if(!allowOwnerVerification())return Response.json({error:'Too many requests'},{status:429,headers});
 if(!await ownerAuthorized(req))return Response.json({error:'Owner access required or not configured'},{status:401,headers});
 return Response.json({authorized:true},{headers});
}
