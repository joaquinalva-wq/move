-- MOVE · Actualización 0016. Se corre UNA sola vez, en la base que ya está andando. No toca lo que la gente cargó.
-- Archivo generado con "npm run sql" a partir de supabase/migrations: no editarlo a mano.
-- Va todo junto en una transacción: si algo falla, no queda nada a medio actualizar.
begin;

-- MOVE · 0016 · Grupos: saber quién se sumó y darle la bienvenida, varias personas a cargo y desafíos entre dos grupos.
-- Planes que se repiten todas las semanas. Hábitos de a dos. Atleta: el corte de la prenda.
-- Nada de esto suma calorías ni da premios por ganar.

do $$ begin
  if to_regclass('app.duelos') is not null then raise exception 'Esta actualización ya está hecha: no hace falta pegarla de nuevo.'; end if;
  if to_regclass('app.habitos') is null then raise exception 'Antes de esta falta pegar la actualización 0015.'; end if;
end $$;

create function app.parche(fn text, viejo text, nuevo text) returns void language plpgsql set search_path = '' as $$
declare d text;
begin
  select pg_get_functiondef(p.oid) into d from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname || '.' || p.proname = fn;
  if d is null or position(viejo in d) = 0 then raise exception 'No se pudo actualizar %: avisá antes de seguir.', fn; end if;
  execute replace(d, viejo, nuevo);
end $$;
select app.parche('public.yo', '''base'', 15,', '''base'', 16,');

-- ───────────── Varias personas a cargo de un grupo ─────────────
-- Quien creó el grupo está siempre a cargo y es el único que nombra a otros. Si se va, sigue primero alguien que ya estaba a cargo.
alter table app.grupo_miembros add column a_cargo boolean not null default false;
create function app.a_cargo(u uuid, g uuid) returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from app.grupos where id = g and duenio = u) or exists (select 1 from app.grupo_miembros where grupo = g and usuario = u and a_cargo)
$$;
create function public.poner_a_cargo(p_grupo uuid, p_usuario uuid, p_si boolean) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario();
begin
  perform 1 from app.grupos where id = p_grupo and duenio = u for update;
  if not found then raise exception 'Solo quien creó el grupo puede elegir quién más está a cargo.'; end if;
  if p_usuario = u then raise exception 'Vos ya estás a cargo.'; end if;
  if p_si and (select count(*) from app.grupo_miembros where grupo = p_grupo and a_cargo and usuario not in (u, p_usuario)) >= 5 then raise exception 'Puede haber hasta 5 personas a cargo, además de vos.'; end if;
  update app.grupo_miembros set a_cargo = coalesce(p_si, false) where grupo = p_grupo and usuario = p_usuario;
  if not found then raise exception 'Esa persona no es parte del grupo.'; end if;
