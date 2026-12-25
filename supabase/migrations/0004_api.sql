-- MOVE · 0004 · Funciones que usa la web. Son la única puerta de entrada a los datos.

-- ───────────── Perfil ─────────────
create function public.yo() returns jsonb language sql stable security definer set search_path = '' as $$
  select to_jsonb(p) - 'recordado' || jsonb_build_object('xp', app.xp_total(p.id), 'nivel', app.nivel(app.xp_total(p.id)), 'racha', app.racha(p.id),
      -- clave: la pública de los avisos (vacía si todavía no se configuraron) · hora: la elegida, si tiene algún dispositivo avisando
      'avisos', jsonb_build_object('clave', (select valor from app.ajustes where clave = 'aviso_clave_publica'), 'hora', (select max(hora) from app.avisos where usuario = p.id)))
  from app.perfiles p where p.id = auth.uid()
$$;

create function public.crear_perfil(p_alias text, p_en_ranking boolean, p_color text, p_pose text, p_zona text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); a text := btrim(p_alias);
begin
  if u is null then raise exception 'Tenés que ingresar primero.'; end if;
  if not exists (select 1 from auth.users where id = u) then raise exception 'Esa cuenta ya no existe. Entrá de nuevo.'; end if;
  if a is null or a !~ '^[[:alnum:]_.áéíóúüñÁÉÍÓÚÜÑ-]{3,20}$' then
    raise exception 'El alias lleva entre 3 y 20 letras o números, sin espacios.'; end if;
  if exists (select 1 from app.perfiles where lower(alias) = lower(a)) then raise exception 'Ese alias ya está tomado. Probá con otro.'; end if;
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = p_zona) then p_zona := 'America/Argentina/Buenos_Aires'; end if;
  insert into app.perfiles (id, alias, en_ranking, color, pose, zona)
  values (u, a, coalesce(p_en_ranking, false), left(coalesce(p_color, 'indigo'), 20), left(coalesce(p_pose, 'correr'), 20), p_zona);
  return public.yo();
end $$;

create function public.actualizar_perfil(p_cambios jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); c jsonb := p_cambios; a text := btrim(c->>'alias');
begin
  if a is not null then
    if a !~ '^[[:alnum:]_.áéíóúüñÁÉÍÓÚÜÑ-]{3,20}$' then raise exception 'El alias lleva entre 3 y 20 letras o números, sin espacios.'; end if;
    if exists (select 1 from app.perfiles where lower(alias) = lower(a) and id <> u) then raise exception 'Ese alias ya está tomado. Probá con otro.'; end if;
  end if;
  if (c->>'peso_kg')::numeric not between 20 and 350 then raise exception 'Revisá el peso: tiene que estar entre 20 y 350 kg.'; end if;
  if c ? 'comparte' and c->>'comparte' not in ('todos','grupos','nadie') then raise exception 'Opción no válida.'; end if;
  update app.perfiles set
    alias = coalesce(a, alias), color = coalesce(left(c->>'color', 20), color), pose = coalesce(left(c->>'pose', 20), pose),
    peso_kg = case when c ? 'peso_kg' then (c->>'peso_kg')::numeric else peso_kg end,
    en_ranking = coalesce((c->>'en_ranking')::boolean, en_ranking), comparte = coalesce(c->>'comparte', comparte),
    recordatorio = coalesce((c->>'recordatorio')::boolean, recordatorio)
  where id = u;
  return public.yo();
end $$;

create function public.exportar_datos() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := app.usuario();
begin
  return jsonb_build_object('perfil', public.yo(),
    'actividades', (select coalesce(jsonb_agg(app.actividad_json(a) order by a.fecha), '[]') from app.actividades a where a.usuario = u),
    'xp', (select coalesce(jsonb_agg(jsonb_build_object('fecha', fecha, 'puntos', puntos, 'motivo', motivo) order by id), '[]') from app.xp where usuario = u),
    'metas', (select coalesce(jsonb_agg(to_jsonb(m) - 'usuario' order by inicio), '[]') from app.metas m where m.usuario = u));
end $$;

-- Si se va quien creó un grupo o una competencia, queda a cargo otro integrante.
create function app.heredar() returns trigger language plpgsql set search_path = '' as $$
begin
  update app.grupos g set duenio = (select usuario from app.grupo_miembros where grupo = g.id and usuario <> old.id order by desde limit 1)
    where g.duenio = old.id and exists (select 1 from app.grupo_miembros where grupo = g.id and usuario <> old.id);
  update app.competencias c set duenio = (select usuario from app.equipo_miembros where competencia = c.id and usuario <> old.id limit 1)
    where c.duenio = old.id and exists (select 1 from app.equipo_miembros where competencia = c.id and usuario <> old.id);
  return old;
end $$;
revoke all on function app.heredar() from public, anon, authenticated;
create trigger heredar before delete on app.perfiles for each row execute function app.heredar();

create function public.borrar_cuenta(p_alias text) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid();
begin
  if not exists (select 1 from app.perfiles where id = u and lower(alias) = lower(btrim(p_alias))) then
    raise exception 'Escribí tu alias tal cual para confirmar.'; end if;
  delete from auth.users where id = u;
end $$;

-- ───────────── Catálogo ─────────────
create function public.catalogo() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'deportes', (select jsonb_agg(to_jsonb(d) || jsonb_build_object('met', (select jsonb_object_agg(esfuerzo, jsonb_build_object('valor', met, 'codigo', codigo)) from app.deporte_met where deporte = d.id)) order by d.orden) from app.deportes d where d.activo),
    'niveles', (select jsonb_agg(to_jsonb(n) order by orden) from app.niveles n),
    'insignias', (select jsonb_agg(to_jsonb(i) order by orden) from app.insignias i),
    'reglas', (select valores from app.reglas where activa))
$$;

