-- MOVE · 0003 · Motor de XP (funciones internas, nadie las llama desde la web)

create function app.usuario() returns uuid language plpgsql stable security definer set search_path = '' as $$
declare u uuid := auth.uid(); e text;
begin
  if u is null then raise exception 'Tenés que ingresar para hacer esto.'; end if;
  select estado into e from app.perfiles where id = u;
  if e is null then raise exception 'Primero elegí tu alias.'; end if;
  if e <> 'activo' then raise exception 'Tu cuenta está suspendida. Escribinos si creés que es un error.'; end if;
  return u;
end $$;

create function app.hoy(u uuid) returns date language sql stable set search_path = '' as $$
  select (now() at time zone (select zona from app.perfiles where id = u))::date
$$;

create function app.codigo(largo int) returns text language plpgsql volatile set search_path = '' as $$
declare abc text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; b bytea; s text := '';
begin
  while length(s) < largo loop
    b := uuid_send(gen_random_uuid());
    s := s || substr(abc, 1 + get_byte(b, 0) % 31, 1) || substr(abc, 1 + get_byte(b, 1) % 31, 1)
           || substr(abc, 1 + get_byte(b, 2) % 31, 1) || substr(abc, 1 + get_byte(b, 3) % 31, 1);
  end loop;
  return substr(s, 1, largo);
end $$;

create function app.fin_periodo(p text, i date) returns date language sql immutable set search_path = '' as $$
  select case p when 'semana' then i + 6
                when 'mes' then (i + interval '1 month')::date - 1
                else (i + interval '1 year')::date - 1 end
$$;
create function app.inicio_periodo(p text, f date) returns date language sql immutable set search_path = '' as $$
  select date_trunc(case p when 'semana' then 'week' when 'mes' then 'month' else 'year' end, f::timestamp)::date
$$;

create function app.nivel(x int) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('orden', n.orden, 'nombre', n.nombre, 'lema', n.lema, 'desde', n.desde, 'hasta', s.desde,
    'siguiente', s.nombre,
    'paso', case when s.desde is null then 5 else least(5, 1 + (x - n.desde) * 5 / (s.desde - n.desde)) end)
  from app.niveles n left join app.niveles s on s.orden = n.orden + 1
  where n.desde <= greatest(x, 0) order by n.desde desc limit 1
$$;

create function app.xp_total(u uuid) returns int language sql stable set search_path = '' as $$
  select coalesce(sum(puntos), 0)::int from app.xp where usuario = u
$$;

-- Corazón del sistema: deja la suma de una clave en "esperado" agregando solo la diferencia.
-- Llamarla dos veces no duplica nada; bajar el esperado genera la reversión.
create function app.ajustar_xp(u uuid, k text, f date, m text, esperado int) returns void
language plpgsql set search_path = '' as $$
declare actual int; orig date;
begin
  select coalesce(sum(puntos), 0), min(fecha) into actual, orig from app.xp where usuario = u and clave = k;
  if esperado <> actual then
    insert into app.xp (usuario, fecha, puntos, motivo, clave) values (u, coalesce(orig, f), esperado - actual, m, k);
  end if;
end $$;

create function app.xp_base(regla int, esfuerzo text, minutos int) returns int language sql stable set search_path = '' as $$
  select round(least(minutos, (valores->>'tope_minutos')::int) * (valores->>'por_minuto')::numeric
             * (valores->'factor'->>esfuerzo)::numeric)::int
  from app.reglas where version = regla
$$;

create function app.dias_activos(u uuid, d date, h date) returns table (fecha date, minutos int)
language sql stable set search_path = '' as $$
  select a.fecha, sum(a.minutos)::int from app.actividades a
  where a.usuario = u and a.fecha between d and h group by a.fecha having sum(a.minutos) >= (select (valores->>'dia_activo_minutos')::int from app.reglas where activa)
$$;

create function app.progreso_meta(u uuid, p text, i date, t text) returns int language sql stable set search_path = '' as $$
  select case t
    when 'dias' then (select count(*)::int from app.dias_activos(u, i, app.fin_periodo(p, i)))
    else (select coalesce(sum(minutos), 0)::int from app.actividades where usuario = u and fecha between i and app.fin_periodo(p, i)) end
$$;

-- Más exigente = más estrellas. Días: proporción del período. Minutos: equivalente semanal.
create function app.estrellas(p text, i date, t text, objetivo int) returns int language sql immutable set search_path = '' as $$
  with d as (select (app.fin_periodo(p, i) - i + 1)::numeric dias)
  select case when t = 'dias' then
      case when objetivo / dias < 0.25 then 1 when objetivo / dias < 0.45 then 2
           when objetivo / dias < 0.60 then 3 when objetivo / dias < 0.80 then 4 else 5 end
    else
      case when objetivo * 7 / dias < 75 then 1 when objetivo * 7 / dias < 149.5 then 2
           when objetivo * 7 / dias < 225 then 3 when objetivo * 7 / dias < 300 then 4 else 5 end
    end from d
$$;

