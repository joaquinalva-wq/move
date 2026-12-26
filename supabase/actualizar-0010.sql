-- MOVE · Actualización 0010. Se corre UNA sola vez, en la base que ya está andando. No toca lo que la gente cargó.
-- Archivo generado con "npm run sql" a partir de supabase/migrations: no editarlo a mano.
-- Va todo junto en una transacción: si algo falla, no queda nada a medio actualizar.
begin;

-- MOVE · 0010 · No todo es competir: grupos en modo equipo, equipos que compiten y la comunidad entera sumando.
-- El modo de un grupo cambia lo que se muestra, nunca cómo se calculan las calorías. Ganar no da ningún premio.

do $$ begin
  if to_regclass('app.bandos') is not null then raise exception 'Esta actualización ya está hecha: no hace falta pegarla de nuevo.'; end if;
  if to_regclass('app.programas') is null then raise exception 'Antes de esta falta pegar la actualización 0009.'; end if;
end $$;

create function app.parche(fn text, viejo text, nuevo text) returns void language plpgsql set search_path = '' as $$
declare d text;
begin
  select pg_get_functiondef(p.oid) into d from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname || '.' || p.proname = fn;
  if d is null or position(viejo in d) = 0 then raise exception 'No se pudo actualizar %: avisá antes de seguir.', fn; end if;
  execute replace(d, viejo, nuevo);