end $$;
select app.parche('public.cambiar_modo', 'exists (select 1 from app.grupos where id = p_grupo and duenio = u)', 'app.a_cargo(u, p_grupo)');
select app.parche('public.cambiar_modo', 'Solo quien creó el grupo puede', 'Solo quien está a cargo del grupo puede');
select app.parche('public.elegir_equipo', 'exists (select 1 from app.grupos where id = p_grupo and duenio = u)', 'app.a_cargo(u, p_grupo)');
select app.parche('public.elegir_equipo', 'Solo quien creó el grupo puede', 'Solo quien está a cargo del grupo puede');
select app.parche('public.panel_grupo', 'where id = p_grupo and duenio = u;', 'where id = p_grupo and app.a_cargo(u, p_grupo);');
select app.parche('public.panel_grupo', 'El panel es solo para quien creó el grupo.', 'El panel es solo para quienes están a cargo del grupo.');
select app.parche('app.act_comentario_json', 'exists (select 1 from app.grupos where id = c.grupo and duenio = u)', 'app.a_cargo(u, c.grupo)');
select app.parche('public.borrar_comentario', 'exists (select 1 from app.grupos where id = c.grupo and duenio = u)', 'app.a_cargo(u, c.grupo)');
select app.parche('public.quitar_de_grupo', 'if d is null or (p_usuario <> u and d <> u) then raise exception ''Solo quien creó el grupo puede sacar a alguien.''; end if;',
  'if d is null or (p_usuario <> u and not app.a_cargo(u, p_grupo)) then raise exception ''Solo quien está a cargo del grupo puede sacar a alguien.''; end if;
  if p_usuario <> u and d <> u and app.a_cargo(p_usuario, p_grupo) then raise exception ''A quien está a cargo solo lo puede sacar quien creó el grupo.''; end if;');
select app.parche('public.quitar_de_grupo', 'order by desde limit 1', 'order by a_cargo desc, desde limit 1');
select app.parche('app.heredar', 'where grupo = g.id and usuario <> old.id order by desde limit 1', 'where grupo = g.id and usuario <> old.id order by a_cargo desc, desde limit 1');
select app.parche('public.entre_todos', '''equipo'', m.bando,', '''equipo'', m.bando, ''cargo'', case when m.usuario = g.duenio then ''creo'' when m.a_cargo then ''ayuda'' end,');

-- ───────────── Alguien se sumó: bienvenida ─────────────
-- "saludo" es cuándo alguien a cargo le dio la bienvenida (o cerró el aviso). Quien ya estaba antes de hoy no genera avisos.
alter table app.grupo_miembros add column saludo timestamptz;
update app.grupo_miembros set saludo = now();
create function app.recien(u uuid, g uuid) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(app.ficha(m.usuario) || jsonb_build_object('grupo', x.id, 'nombre', x.nombre, 'desde', m.desde, 'puedo', app.puede_escribir(u, m.usuario)) order by m.desde desc), '[]')
  from app.grupos x join app.grupo_miembros m on m.grupo = x.id join app.perfiles p on p.id = m.usuario and p.estado = 'activo'
  where (g is null or x.id = g) and app.a_cargo(u, x.id) and m.usuario not in (u, x.duenio) and m.saludo is null and m.desde > now() - interval '14 days' and not app.bloqueados(u, m.usuario)
$$;
-- Con texto, le llega como mensaje. Sin texto, solo se cierra el aviso.
create function public.saludar(p_grupo uuid, p_usuario uuid, p_texto text) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario();
begin
  if not app.a_cargo(u, p_grupo) then raise exception 'Solo quien está a cargo del grupo puede dar la bienvenida.'; end if;
  update app.grupo_miembros set saludo = now() where grupo = p_grupo and usuario = p_usuario and saludo is null;
  if not found then
    if p_texto is not null then raise exception 'Ya le dieron la bienvenida.'; end if;
    return;
  end if;
  if p_texto is not null then perform public.enviar_mensaje(p_usuario, p_texto); end if;
end $$;
select app.parche('public.mis_grupos', '''soy_duenio'', g.duenio = u', '''soy_duenio'', g.duenio = u, ''a_cargo'', app.a_cargo(u, g.id), ''nuevos'', app.recien(u, g.id)');
select app.parche('public.inicio', '    ''grupos'', (select count(*)', '    ''recien'', app.recien(u, null),
    ''grupos'', (select count(*)');

-- ───────────── Planes que se repiten todas las semanas ─────────────
-- La serie guarda el molde. Siempre hay cuatro fechas por delante en el calendario; las siguientes aparecen solas. Dura medio año, así no quedan planes de nadie.
create table app.series (
  id uuid primary key default gen_random_uuid(),
  creador uuid not null references app.perfiles on delete cascade,
  deporte text not null references app.deportes, hora time not null, minutos int not null, zona text not null, nota text, cupo int, alcance text not null,
  ultima date not null,                               -- la última fecha que ya se puso en el calendario
  hasta date not null, creado timestamptz not null default now()
);
create index series_vivas on app.series (hasta);
create table app.serie_gente (                        -- quienes van siempre
  serie uuid not null references app.series on delete cascade, usuario uuid not null references app.perfiles on delete cascade,
  creado timestamptz not null default now(), primary key (serie, usuario)
);
alter table app.planes add column serie uuid references app.series on delete set null;
create index planes_serie on app.planes (serie, fecha) where serie is not null;

create function app.seguir_series() returns void language plpgsql set search_path = '' as $$
declare s app.series; f date; h date; n uuid;
begin
  for s in select x.* from app.series x join app.perfiles p on p.id = x.creador and p.estado = 'activo' where x.ultima + 7 <= least(x.hasta, current_date + 22) for update of x skip locked loop
    h := app.hoy(s.creador); f := s.ultima + 7;
    while f <= least(s.hasta, h + 21) loop
      if f >= h then
        insert into app.planes (creador, deporte, fecha, hora, minutos, zona, nota, cupo, alcance, serie) values (s.creador, s.deporte, f, s.hora, s.minutos, s.zona, s.nota, s.cupo, s.alcance, s.id) returning id into n;
        insert into app.plan_gente (plan, usuario) select n, g.usuario from app.serie_gente g where g.serie = s.id and not app.bloqueados(g.usuario, s.creador) order by g.creado limit s.cupo - 1;
      end if;
      update app.series set ultima = f where id = s.id;
      f := f + 7;
    end loop;
  end loop;
end $$;
create function public.repetir_plan(p_id uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); h date := app.hoy(u); p app.planes; s uuid;
begin
  select * into p from app.planes where id = p_id and creador = u for update;
  if p.id is null then raise exception 'Solo quien armó el plan puede repetirlo.'; end if;
  if exists (select 1 from app.series where id = p.serie and hasta > h) then raise exception 'Este plan ya se repite todas las semanas.'; end if;
  if p.fecha < h - 7 then raise exception 'Ese plan ya pasó. Armá uno nuevo.'; end if;
  if (select count(*) from app.series where creador = u and hasta > h) >= 7 then raise exception 'Ya tenés 7 planes que se repiten. Cortá alguno para sumar otro.'; end if;
  insert into app.series (creador, deporte, hora, minutos, zona, nota, cupo, alcance, ultima, hasta) values (u, p.deporte, p.hora, p.minutos, p.zona, p.nota, p.cupo, p.alcance, p.fecha, p.fecha + 182) returning id into s;
  update app.planes set serie = s where id = p.id returning * into p;
  perform app.seguir_series();
  return app.plan_json(u, p);
end $$;
-- Corta la repetición. Este plan queda o se borra, según se elija; los que siguen se borran siempre.
create function public.cortar_plan(p_id uuid, p_este boolean) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); p app.planes;
begin
  select * into p from app.planes where id = p_id and creador = u;
  if p.id is null or p.serie is null then raise exception 'Solo quien armó el plan puede cortarlo.'; end if;
  update app.series set hasta = least(hasta, p.fecha), ultima = greatest(ultima, p.fecha) where id = p.serie;
  delete from app.planes where serie = p.serie and (fecha > p.fecha or (p_este and id = p.id));
end $$;
-- "Voy siempre": se suma a todas las fechas con lugar y a las que vayan apareciendo.
create function public.ir_siempre(p_id uuid, p_voy boolean) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); h date := app.hoy(u); p app.planes; x app.planes;
begin
  select * into p from app.planes where id = p_id;
  if not app.abre_plan(u, p) or p.serie is null then raise exception 'Ese plan ya no está.'; end if;
  if p.creador = u then raise exception 'Es tu plan: ya estás.'; end if;
  perform 1 from app.series where id = p.serie for update;
  if p_voy then
    insert into app.serie_gente (serie, usuario) values (p.serie, u) on conflict do nothing;
    for x in select * from app.planes where serie = p.serie and fecha >= h order by fecha for update loop
      if x.cupo is null or (select count(*) + 1 from app.plan_gente where plan = x.id) < x.cupo then insert into app.plan_gente (plan, usuario) values (x.id, u) on conflict do nothing; end if;
    end loop;
  else
    delete from app.serie_gente where serie = p.serie and usuario = u;
    delete from app.plan_gente g using app.planes y where y.id = g.plan and y.serie = p.serie and y.fecha >= h and g.usuario = u;
  end if;
  return app.plan_json(u, p);
end $$;
select app.parche('app.plan_json', '''es_mio'', p.creador = u,', '''es_mio'', p.creador = u, ''serie'', (select jsonb_build_object(''id'', s.id, ''hasta'', s.hasta, ''sigue'', s.hasta >= p.fecha + 7, ''siempre'', exists (select 1 from app.serie_gente where serie = s.id and usuario = u)) from app.series s where s.id = p.serie),');
select app.parche('public.crear_plan', 'where creador = u and fecha >= h) >= 20', 'where creador = u and fecha >= h and serie is null) >= 20');
select app.parche('public.bloquear', '  else delete from app.bloqueos', '    delete from app.serie_gente g using app.series s where s.id = g.serie and ((s.creador = u and g.usuario = p_persona) or (s.creador = p_persona and g.usuario = u));
  else delete from app.bloqueos');
-- En el inicio, de cada serie se ve solo la próxima.
select app.parche('public.comunidad', 'p.fecha between h and h + 14 and app.ve_plan(u, p)', 'p.fecha between h and h + 14 and app.ve_plan(u, p) and not exists (select 1 from app.planes o where o.serie = p.serie and o.fecha >= h and o.fecha < p.fecha)');
select app.parche('public.comunidad', 'perform app.premiar_desafio(u, s - 7);', 'perform app.seguir_series(); perform app.premiar_desafio(u, s - 7);');
select app.parche('public.avisos', '  delete from app.avisados where creado', '  perform app.seguir_series();
  delete from app.avisados where creado');
-- Una serie avisa una sola vez que existe, y una sola vez que alguien se sumó.
select app.parche('app.por_avisar', '''plan'' = any(g.avisa) and g.libre', '''plan'' = any(g.avisa) and g.libre and not exists (select 1 from app.planes o join app.plan_gente w on w.plan = o.id and w.usuario = v.usuario where o.serie = pl.serie and o.fecha < pl.fecha)');
select app.parche('app.por_avisar', '''nuevo'' = any(g.avisa) and g.libre', '''nuevo'' = any(g.avisa) and g.libre and not exists (select 1 from app.series s where s.id = pl.serie and s.creado < now() - interval ''12 hours'') and not exists (select 1 from app.planes o where o.serie = pl.serie and o.fecha < pl.fecha)');

-- ───────────── Desafío entre dos grupos ─────────────
-- Siete días desde el día siguiente a que se acepta. Se compara el promedio por persona, así el tamaño no da ventaja.
-- Juegan quienes estaban en cada grupo al aceptarse: sumar o sacar gente después no cambia nada. Ganar no da premio.
create table app.duelos (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique default app.codigo(8),
  de uuid not null references app.grupos on delete cascade,
  contra uuid references app.grupos on delete cascade, -- vacío mientras se invita por enlace
  propuso uuid references app.perfiles on delete set null, creado timestamptz not null default now(),
  aceptado timestamptz, inicio date, fin date,
  check (de <> contra), check ((aceptado is null) = (inicio is null) and (inicio is null) = (fin is null) and (aceptado is null or contra is not null))
);
create index duelos_de on app.duelos (de); create index duelos_contra on app.duelos (contra);
create table app.duelo_gente (
  duelo uuid not null references app.duelos on delete cascade, grupo uuid not null references app.grupos on delete cascade, usuario uuid not null references app.perfiles on delete cascade,
  primary key (duelo, grupo, usuario)
);
create function app.activos(g uuid) returns int language sql stable set search_path = '' as $$
  select count(*)::int from app.grupo_miembros m join app.perfiles p on p.id = m.usuario and p.estado = 'activo' where m.grupo = g
$$;
create function app.en_duelo(g uuid, h date) returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from app.duelos where g in (de, contra) and fin >= h)
$$;
create function app.duelo_lado(d app.duelos, g uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', x.id, 'nombre', x.nombre, 'color', x.color, 'personas', case when d.inicio is null then app.activos(g) else cardinality(t.q) end,
      'promedio', case when cardinality(t.q) > 0 then round((s->>'kcal')::numeric / cardinality(t.q))::int else 0 end, 'kcal', coalesce(s->'kcal', '0'), 'activas', coalesce(s->'activas', '0'))
  from app.grupos x cross join lateral (select array(select z.usuario from app.duelo_gente z join app.perfiles p on p.id = z.usuario and p.estado = 'activo' where z.duelo = d.id and z.grupo = g) q) t
    left join lateral (select app.suma(t.q, d.inicio, d.fin) s where d.inicio is not null) y on true where x.id = g
$$;
-- Siempre contado desde el grupo que mira.
create function app.duelo_json(d app.duelos, g uuid, h date) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', d.id, 'codigo', case when d.de = g then d.codigo end, 'propusimos', d.de = g, 'inicio', d.inicio, 'fin', d.fin, 'hoy', h,
    'estado', case when d.aceptado is null then 'espera' when h < d.inicio then 'empieza' when h <= d.fin then 'juega' else 'termino' end,
    'nosotros', app.duelo_lado(d, g), 'ellos', app.duelo_lado(d, case when d.de = g then d.contra else d.de end))
$$;
create function public.duelo(p_grupo uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := app.usuario(); h date := app.hoy(u); c boolean := app.a_cargo(u, p_grupo);
begin
  if not exists (select 1 from app.grupo_miembros where grupo = p_grupo and usuario = u) then raise exception 'No sos parte de ese grupo.'; end if;
  return jsonb_build_object('puedo', c, 'personas', app.activos(p_grupo),
    'actual', (select app.duelo_json(d, p_grupo, h) from app.duelos d where p_grupo in (d.de, d.contra) and d.fin >= h - 3 order by d.fin desc limit 1),
    'propusimos', (select app.duelo_json(d, p_grupo, h) from app.duelos d where d.de = p_grupo and d.aceptado is null and d.creado > now() - interval '7 days' order by d.creado desc limit 1),
    'nos', (select coalesce(jsonb_agg(app.duelo_json(d, p_grupo, h) order by d.creado), '[]') from app.duelos d where c and d.contra = p_grupo and d.aceptado is null and d.creado > now() - interval '7 days'),
    'antes', (select coalesce(jsonb_agg(app.duelo_json(t.d, p_grupo, h) order by (t.d).fin desc), '[]') from (select d from app.duelos d where p_grupo in (d.de, d.contra) and d.fin < h - 3 order by d.fin desc limit 5) t),
    'rivales', case when c then (select coalesce(jsonb_agg(to_jsonb(q)), '[]') from (select g.id, g.nombre, g.color, app.activos(g.id) personas from app.grupos g
      where g.id <> p_grupo and (g.publico or exists (select 1 from app.grupo_miembros where grupo = g.id and usuario = u)) and app.activos(g.id) >= 2 and not app.en_duelo(g.id, h) order by 4 desc, 2 limit 20) q) end);
end $$;
create function app.empezar_duelo(d_id uuid, g uuid, h date) returns void language plpgsql set search_path = '' as $$
declare d app.duelos;
begin
  select * into d from app.duelos where id = d_id and aceptado is null and creado > now() - interval '7 days' for update;
  if d.id is null then raise exception 'Ese desafío ya no está disponible.'; end if;
  if d.de = g then raise exception 'Tiene que aceptarlo otro grupo.'; end if;
  perform 1 from app.grupos where id in (d.de, g) order by id for update;
  if least(app.activos(d.de), app.activos(g)) < 2 then raise exception 'Los dos grupos necesitan al menos 2 personas.'; end if;
  if app.en_duelo(d.de, h) or app.en_duelo(g, h) then raise exception 'Uno de los dos grupos ya está en otro desafío. Cuando termine, pueden empezar este.'; end if;
  update app.duelos set contra = g, aceptado = now(), inicio = h + 1, fin = h + 7 where id = d.id;
  insert into app.duelo_gente select d.id, m.grupo, m.usuario from app.grupo_miembros m join app.perfiles p on p.id = m.usuario and p.estado = 'activo' where m.grupo in (d.de, g);
  delete from app.duelos where de in (d.de, g) and aceptado is null;
end $$;
-- Sin rival, devuelve un código para mandar por enlace. Si las dos puntas están a cargo de la misma persona, arranca directo.
create function public.proponer_duelo(p_grupo uuid, p_contra uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); h date := app.hoy(u); d app.duelos;
begin
  if not app.a_cargo(u, p_grupo) then raise exception 'Solo quien está a cargo del grupo puede desafiar a otro.'; end if;
  perform 1 from app.grupos where id = p_grupo for update;
  if app.activos(p_grupo) < 2 then raise exception 'Para desafiar a otro grupo tienen que ser al menos 2 personas.'; end if;
  if app.en_duelo(p_grupo, h) then raise exception 'El grupo ya está en un desafío. Cuando termine, pueden empezar otro.'; end if;
  if p_contra is not null and (p_contra = p_grupo or not exists (select 1 from app.grupos g where g.id = p_contra and (g.publico or exists (select 1 from app.grupo_miembros where grupo = g.id and usuario = u)))) then raise exception 'Ese grupo no está disponible.'; end if;
  delete from app.duelos where de = p_grupo and aceptado is null;
  insert into app.duelos (de, contra, propuso) values (p_grupo, p_contra, u) returning * into d;
  if p_contra is not null and app.a_cargo(u, p_contra) then perform app.empezar_duelo(d.id, p_contra, h); end if;
  return public.duelo(p_grupo);
end $$;
create function public.ver_duelo(p_codigo text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := app.usuario(); h date := app.hoy(u); d app.duelos;
begin
  select * into d from app.duelos where codigo = upper(btrim(p_codigo));
  if d.id is null or (d.aceptado is null and d.creado < now() - interval '7 days') then raise exception 'Ese desafío ya no está disponible.'; end if;
  return jsonb_build_object('id', d.id, 'libre', d.aceptado is null, 'de', app.duelo_lado(d, d.de) - 'kcal' - 'promedio' - 'activas',
    'grupos', (select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'nombre', g.nombre, 'color', g.color, 'personas', app.activos(g.id), 'ocupado', app.en_duelo(g.id, h)) order by g.nombre), '[]')
      from app.grupos g join app.grupo_miembros m on m.grupo = g.id and m.usuario = u where g.id <> d.de and app.a_cargo(u, g.id)));
end $$;
-- Aceptar o decir que no. También sirve para retirar el que propuso el propio grupo.
create function public.responder_duelo(p_id uuid, p_grupo uuid, p_si boolean) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); d app.duelos;
begin
  if not app.a_cargo(u, p_grupo) then raise exception 'Solo quien está a cargo del grupo puede contestar.'; end if;
  select * into d from app.duelos where id = p_id and aceptado is null and (contra is null or p_grupo in (de, contra));
  if d.id is null then raise exception 'Ese desafío ya no está disponible.'; end if;
  if p_si then perform app.empezar_duelo(d.id, p_grupo, app.hoy(u));
  elsif p_grupo = d.de or p_grupo = d.contra then delete from app.duelos where id = d.id; end if;
  return public.duelo(p_grupo);
end $$;
select app.parche('public.comunidad', '''desafio_ganado'', app.gano_desafio(u, s),', '''desafio_ganado'', app.gano_desafio(u, s),
    ''duelos'', (select coalesce(jsonb_agg(app.duelo_json(d, gm.grupo, h) order by d.fin, gm.grupo), ''[]'') from app.grupo_miembros gm join app.duelos d on gm.grupo in (d.de, d.contra) and d.fin >= h - 1 where gm.usuario = u),');

-- ───────────── Hábitos de a dos ─────────────
-- Cada uno tiene su hábito y sus días. El vínculo solo deja ver ese, y se corta cuando cualquiera de los dos quiere, sin perder lo hecho.
create table app.habito_pares (
  codigo text primary key default app.codigo(8),
  de uuid not null unique references app.habitos on delete cascade,
  con uuid unique references app.habitos on delete cascade,  -- vacío hasta que la otra persona acepta
  creado timestamptz not null default now(), check (de <> con)
);
create function app.par(h uuid) returns uuid language sql stable set search_path = '' as $$
  select case when de = h then con else de end from app.habito_pares where h in (de, con) and con is not null
$$;
create function app.con_quien(h_id uuid, h date) returns jsonb language sql stable set search_path = '' as $$
  select app.ficha(x.usuario) || jsonb_build_object('hoy', exists (select 1 from app.habito_dias where habito = x.id and fecha = h),
      'ultimos', (select coalesce(jsonb_agg(fecha order by fecha), '[]') from app.habito_dias where habito = x.id and fecha between h - 6 and h),
      'juntos', (select count(*) from app.habito_dias a join app.habito_dias b on b.habito = x.id and b.fecha = a.fecha where a.habito = h_id))
  from app.habitos x join app.perfiles p on p.id = x.usuario and p.estado = 'activo' where x.id = app.par(h_id)
$$;
select app.parche('app.habitos_de', '''ultimos'', d.ultimos)', '''ultimos'', d.ultimos, ''con'', app.con_quien(x.id, h), ''codigo'', (select c.codigo from app.habito_pares c where c.de = x.id and c.con is null and c.creado > now() - interval ''30 days''))');
create function public.invitar_habito(p_id uuid) returns text language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); r text;
begin
  perform 1 from app.habitos where id = p_id and usuario = u and hasta is null for update;
  if not found then raise exception 'Ese hábito ya no está.'; end if;
  if app.par(p_id) is not null then raise exception 'Este hábito ya lo hacés con alguien.'; end if;
  delete from app.habito_pares where de = p_id and creado < now() - interval '23 days';
  insert into app.habito_pares (de) values (p_id) on conflict (de) do nothing;
  select codigo into r from app.habito_pares where de = p_id;
  return r;
end $$;
create function app.invitacion(u uuid, c text) returns app.habitos language plpgsql stable set search_path = '' as $$
declare x app.habitos;
begin
  select h.* into x from app.habito_pares p join app.habitos h on h.id = p.de join app.perfiles z on z.id = h.usuario and z.estado = 'activo'
    where p.codigo = upper(btrim(c)) and p.con is null and p.creado > now() - interval '30 days' and h.hasta is null and not app.bloqueados(u, h.usuario);
  if x.id is null then raise exception 'Esa invitación ya no está disponible. Pedile otra.'; end if;
  return x;
end $$;
create function public.ver_habito(p_codigo text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := app.usuario(); x app.habitos := app.invitacion(u, p_codigo);
begin
  return jsonb_build_object('nombre', x.nombre, 'minutos', x.minutos, 'de', app.ficha(x.usuario), 'mio', x.usuario = u,
    'tengo', exists (select 1 from app.habitos where usuario = u and hasta is null and lower(nombre) = lower(x.nombre)));
end $$;
-- Si ya tenía ese mismo hábito, se une el que tenía, con todos sus días.
create function public.aceptar_habito(p_codigo text) returns uuid language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); x app.habitos; m uuid;
begin
  perform 1 from app.habito_pares where codigo = upper(btrim(p_codigo)) for update;
  x := app.invitacion(u, p_codigo);
  if x.usuario = u then raise exception 'Esta invitación es para otra persona.'; end if;
  select id into m from app.habitos where usuario = u and hasta is null and lower(nombre) = lower(x.nombre);
  if m is null then m := public.guardar_habito(null, x.nombre, x.minutos, null); end if;
  if app.par(m) is not null then raise exception 'Ese hábito ya lo hacés con otra persona.'; end if;
  delete from app.habito_pares where de = m;
  update app.habito_pares set con = m where codigo = upper(btrim(p_codigo));
  return m;
end $$;
create function public.separar_habito(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario();
begin
  delete from app.habito_pares where p_id in (de, con) and exists (select 1 from app.habitos where id = p_id and usuario = u);
end $$;
select app.parche('public.dejar_habito', '  if p_dejar then delete from app.habitos x', '  if p_dejar then delete from app.habito_pares where p_id in (de, con) and exists (select 1 from app.habitos where id = p_id and usuario = u); end if;
  if p_dejar then delete from app.habitos x');
select app.parche('public.bloquear', '  else delete from app.bloqueos', '    delete from app.habito_pares c using app.habitos a, app.habitos b where a.id = c.de and b.id = c.con and ((a.usuario = u and b.usuario = p_persona) or (a.usuario = p_persona and b.usuario = u));
  else delete from app.bloqueos');
-- El recordatorio cuenta si la otra persona ya lo hizo. Solo si el aviso es de un único hábito.
select app.parche('app.por_avisar', '''dias'', min((select count(*) from app.habito_dias d where d.habito = x.id))', '''dias'', min((select count(*) from app.habito_dias d where d.habito = x.id)),
          ''con'', min((select z.alias from app.habitos o join app.perfiles z on z.id = o.usuario and z.estado = ''activo'' where o.id = app.par(x.id) and exists (select 1 from app.habito_dias d where d.habito = o.id and d.fecha = l.t::date)))');

-- ───────────── Avisos de los grupos ─────────────
alter table app.avisados drop constraint avisados_tipo_check, add constraint avisados_tipo_check check (tipo in ('mensaje','plan','hora','premio','nuevo','muro','habito','grupo'));
alter table app.perfiles drop constraint perfiles_avisa_check, add constraint perfiles_avisa_check check (avisa <@ '{dia,mensaje,plan,hora,premio,nuevo,muro,grupo}'), alter column avisa set default '{dia,mensaje,plan,hora,premio,nuevo,muro,grupo}';
update app.perfiles set avisa = avisa || '{grupo}' where avisa <> '{}';
select app.parche('public.actualizar_perfil', '"nuevo","muro"]', '"nuevo","muro","grupo"]');
select app.parche('app.por_avisar', '  nuevo as (', '  grupo as (
    select g.id, ''grupo'', array_agg(''g:'' || m.grupo || '':'' || m.usuario), now() + interval ''12 hours'', 3, max(m.desde),
        jsonb_build_object(''que'', ''sumo'', ''quien'', (array_agg(z.alias order by m.desde desc))[1], ''mas'', count(*) - 1, ''grupo'', x.nombre, ''ir'', ''grupo/'' || x.id)
      from g join app.grupo_miembros m on m.saludo is null and m.usuario <> g.id and m.desde between now() - interval ''12 hours'' and now() - interval ''1 minute''
      join app.grupos x on x.id = m.grupo and x.duenio <> m.usuario and app.a_cargo(g.id, x.id) join app.perfiles z on z.id = m.usuario and z.estado = ''activo''
      where ''grupo'' = any(g.avisa) and g.libre and not app.bloqueados(g.id, m.usuario) and not exists (select 1 from app.avisados a where a.usuario = g.id and a.clave = ''g:'' || m.grupo || '':'' || m.usuario) group by g.id, x.id, x.nombre),
  duelo as (
    select g.id, ''grupo'', array[''d:'' || d.id || case when d.aceptado is null then '':p'' else '':a'' end], now() + interval ''1 day'', 3, coalesce(d.aceptado, d.creado),
        jsonb_build_object(''que'', case when d.aceptado is null then ''desafio'' else ''acepto'' end, ''quien'', r.nombre, ''grupo'', x.nombre, ''ir'', ''grupo/'' || x.id)
      from g join app.duelos d on coalesce(d.aceptado, d.creado) between now() - interval ''12 hours'' and now() - interval ''1 minute'' and d.contra is not null
      join app.grupos x on x.id = case when d.aceptado is null then d.contra else d.de end join app.grupos r on r.id = case when d.aceptado is null then d.de else d.contra end
      where ''grupo'' = any(g.avisa) and g.libre and app.a_cargo(g.id, x.id) and not app.a_cargo(g.id, r.id)
        and not exists (select 1 from app.avisados a where a.usuario = g.id and a.clave = ''d:'' || d.id || case when d.aceptado is null then '':p'' else '':a'' end)),
  nuevo as (');
select app.parche('app.por_avisar', 'union all select * from habito) t', 'union all select * from habito union all select * from grupo union all select * from duelo) t');

-- ───────────── Descarga de los datos propios, respaldo y permisos ─────────────
select app.parche('app.del_respaldo', 'habitos,habito_dias,', 'habitos,habito_dias,habito_pares,');
select app.parche('app.del_respaldo', 'aplausos,act_comentarios,ligas,planes,plan_gente,', 'aplausos,act_comentarios,ligas,duelos,duelo_gente,series,serie_gente,planes,plan_gente,');

-- ───────────── El atleta: tipos de prenda, barba y dos accesorios ─────────────
-- Las formas de vestirse y la barba vienen con uno: casi todas están desde el principio. Quien no eligió lleva remera.
alter table app.perfiles add column corte text not null default 'remera', add column barba text not null default 'nada';
alter table app.premios drop constraint premios_tipo_check, add constraint premios_tipo_check check (tipo in ('corte','barba','ropa','pelo','tinte','accesorio','fondo','pose'));
insert into app.premios (id, tipo, valor, nombre, regla, cuanto, orden) select tipo || ':' || valor, tipo, valor, nombre, regla, cuanto, 107 + row_number() over () from (values
  ('corte','remera','Remera','inicio',1), ('corte','basquet','Musculosa suelta','inicio',1), ('corte','ajustada','Musculosa ceñida','inicio',1), ('corte','larga','Manga larga','inicio',1),
  ('corte','equipo','Camiseta de equipo','metas',1), ('corte','buzo','Buzo y jogging','dias',6), ('corte','campera','Campera','nivel',3),
  ('barba','nada','Sin barba','inicio',1), ('barba','corta','Corta','inicio',1), ('barba','candado','Candado','inicio',1), ('barba','larga','Larga','inicio',1),
  ('accesorio','laurel','Corona de laurel','metas',12), ('accesorio','corona','Corona dorada','nivel',7)
) as t (tipo, valor, nombre, regla, cuanto);
select app.parche('app.ficha', '''fondo'', fondo,', '''fondo'', fondo, ''corte'', corte, ''barba'', barba,');
select app.parche('public.actualizar_perfil', 'array[''ropa'',', 'array[''corte'',''barba'',''ropa'',');
select app.parche('public.actualizar_perfil', 'fondo = coalesce(c->>''fondo'', fondo),', 'fondo = coalesce(c->>''fondo'', fondo), corte = coalesce(c->>''corte'', corte), barba = coalesce(c->>''barba'', barba),');
-- A quien ya hizo lo que hacía falta, lo nuevo le aparece la próxima vez que entra.
select app.premiar(id) from app.perfiles;

drop function app.parche(text, text, text);
do $$ declare t text; f record; begin
  foreach t in array '{series,serie_gente,duelos,duelo_gente,habito_pares}'::text[] loop
    execute format('alter table app.%I enable row level security', t);
    execute format('revoke all on app.%I from public, anon, authenticated', t);
  end loop;
  for f in select p.oid::regprocedure s from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'app' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.s);
  end loop;
  for f in select p.oid::regprocedure s from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('poner_a_cargo','saludar','repetir_plan','cortar_plan','ir_siempre','duelo','proponer_duelo','ver_duelo','responder_duelo','invitar_habito','ver_habito','aceptar_habito','separar_habito') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.s);
    execute format('grant execute on function %s to authenticated', f.s);
  end loop;
end $$;

commit;

select 'Listo: MOVE quedó actualizada.' as resultado;
