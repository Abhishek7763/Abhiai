import {demoConfigured} from '../../../../lib/demo-policy.mjs';
export const dynamic='force-dynamic';
export function GET(){return Response.json({enabled:demoConfigured()},{headers:{'Cache-Control':'no-store'}})}