end $$;
select app.parche('public.yo', '''base'', 9,', '''base'', 10,');

-- ───────────── Modos ─────────────
-- competencia: cada uno por su cuenta, con ranking · equipo: se suma todo y no hay puestos · equipos: equipos dentro del grupo, comparados por promedio.
alter table app.grupos add column modo text not null default 'competencia' check (modo in ('competencia','equipo','equipos'));
create table app.bandos (
  id uuid primary key default gen_random_uuid(),
  grupo uuid not null references app.grupos on delete cascade,
  nombre text not null check (char_length(nombre) between 2 and 30),
  orden int not null,
  unique (grupo, orden)
);
alter table app.grupo_miembros add column bando uuid references app.bandos on delete set null;
create index gm_bando on app.grupo_miembros (bando);

-- Quien no tiene equipo va al que tiene menos gente, por orden de llegada.
create function app.repartir(g uuid) returns void language plpgsql set search_path = '' as $$
declare m uuid;
begin
  perform pg_advisory_xact_lock(hashtext('bandos:' || g));
  for m in select usuario from app.grupo_miembros where grupo = g and bando is null order by desde, usuario loop
    update app.grupo_miembros set bando = (select b.id from app.bandos b where b.grupo = g
      order by (select count(*) from app.grupo_miembros x where x.bando = b.id), b.orden limit 1) where grupo = g and usuario = m;
  end loop;
end $$;

create function app.poner_modo(g uuid, m text, nombres text[]) returns void language plpgsql set search_path = '' as $$
declare n text[];
begin
  if m is null or m not in ('competencia','equipo','equipos') then raise exception 'Elegí cómo quieren jugar.'; end if;
  update app.grupos set modo = m where id = g;
  if m <> 'equipos' then return; end if;
  n := array(select btrim(x) from unnest(nombres) with ordinality t(x, i) where btrim(coalesce(x, '')) <> '' order by i);
  if cardinality(n) not between 2 and 4 then raise exception 'Hacen falta entre 2 y 4 equipos, cada uno con su nombre.'; end if;
  if exists (select 1 from unnest(n) x where char_length(x) not between 2 and 30) then raise exception 'El nombre de cada equipo lleva entre 2 y 30 letras.'; end if;
  if (select count(distinct lower(x)) from unnest(n) x) < cardinality(n) then raise exception 'Hay dos equipos con el mismo nombre.'; end if;
  delete from app.bandos where grupo = g and orden > cardinality(n);
  insert into app.bandos (grupo, nombre, orden) select g, x, i from unnest(n) with ordinality t(x, i)
    on conflict (grupo, orden) do update set nombre = excluded.nombre;
  perform app.repartir(g);
end $$;

drop function public.crear_grupo(text, boolean, text, text);
create function public.crear_grupo(p_nombre text, p_publico boolean, p_tipo text, p_color text, p_modo text default null, p_equipos text[] default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); g app.grupos;
begin
  if char_length(btrim(coalesce(p_nombre, ''))) not between 3 and 40 then raise exception 'El nombre lleva entre 3 y 40 letras.'; end if;
  if (select count(*) from app.grupos where duenio = u) >= 20 then raise exception 'Llegaste al máximo de 20 grupos creados.'; end if;
  insert into app.grupos (nombre, codigo, publico, tipo, color, duenio)
  values (btrim(p_nombre), app.codigo(8), coalesce(p_publico, false), case when p_tipo in ('empresa','colegio') then p_tipo else 'grupo' end, left(coalesce(p_color, 'indigo'), 20), u) returning * into g;
  insert into app.grupo_miembros (grupo, usuario) values (g.id, u);
  perform app.poner_modo(g.id, coalesce(p_modo, 'competencia'), p_equipos);
  select * into g from app.grupos where id = g.id;
  return to_jsonb(g);
end $$;

create function public.cambiar_modo(p_grupo uuid, p_modo text, p_equipos text[] default null) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario();
begin
  if not exists (select 1 from app.grupos where id = p_grupo and duenio = u) then raise exception 'Solo quien creó el grupo puede cambiar el modo.'; end if;
  perform app.poner_modo(p_grupo, p_modo, p_equipos);
end $$;

-- Cada uno elige su equipo; quien creó el grupo puede acomodar a cualquiera.
create function public.elegir_equipo(p_grupo uuid, p_usuario uuid, p_equipo uuid) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario();
begin
  if p_usuario is distinct from u and not exists (select 1 from app.grupos where id = p_grupo and duenio = u) then raise exception 'Solo quien creó el grupo puede cambiar de equipo a otra persona.'; end if;
  if not exists (select 1 from app.bandos b join app.grupos g on g.id = b.grupo where b.id = p_equipo and b.grupo = p_grupo and g.modo = 'equipos') then raise exception 'Ese equipo ya no existe.'; end if;
  update app.grupo_miembros set bando = p_equipo where grupo = p_grupo and usuario = p_usuario;
  if not found then raise exception 'Esa persona no es parte del grupo.'; end if;
end $$;

select app.parche('public.unirse_grupo', '  return jsonb_build_object', '  if g.modo = ''equipos'' then perform app.repartir(g.id); end if;
  return jsonb_build_object');
select app.parche('public.invitacion', '''nombre'', g.nombre, ''miembros''', '''nombre'', g.nombre, ''modo'', g.modo, ''miembros''');
select app.parche('public.mis_grupos', 'select g.id, g.nombre, g.codigo, g.color,', 'select g.id, g.nombre, g.codigo, g.color, g.modo,');

-- ───────────── Entre todos: totales y promedios ─────────────
-- Suma de un conjunto de personas entre dos fechas. Solo totales: nada de acá identifica a nadie.
create function app.suma(q uuid[], d date, h date) returns jsonb language sql stable set search_path = '' as $$
  with a as (select a.usuario, a.fecha, a.minutos, (case when z.aerobico and a.met >= 6 then a.minutos * 2 when z.aerobico and a.met >= 3 then a.minutos else 0 end) eq
      from app.actividades a join app.deportes z on z.id = a.deporte where a.usuario = any(q) and a.fecha between d and h)
  select jsonb_build_object('activas', (select count(distinct usuario) from a), 'actividades', (select count(*) from a), 'minutos', (select coalesce(sum(minutos), 0) from a),
    'kcal', (select coalesce(sum(puntos), 0) from app.xp where usuario = any(q) and fecha between d and h),
    'dias', (select count(*) from (select 1 from a group by usuario, fecha having sum(minutos) >= (select (valores->>'dia_activo_minutos')::int from app.reglas where activa)) t),
    'oms', (select count(*) from (select 1 from a group by usuario, app.inicio_periodo('semana', fecha) having sum(eq) >= 150) t))
$$;

create function app.conjunto(q uuid[], periodo text, f date) returns jsonb language plpgsql stable set search_path = '' as $$
declare s date := app.inicio_periodo('semana', f); d date; antes date; n int := coalesce(cardinality(q), 0);
begin
  d := case when periodo = 'siempre' then date '2000-01-01' else app.inicio_periodo(periodo, f) end;
  if periodo <> 'siempre' then antes := app.inicio_periodo(periodo, d - 1); end if;
  return jsonb_build_object('periodo', periodo, 'personas', n, 'ahora', app.suma(q, d, f + 1),
    -- El período anterior hasta la misma altura, para no comparar un martes con una semana entera.
    'antes', case when antes is not null then app.suma(q, antes, least(d - 1, antes + (f - d))) end,
    -- Ritmo de las últimas 4 semanas completas: minutos moderados equivalentes por persona y por semana.
    'ritmo', case when n > 0 then (select round(sum(case when a.met >= 6 then a.minutos * 2 else a.minutos end) / 4.0 / n) from app.actividades a join app.deportes z on z.id = a.deporte
      where z.aerobico and a.met >= 3 and a.usuario = any(q) and a.fecha between s - 28 and s - 1) end,
    'metas', (select jsonb_build_object('puestas', count(*), 'cumplidas', count(cumplida), 'personas', count(distinct usuario) filter (where cumplida is not null)) from app.metas where usuario = any(q) and inicio between d and f),
    'juntos', (select count(*) from (select j.partido from app.partido_jugadores j join app.actividades a on a.id = j.actividad where j.confirmado and j.usuario = any(q) and a.fecha between d and f + 1 group by 1 having count(*) >= 2) t),
    'aplausos', (select count(*) from app.aplausos p join app.actividades a on a.id = p.actividad where p.usuario = any(q) and a.usuario = any(q) and p.usuario <> a.usuario and a.fecha between d and f + 1),
    'semanas', (select jsonb_agg(jsonb_build_object('inicio', w::date, 'minutos', (select coalesce(sum(minutos), 0) from app.actividades where usuario = any(q) and fecha between w::date and w::date + 6)) order by w)
      from generate_series((s - 49)::timestamp, s::timestamp, interval '7 days') w));
end $$;

-- Los equipos de un grupo, por promedio de calorías por persona: así no gana el que tiene más gente.
create function app.marcador(u uuid, g uuid, periodo text, f date) returns jsonb language sql stable set search_path = '' as $$
  with m as (select gm.bando, gm.usuario from app.grupo_miembros gm join app.perfiles p on p.id = gm.usuario where gm.grupo = g and p.estado = 'activo'),
    t as (select b.id, b.nombre, b.orden, (select count(*)::int from m where m.bando = b.id) personas,
        app.suma(array(select m.usuario from m where m.bando = b.id), case when periodo = 'siempre' then date '2000-01-01' else app.inicio_periodo(periodo, f) end, f + 1) s
      from app.bandos b where b.grupo = g),
    r as (select t.*, case when personas > 0 then round((s->>'kcal')::numeric / personas)::int else 0 end promedio from t)
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nombre', nombre, 'orden', orden, 'personas', personas, 'promedio', promedio, 'kcal', s->'kcal', 'minutos', s->'minutos', 'dias', s->'dias', 'activas', s->'activas',
    'puesto', (select count(*) + 1 from r o where o.promedio > r.promedio), 'mio', exists (select 1 from m where m.bando = r.id and m.usuario = u)) order by promedio desc, orden), '[]') from r
