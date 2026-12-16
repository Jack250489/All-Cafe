-- ALL CAFÉ: ejecutar en Supabase > SQL Editor > New query
create table if not exists public.site_config (
 id text primary key, config jsonb not null default '{}'::jsonb,
 updated_at timestamptz not null default now()
);
insert into public.site_config(id,config) values('allcafe',
 jsonb_build_object('menuData',jsonb_build_object('calientes','[]'::jsonb,'frias','[]'::jsonb,'comer','[]'::jsonb,'brunch','[]'::jsonb,'cocteles','[]'::jsonb),'horarios','{}'::jsonb)
) on conflict(id) do nothing;

create table if not exists public.admin_users(
 user_id uuid primary key references auth.users(id) on delete cascade,
 created_at timestamptz not null default now()
);
alter table public.site_config enable row level security;
alter table public.admin_users enable row level security;

grant select on public.site_config to anon, authenticated;
grant insert, update, delete on public.site_config to authenticated;

create or replace function public.is_allcafe_admin()
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.admin_users where user_id=(select auth.uid())); $$;
revoke all on function public.is_allcafe_admin() from public;
grant execute on function public.is_allcafe_admin() to anon,authenticated;

drop policy if exists "Public can read All Cafe config" on public.site_config;
create policy "Public can read All Cafe config" on public.site_config for select to anon,authenticated using(id='allcafe');
drop policy if exists "Only All Cafe admins can insert config" on public.site_config;
create policy "Only All Cafe admins can insert config" on public.site_config for insert to authenticated with check(id='allcafe' and public.is_allcafe_admin());
drop policy if exists "Only All Cafe admins can update config" on public.site_config;
create policy "Only All Cafe admins can update config" on public.site_config for update to authenticated using(id='allcafe' and public.is_allcafe_admin()) with check(id='allcafe' and public.is_allcafe_admin());
drop policy if exists "Only All Cafe admins can delete config" on public.site_config;
create policy "Only All Cafe admins can delete config" on public.site_config for delete to authenticated using(id='allcafe' and public.is_allcafe_admin());

insert into storage.buckets(id,name,public) values('allcafe-images','allcafe-images',true) on conflict(id) do update set public=true;
drop policy if exists "Anyone can view All Cafe images" on storage.objects;
create policy "Anyone can view All Cafe images" on storage.objects for select to public using(bucket_id='allcafe-images');
drop policy if exists "All Cafe admins can upload images" on storage.objects;
create policy "All Cafe admins can upload images" on storage.objects for insert to authenticated with check(bucket_id='allcafe-images' and public.is_allcafe_admin());
drop policy if exists "All Cafe admins can update images" on storage.objects;
create policy "All Cafe admins can update images" on storage.objects for update to authenticated using(bucket_id='allcafe-images' and public.is_allcafe_admin()) with check(bucket_id='allcafe-images' and public.is_allcafe_admin());
drop policy if exists "All Cafe admins can delete images" on storage.objects;
create policy "All Cafe admins can delete images" on storage.objects for delete to authenticated using(bucket_id='allcafe-images' and public.is_allcafe_admin());

do $$ begin
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='site_config') then
  alter publication supabase_realtime add table public.site_config;
 end if;
end $$;

-- Después de crear el usuario en Authentication > Users, copia su UUID y ejecuta:
-- insert into public.admin_users(user_id) values('UUID-DEL-USUARIO-ADMIN');
-- No habilites el registro público si no es necesario.