-- ───────────── Actividades ─────────────
create function app.foto(u uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('xp', app.xp_total(u), 'nivel', app.nivel(app.xp_total(u)),
    'insignias', (select coalesce(jsonb_agg(insignia), '[]') from app.insignias_ganadas where usuario = u),
    'metas', (select coalesce(jsonb_agg(id), '[]') from app.metas where usuario = u and cumplida is not null),
    'linea', (select coalesce(max(id), 0) from app.xp where usuario = u))
$$;
create function app.resultado(u uuid, antes jsonb, act uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('antes', antes->'xp', 'ahora', app.xp_total(u),
    'ganado', app.xp_total(u) - (antes->>'xp')::int,
    'nivel_antes', antes->'nivel', 'nivel', app.nivel(app.xp_total(u)), 'racha', app.racha(u),
    'detalle', (select coalesce(jsonb_agg(jsonb_build_object('motivo', motivo, 'puntos', puntos) order by id), '[]') from app.xp where usuario = u and id > (antes->>'linea')::bigint),
    'insignias', (select coalesce(jsonb_agg(to_jsonb(i)), '[]') from app.insignias_ganadas g join app.insignias i on i.id = g.insignia where g.usuario = u and not (antes->'insignias') ? g.insignia),
    'metas', (select coalesce(jsonb_agg(jsonb_build_object('periodo', periodo, 'estrellas', estrellas, 'objetivo', objetivo, 'tipo', tipo)), '[]') from app.metas where usuario = u and cumplida is not null and not (antes->'metas') ? id::text),
    'actividad', (select app.actividad_json(a) from app.actividades a where a.id = act))
$$;

create function public.cargar_actividad(p_deporte text, p_esfuerzo text, p_minutos int, p_fecha date, p_clave uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); antes jsonb; n uuid; f date := coalesce(p_fecha, app.hoy(u));
begin
  perform pg_advisory_xact_lock(hashtext('xp:' || u));
  antes := app.foto(u);
  n := app.insertar_actividad(u, p_deporte, p_esfuerzo, p_minutos, f, coalesce(p_clave, gen_random_uuid()), null);
  if n is null then select id into n from app.actividades where usuario = u and clave = p_clave;
  else perform app.recalcular(u, f); end if;
  return app.resultado(u, antes, n);
end $$;

create function public.borrar_actividad(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); a app.actividades; o record;
begin
  select * into a from app.actividades where id = p_id and usuario = u;
  if a.id is null then raise exception 'No encontramos esa actividad.'; end if;
  perform pg_advisory_xact_lock(hashtext('xp:' || u));
  perform app.ajustar_xp(u, 'act:' || a.id, a.fecha, 'actividad', 0);
  perform app.ajustar_xp(u, 'jun:' || a.id, a.fecha, 'juntos', 0);
  delete from app.partido_jugadores where actividad = a.id;
  delete from app.actividades where id = a.id;
  perform app.recalcular(u, a.fecha);
  -- si era compartida, el ×2 de los demás depende de que siga habiendo alguien más
  if a.partido is not null then
    for o in select usuario from app.partido_jugadores where partido = a.partido loop perform app.recalcular(o.usuario, a.fecha); end loop;
  end if;
end $$;

create function public.historial(p_antes date, p_limite int) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(app.actividad_json(t.a) order by (t.a).fecha desc, (t.a).creada desc), '[]') from (
    select a from app.actividades a where a.usuario = app.usuario() and (p_antes is null or a.fecha < p_antes)
    order by a.fecha desc, a.creada desc limit least(coalesce(p_limite, 60), 200)) t
$$;

-- ───────────── Jugar juntos (×2) ─────────────
create function public.crear_partido(p_actividad uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); a app.actividades; p app.partidos;
begin
  select * into a from app.actividades where id = p_actividad and usuario = u;
  if a.id is null then raise exception 'No encontramos esa actividad.'; end if;
  if a.partido is null then
    insert into app.partidos (codigo, creador, deporte, fecha) values (app.codigo(8), u, a.deporte, a.fecha) returning * into p;
    update app.actividades set partido = p.id where id = a.id;
    insert into app.partido_jugadores values (p.id, u, a.id, true);
  end if;
  return (select jsonb_build_object('codigo', codigo) from app.partidos where id = coalesce(p.id, a.partido));
end $$;

create function public.ver_partido(p_codigo text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := app.usuario(); p app.partidos;
begin
  select * into p from app.partidos where codigo = upper(btrim(p_codigo));
  if p.id is null then raise exception 'Ese enlace no corresponde a ninguna actividad.'; end if;
  return jsonb_build_object('codigo', p.codigo, 'deporte', p.deporte, 'fecha', p.fecha, 'creador', app.ficha(p.creador), 'soy_creador', p.creador = u,
    'minutos', (select a.minutos from app.partido_jugadores j join app.actividades a on a.id = j.actividad where j.partido = p.id and j.usuario = p.creador),
    'esfuerzo', (select a.esfuerzo from app.partido_jugadores j join app.actividades a on a.id = j.actividad where j.partido = p.id and j.usuario = p.creador),
    'ya_estoy', exists (select 1 from app.partido_jugadores where partido = p.id and usuario = u),
    'jugadores', case when p.creador = u or exists (select 1 from app.partido_jugadores where partido = p.id and usuario = u)
      then (select coalesce(jsonb_agg(app.ficha(j.usuario) || jsonb_build_object('confirmado', j.confirmado, 'minutos', a.minutos)), '[]') from app.partido_jugadores j join app.actividades a on a.id = j.actividad where j.partido = p.id) end);
end $$;

-- Quien se suma carga lo suyo (esa es su confirmación). Falta que el creador diga "sí, jugó conmigo".
create function public.sumarse_partido(p_codigo text, p_esfuerzo text, p_minutos int, p_clave uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); p app.partidos; n uuid; antes jsonb;
begin
  select * into p from app.partidos where codigo = upper(btrim(p_codigo));
  if p.id is null then raise exception 'Ese enlace no corresponde a ninguna actividad.'; end if;
  if exists (select 1 from app.partido_jugadores where partido = p.id and usuario = u) then raise exception 'Ya estás en esta actividad.'; end if;
  if (select count(*) from app.partido_jugadores where partido = p.id) >= 40 then raise exception 'Esta actividad ya está completa.'; end if;
  perform pg_advisory_xact_lock(hashtext('xp:' || u));
  antes := app.foto(u);
  n := app.insertar_actividad(u, p.deporte, p_esfuerzo, p_minutos, p.fecha, coalesce(p_clave, gen_random_uuid()), p.id);
  if n is not null then
    insert into app.partido_jugadores values (p.id, u, n, false);
    perform app.recalcular(u, p.fecha);
  end if;
  return app.resultado(u, antes, n);
end $$;

create function public.responder_partido(p_codigo text, p_usuario uuid, p_ok boolean) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); p app.partidos; j record;
begin
  select * into p from app.partidos where codigo = p_codigo and creador = u;
  if p.id is null then raise exception 'Solo quien creó la actividad puede confirmar.'; end if;
  if p_usuario = u then raise exception 'No podés confirmarte a vos mismo.'; end if;
  if p_ok then
    update app.partido_jugadores set confirmado = true where partido = p.id and usuario = p_usuario;
  else
    update app.actividades set partido = null where partido = p.id and usuario = p_usuario;
    delete from app.partido_jugadores where partido = p.id and usuario = p_usuario;
    perform app.recalcular(p_usuario, p.fecha);
  end if;
  for j in select usuario from app.partido_jugadores where partido = p.id order by usuario loop perform app.recalcular(j.usuario, p.fecha); end loop;
end $$;

-- ───────────── Metas ─────────────
create function app.meta_json(m app.metas) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', m.id, 'periodo', m.periodo, 'inicio', m.inicio, 'fin', app.fin_periodo(m.periodo, m.inicio), 'tipo', m.tipo,
    'objetivo', m.objetivo, 'estrellas', m.estrellas, 'cumplida', m.cumplida is not null, 'progreso', app.progreso_meta(m.usuario, m.periodo, m.inicio, m.tipo),
    'premio', (select (valores->'meta_xp'->>m.periodo)::int * m.estrellas from app.reglas where activa))