$$;

-- Sin grupo: todos los que están en el ranking general. Con grupo: sus integrantes, por orden alfabético y sin puestos.
create function public.entre_todos(p_grupo uuid, p_periodo text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := app.usuario(); f date := app.hoy(u); q uuid[]; g app.grupos; d date;
begin
  if p_periodo is null or p_periodo not in ('semana','mes','anio','siempre') then raise exception 'Período no válido.'; end if;
  if p_grupo is null then
    select array_agg(id) into q from app.perfiles where estado = 'activo' and (en_ranking or id = u);
    return app.conjunto(q, p_periodo, f);
  end if;
  if not exists (select 1 from app.grupo_miembros where grupo = p_grupo and usuario = u) then raise exception 'No sos parte de ese grupo.'; end if;
  select * into g from app.grupos where id = p_grupo;
  select array_agg(m.usuario) into q from app.grupo_miembros m join app.perfiles p on p.id = m.usuario where m.grupo = p_grupo and p.estado = 'activo';
  d := case when p_periodo = 'siempre' then date '2000-01-01' else app.inicio_periodo(p_periodo, f) end;
  return app.conjunto(q, p_periodo, f) || jsonb_build_object('modo', g.modo,
    'integrantes', (select jsonb_agg(app.ficha(m.usuario) || jsonb_build_object('soy_yo', m.usuario = u, 'equipo', m.bando, 'dias', t.valor) order by lower(p.alias), p.id)
      from app.tabla(q, d, f + 1, 'dias', p_periodo) t join app.grupo_miembros m on m.usuario = t.usuario and m.grupo = p_grupo join app.perfiles p on p.id = t.usuario),
    'equipos', case when g.modo = 'equipos' then app.marcador(u, p_grupo, p_periodo, f) end);
end $$;

-- La pantalla grande muestra lo que corresponde a cada modo.
select app.parche('public.tv', '''nombre'', g.nombre,', '''nombre'', g.nombre, ''modo'', g.modo, ''equipos'', case when g.modo = ''equipos'' then app.marcador(u, p_grupo, ''semana'', h) end,
    ''conjunto'', app.conjunto(array(select m.usuario from app.grupo_miembros m join app.perfiles p on p.id = m.usuario where m.grupo = p_grupo and p.estado = ''activo''), ''semana'', h),');

-- ───────────── Respaldo y permisos ─────────────
select app.parche('app.del_respaldo', 'grupos,grupo_miembros', 'grupos,bandos,grupo_miembros');

drop function app.parche(text, text, text);
alter table app.bandos enable row level security;
revoke all on app.bandos from public, anon, authenticated;
do $$ declare f record; begin
  for f in select p.oid::regprocedure s from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'app' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.s);
  end loop;
  for f in select p.oid::regprocedure s from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('crear_grupo','cambiar_modo','elegir_equipo','entre_todos') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.s);
    execute format('grant execute on function %s to authenticated', f.s);
  end loop;
end $$;

commit;

select 'Listo: MOVE quedó actualizada.' as resultado;
