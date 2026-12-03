import {cookies} from 'next/headers';
import {redirect} from 'next/navigation';
import {validSession} from '../../lib/admin-session.mjs';
import ChatWorkspace from '../../components/chat-workspace';
export const dynamic='force-dynamic';
export default async function PrivateChat(){const jar=await cookies();if(!validSession(jar.get('__Host-abhiai-admin')?.value))redirect('/admin');return <ChatWorkspace ownerMode/>}