$$;

create function public.mis_metas() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); h date := app.hoy(u);
begin
  perform app.asegurar_metas(u, h);
  return jsonb_build_object('hoy', h,
    'metas', (select coalesce(jsonb_agg(app.meta_json(m) order by m.inicio desc), '[]') from app.metas m where m.usuario = u and m.inicio >= h - 400),
    'fijas', (select coalesce(jsonb_object_agg(periodo, jsonb_build_object('tipo', tipo, 'objetivo', objetivo)), '{}') from app.metas_fijas where usuario = u),
    'estrellas', (select coalesce(sum(estrellas), 0) from app.metas where usuario = u and cumplida is not null));
end $$;

create function public.simular_meta(p_periodo text, p_inicio date, p_tipo text, p_objetivo int) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('estrellas', e, 'premio', e * (valores->'meta_xp'->>p_periodo)::int)
  from app.reglas, lateral (select app.estrellas(p_periodo, app.inicio_periodo(p_periodo, p_inicio), p_tipo, p_objetivo) e) x where activa
$$;

create function public.fijar_meta(p_periodo text, p_inicio date, p_tipo text, p_objetivo int, p_repetir boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); h date := app.hoy(u); i date; f date; largo int; alta date; ya app.metas; va int; quedan int;
begin
  if p_periodo not in ('semana','mes','anio') or p_tipo not in ('dias','minutos') then raise exception 'Meta no válida.'; end if;
  i := app.inicio_periodo(p_periodo, coalesce(p_inicio, h)); f := app.fin_periodo(p_periodo, i); largo := f - i + 1;
  if f < h then raise exception 'Ese período ya terminó.'; end if;
  if i > h + 400 then raise exception 'Elegí un período más cercano.'; end if;
  if p_objetivo is null or p_objetivo < 1 or (p_tipo = 'dias' and p_objetivo > largo) or (p_tipo = 'minutos' and p_objetivo > largo * 300) then
    raise exception 'Revisá el número de la meta.'; end if;
  -- Piso de una vez por semana: sin esto, 'un día en el año' valdría el premio anual.
  if p_objetivo < (case p_tipo when 'dias' then 1 else 30 end) * (case p_periodo when 'semana' then 1 when 'mes' then 4 else 52 end) then
    raise exception 'Esa meta es muy baja: poné al menos %.', case when p_tipo = 'dias' then 'un día activo por semana' else '30 minutos por semana' end; end if;
  perform pg_advisory_xact_lock(hashtext('xp:' || u));
  select * into ya from app.metas where usuario = u and periodo = p_periodo and inicio = i;
  if ya.cumplida is not null then raise exception 'Esta meta ya la cumpliste. La próxima la podés subir.'; end if;
  -- Una meta es un compromiso: se fija en la primera mitad. Quien recién llega, puede en cualquier momento.
  select (creado at time zone zona)::date into alta from app.perfiles where id = u;
  if h - i >= (largo + 1) / 2 and alta < i then
    raise exception 'Ya pasó la mitad del período. Fijá la meta del próximo.'; end if;
  va := app.progreso_meta(u, p_periodo, i, p_tipo); quedan := f - greatest(h, i) + 1;
  if va >= p_objetivo then raise exception 'Con lo que ya hiciste, esa meta está cumplida. Subila un poco.'; end if;
  if p_objetivo - va > quedan * (case p_tipo when 'dias' then 1 else 300 end) then
    raise exception 'Ya no quedan días suficientes. Fijá la meta del próximo período.'; end if;
  insert into app.metas (usuario, periodo, inicio, tipo, objetivo, estrellas)
  values (u, p_periodo, i, p_tipo, p_objetivo, app.estrellas(p_periodo, i, p_tipo, p_objetivo))
  on conflict (usuario, periodo, inicio) do update set tipo = excluded.tipo, objetivo = excluded.objetivo, estrellas = excluded.estrellas;
  if p_repetir then
    insert into app.metas_fijas values (u, p_periodo, p_tipo, p_objetivo, i)
    on conflict (usuario, periodo) do update set tipo = excluded.tipo, objetivo = excluded.objetivo, desde = excluded.desde;
  elsif p_repetir is false and i <= h then
    delete from app.metas_fijas where usuario = u and periodo = p_periodo;
  end if;
  if i <= h then perform app.evaluar_metas(u, h); perform app.dar_insignias(u, h); end if;
  return public.mis_metas();
