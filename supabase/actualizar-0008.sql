-- MOVE · Actualización 0008. Se corre UNA sola vez, en la base que ya está andando. No toca lo que la gente cargó.
-- Archivo generado con "npm run sql" a partir de supabase/migrations: no editarlo a mano.
-- Va todo junto en una transacción: si algo falla, no queda nada a medio actualizar.
begin;

-- MOVE · 0008 · Avisos de mensajes y planes, y copia de respaldo
-- La señal que despierta al celular sigue viajando vacía: el celular le pregunta a MOVE qué mostrar y MOVE le contesta solo a él.

do $$ begin
  if to_regclass('app.avisados') is not null then raise exception 'Esta actualización ya está hecha: no hace falta pegarla de nuevo.'; end if;
  if to_regclass('app.relojes') is null then raise exception 'Antes de esta falta pegar la actualización 0007.'; end if;
end $$;

create function app.parche(fn text, viejo text, nuevo text) returns void language plpgsql set search_path = '' as $$
declare d text; begin
  select pg_get_functiondef(p.oid) into d from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname || '.' || p.proname = fn;
  if d is null or position(viejo in d) = 0 then raise exception 'No se pudo actualizar %: avisá antes de seguir.', fn; end if;
  execute replace(d, viejo, nuevo);
end $$;

