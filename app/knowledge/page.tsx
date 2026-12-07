import {redirect} from "next/navigation";
import {getCurrentUser} from "@/lib/supabase/auth";
import {KnowledgeWorkspace} from "@/components/knowledge/knowledge-workspace";
export const dynamic="force-dynamic";
export default async function KnowledgePage(){const user=await getCurrentUser();if(!user)redirect("/login");return <KnowledgeWorkspace/>;}