end $$;

-- ───────────── Inicio y estadísticas ─────────────
create function public.inicio() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); h date := app.hoy(u); s date := app.inicio_periodo('semana', h);
begin
  perform app.asegurar_metas(u, h);
  return public.yo() || jsonb_build_object('hoy', h,
    'xp_hoy', (select coalesce(sum(puntos), 0) from app.xp where usuario = u and fecha = h),
    'xp_semana', (select coalesce(sum(puntos), 0) from app.xp where usuario = u and fecha >= s),
    -- Vos contra vos: la semana pasada hasta este mismo día, y tu mejor semana anterior.
    'xp_pasada', (select coalesce(sum(puntos), 0) from app.xp where usuario = u and fecha between s - 7 and h - 7),
    'xp_record', (select coalesce(max(t.p), 0) from (select sum(puntos) p from app.xp where usuario = u and fecha < s group by app.inicio_periodo('semana', fecha)) t),
    'aplausos', (select jsonb_build_object('cantidad', count(*), 'de', coalesce((jsonb_agg(distinct p.alias))->0, 'null'), 'personas', count(distinct p.id))
      from app.aplausos z join app.actividades a on a.id = z.actividad join app.perfiles p on p.id = z.usuario where a.usuario = u and z.creado > now() - interval '7 days'),
    'grupos', (select count(*) from app.grupo_miembros where usuario = u),
    'semana', (select jsonb_agg(jsonb_build_object('fecha', d::date,
        'xp', (select coalesce(sum(puntos), 0) from app.xp where usuario = u and fecha = d::date),
        'minutos', (select coalesce(sum(minutos), 0) from app.actividades where usuario = u and fecha = d::date),
        'pose', (select dp.pose from app.actividades a join app.deportes dp on dp.id = a.deporte where a.usuario = u and a.fecha = d::date order by a.minutos desc limit 1)) order by d)
      from generate_series(s::timestamp, (s + 6)::timestamp, interval '1 day') d),
    'salud', app.salud_semana(u, s),
    'metas', (select coalesce(jsonb_agg(app.meta_json(m) order by m.inicio desc), '[]') from app.metas m where m.usuario = u and m.inicio = app.inicio_periodo(m.periodo, h)),
    'recientes', (select coalesce(jsonb_agg(app.actividad_json(t.a) order by (t.a).fecha desc, (t.a).creada desc), '[]') from (select a from app.actividades a where a.usuario = u order by a.fecha desc, a.creada desc limit 5) t),
    'habituales', (select coalesce(jsonb_agg(to_jsonb(q)), '[]') from (
        select deporte, esfuerzo, minutos, count(*) veces from app.actividades where usuario = u and fecha > h - 60
        group by 1, 2, 3 order by count(*) desc, max(fecha) desc limit 3) q),
    'por_confirmar', (select coalesce(jsonb_agg(app.ficha(j.usuario) || jsonb_build_object('codigo', p.codigo, 'deporte', p.deporte, 'fecha', p.fecha, 'minutos', a.minutos)), '[]')
      from app.partidos p join app.partido_jugadores j on j.partido = p.id join app.actividades a on a.id = j.actividad where p.creador = u and not j.confirmado),
    'insignias', (select coalesce(jsonb_agg(insignia), '[]') from app.insignias_ganadas where usuario = u));
end $$;

