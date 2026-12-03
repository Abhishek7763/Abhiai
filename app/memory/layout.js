import {cookies} from 'next/headers';
import {redirect} from 'next/navigation';
import {validSession} from '../../lib/admin-session.mjs';
export const dynamic='force-dynamic';
export default async function AdminToolLayout({children}){const jar=await cookies();if(!validSession(jar.get('__Host-abhiai-admin')?.value))redirect('/admin');return children}
