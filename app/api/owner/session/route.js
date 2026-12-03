export const dynamic='force-dynamic';
export function GET(){return Response.json({error:'Cloud account login retired. Use the admin login.'},{status:410,headers:{'Cache-Control':'no-store'}})}