create function public.estadisticas(p_usuario uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare yo uuid := app.usuario(); u uuid := coalesce(p_usuario, yo); h date; prim date;
begin
  if not app.puede_ver(yo, u) then
    if exists (select 1 from app.perfiles where id = u and estado = 'activo') and (app.comparten_grupo(yo, u) or (select en_ranking from app.perfiles where id = u)) then
      return jsonb_build_object('privado', true, 'persona', app.ficha(u), 'xp', app.xp_total(u), 'nivel', app.nivel(app.xp_total(u)));
    end if;
    raise exception 'No encontramos ese perfil.';
  end if;
  h := app.hoy(u);
  select min(fecha) into prim from app.actividades where usuario = u;
  return jsonb_build_object('privado', false, 'persona', app.ficha(u), 'hoy', h, 'xp', app.xp_total(u), 'nivel', app.nivel(app.xp_total(u)), 'racha', app.racha(u),
    'desde', prim,
    'total', (select jsonb_build_object('minutos', coalesce(sum(minutos), 0), 'actividades', count(*), 'dias', count(distinct fecha)) from app.actividades where usuario = u)
      -- las calorías dependen del peso: son solo para la propia persona
      || case when u = yo then (select jsonb_build_object('kcal', round(coalesce(sum(kcal_activas), 0)), 'metmin', round(coalesce(sum(met * minutos), 0))) from app.actividades where usuario = u) else '{}' end,
    'promedio_dia', (select round(coalesce(sum(minutos), 0)::numeric / least(30, greatest(1, h - prim + 1)), 0) from app.actividades where usuario = u and fecha > h - 30),
    'deportes', (select coalesce(jsonb_agg(to_jsonb(q)), '[]') from (select d.id, d.nombre, d.pose, sum(a.minutos)::int minutos, count(*)::int veces from app.actividades a join app.deportes d on d.id = a.deporte where a.usuario = u group by 1, 2, 3 order by veces desc, minutos desc limit 8) q),
    'dia_semana', (select jsonb_agg(coalesce(m, 0) order by n) from generate_series(1, 7) n left join (select extract(isodow from fecha)::int k, sum(minutos)::int m from app.actividades where usuario = u group by 1) z on z.k = n),
    'semanas', (select jsonb_agg(jsonb_build_object('inicio', s::date, 'xp', (select coalesce(sum(puntos), 0) from app.xp where usuario = u and fecha between s::date and s::date + 6),
        'minutos', (select coalesce(sum(minutos), 0) from app.actividades where usuario = u and fecha between s::date and s::date + 6)) order by s)
      from generate_series((app.inicio_periodo('semana', h) - 77)::timestamp, app.inicio_periodo('semana', h)::timestamp, interval '7 days') s),
    'calendario', (select coalesce(jsonb_object_agg(fecha, m), '{}') from (select fecha, sum(minutos)::int m from app.actividades where usuario = u and fecha > h - 126 group by 1) c),
    'salud', case when u = yo then app.salud_semana(u, app.inicio_periodo('semana', h)) end,
    'estrellas', (select coalesce(sum(estrellas), 0) from app.metas where usuario = u and cumplida is not null),
    'insignias', (select coalesce(jsonb_agg(insignia), '[]') from app.insignias_ganadas where usuario = u));
end $$;

-- ───────────── Ranking ─────────────
create function app.tabla(quienes uuid[], d date, h date, metrica text, periodo text) returns table (usuario uuid, valor int)
language sql stable set search_path = '' as $$
  select q.u, (case metrica
    when 'xp' then (select coalesce(sum(puntos), 0) from app.xp x where x.usuario = q.u and x.fecha between d and h
      -- el premio de una meta larga no distorsiona un ranking corto
      and (x.motivo <> 'meta' or periodo in ('anio','siempre') or (periodo = 'mes' and x.clave not like 'meta:anio:%') or (periodo = 'semana' and x.clave like 'meta:semana:%')))
    when 'kcal' then (select round(coalesce(sum(kcal_ref), 0)) from app.actividades a where a.usuario = q.u and a.fecha between d and h)
    when 'minutos' then (select coalesce(sum(minutos), 0) from app.actividades a where a.usuario = q.u and a.fecha between d and h)
    else (select count(*) from app.dias_activos(q.u, d, h)) end)::int
  from unnest(quienes) q(u)
$$;

create function public.ranking(p_grupo uuid, p_periodo text, p_metrica text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := app.usuario(); h date := app.hoy(u); d date; q uuid[];
begin
  if p_periodo not in ('semana','mes','anio','siempre') or p_metrica not in ('xp','kcal','minutos','dias') then raise exception 'Ranking no válido.'; end if;
  d := case when p_periodo = 'siempre' then date '2000-01-01' else app.inicio_periodo(p_periodo, h) end;
  if p_grupo is null then
    select array_agg(id) into q from app.perfiles where estado = 'activo' and (en_ranking or id = u);
  else
    if not exists (select 1 from app.grupo_miembros where grupo = p_grupo and usuario = u) then raise exception 'No sos parte de ese grupo.'; end if;
    select array_agg(m.usuario) into q from app.grupo_miembros m join app.perfiles p on p.id = m.usuario where m.grupo = p_grupo and p.estado = 'activo';
  end if;
  return (with t as (select t.usuario, t.valor, rank() over (order by t.valor desc)::int puesto from app.tabla(q, d, h + 1, p_metrica, p_periodo) t),
    c as (select t.*, app.ficha(t.usuario) f, (app.nivel(app.xp_total(t.usuario))->>'nombre') nivel from t where t.valor > 0 or t.usuario = u order by puesto, usuario limit 100)
    select jsonb_build_object('filas', coalesce(jsonb_agg(f || jsonb_build_object('valor', valor, 'puesto', puesto, 'nivel', nivel, 'soy_yo', usuario = u) order by puesto, usuario), '[]'),
      'yo', (select jsonb_build_object('puesto', puesto, 'valor', valor) from t where usuario = u), 'total', (select count(*) from t where valor > 0)) from c);
end $$;

-- ───────────── Grupos ─────────────
create function public.mis_grupos() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := app.usuario();
begin
  return jsonb_build_object(
    'mios', (select coalesce(jsonb_agg(to_jsonb(g) || jsonb_build_object('miembros', (select count(*) from app.grupo_miembros where grupo = g.id), 'soy_duenio', g.duenio = u) order by g.creado), '[]')
      from app.grupos g join app.grupo_miembros m on m.grupo = g.id where m.usuario = u),
    'publicos', (select coalesce(jsonb_agg(to_jsonb(q)), '[]') from (select g.id, g.nombre, g.codigo, g.color, (select count(*) from app.grupo_miembros where grupo = g.id) miembros
      from app.grupos g where g.publico and not exists (select 1 from app.grupo_miembros where grupo = g.id and usuario = u) order by miembros desc limit 20) q),
    'competencias', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'nombre', c.nombre, 'codigo', c.codigo, 'tamanio', c.tamanio, 'inicio', c.inicio, 'fin', c.fin,
        'equipos', (select count(*) from app.equipos where competencia = c.id), 'participo', exists (select 1 from app.equipo_miembros where competencia = c.id and usuario = u)) order by c.fin desc), '[]')
      from app.competencias c where c.duenio = u or exists (select 1 from app.equipo_miembros where competencia = c.id and usuario = u) or (c.publica and c.fin >= current_date)));
end $$;

create function public.crear_grupo(p_nombre text, p_publico boolean, p_tipo text, p_color text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); g app.grupos;
begin
  if char_length(btrim(coalesce(p_nombre, ''))) not between 3 and 40 then raise exception 'El nombre lleva entre 3 y 40 letras.'; end if;
  if (select count(*) from app.grupos where duenio = u) >= 20 then raise exception 'Llegaste al máximo de 20 grupos creados.'; end if;
  insert into app.grupos (nombre, codigo, publico, tipo, color, duenio)
  values (btrim(p_nombre), app.codigo(8), coalesce(p_publico, false), case when p_tipo = 'empresa' then 'empresa' else 'grupo' end, left(coalesce(p_color, 'indigo'), 20), u) returning * into g;
  insert into app.grupo_miembros values (g.id, u);
  return to_jsonb(g);
end $$;