create function app.asegurar_metas(u uuid, f date) returns void language sql set search_path = '' as $$
  insert into app.metas (usuario, periodo, inicio, tipo, objetivo, estrellas)
  select u, mf.periodo, i, mf.tipo, o, app.estrellas(mf.periodo, i, mf.tipo, o)
  from app.metas_fijas mf
  cross join lateral (select app.inicio_periodo(mf.periodo, f) i) a
  cross join lateral (select case when mf.tipo = 'dias' then least(mf.objetivo, app.fin_periodo(mf.periodo, i) - i + 1) else mf.objetivo end o) b
  where mf.usuario = u and i >= mf.desde
  on conflict (usuario, periodo, inicio) do nothing
$$;

create function app.evaluar_metas(u uuid, f date) returns void language plpgsql set search_path = '' as $$
declare m record; ok boolean; premio int;
begin
  perform app.asegurar_metas(u, f);
  for m in select * from app.metas where usuario = u and inicio = app.inicio_periodo(periodo, f) loop
    ok := app.progreso_meta(u, m.periodo, m.inicio, m.tipo) >= m.objetivo;
    select (valores->'meta_xp'->>m.periodo)::int * m.estrellas into premio from app.reglas where activa;
    -- una meta ya cumplida conserva el premio con el que se cumplió
    if ok and m.cumplida is null then
      perform app.ajustar_xp(u, 'meta:'||m.periodo||':'||m.id, f, 'meta', premio);
      update app.metas set cumplida = now() where id = m.id;
    elsif not ok and m.cumplida is not null then
      perform app.ajustar_xp(u, 'meta:'||m.periodo||':'||m.id, f, 'meta', 0);
      update app.metas set cumplida = null where id = m.id;
    end if;
  end loop;
end $$;

-- Racha: días activos seguidos, con un descanso por semana que no la corta. Hoy nunca la corta.
create function app.racha(u uuid) returns int language plpgsql stable set search_path = '' as $$
declare h date := app.hoy(u); d date; prim date; n int := 0; usado date := null; act date[];
begin
  select array_agg(fecha), min(fecha) into act, prim from app.dias_activos(u, h - 800, h);
  if act is null then return 0; end if;
  d := case when h = any(act) then h else h - 1 end;
  while d >= prim loop
    if d = any(act) then n := n + 1;
    elsif usado is distinct from date_trunc('week', d::timestamp)::date then usado := date_trunc('week', d::timestamp)::date;
    else exit; end if;
    d := d - 1;
  end loop;
  return n;
end $$;

create function app.salud_semana(u uuid, i date) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'equivalentes', coalesce(sum(case when d.aerobico and a.met >= 6 then a.minutos * 2 when d.aerobico and a.met >= 3 then a.minutos else 0 end), 0),
    'mmeth', round(coalesce(sum(case when d.aerobico then (a.met - 1) * a.minutos / 60 else 0 end), 0), 1),
    'dias_fuerza', count(distinct a.fecha) filter (where d.fuerza),
    'minutos', coalesce(sum(a.minutos), 0),
    'metmin', round(coalesce(sum(a.met * a.minutos), 0)),
    'kcal', round(coalesce(sum(a.kcal_activas), 0)))
  from app.actividades a join app.deportes d on d.id = a.deporte
  where a.usuario = u and a.fecha between i and i + 6
$$;

create function app.dar_insignias(u uuid, f date) returns void language plpgsql set search_path = '' as $$
declare r int := app.racha(u); mins int; dep int; jun int; g text[] := '{}';
begin
  select coalesce(sum(minutos), 0), count(distinct deporte) into mins, dep from app.actividades where usuario = u;
  select count(*) into jun from (select clave from app.xp where usuario = u and motivo = 'juntos' group by clave having sum(puntos) > 0) s;
  if mins > 0 then g := g || 'primera'::text; end if;
  if (select count(*) from app.dias_activos(u, app.inicio_periodo('semana', f), app.inicio_periodo('semana', f) + 6)) >= 3 then g := g || 'tres_dias'::text; end if;
  if r >= 7 then g := g || 'racha7'::text; end if;
  if r >= 30 then g := g || 'racha30'::text; end if;
  if jun >= 1 then g := g || 'juntos1'::text; end if;
  if jun >= 10 then g := g || 'juntos10'::text; end if;
  if dep >= 5 then g := g || 'variado5'::text; end if;
  if dep >= 10 then g := g || 'variado10'::text; end if;
  if mins >= 600 then g := g || 'horas10'::text; end if;
  if mins >= 3000 then g := g || 'horas50'::text; end if;
  if mins >= 6000 then g := g || 'horas100'::text; end if;
  if (app.salud_semana(u, app.inicio_periodo('semana', f))->>'equivalentes')::int >= 150 then g := g || 'oms'::text; end if;
  if exists (select 1 from app.metas where usuario = u and cumplida is not null) then g := g || 'meta1'::text; end if;
  if exists (select 1 from app.metas where usuario = u and cumplida is not null and estrellas = 5) then g := g || 'meta5e'::text; end if;
  insert into app.insignias_ganadas (usuario, insignia) select u, unnest(g) on conflict do nothing;
