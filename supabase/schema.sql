-- Музей обычного. New tables only; no existing tables/data are removed.
begin;
create table if not exists public.museum_memories (
 id uuid primary key,
 owner_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
 payload jsonb not null check (jsonb_typeof(payload)='object'),
 check(payload ?& array['title','story','type']),
 constraint museum_memory_title check (length(btrim(payload->>'title')) between 1 and 120),
 constraint museum_memory_story check (length(btrim(payload->>'story')) between 1 and 20000),
 constraint museum_memory_type check (payload->>'type' in ('thing','place','moment')),
 constraint museum_memory_size check (octet_length(payload::text)<=12000000)
);
create table if not exists public.museum_exhibitions (
 id uuid primary key,
 owner_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
 payload jsonb not null check (jsonb_typeof(payload)='object'),
 check(payload ?& array['title','memoryIds']),
 constraint museum_exhibition_title check (length(btrim(payload->>'title')) between 1 and 100),
 constraint museum_exhibition_intro check (length(coalesce(payload->>'intro',''))<=2000),
 constraint museum_exhibition_size check (octet_length(payload::text)<=20000)
);
create index if not exists museum_memories_owner on public.museum_memories(owner_id);
create index if not exists museum_exhibitions_owner on public.museum_exhibitions(owner_id);
alter table public.museum_memories enable row level security;
alter table public.museum_exhibitions enable row level security;
revoke all on public.museum_memories,public.museum_exhibitions from anon;
grant select,insert,update,delete on public.museum_memories,public.museum_exhibitions to authenticated;
do $$ begin
 if not exists(select 1 from pg_policies where tablename='museum_memories' and schemaname='public' and policyname='museum_owner') then
 create policy museum_owner on public.museum_memories to authenticated using ((select auth.uid())=owner_id) with check ((select auth.uid())=owner_id);
 end if;
 if not exists(select 1 from pg_policies where tablename='museum_exhibitions' and schemaname='public' and policyname='museum_owner') then
 create policy museum_owner on public.museum_exhibitions to authenticated using ((select auth.uid())=owner_id) with check ((select auth.uid())=owner_id);
 end if;
end $$;
create or replace function public.museum_check_exhibition() returns trigger language plpgsql security invoker set search_path='' as $$
declare item text; count_ids integer;
begin
 if jsonb_typeof(new.payload->'memoryIds') is distinct from 'array' then raise exception 'Invalid exhibition items'; end if;
 count_ids:=jsonb_array_length(new.payload->'memoryIds');
 if count_ids<2 or count_ids>8 then raise exception 'Choose 2 to 8 memories'; end if;
 if (select count(distinct value) from jsonb_array_elements_text(new.payload->'memoryIds'))<>count_ids then raise exception 'Duplicate memories'; end if;
 for item in select jsonb_array_elements_text(new.payload->'memoryIds') loop
 perform 1 from public.museum_memories where id=item::uuid and owner_id=new.owner_id for share;
 if not found then raise exception 'Memory not found in your archive'; end if;
 end loop;
 return new;
end $$;
drop trigger if exists museum_exhibition_items on public.museum_exhibitions;
create trigger museum_exhibition_items before insert or update on public.museum_exhibitions for each row execute function public.museum_check_exhibition();
create or replace function public.museum_check_delete() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if exists(select 1 from public.museum_exhibitions where owner_id=old.owner_id and payload->'memoryIds' ? old.id::text) then raise exception 'Remove memory from exhibitions first'; end if;
 return old;
end $$;
drop trigger if exists museum_memory_delete on public.museum_memories;
create trigger museum_memory_delete before delete on public.museum_memories for each row execute function public.museum_check_delete();
create or replace function public.museum_restore(p_memories jsonb,p_exhibitions jsonb) returns void language plpgsql security invoker set search_path='' as $$
declare item jsonb; owner uuid:=auth.uid();
begin
 if owner is null then raise exception 'Authentication required'; end if;
 if jsonb_typeof(p_memories)<>'array' or jsonb_typeof(p_exhibitions)<>'array' or jsonb_array_length(p_memories)>1000 or jsonb_array_length(p_exhibitions)>1000 or octet_length(p_memories::text)+octet_length(p_exhibitions::text)>52428800 then raise exception 'Invalid backup'; end if;
 for item in select value from jsonb_array_elements(p_memories) loop insert into public.museum_memories(id,owner_id,payload) values ((item->>'id')::uuid,owner,item); end loop;
 for item in select value from jsonb_array_elements(p_exhibitions) loop insert into public.museum_exhibitions(id,owner_id,payload) values ((item->>'id')::uuid,owner,item); end loop;
end $$;
revoke execute on function public.museum_restore(jsonb,jsonb) from public,anon;
grant execute on function public.museum_restore(jsonb,jsonb) to authenticated;
commit;