create function public.invitacion(p_codigo text) returns jsonb language sql stable security definer set search_path = '' as $$
  -- Lo mínimo para mostrar "te invitaron a…" antes de ingresar.
  select coalesce(
    (select jsonb_build_object('clase', 'grupo', 'id', g.id, 'nombre', g.nombre, 'miembros', (select count(*) from app.grupo_miembros where grupo = g.id), 'invita', app.ficha(g.duenio) - 'id') from app.grupos g where g.codigo = upper(btrim(p_codigo))),
    (select jsonb_build_object('clase', 'competencia', 'id', c.id, 'nombre', c.nombre, 'tamanio', c.tamanio, 'inicio', c.inicio, 'fin', c.fin, 'invita', app.ficha(c.duenio) - 'id') from app.competencias c where c.codigo = upper(btrim(p_codigo))),
    (select jsonb_build_object('clase', 'actividad', 'nombre', d.nombre, 'pose', d.pose, 'fecha', p.fecha, 'invita', app.ficha(p.creador) - 'id') from app.partidos p join app.deportes d on d.id = p.deporte where p.codigo = upper(btrim(p_codigo))))
$$;

create function public.unirse_grupo(p_codigo text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); g app.grupos;
begin
  select * into g from app.grupos where codigo = upper(btrim(p_codigo));
  if g.id is null then raise exception 'Ese código no corresponde a ningún grupo.'; end if;
  insert into app.grupo_miembros values (g.id, u) on conflict do nothing;
  return jsonb_build_object('id', g.id, 'nombre', g.nombre);
end $$;

create function public.quitar_de_grupo(p_grupo uuid, p_usuario uuid) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); d uuid; nuevo uuid;
begin
  select duenio into d from app.grupos where id = p_grupo;
  if d is null or (p_usuario <> u and d <> u) then raise exception 'Solo quien creó el grupo puede sacar a alguien.'; end if;
  delete from app.grupo_miembros where grupo = p_grupo and usuario = p_usuario;
  if p_usuario = d then
    select usuario into nuevo from app.grupo_miembros where grupo = p_grupo order by desde limit 1;
    if nuevo is null then delete from app.grupos where id = p_grupo; else update app.grupos set duenio = nuevo where id = p_grupo; end if;
  end if;
end $$;

-- Lo último que hizo el grupo. Cada persona decide en Ajustes si comparte su actividad; acá se respeta.
create function public.novedades(p_grupo uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := app.usuario(); h date := app.hoy(u); s date := app.inicio_periodo('semana', h);
begin
  if not exists (select 1 from app.grupo_miembros where grupo = p_grupo and usuario = u) then raise exception 'No sos parte de ese grupo.'; end if;
  return jsonb_build_object(
    'juntos', (select jsonb_build_object('personas', count(*), 'activas', count(*) filter (where t.m > 0), 'minutos', coalesce(sum(t.m), 0))
      from (select (select coalesce(sum(a.minutos), 0) from app.actividades a where a.usuario = m.usuario and a.fecha >= s) m
        from app.grupo_miembros m join app.perfiles p on p.id = m.usuario where m.grupo = p_grupo and p.estado = 'activo') t),
    'actividades', (select coalesce(jsonb_agg(app.ficha(q.usuario) || jsonb_build_object('actividad', q.id, 'deporte', q.nombre, 'pose_deporte', q.pose, 'minutos', q.minutos, 'fecha', q.fecha, 'soy_yo', q.usuario = u,
        'aplausos', (select count(*) from app.aplausos where actividad = q.id), 'aplaudi', exists (select 1 from app.aplausos where actividad = q.id and usuario = u)) order by q.fecha desc, q.creada desc), '[]')
      from (select a.*, d.nombre, d.pose from app.actividades a join app.grupo_miembros m on m.usuario = a.usuario and m.grupo = p_grupo join app.deportes d on d.id = a.deporte
        where a.fecha > h - 14 and app.puede_ver(u, a.usuario) order by a.fecha desc, a.creada desc limit 20) q));
end $$;

create function public.aplaudir(p_actividad uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); d uuid;
begin
  select usuario into d from app.actividades where id = p_actividad;
  if d is null or d = u or not app.comparten_grupo(u, d) or not app.puede_ver(u, d) then raise exception 'No encontramos esa actividad.'; end if;
  delete from app.aplausos where actividad = p_actividad and usuario = u;
  if not found then insert into app.aplausos values (p_actividad, u) on conflict do nothing; end if;
  return (select jsonb_build_object('aplausos', count(*), 'aplaudi', coalesce(bool_or(usuario = u), false)) from app.aplausos where actividad = p_actividad);
end $$;

-- ───────────── Competencias por equipos (1 a 4) ─────────────
create function public.crear_competencia(p_nombre text, p_tamanio int, p_inicio date, p_fin date, p_publica boolean) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); c app.competencias; h date := app.hoy(u);
begin
  if char_length(btrim(coalesce(p_nombre, ''))) not between 3 and 40 then raise exception 'El nombre lleva entre 3 y 40 letras.'; end if;
  if p_tamanio is null or p_tamanio not between 1 and 4 then raise exception 'Los equipos son de 1 a 4 personas.'; end if;
  if p_inicio is null or p_fin is null or p_inicio < h or p_fin < p_inicio or p_fin - p_inicio > 366 then raise exception 'Revisá las fechas: empieza hoy o después y dura hasta un año.'; end if;
  insert into app.competencias (nombre, codigo, tamanio, inicio, fin, publica, duenio) values (btrim(p_nombre), app.codigo(8), p_tamanio, p_inicio, p_fin, coalesce(p_publica, false), u) returning * into c;
  return to_jsonb(c);
end $$;

