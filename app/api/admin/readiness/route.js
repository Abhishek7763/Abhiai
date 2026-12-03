import {adminSessionAuthorized} from '../../../../lib/admin-auth.mjs';
import {readiness} from '../../../../lib/readiness.mjs';
export const dynamic='force-dynamic';
export function GET(req){const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};if(!adminSessionAuthorized(req))return Response.json({error:'Unauthorized'},{status:401,headers});return Response.json(readiness(),{headers})}