end $$;

-- Recalcula un día completo de una persona. Es la única puerta por la que entra XP.
create function app.recalcular(u uuid, f date) returns void language plpgsql set search_path = '' as $$
declare a record; base int; acum int := 0; mins int := 0; comun int; v jsonb; bono int;
begin
  perform pg_advisory_xact_lock(hashtext('xp:' || u));
  select valores into v from app.reglas where activa;
  for a in select * from app.actividades where usuario = u and fecha = f order by creada, id loop
    base := greatest(0, least(app.xp_base(a.regla, a.esfuerzo, a.minutos), (v->>'tope_diario')::int - acum));
    acum := acum + base; mins := mins + a.minutos;
    perform app.ajustar_xp(u, 'act:' || a.id, f, 'actividad', base);
    bono := 0;
    if a.partido is not null and exists (select 1 from app.partido_jugadores where actividad = a.id and confirmado) then
      select max(o.minutos) into comun from app.partido_jugadores j join app.actividades o on o.id = j.actividad
        where j.partido = a.partido and j.usuario <> u and j.confirmado;
      if comun is not null then bono := least(base, app.xp_base(a.regla, a.esfuerzo, least(a.minutos, comun))); end if;
    end if;
    perform app.ajustar_xp(u, 'jun:' || a.id, f, 'juntos', bono);
  end loop;
  perform app.ajustar_xp(u, 'dia:' || f, f, 'dia', case when mins >= (v->>'dia_activo_minutos')::int then (v->>'dia_activo')::int else 0 end);
  perform app.evaluar_metas(u, f);
  perform app.dar_insignias(u, f);
end $$;

create function app.comparten_grupo(a uuid, b uuid) returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from app.grupo_miembros x join app.grupo_miembros y on y.grupo = x.grupo where x.usuario = a and y.usuario = b)
$$;
create function app.puede_ver(quien uuid, a uuid) returns boolean language sql stable set search_path = '' as $$
  select quien = a or exists (select 1 from app.perfiles p where p.id = a and p.estado = 'activo'
    and (p.comparte = 'todos' or (p.comparte = 'grupos' and app.comparten_grupo(quien, a))))
$$;

create function app.ficha(u uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', id, 'alias', alias, 'color', color, 'pose', pose) from app.perfiles where id = u
$$;

create function app.actividad_json(a app.actividades) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', a.id, 'deporte', a.deporte, 'nombre', d.nombre, 'pose', d.pose, 'esfuerzo', a.esfuerzo,
    'minutos', a.minutos, 'fecha', a.fecha, 'met', a.met, 'kcal', round(a.kcal_activas), 'kcal_brutas', round(a.kcal_brutas),
    'xp', (select coalesce(sum(puntos), 0) from app.xp where usuario = a.usuario and clave in ('act:'||a.id, 'jun:'||a.id)),
    'juntos', (select coalesce(sum(puntos), 0) > 0 from app.xp where usuario = a.usuario and clave = 'jun:'||a.id),
    'partido', (select codigo from app.partidos where id = a.partido))
  from app.deportes d where d.id = a.deporte
$$;

create function app.insertar_actividad(u uuid, d text, e text, mins int, f date, k uuid, p uuid) returns uuid
language plpgsql set search_path = '' as $$
declare m numeric; kg numeric; r int; v jsonb; nuevo uuid; h date := app.hoy(u);
begin
  select version, valores into r, v from app.reglas where activa;
  if mins is null or mins < 1 or mins > 600 then raise exception 'El tiempo tiene que estar entre 1 minuto y 10 horas.'; end if;
  if f > h then raise exception 'Todavía no llegó ese día.'; end if;
  if f < h - (v->>'dias_atras')::int then raise exception 'Podés cargar hasta % días para atrás.', v->>'dias_atras'; end if;
  if (select coalesce(sum(minutos), 0) + mins from app.actividades where usuario = u and fecha = f) > 1440 then
    raise exception 'Ese día ya suma más de 24 horas de actividad.'; end if;
  select dm.met into m from app.deporte_met dm join app.deportes dd on dd.id = dm.deporte where dm.deporte = d and dm.esfuerzo = e and dd.activo;
  if m is null then raise exception 'Elegí un deporte y un esfuerzo de la lista.'; end if;
  select coalesce(peso_kg, (v->>'peso_ref')::numeric) into kg from app.perfiles where id = u;
  insert into app.actividades (usuario, deporte, esfuerzo, minutos, fecha, met, kcal_activas, kcal_brutas, kcal_ref, regla, partido, clave)
  values (u, d, e, mins, f, m, greatest(m - 1, 0) * 3.5 * kg * mins / 200, m * 3.5 * kg * mins / 200,
          greatest(m - 1, 0) * 3.5 * (v->>'peso_ref')::numeric * mins / 200, r, p, k)
  on conflict (usuario, clave) do nothing returning id into nuevo;
  return nuevo;
end $$;

do $$ declare f record; begin
  for f in select p.oid::regprocedure s from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'app' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.s);
  end loop;
end $$;