create function public.ver_competencia(p_id uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := app.usuario(); c app.competencias; h date := app.hoy(u);
begin
  select * into c from app.competencias where id = p_id;
  if c.id is null then raise exception 'No encontramos esa competencia.'; end if;
  return to_jsonb(c) || jsonb_build_object('hoy', h, 'soy_duenio', c.duenio = u,
    'mi_equipo', (select equipo from app.equipo_miembros where competencia = c.id and usuario = u),
    'equipos', (select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'nombre', e.nombre, 'xp', e.xp, 'puesto', e.puesto, 'personas', e.personas) order by e.puesto, e.creado), '[]') from (
      select e.*, z.personas, coalesce(z.xp, 0) xp, rank() over (order by coalesce(z.xp, 0) desc) puesto from app.equipos e
      left join lateral (select jsonb_agg(app.ficha(m.usuario) || jsonb_build_object('xp', s.p) order by s.p desc) personas, sum(s.p)::int xp
        from app.equipo_miembros m cross join lateral (select coalesce(sum(puntos), 0)::int p from app.xp where usuario = m.usuario and fecha between c.inicio and c.fin and motivo <> 'meta') s
        where m.equipo = e.id) z on true
      where e.competencia = c.id) e));
end $$;

create function public.unirse_competencia(p_codigo text, p_equipo uuid, p_nombre_equipo text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); c app.competencias; e uuid; n text := btrim(p_nombre_equipo);
begin
  select * into c from app.competencias where codigo = upper(btrim(p_codigo)) for update;
  if c.id is null then raise exception 'Ese código no corresponde a ninguna competencia.'; end if;
  if c.fin < app.hoy(u) then raise exception 'Esa competencia ya terminó.'; end if;
  if exists (select 1 from app.equipo_miembros where competencia = c.id and usuario = u) then raise exception 'Ya estás en un equipo de esta competencia.'; end if;
  if p_equipo is not null then
    select id into e from app.equipos where id = p_equipo and competencia = c.id;
    if e is null then raise exception 'No encontramos ese equipo.'; end if;
    if (select count(*) from app.equipo_miembros where equipo = e) >= c.tamanio then raise exception 'Ese equipo ya está completo.'; end if;
  else
    if c.tamanio = 1 then select alias into n from app.perfiles where id = u; end if;
    if char_length(coalesce(n, '')) not between 2 and 30 then raise exception 'Ponele un nombre al equipo (2 a 30 letras).'; end if;
    if exists (select 1 from app.equipos where competencia = c.id and lower(nombre) = lower(n)) then raise exception 'Ya hay un equipo con ese nombre.'; end if;
    insert into app.equipos (competencia, nombre) values (c.id, n) returning id into e;
  end if;
  insert into app.equipo_miembros values (c.id, e, u);
  return public.ver_competencia(c.id);
end $$;

create function public.salir_competencia(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); e uuid;
begin
  delete from app.equipo_miembros where competencia = p_id and usuario = u returning equipo into e;
  delete from app.equipos where id = e and not exists (select 1 from app.equipo_miembros where equipo = e);
end $$;

-- ───────────── Administración ─────────────
create function app.admin() returns uuid language plpgsql stable set search_path = '' as $$
declare u uuid := app.usuario();
begin
  if not (select es_admin from app.perfiles where id = u) then raise exception 'Esta sección es solo para quien administra.'; end if;
  return u;
end $$;
revoke all on function app.admin(), app.foto(uuid), app.resultado(uuid, jsonb, uuid), app.meta_json(app.metas), app.tabla(uuid[], date, date, text, text) from public, anon, authenticated;

