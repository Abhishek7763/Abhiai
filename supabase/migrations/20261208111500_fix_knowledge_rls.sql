drop policy if exists knowledge_document_insert on public.knowledge_documents;
drop policy if exists knowledge_document_read on public.knowledge_documents;
drop policy if exists knowledge_document_update on public.knowledge_documents;

create policy knowledge_document_read on public.knowledge_documents
for select to authenticated using (
  owner_id=(select auth.uid()) or exists (
    select 1 from public.knowledge_workspace_members m
    where m.workspace_id=knowledge_documents.workspace_id
      and m.user_id=(select auth.uid())
  )
);

create policy knowledge_document_insert on public.knowledge_documents
for insert to authenticated with check (
  owner_id=(select auth.uid()) and (
    workspace_id is null or exists (
      select 1 from public.knowledge_workspace_members m
      where m.workspace_id=knowledge_documents.workspace_id
        and m.user_id=(select auth.uid())
        and m.role in ('owner','editor')
    )
  )
);

create policy knowledge_document_update on public.knowledge_documents
for update to authenticated using (
  owner_id=(select auth.uid()) or exists (
    select 1 from public.knowledge_workspace_members m
    where m.workspace_id=knowledge_documents.workspace_id
      and m.user_id=(select auth.uid())
      and m.role in ('owner','editor')
  )
) with check (owner_id=(select auth.uid()));