-- ───────────── Qué quiere que le avisen cada persona ─────────────
-- dia: la frase del día · mensaje: le escribieron · plan: alguien se sumó a su plan · hora: su plan empieza en una hora
alter table app.perfiles add column avisa text[] not null default '{dia,mensaje,plan,hora}' check (avisa <@ '{dia,mensaje,plan,hora}');
select app.parche('public.actualizar_perfil', '  if c ? ''pelo'' and', '  if c ? ''avisa'' and (jsonb_typeof(c->''avisa'') <> ''array'' or not c->''avisa'' <@ ''["dia","mensaje","plan","hora"]'') then raise exception ''Opción no válida.''; end if;
  if c ? ''pelo'' and');
select app.parche('public.actualizar_perfil', '    peso_kg = case', '    avisa = case when c ? ''avisa'' then array(select distinct jsonb_array_elements_text(c->''avisa'')) else avisa end,
    peso_kg = case');

-- muestra: lo que ese dispositivo tiene para mostrar cuando lo despierten, en orden y con vencimiento.
alter table app.avisos add column muestra jsonb not null default '[]';
-- Si en el mismo dispositivo entra otra persona, lo que esperaba la anterior se descarta.
select app.parche('public.avisar_alta', 'hora = excluded.hora;', 'hora = excluded.hora, muestra = case when app.avisos.usuario = excluded.usuario then app.avisos.muestra else ''[]'' end;');

-- Lo que ya se avisó: para no repetir y para contar cuántos van en el día. Se limpia a los 30 días.
create table app.avisados (
  usuario uuid not null references app.perfiles on delete cascade, clave text not null,
  tipo text not null check (tipo in ('mensaje','plan','hora')), creado timestamptz not null default now(), primary key (usuario, clave)
);

-- Qué hay para avisar ahora, uno por persona. De mensajes y planes, hasta tres por día y nunca entre las 22 y las 8.
-- El de "tu plan es en una hora" llega siempre, salvo que lo haya armado o se haya sumado hace menos de dos horas.
create function app.por_avisar() returns table (usuario uuid, tipo text, claves text[], hasta timestamptz, datos jsonb) language sql stable set search_path = '' as $$
  with g as (
    select p.id, p.zona, p.avisa, extract(hour from now() at time zone p.zona) between 8 and 21
        and (select count(distinct a.creado) from app.avisados a where a.usuario = p.id and a.tipo <> 'hora' and (a.creado at time zone p.zona)::date = (now() at time zone p.zona)::date) < 3 libre
      from app.perfiles p where p.estado = 'activo' and exists (select 1 from app.avisos where usuario = p.id)),
  pl as (
    select p.*, d.nombre, c.estado, (p.fecha + p.hora) at time zone c.zona empieza,
        1 + (select count(*) from app.plan_gente x join app.perfiles z on z.id = x.usuario and z.estado = 'activo' where x.plan = p.id) van
      from app.planes p join app.perfiles c on c.id = p.creador and c.estado = 'activo' join app.deportes d on d.id = p.deporte
      where p.fecha >= current_date - 1),
  hora as (
    select g.id, 'hora' tipo, array['h:' || pl.id] claves, pl.empieza hasta, 1 orden, pl.empieza cuando,
        jsonb_build_object('deporte', pl.nombre, 'hora', to_char(pl.hora, 'FMHH24:MI'), 'zona', pl.zona, 'van', pl.van, 'ir', 'plan/' || pl.id) datos
      from g join pl on pl.empieza between now() + interval '10 minutes' and now() + interval '70 minutes'
      left join app.plan_gente v on v.plan = pl.id and v.usuario = g.id
      where 'hora' = any(g.avisa) and (pl.creador = g.id or v.usuario is not null) and coalesce(v.creado, pl.creado) < now() - interval '2 hours'
        and not exists (select 1 from app.avisados a where a.usuario = g.id and a.clave = 'h:' || pl.id)),
  -- Uno por tanda sin leer y por día: si ya se le avisó que Caro escribió, no se le avisa cada mensaje.
  carta as (
    select g.id, m.de, 'm:' || min(m.id) || ':' || (max(m.creado) at time zone g.zona)::date clave, max(m.creado) ultimo
      from g join app.mensajes m on m.para = g.id and m.leido is null join app.perfiles z on z.id = m.de and z.estado = 'activo'
      where 'mensaje' = any(g.avisa) and g.libre and not app.bloqueados(g.id, m.de)
      group by g.id, g.zona, m.de having max(m.creado) between now() - interval '12 hours' and now() - interval '1 minute'),
  mensaje as (
    select c.id, 'mensaje', array_agg(c.clave), now() + interval '6 hours', 2, max(c.ultimo),
        jsonb_build_object('quien', (array_agg(z.alias order by c.ultimo desc))[1], 'mas', count(*) - 1, 'ir', case when count(*) = 1 then 'mensajes/' || min(c.de::text) else 'mensajes' end)
      from carta c join app.perfiles z on z.id = c.de
      where not exists (select 1 from app.avisados a where a.usuario = c.id and a.clave = c.clave) group by c.id),
  plan as (
    select g.id, 'plan', array_agg('p:' || pl.id || ':' || v.usuario), least(now() + interval '6 hours', pl.empieza), 3, max(v.creado),
        jsonb_build_object('quien', (array_agg(z.alias order by v.creado desc))[1], 'mas', count(*) - 1, 'deporte', pl.nombre, 'fecha', pl.fecha, 'hora', to_char(pl.hora, 'FMHH24:MI'), 'ir', 'plan/' || pl.id)
      from g join pl on pl.creador = g.id and pl.empieza > now() join app.plan_gente v on v.plan = pl.id and v.creado > now() - interval '12 hours'
      join app.perfiles z on z.id = v.usuario and z.estado = 'activo'
      where 'plan' = any(g.avisa) and g.libre and not exists (select 1 from app.avisados a where a.usuario = g.id and a.clave = 'p:' || pl.id || ':' || v.usuario)
      group by g.id, pl.id, pl.nombre, pl.fecha, pl.hora, pl.empieza)
  select distinct on (t.id) t.id, t.tipo, t.claves, t.hasta, t.datos || jsonb_build_object('tipo', t.tipo)
    from (select * from hora union all select * from mensaje union all select * from plan) t order by t.id, t.orden, t.cuando desc
$$;

-- Lo llama Google Apps Script cada diez minutos: borra los dispositivos que ya no existen y devuelve a cuáles despertar ahora.
create or replace function public.avisos(p_clave text, p_vencidos text[], p_limite int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r text[] := '{}'; n text[]; x record; tope int := greatest(0, least(500, coalesce(p_limite, 0)));
begin
  perform app.con_clave(p_clave);
  delete from app.avisos where endpoint = any(p_vencidos);
  if tope = 0 then return '[]'; end if;
  perform pg_advisory_xact_lock(hashtext('avisos'));
  delete from app.avisados where creado < now() - interval '30 days';
  for x in select * from app.por_avisar() loop
    exit when cardinality(r) >= tope;
    insert into app.avisados (usuario, clave, tipo) select x.usuario, c, x.tipo from unnest(x.claves) c on conflict do nothing;
    with q as (
      update app.avisos v set muestra = (select coalesce(jsonb_agg(e), '[]') from jsonb_array_elements(v.muestra) e where (e->>'hasta')::timestamptz > now()) || jsonb_build_array(x.datos || jsonb_build_object('hasta', x.hasta))
      where v.usuario = x.usuario returning v.endpoint)
    select array_agg(endpoint) into n from q;
    r := r || n;
  end loop;
  -- La frase del día. A quien le acaba de tocar otro aviso, le llega en la próxima vuelta.
  with q as (
    update app.avisos v set enviado = app.hoy(v.usuario) where v.endpoint in (
      select y.endpoint from app.avisos y join app.perfiles p on p.id = y.usuario
      where p.estado = 'activo' and 'dia' = any(p.avisa) and y.endpoint <> all(r) and y.enviado is distinct from app.hoy(p.id) and extract(hour from now() at time zone p.zona) between y.hora and y.hora + 2
      order by y.enviado nulls first limit greatest(0, tope - cardinality(r)))
    returning v.endpoint)
  select r || coalesce(array_agg(endpoint), '{}') into r from q;
  return to_jsonb(r);
end $$;

-- Lo pregunta el celular cuando lo despiertan. Su dirección es larga y al azar: solo la conoce ese dispositivo.
-- Devuelve lo primero que tenga para mostrar y lo saca de la lista. Sin nada, null: le toca la frase del día.
create function public.aviso_para(p_endpoint text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare m jsonb; r jsonb;
begin
  select v.muestra into m from app.avisos v join app.perfiles p on p.id = v.usuario and p.estado = 'activo' where v.endpoint = p_endpoint for update of v;
  if m is null or m = '[]' then return null; end if;
  select coalesce(jsonb_agg(e order by o), '[]') into m from jsonb_array_elements(m) with ordinality t(e, o) where (e->>'hasta')::timestamptz > now();
  r := m->0;
  update app.avisos set muestra = coalesce(m - 0, '[]') where endpoint = p_endpoint;
  return r - 'hasta';
end $$;

-- ───────────── Copia de respaldo ─────────────
-- Qué entra, de lo que no depende de nada a lo que depende de lo anterior. Quedan afuera a propósito: los mensajes entre personas,
-- las direcciones de los avisos, las claves (ajustes) y la auditoría. Los catálogos (deportes, niveles, insignias) vuelven con instalar.sql.
create function app.del_respaldo() returns text[] language sql immutable set search_path = '' as $$
  select '{perfiles,partidos,actividades,partido_jugadores,xp,metas,metas_fijas,insignias_ganadas,grupos,grupo_miembros,competencias,equipos,equipo_miembros,aplausos,ligas,planes,plan_gente,bloqueos,externas,relojes}'::text[]
$$;

-- Lo pide Google Apps Script una vez por día, con la misma clave que los avisos. Todo en una sola consulta: es la foto de un instante.
create function public.respaldo(p_clave text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare s text; r jsonb;
begin
  perform app.con_clave(p_clave);
  select string_agg(format('%L, (select coalesce(jsonb_agg(to_jsonb(t)), ''[]'') from app.%I t)', x, x), ', ') into s from unnest(app.del_respaldo()) x;
  execute 'select jsonb_build_object(''hecho'', now(), ''personas'', (select coalesce(jsonb_agg(jsonb_build_object(''id'', z.id, ''email'', z.email)), ''[]'') from auth.users z join app.perfiles p on p.id = z.id),
    ''reglas'', (select jsonb_agg(to_jsonb(t)) from app.reglas t), ' || s || ')' into r;
  return r;
end $$;

-- Vuelve a poner lo que falte de una copia. No pisa ni borra lo que ya está. Se corre a mano desde el SQL Editor: nadie más puede llamarla.
create function app.restaurar(j jsonb) returns jsonb language plpgsql set search_path = '' as $$
declare t text; cols text; n int; r jsonb := '{}'; supa boolean := exists (select 1 from information_schema.columns where table_schema = 'auth' and table_name = 'users' and column_name = 'instance_id');
begin
  if jsonb_typeof(j->'personas') is distinct from 'array' or jsonb_typeof(j->'perfiles') is distinct from 'array' then raise exception 'Eso no es una copia de MOVE.'; end if;
  -- El ingreso es por código al mail o con Google: alcanza con que la cuenta exista con su mail.
  execute 'insert into auth.users (id, email' || case when supa then ', instance_id, aud, role, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change, email_change_token_new' else '' end
    || ') select (x->>''id'')::uuid, x->>''email''' || case when supa then ', ''00000000-0000-0000-0000-000000000000'', ''authenticated'', ''authenticated'', '''', now(), ''{"provider":"email","providers":["email"]}'', ''{}'', now(), now(), '''', '''', '''', ''''' else '' end
    || ' from jsonb_array_elements($1) x where not exists (select 1 from auth.users u where u.id = (x->>''id'')::uuid)' using j->'personas';
  get diagnostics n = row_count; r := jsonb_build_object('personas', n);
  insert into app.reglas (version, activa, valores, creada) select version, false, valores, creada from jsonb_populate_recordset(null::app.reglas, j->'reglas') on conflict do nothing;
  foreach t in array app.del_respaldo() loop
    -- Solo las columnas que trae la copia: si es vieja, las nuevas toman su valor de siempre.
    select string_agg(quote_ident(c.column_name), ', ') into cols from information_schema.columns c where c.table_schema = 'app' and c.table_name = t and j->t->0 ? c.column_name;
    continue when cols is null;
    execute format('insert into app.%I (%s) overriding system value select %s from jsonb_populate_recordset(null::app.%I, $1) on conflict do nothing', t, cols, cols, t) using j->t;
    get diagnostics n = row_count; r := r || jsonb_build_object(t, n);
  end loop;
  perform setval(pg_get_serial_sequence('app.xp', 'id'), greatest(1, (select max(id) from app.xp)));
  return r;
end $$;

-- ───────────── Permisos ─────────────
drop function app.parche(text, text, text);
alter table app.avisados enable row level security;
revoke all on app.avisados from public, anon, authenticated;
do $$ declare f record; begin
  for f in select p.oid::regprocedure s from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'app' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.s);
  end loop;
  for f in select p.oid::regprocedure s, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('actualizar_perfil','avisar_alta','avisos','aviso_para','respaldo') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.s);
    execute format('grant execute on function %s to %I', f.s, case when f.proname in ('avisos','aviso_para','respaldo') then 'anon' else 'authenticated' end);
  end loop;
end $$;

commit;

select 'Listo: MOVE quedó actualizada.' as resultado;