create function public.admin_panel(p_buscar text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := app.admin();
begin
  return jsonb_build_object(
    'personas', (select count(*) from app.perfiles), 'activas7', (select count(distinct usuario) from app.actividades where fecha > current_date - 7),
    'actividades', (select count(*) from app.actividades), 'minutos', (select coalesce(sum(minutos), 0) from app.actividades), 'grupos', (select count(*) from app.grupos),
    'lista', (select coalesce(jsonb_agg(to_jsonb(q)), '[]') from (select p.id, p.alias, p.color, p.pose, p.estado, p.es_admin, p.creado, p.en_ranking, z.email, app.xp_total(p.id) xp,
        (select max(fecha) from app.actividades where usuario = p.id) ultima from app.perfiles p left join auth.users z on z.id = p.id
        where coalesce(p_buscar, '') = '' or position(lower(btrim(p_buscar)) in lower(p.alias || ' ' || coalesce(z.email, ''))) > 0 order by p.creado desc limit 100) q),
    'deportes', (select jsonb_agg(jsonb_build_object('id', id, 'nombre', nombre, 'activo', activo) order by orden) from app.deportes),
    'reglas', (select jsonb_build_object('version', version, 'valores', valores) from app.reglas where activa),
    'auditoria', (select coalesce(jsonb_agg(to_jsonb(q)), '[]') from (select accion, detalle, creada from app.auditoria order by id desc limit 30) q));
end $$;

create function public.admin_persona(p_id uuid, p_accion text, p_valor text) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := app.admin(); a text;
begin
  select alias into a from app.perfiles where id = p_id;
  if a is null then raise exception 'No encontramos a esa persona.'; end if;
  if p_id = u and p_accion in ('suspender','borrar') then raise exception 'No podés suspender ni borrar tu propia cuenta de administración.'; end if;
  case p_accion
    when 'suspender' then update app.perfiles set estado = 'suspendido' where id = p_id;
    when 'activar' then update app.perfiles set estado = 'activo' where id = p_id;
    when 'alias' then
      if btrim(coalesce(p_valor, '')) !~ '^[[:alnum:]_.áéíóúüñÁÉÍÓÚÜÑ-]{3,20}$' then raise exception 'El alias lleva entre 3 y 20 letras o números, sin espacios.'; end if;
      if exists (select 1 from app.perfiles where lower(alias) = lower(btrim(p_valor)) and id <> p_id) then raise exception 'Ese alias ya está tomado.'; end if;
      update app.perfiles set alias = btrim(p_valor) where id = p_id;
    when 'borrar' then delete from auth.users where id = p_id;
    else raise exception 'Acción no válida.';
  end case;
  insert into app.auditoria (admin, accion, detalle) values (u, p_accion, jsonb_build_object('alias', a, 'valor', p_valor));
end $$;

create function public.admin_deporte(p_id text, p_nombre text, p_activo boolean) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := app.admin();
begin
  if char_length(btrim(coalesce(p_nombre, ''))) not between 2 and 40 then raise exception 'Revisá el nombre del deporte.'; end if;
  update app.deportes set nombre = btrim(p_nombre), activo = p_activo where id = p_id;
  insert into app.auditoria (admin, accion, detalle) values (u, 'deporte', jsonb_build_object('id', p_id, 'nombre', p_nombre, 'activo', p_activo));
end $$;

-- Cambiar reglas crea una versión nueva: lo ya cargado conserva la suya.
create function public.admin_reglas(p_valores jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := app.admin(); v jsonb; n int; k text;
begin
  select valores, version into v, n from app.reglas where activa;
  foreach k in array array['por_minuto','tope_minutos','tope_diario','dia_activo'] loop
    if p_valores ? k then
      if jsonb_typeof(p_valores->k) <> 'number' or (p_valores->>k)::numeric <= 0 or (p_valores->>k)::numeric > 10000 then raise exception 'Revisá el valor de "%".', k; end if;
      v := jsonb_set(v, array[k], to_jsonb(round((p_valores->>k)::numeric)));
    end if;
  end loop;
  update app.reglas set activa = false where activa;
  insert into app.reglas (version, activa, valores) values (n + 1, true, v);
  insert into app.auditoria (admin, accion, detalle) values (u, 'reglas', v);
end $$;

-- ───────────── Aviso diario en el celular ─────────────
create function public.avisar_alta(p_endpoint text, p_hora int) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario();
begin
  if p_hora is null or p_hora not in (9, 13, 19) then raise exception 'Elegí uno de los tres horarios.'; end if;
  begin
    insert into app.avisos (endpoint, usuario, hora) values (p_endpoint, u, p_hora)
      on conflict (endpoint) do update set usuario = excluded.usuario, hora = excluded.hora;
  exception when check_violation or not_null_violation then raise exception 'Este navegador no permite avisos. Probá con Chrome, Edge, Firefox o Safari.';
  end;
  -- un solo horario por persona, en todos sus dispositivos (hasta cinco)
  update app.avisos set hora = p_hora where usuario = u;
  delete from app.avisos where endpoint in (select endpoint from app.avisos where usuario = u order by (endpoint = p_endpoint) desc, creado desc offset 5);
end $$;

create function public.avisar_baja(p_endpoint text) returns void language sql security definer set search_path = '' as $$
  delete from app.avisos where endpoint = p_endpoint and usuario = auth.uid()
$$;

create function app.con_clave(p_clave text) returns void language plpgsql stable set search_path = '' as $$
begin
  if p_clave is null or length(p_clave) < 32 or not exists (select 1 from app.ajustes where clave = 'recordatorio_sha256' and valor = encode(sha256(convert_to(p_clave, 'UTF8')), 'hex')) then
    raise exception 'No autorizado.'; end if;
end $$;
revoke all on function app.con_clave(text) from public, anon, authenticated;

-- Lo llama Google Apps Script cada hora: borra los dispositivos que ya no existen y devuelve a quiénes les toca ahora.
create function public.avisos(p_clave text, p_vencidos text[], p_limite int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r jsonb;
begin
  perform app.con_clave(p_clave);
  delete from app.avisos where endpoint = any(p_vencidos);
  with q as (
    update app.avisos v set enviado = app.hoy(v.usuario) where v.endpoint in (
      select x.endpoint from app.avisos x join app.perfiles p on p.id = x.usuario
      where p.estado = 'activo' and x.enviado is distinct from app.hoy(p.id) and extract(hour from now() at time zone p.zona) between x.hora and x.hora + 2
      order by x.enviado nulls first limit greatest(0, least(500, coalesce(p_limite, 0))))
    returning v.endpoint)
  select coalesce(jsonb_agg(endpoint), '[]') into r from q;
  return r;
end $$;

-- ───────────── Recordatorio de las 18 h (lo llama Google Apps Script) ─────────────
-- p_limite: el cupo de mails que le queda hoy a la casilla. Solo se marca como avisado a quien va a recibirlo.
create function public.recordatorios(p_clave text, p_limite int default 80) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r jsonb;
begin
  perform app.con_clave(p_clave);
  with q as (
    update app.perfiles p set recordado = app.hoy(p.id) from auth.users z
    where p.id in (select id from app.perfiles x where x.recordatorio and x.estado = 'activo' and x.recordado is distinct from app.hoy(x.id)
        and extract(hour from now() at time zone x.zona) between 18 and 20
        and not exists (select 1 from app.actividades a where a.usuario = x.id and a.fecha = app.hoy(x.id)) order by x.recordado nulls first limit greatest(0, least(80, coalesce(p_limite, 80))))
      and z.id = p.id and z.email is not null
    returning p.alias, z.email, app.racha(p.id) racha)
  select coalesce(jsonb_agg(to_jsonb(q)), '[]') into r from q;
  return r;
end $$;

-- ───────────── Permisos ─────────────
do $$ declare f record; begin
  for f in select p.oid::regprocedure s, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('yo','crear_perfil','actualizar_perfil','exportar_datos','borrar_cuenta','catalogo','cargar_actividad','borrar_actividad','historial',
      'crear_partido','ver_partido','sumarse_partido','responder_partido','mis_metas','simular_meta','fijar_meta','inicio','estadisticas','ranking','mis_grupos','crear_grupo','invitacion',
      'unirse_grupo','quitar_de_grupo','crear_competencia','ver_competencia','unirse_competencia','salir_competencia','admin_panel','admin_persona','admin_deporte','admin_reglas','recordatorios',
      'novedades','aplaudir','avisar_alta','avisar_baja','avisos') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.s);
    if f.proname not in ('recordatorios','avisos') then execute format('grant execute on function %s to authenticated', f.s); end if;
    if f.proname in ('invitacion','recordatorios','avisos','catalogo') then execute format('grant execute on function %s to anon', f.s); end if;
  end loop;
end $$;
