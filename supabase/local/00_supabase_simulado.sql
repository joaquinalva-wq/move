-- SOLO para pruebas y para el modo prueba del navegador. NO ejecutar en Supabase:
-- imita lo mínimo que Supabase ya trae (roles, auth.users y auth.uid()).
create role anon nologin;
create role authenticated nologin;
create schema auth;
create table auth.users (id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable as $$
  select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid
$$;
grant usage on schema auth to anon, authenticated;
