-- MOVE · Actualización 0009. Se corre UNA sola vez, en la base que ya está andando. No toca lo que la gente cargó.
-- Archivo generado con "npm run sql" a partir de supabase/migrations: no editarlo a mano.
-- Va todo junto en una transacción: si algo falla, no queda nada a medio actualizar.
begin;

-- MOVE · 0009 · Plan de cuatro semanas, marcas propias, planes que se cargan juntos, resumen del mes y panel para organizaciones
-- Nada de esto suma calorías ni cambia el ranking: ordena, compara con uno mismo y resume.

do $$ begin
  if to_regclass('app.programas') is not null then raise exception 'Esta actualización ya está hecha: no hace falta pegarla de nuevo.'; end if;
  if to_regclass('app.avisados') is null then raise exception 'Antes de esta falta pegar la actualización 0008.'; end if;
end $$;

create function app.parche(fn text, viejo text, nuevo text) returns void language plpgsql set search_path = '' as $$
declare d text; begin
  select pg_get_functiondef(p.oid) into d from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname || '.' || p.proname = fn;
  if d is null or position(viejo in d) = 0 then raise exception 'No se pudo actualizar %: avisá antes de seguir.', fn; end if;
  execute replace(d, viejo, nuevo);
end $$;

-- La web pregunta esto para saber qué puede mostrar.
select app.parche('public.yo', '''unidad'', ''kcal'',', '''unidad'', ''kcal'', ''base'', 9,');

-- ───────────── Tu plan de cuatro semanas ─────────────
-- Uno por persona: empezar otro reemplaza al anterior. Los minutos son los de la OMS: moderados, y los intensos valen doble.
create table app.programas (
  usuario uuid primary key references app.perfiles on delete cascade,
  inicio date not null check (extract(isodow from inicio) = 1),
  dias int not null check (dias between 2 and 6),
  minutos int[] not null check (cardinality(minutos) = 4), fuerza int[] not null check (cardinality(fuerza) = 4),
  creado timestamptz not null default now()
);

-- El punto de partida es lo que la persona viene haciendo de verdad: el promedio de sus últimas semanas completas (hasta cuatro).
create function app.propuesta(u uuid) returns jsonb language plpgsql stable set search_path = '' as $$
declare h date := app.hoy(u); s date := app.inicio_periodo('semana', h); d date; va numeric; fza numeric; b numeric; meta numeric; m int[];
begin
  select app.inicio_periodo('semana', min(fecha)) into d from app.actividades where usuario = u;
  d := least(greatest(d, s - 28), s);
  select avg((z.j->>'equivalentes')::numeric), avg((z.j->>'dias_fuerza')::numeric) into va, fza
    from (select app.salud_semana(u, g::date) j from generate_series(d::timestamp, (case when d = s then s else s - 7 end)::timestamp, interval '7 days') g) z;
  va := coalesce(va, 0); fza := round(coalesce(fza, 0));
  -- Por debajo de 150, hacia 150. Entre 150 y 300, una hora más. Desde 300, sostener: es el tope de lo que la OMS describe con beneficio adicional.
  b := case when va < 150 then greatest(va, 30) else least(va, 300) end;
  meta := case when va < 150 then 150 else least(300, va + 60) end;
  select array_agg((round((b + (meta - b) * i / 4) / 10) * 10)::int order by i) into m from generate_series(1, 4) i;
  return jsonb_build_object('viene', round(va), 'inicio', case when extract(isodow from h) <= 3 then s else s + 7 end, 'minutos', m,
    'fuerza', case when fza >= 2 then '{2,2,2,2}'::int[] when fza = 1 then '{1,2,2,2}' else '{1,1,2,2}' end);
end $$;

create function app.programa_json(u uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('inicio', p.inicio, 'dias', p.dias, 'semana', least(5, greatest(0, (app.inicio_periodo('semana', app.hoy(u)) - p.inicio) / 7 + 1)), 'hace', (app.inicio_periodo('semana', app.hoy(u)) - p.inicio) / 7 - 3,
    'semanas', (select jsonb_agg(jsonb_build_object('inicio', p.inicio + 7 * (i - 1), 'minutos', p.minutos[i], 'fuerza', p.fuerza[i], 'hechos', (z.j->>'equivalentes')::int, 'dias_fuerza', (z.j->>'dias_fuerza')::int,
        'dias', (select count(*) from app.dias_activos(u, p.inicio + 7 * (i - 1), p.inicio + 7 * i - 1))) order by i)
      from generate_series(1, 4) i cross join lateral (select app.salud_semana(u, p.inicio + 7 * (i - 1)) j) z))
  from app.programas p where p.usuario = u
$$;

create function public.programa() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := app.usuario();
begin
  return jsonb_build_object('hoy', app.hoy(u), 'programa', app.programa_json(u), 'propuesta', app.propuesta(u));
end $$;

create function public.empezar_programa(p_dias int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); j jsonb := app.propuesta(u);
begin
  if p_dias is null or p_dias not between 2 and 6 then raise exception 'Elegí entre 2 y 6 días por semana.'; end if;
  insert into app.programas (usuario, inicio, dias, minutos, fuerza)
  values (u, (j->>'inicio')::date, p_dias, array(select jsonb_array_elements_text(j->'minutos')::int), array(select jsonb_array_elements_text(j->'fuerza')::int))
  on conflict (usuario) do update set inicio = excluded.inicio, dias = excluded.dias, minutos = excluded.minutos, fuerza = excluded.fuerza, creado = now();
  return public.programa();
end $$;

create function public.dejar_programa() returns void language sql security definer set search_path = '' as $$
  delete from app.programas where usuario = app.usuario()
$$;

-- En el inicio se ve hasta una semana después de terminarlo.
select app.parche('public.inicio', '''salud'', app.salud_semana(u, s),', '''salud'', app.salud_semana(u, s),
    ''programa'', (select t.j from (select app.programa_json(u) j) t where (t.j->>''hace'')::int <= 1),');

insert into app.insignias values ('programa1', 'Cuatro semanas', 'Llegaste a los minutos de la última semana de tu plan.', 16, 16);
select app.parche('app.dar_insignias', '  insert into app.insignias_ganadas', '  if exists (select 1 from app.programas p where p.usuario = u and f between p.inicio + 21 and p.inicio + 27 and (app.salud_semana(u, p.inicio + 21)->>''equivalentes'')::int >= p.minutos[4]) then g := g || ''programa1''::text; end if;
  insert into app.insignias_ganadas');

-- ───────────── Tus marcas ─────────────
-- Lo mejor de una persona en un deporte. El ritmo y la potencia piden 20 minutos: un pique corto no se compara con una salida.
create function app.marcas(u uuid, d text, sin uuid default null) returns table (clase text, valor numeric, fecha date, minutos int) language sql stable set search_path = '' as $$
  select distinct on (x.clase) x.clase, x.valor, a.fecha, a.minutos
  from app.actividades a join app.deportes z on z.id = a.deporte cross join lateral (values
    ('tiempo', a.minutos::numeric),
    ('distancia', case when z.medida in ('km','m') then a.dato end),
    ('ritmo', case when a.minutos >= 20 and z.medida = 'km' then round(a.dato * 60 / a.minutos, 2) when a.minutos >= 20 and z.medida = 'm' then round(a.dato / a.minutos, 2) end),
    ('potencia', case when a.minutos >= 20 and z.medida = 'w' then a.dato end),
    ('kcal', round(a.kcal_ref))) x(clase, valor)
  where a.usuario = u and a.deporte = d and a.id is distinct from sin and x.valor > 0
  order by x.clase, x.valor desc, a.fecha
$$;

create function public.marcas() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := app.usuario();
begin
  return (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'nombre', d.nombre, 'pose', d.pose, 'medida', d.medida, 'veces', t.veces,
      'marcas', (select jsonb_object_agg(m.clase, jsonb_build_object('valor', m.valor, 'fecha', m.fecha, 'minutos', m.minutos)) from app.marcas(u, d.id) m)) order by t.veces desc, t.ultima desc), '[]')
    from (select deporte, count(*) veces, max(fecha) ultima from app.actividades where usuario = u group by 1) t join app.deportes d on d.id = t.deporte);
end $$;

-- Al cargar, qué marca propia se superó. Hace falta haber hecho ese deporte al menos dos veces antes: la primera vez todo sería récord.
select app.parche('app.resultado', '''actividad'', (select', '''marcas'', (select coalesce(jsonb_agg(jsonb_build_object(''clase'', n.clase, ''valor'', n.valor, ''antes'', v.valor) order by array_position(''{ritmo,distancia,potencia,tiempo,kcal}''::text[], n.clase)), ''[]'')
      from app.actividades a cross join lateral app.marcas(u, a.deporte) n join lateral app.marcas(u, a.deporte, act) v on v.clase = n.clase
      where a.id = act and n.valor > v.valor and (select count(*) from app.actividades o where o.usuario = u and o.deporte = a.deporte and o.id <> act) >= 2),
    ''actividad'', (select');

-- Reconocimiento en el grupo por la semana terminada. No hace falta ser quien más suma: uno mira los días y el otro compara a cada persona con ella misma.
create function app.destacados(u uuid, g uuid, s date, a_la_vista boolean default false) returns jsonb language sql stable set search_path = '' as $$
  with m as (select gm.usuario, (select count(*) from app.dias_activos(gm.usuario, s, s + 6))::int dias,
      (select coalesce(sum(a.minutos), 0) from app.actividades a where a.usuario = gm.usuario and a.fecha between s and s + 6)::int minutos,
      (select coalesce(sum(a.minutos), 0) / 4.0 from app.actividades a where a.usuario = gm.usuario and a.fecha between s - 28 and s - 1) antes,
      (select count(distinct app.inicio_periodo('semana', a.fecha)) from app.actividades a where a.usuario = gm.usuario and a.fecha between s - 28 and s - 1) semanas
    from app.grupo_miembros gm join app.perfiles p on p.id = gm.usuario where gm.grupo = g and p.estado = 'activo' and (p.en_ranking or not a_la_vista)),
  c as (select * from m where dias >= 3 and dias = (select max(dias) from m)),
  x as (select * from m where semanas >= 2 and minutos >= antes + 10 order by minutos - antes desc, usuario limit 1)
  select case when (select count(*) from m where minutos > 0) >= 2 and (exists (select 1 from c) or exists (select 1 from x)) then jsonb_build_object('inicio', s,
    'constantes', (select coalesce(jsonb_agg(app.ficha(t.usuario) || jsonb_build_object('dias', t.dias, 'soy_yo', t.usuario = u) order by t.minutos desc), '[]') from (select * from c order by minutos desc, usuario limit 3) t),
    'empatan', (select count(*) from c),
    'mejoro', (select app.ficha(usuario) || jsonb_build_object('minutos', minutos, 'antes', round(antes), 'soy_yo', usuario = u) from x)) end
$$;
select app.parche('public.novedades', '    ''juntos'', (select', '    ''destacados'', app.destacados(u, p_grupo, s - 7),
    ''juntos'', (select');

-- ───────────── Planes que se cargan juntos ─────────────
-- Quien carga desde un plan queda unido con los demás que lo cargan desde ahí: ya habían dicho que iban, no hace falta confirmar de nuevo.
alter table app.planes add column partido uuid references app.partidos on delete set null;
select app.parche('app.plan_json', '''voy'', p.creador', '''cargue'', exists (select 1 from app.partido_jugadores where partido = p.partido and usuario = u), ''hicieron'', (select count(*) from app.partido_jugadores where partido = p.partido),
    ''voy'', p.creador');

-- Los planes de ayer y de hoy a los que fue y todavía no cargó, para ofrecérselos al entrar.
select app.parche('public.comunidad', '''reloj_ultima'',', '''por_cargar'', (select coalesce(jsonb_agg(app.plan_json(u, t.p) order by (t.p).fecha desc, (t.p).hora desc), ''[]'')
      from (select p from app.planes p where p.fecha between h - 1 and h and (p.creador = u or exists (select 1 from app.plan_gente where plan = p.id and usuario = u))
        and not exists (select 1 from app.actividades where usuario = u and fecha = p.fecha and deporte = p.deporte) limit 4) t),
    ''reloj_ultima'',');

drop function public.cargar_actividad(text, text, integer, date, uuid, numeric);
create function public.cargar_actividad(p_deporte text, p_esfuerzo text, p_minutos int, p_fecha date, p_clave uuid, p_dato numeric default null, p_plan uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); antes jsonb; n uuid; f date := coalesce(p_fecha, app.hoy(u)); pl app.planes; k uuid; o record;
begin
  -- Si el plan ya no corresponde (lo borraron, cambió el día o el deporte), la actividad se carga igual, sola.
  if p_plan is not null then
    select * into pl from app.planes p where p.id = p_plan and p.fecha = f and p.deporte = p_deporte
      and (p.creador = u or exists (select 1 from app.plan_gente where plan = p.id and usuario = u)) for update;
  end if;
  perform pg_advisory_xact_lock(hashtext('xp:' || u));
  antes := app.foto(u);
  if pl.id is not null and not exists (select 1 from app.partido_jugadores where partido = pl.partido and usuario = u)
    and not exists (select 1 from app.actividades where usuario = u and clave = p_clave) then
    k := pl.partido;
    if k is null then
      insert into app.partidos (codigo, creador, deporte, fecha) values (app.codigo(8), pl.creador, pl.deporte, pl.fecha) returning id into k;
      update app.planes set partido = k where id = pl.id;
    end if;
  end if;
  n := app.insertar_actividad(u, p_deporte, p_esfuerzo, p_minutos, f, coalesce(p_clave, gen_random_uuid()), k, p_dato);
  if n is null then select id into n from app.actividades where usuario = u and clave = p_clave;
  else
    if k is not null then insert into app.partido_jugadores values (k, u, n, true); end if;
    perform app.recalcular(u, f);
    for o in select usuario from app.partido_jugadores where partido = k and usuario <> u order by usuario loop perform app.recalcular(o.usuario, f); end loop;
  end if;
  return app.resultado(u, antes, n);
end $$;

-- ───────────── Tu mes ─────────────
create function public.resumen_mes(p_mes date default null) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := app.usuario(); h date := app.hoy(u); este date := app.inicio_periodo('mes', h); i date; f date; ia date; zo text := (select zona from app.perfiles where id = u);
begin
  i := least(app.inicio_periodo('mes', coalesce(p_mes, este - 1)), este);
  f := (i + interval '1 month')::date - 1; ia := (i - interval '1 month')::date;
  return (select jsonb_build_object('inicio', i, 'fin', f, 'en_curso', i = este, 'minutos', coalesce(sum(minutos), 0), 'actividades', count(*), 'dias', (select count(*) from app.dias_activos(u, i, f)),
      'hay_antes', exists (select 1 from app.actividades where usuario = u and fecha < i),
      'xp', (select coalesce(sum(puntos), 0) from app.xp where usuario = u and fecha between i and f),
      -- Un mes en curso se compara con el anterior hasta el mismo día.
      'xp_anterior', (select coalesce(sum(puntos), 0) from app.xp where usuario = u and fecha between ia and case when i = este then least(ia + (h - i), i - 1) else i - 1 end),
      'deportes', (select coalesce(jsonb_agg(to_jsonb(q)), '[]') from (select d.id, d.nombre, d.pose, sum(b.minutos)::int minutos, count(*)::int veces from app.actividades b join app.deportes d on d.id = b.deporte
        where b.usuario = u and b.fecha between i and f group by 1, 2, 3 order by 4 desc limit 5) q),
      'variedad', count(distinct deporte),
      'nuevos', (select coalesce(jsonb_agg(d.nombre order by d.nombre), '[]') from app.deportes d where exists (select 1 from app.actividades b where b.usuario = u and b.deporte = d.id and b.fecha between i and f)
        and not exists (select 1 from app.actividades b where b.usuario = u and b.deporte = d.id and b.fecha < i) and exists (select 1 from app.actividades b where b.usuario = u and b.fecha < i)),
      'juntos', count(*) filter (where app.fue_juntos(a)),
      'aplausos', (select count(*) from app.aplausos z join app.actividades b on b.id = z.actividad where b.usuario = u and b.fecha between i and f),
      'estrellas', (select coalesce(sum(estrellas), 0) from app.metas m where m.usuario = u and (m.cumplida at time zone zo)::date between i and f),
      'insignias', (select coalesce(jsonb_agg(jsonb_build_object('id', z.id, 'nombre', z.nombre, 'forma', z.forma) order by g.ganada), '[]') from app.insignias_ganadas g join app.insignias z on z.id = g.insignia
        where g.usuario = u and (g.ganada at time zone zo)::date between i and f),
      -- Semanas que terminan en el mes, para que ninguna se cuente dos veces.
      'semanas_oms', (select count(*) from generate_series(app.inicio_periodo('semana', i)::timestamp, f::timestamp, interval '7 days') s where s::date + 6 between i and f and (app.salud_semana(u, s::date)->>'equivalentes')::int >= 150),
      'por_dia', (select jsonb_agg(coalesce((select sum(minutos)::int from app.actividades where usuario = u and fecha = g::date), 0) order by g) from generate_series(i::timestamp, f::timestamp, interval '1 day') g))
    from app.actividades a where usuario = u and fecha between i and f);
end $$;

-- Cuánto falta para cada insignia. Los umbrales son los mismos que en app.dar_insignias.
create function public.mis_insignias() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := app.usuario(); h date := app.hoy(u); s date := app.inicio_periodo('semana', h); r int := app.racha(u); mins int; dep int; jun int; sem int; oms int; p app.programas; v jsonb;
begin
  select coalesce(sum(minutos), 0), count(distinct deporte), count(*) filter (where app.fue_juntos(a)) into mins, dep, jun from app.actividades a where usuario = u;
  select count(*) into sem from app.dias_activos(u, s, s + 6);
  oms := (app.salud_semana(u, s)->>'equivalentes')::int;
  select * into p from app.programas where usuario = u;
  v := jsonb_build_object('primera', array[least(mins, 1), 1], 'tres_dias', array[sem, 3], 'racha7', array[r, 7], 'racha30', array[r, 30], 'juntos1', array[jun, 1], 'juntos10', array[jun, 10],
    'variado5', array[dep, 5], 'variado10', array[dep, 10], 'horas10', array[mins / 60, 10], 'horas50', array[mins / 60, 50], 'horas100', array[mins / 60, 100], 'oms', array[oms, 150]);
  if s = p.inicio + 21 then v := v || jsonb_build_object('programa1', array[oms, p.minutos[4]]); end if;
  return (select jsonb_agg(jsonb_build_object('id', i.id, 'nombre', i.nombre, 'detalle', i.detalle, 'forma', i.forma, 'ganada', g.ganada,
      'va', case when v ? i.id then least((v->i.id->>0)::int, (v->i.id->>1)::int) end, 'de', (v->i.id->>1)::int) order by i.orden)
    from app.insignias i left join app.insignias_ganadas g on g.insignia = i.id and g.usuario = u);
end $$;

-- ───────────── Organizaciones ─────────────
alter table app.grupos drop constraint grupos_tipo_check;
alter table app.grupos add constraint grupos_tipo_check check (tipo in ('grupo','empresa','colegio'));
select app.parche('public.crear_grupo', 'case when p_tipo = ''empresa'' then ''empresa'' else ''grupo'' end', 'case when p_tipo in (''empresa'',''colegio'') then p_tipo else ''grupo'' end');

-- El panel de quien creó el grupo: solo totales. Todo promedio, porcentaje o actividad sale de cinco personas o más; si son menos, viaja vacío.
create function public.panel_grupo(p_grupo uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := app.usuario(); h date := app.hoy(u); s date := app.inicio_periodo('semana', h); g app.grupos; minimo int := 5; sem jsonb; dep jsonb; dias jsonb; total int; activas int;
begin
  select * into g from app.grupos where id = p_grupo and duenio = u;
  if g.id is null then raise exception 'El panel es solo para quien creó el grupo.'; end if;
  select count(*) into total from app.grupo_miembros m join app.perfiles p on p.id = m.usuario where m.grupo = g.id and p.estado = 'activo';
  -- Cada persona cuenta desde la semana en que se sumó al grupo.
  with m as (select gm.usuario, app.inicio_periodo('semana', gm.desde::date) alta from app.grupo_miembros gm join app.perfiles p on p.id = gm.usuario where gm.grupo = g.id and p.estado = 'activo'),
    w as (select t::date i, m.usuario, app.salud_semana(m.usuario, t::date) j from generate_series(greatest(s - 49, app.inicio_periodo('semana', g.creado::date))::timestamp, s::timestamp, interval '7 days') t join m on m.alta <= t::date),
    z as (select i, count(*) personas, count(*) filter (where (j->>'minutos')::int > 0) activas, sum((j->>'minutos')::int) minutos, count(*) filter (where (j->>'equivalentes')::int >= 150) llegan from w group by i)
  select jsonb_agg(jsonb_build_object('inicio', i, 'personas', personas, 'activas', z.activas, 'promedio', case when z.activas >= minimo then round(minutos::numeric / z.activas) end, 'llegan', case when z.activas >= minimo then llegan end) order by i) into sem from z;
  with a as (select a.* from app.actividades a join app.grupo_miembros gm on gm.usuario = a.usuario and gm.grupo = g.id join app.perfiles p on p.id = a.usuario
      where p.estado = 'activo' and a.fecha between s - 21 and s + 6 and a.fecha >= app.inicio_periodo('semana', gm.desde::date)),
    d as (select z.nombre, z.pose, sum(a.minutos)::int minutos, count(distinct a.usuario)::int personas from a join app.deportes z on z.id = a.deporte group by 1, 2)
  select (select count(distinct usuario) from a), (select coalesce(jsonb_agg(to_jsonb(q)), '[]') from (select * from d where personas >= minimo order by personas desc, minutos desc limit 6) q),
    (select jsonb_agg(coalesce(k.m, 0) order by n) from generate_series(1, 7) n left join (select extract(isodow from fecha)::int k, sum(minutos)::int m from a group by 1) k on k.k = n) into activas, dep, dias;
  return jsonb_build_object('id', g.id, 'nombre', g.nombre, 'codigo', g.codigo, 'tipo', g.tipo, 'creado', g.creado, 'hoy', h, 'minimo', minimo, 'personas', total, 'activas', activas,
    'semanas', coalesce(sem, '[]'), 'deportes', dep, 'dias', case when activas >= minimo then dias end);
end $$;

-- Para la pantalla grande de la oficina, el patio o el club. La ve cualquiera que pase: solo aparece quien aceptó estar en el ranking general.
create function public.tv(p_grupo uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := app.usuario(); h date := app.hoy(u); s date := app.inicio_periodo('semana', h); g app.grupos; q uuid[];
begin
  if not exists (select 1 from app.grupo_miembros where grupo = p_grupo and usuario = u) then raise exception 'No sos parte de ese grupo.'; end if;
  select * into g from app.grupos where id = p_grupo;
  select array_agg(m.usuario) into q from app.grupo_miembros m join app.perfiles p on p.id = m.usuario where m.grupo = p_grupo and p.estado = 'activo' and p.en_ranking;
  return jsonb_build_object('nombre', g.nombre, 'codigo', g.codigo, 'hoy', h, 'juntos', public.novedades(p_grupo)->'juntos', 'desafio', app.desafio(p_grupo, s), 'destacados', app.destacados(u, p_grupo, s - 7, true),
    'filas', (select coalesce(jsonb_agg(x - 'soy_yo' - 'antes'), '[]') from (select x from jsonb_array_elements(app.filas(u, coalesce(q, '{}'), s, h, 'xp', 'semana')->'filas') x where (x->>'valor')::int > 0 limit 8) t),
    'dias', (select jsonb_agg(coalesce((select sum(a.minutos)::int from app.actividades a join app.grupo_miembros m on m.usuario = a.usuario and m.grupo = p_grupo where a.fecha = d::date), 0) order by d) from generate_series(s::timestamp, (s + 6)::timestamp, interval '1 day') d));
end $$;

-- ───────────── Figuras nuevas y tercera contextura ─────────────
update app.deportes d set pose = v.pose from (values
  ('huerta','barrer'), ('limpieza','barrer'), ('caballo','caminar'), ('basquet','basquet'), ('handball','basquet'), ('voley','remate'), ('beach_voley','remate'), ('hockey','hockey'), ('rugby','rugby'), ('softbol','bate'),
  ('marciales','marcial'), ('hiit','flexion'), ('calistenia','flexion'), ('soga','soga'), ('kayak','kayak'), ('sup','sup'), ('surf','surf'), ('skate','skate'), ('esqui','esqui'), ('senderismo','sendero'), ('escalada','escalar'),
  ('pilates','pilates'), ('gimnasia','vertical'), ('taichi','taichi'), ('estirar','estirar')) v(id, pose) where d.id = v.id;
alter table app.perfiles drop constraint perfiles_cuerpo_check, add constraint perfiles_cuerpo_check check (cuerpo in ('a','b','c'));
select app.parche('public.actualizar_perfil', 'not in (''a'',''b'')', 'not in (''a'',''b'',''c'')');

-- ───────────── Respaldo, datos propios y permisos ─────────────
select app.parche('app.del_respaldo', 'externas,relojes', 'externas,relojes,programas');
select app.parche('public.exportar_datos', '''planes'', (select', '''programa'', (select to_jsonb(g) - ''usuario'' from app.programas g where g.usuario = u),
    ''planes'', (select');

drop function app.parche(text, text, text);
alter table app.programas enable row level security;
revoke all on app.programas from public, anon, authenticated;
do $$ declare f record; begin
  for f in select p.oid::regprocedure s from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'app' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.s);
  end loop;
  for f in select p.oid::regprocedure s from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('programa','empezar_programa','dejar_programa','marcas','cargar_actividad','resumen_mes','mis_insignias','panel_grupo','tv') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.s);
    execute format('grant execute on function %s to authenticated', f.s);
  end loop;
end $$;

commit;

select 'Listo: MOVE quedó actualizada.' as resultado;
