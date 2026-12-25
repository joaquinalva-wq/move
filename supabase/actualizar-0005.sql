-- MOVE · Actualización 0005. Se corre UNA sola vez, en la base que ya está andando. No toca lo que la gente cargó.
-- Archivo generado con "npm run sql" a partir de supabase/migrations: no editarlo a mano.
-- Va todo junto en una transacción: si algo falla, no queda nada a medio actualizar.
begin;

-- MOVE · 0005 · Atleta propio, ligas, desafío del grupo, planes para hacer juntos, mensajes de aliento y reloj.

-- ───────────── Atleta propio: contextura, peinado y ropa que se gana ─────────────
create table app.ropas (id text primary key, nivel int not null references app.niveles, nombre text not null);
insert into app.ropas values ('naranja', 1, 'Naranja MOVE'), ('blanca', 1, 'Blanca'), ('negra', 2, 'Negra'), ('azul', 3, 'Azul'), ('verde', 4, 'Verde'),
  ('argentina', 5, 'Celeste y blanca'), ('tigre', 6, 'Naranja y negra'), ('oro', 7, 'Dorada');

alter table app.perfiles
  add column cuerpo text check (cuerpo in ('a','b')),          -- sin elegir: la web invita a armar el atleta
  add column pelo smallint not null default 4 check (pelo between 0 and 5),
  add column ropa text not null default 'naranja' references app.ropas,
  add column acepta_mensajes boolean not null default true;

create or replace function app.ficha(u uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', id, 'alias', alias, 'color', color, 'pose', pose, 'cuerpo', cuerpo, 'pelo', pelo, 'ropa', ropa) from app.perfiles where id = u
$$;

create or replace function public.actualizar_perfil(p_cambios jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); c jsonb := p_cambios; a text := btrim(c->>'alias'); n int;
begin
  if a is not null then
    if a !~ '^[[:alnum:]_.áéíóúüñÁÉÍÓÚÜÑ-]{3,20}$' then raise exception 'El alias lleva entre 3 y 20 letras o números, sin espacios.'; end if;
    if exists (select 1 from app.perfiles where lower(alias) = lower(a) and id <> u) then raise exception 'Ese alias ya está tomado. Probá con otro.'; end if;
  end if;
  if (c->>'peso_kg')::numeric not between 20 and 350 then raise exception 'Revisá el peso: tiene que estar entre 20 y 350 kg.'; end if;
  if c ? 'comparte' and c->>'comparte' not in ('todos','grupos','nadie') then raise exception 'Opción no válida.'; end if;
  if c ? 'cuerpo' and coalesce(c->>'cuerpo', '') not in ('a','b') then raise exception 'Opción no válida.'; end if;
  if c ? 'pelo' and (c->>'pelo')::int not between 0 and 5 then raise exception 'Opción no válida.'; end if;
  if c ? 'ropa' then
    select nivel into n from app.ropas where id = c->>'ropa';
    if n is null then raise exception 'Opción no válida.'; end if;
    if n > (app.nivel(app.xp_total(u))->>'orden')::int then raise exception 'Esa ropa se gana en el nivel "%".', (select nombre from app.niveles where orden = n); end if;
  end if;
  update app.perfiles set
    alias = coalesce(a, alias), color = coalesce(left(c->>'color', 20), color), pose = coalesce(left(c->>'pose', 20), pose),
    cuerpo = coalesce(c->>'cuerpo', cuerpo), pelo = coalesce((c->>'pelo')::smallint, pelo), ropa = coalesce(c->>'ropa', ropa),
    peso_kg = case when c ? 'peso_kg' then (c->>'peso_kg')::numeric else peso_kg end,
    en_ranking = coalesce((c->>'en_ranking')::boolean, en_ranking), comparte = coalesce(c->>'comparte', comparte),
    recordatorio = coalesce((c->>'recordatorio')::boolean, recordatorio), acepta_mensajes = coalesce((c->>'acepta_mensajes')::boolean, acepta_mensajes)
  where id = u;
  return public.yo();
end $$;

-- ───────────── Ranking con movimiento y ligas de la semana ─────────────
-- antes: en qué puesto estaba (ayer en el ranking semanal; hace una semana en los más largos).
create function app.filas(u uuid, q uuid[], d date, h date, metrica text, periodo text) returns jsonb language sql stable set search_path = '' as $$
  with t as (select x.usuario, x.valor, rank() over (order by x.valor desc)::int puesto from app.tabla(q, d, h + 1, metrica, periodo) x),
    v as (select x.usuario, x.valor, rank() over (order by x.valor desc)::int puesto from app.tabla(q, d, h - case when periodo = 'semana' then 1 else 7 end, metrica, periodo) x),
    c as (select t.*, app.ficha(t.usuario) f, (app.nivel(app.xp_total(t.usuario))->>'nombre') nivel, (select v.puesto from v where v.usuario = t.usuario and v.valor > 0) antes
      from t where t.valor > 0 or t.usuario = u order by puesto, usuario limit 100)
  select jsonb_build_object('filas', coalesce(jsonb_agg(f || jsonb_build_object('valor', valor, 'puesto', puesto, 'antes', antes, 'nivel', nivel, 'soy_yo', usuario = u) order by puesto, usuario), '[]'),
    'yo', (select jsonb_build_object('puesto', puesto, 'valor', valor) from t where usuario = u), 'total', (select count(*) from t where valor > 0)) from c
$$;

create or replace function public.ranking(p_grupo uuid, p_periodo text, p_metrica text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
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
  return app.filas(u, q, d, h, p_metrica, p_periodo);
end $$;

-- Cada lunes se arman ligas de hasta 10 personas con un ritmo parecido en las cuatro semanas anteriores.
create table app.ligas (
  semana date not null, usuario uuid not null references app.perfiles on delete cascade, liga int not null,
  primary key (semana, usuario)
);
create index ligas_semana on app.ligas (semana, liga);

create function public.mi_liga() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); h date := app.hoy(u); s date := app.inicio_periodo('semana', h); l int; q uuid[];
begin
  if not (select en_ranking from app.perfiles where id = u) then return jsonb_build_object('fuera', true); end if;
  select liga into l from app.ligas where semana = s and usuario = u;
  if l is null then
    perform pg_advisory_xact_lock(hashtext('ligas:' || s));
    if not exists (select 1 from app.ligas where semana = s) then
      insert into app.ligas select s, id, ceil(n / 10.0)::int from (
        select p.id, row_number() over (order by (select coalesce(sum(puntos), 0) from app.xp where usuario = p.id and fecha between s - 28 and s - 1) desc, p.creado) n
        from app.perfiles p where p.en_ranking and p.estado = 'activo') z;
    end if;
    insert into app.ligas select s, u, coalesce((select max(liga) from app.ligas where semana = s), 1)
      + case when (select count(*) from app.ligas where semana = s and liga = (select max(liga) from app.ligas where semana = s)) >= 12 then 1 else 0 end
      on conflict do nothing;
    select liga into l from app.ligas where semana = s and usuario = u;
  end if;
  select array_agg(x.usuario) into q from app.ligas x join app.perfiles p on p.id = x.usuario where x.semana = s and x.liga = l and p.estado = 'activo' and (p.en_ranking or p.id = u);
  return app.filas(u, q, s, h, 'xp', 'semana') || jsonb_build_object('liga', l, 'ligas', (select max(liga) from app.ligas where semana = s), 'personas', cardinality(q));
end $$;

-- ───────────── Desafío de la semana: lo gana el grupo entero ─────────────
alter table app.xp drop constraint xp_motivo_check;
alter table app.xp add constraint xp_motivo_check check (motivo in ('actividad','dia','juntos','meta','desafio'));

-- Cambia solo cada semana. La vara se calcula con quienes se movieron en el último mes, para que un grupo grande también llegue.
create function app.desafio(g uuid, s date) returns jsonb language plpgsql stable set search_path = '' as $$
declare k int := (((s - date '2024-01-01') / 7) % 4 + 4) % 4; n int; v int; m int; c text;
begin
  select greatest(2, count(*)) into n from app.grupo_miembros gm where gm.grupo = g and exists (select 1 from app.actividades a where a.usuario = gm.usuario and a.fecha between s - 28 and s - 1);
  if k = 0 then c := 'minutos'; m := 150 * n;
    select coalesce(sum(a.minutos), 0) into v from app.actividades a join app.grupo_miembros gm on gm.usuario = a.usuario and gm.grupo = g where a.fecha between s and s + 6;
  elsif k = 1 then c := 'variedad'; m := least(12, 2 * n);
    select count(distinct a.deporte) into v from app.actividades a join app.grupo_miembros gm on gm.usuario = a.usuario and gm.grupo = g where a.fecha between s and s + 6;
  elsif k = 2 then c := 'dias'; m := 3 * n;
    select count(*) into v from app.grupo_miembros gm cross join lateral app.dias_activos(gm.usuario, s, s + 6) z where gm.grupo = g;
  else c := 'personas'; m := n;
    select count(*) into v from app.grupo_miembros gm where gm.grupo = g and (select count(*) from app.dias_activos(gm.usuario, s, s + 6)) >= 2;
  end if;
  return jsonb_build_object('clase', c, 'objetivo', m, 'valor', v, 'cumplido', v >= m, 'personas', n);
end $$;

-- 50 XP para quien aportó, una sola vez por semana aunque esté en varios grupos. Una vez ganado no se pierde por lo que borre otra persona.
create function app.premiar_desafio(u uuid, s date) returns void language plpgsql set search_path = '' as $$
declare aporto boolean := exists (select 1 from app.actividades where usuario = u and fecha between s and s + 6); k text := 'desafio:' || s;
begin
  if not aporto then perform app.ajustar_xp(u, k, s, 'desafio', 0);
  elsif not exists (select 1 from app.xp where usuario = u and clave = k having sum(puntos) > 0) and exists (
    select 1 from app.grupo_miembros gm where gm.usuario = u and (select count(*) from app.grupo_miembros where grupo = gm.grupo) >= 2 and (app.desafio(gm.grupo, s)->>'cumplido')::boolean) then
    perform app.ajustar_xp(u, k, least(app.hoy(u), s + 6), 'desafio', 50);
  end if;
end $$;

-- En una competencia entre equipos no cuentan los premios por metas ni por desafíos: solo lo que se movió cada persona.
do $$ declare f regprocedure := (select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ver_competencia'); begin
  execute replace(pg_get_functiondef(f), 'motivo <> ''meta''', 'motivo not in (''meta'', ''desafio'')');
end $$;

-- ───────────── Planes: lo que cada persona va a hacer, para sumarse ─────────────
create table app.planes (
  id uuid primary key default gen_random_uuid(),
  creador uuid not null references app.perfiles on delete cascade,
  deporte text not null references app.deportes,
  fecha date not null, hora time not null,
  minutos int not null check (minutos between 5 and 600),
  zona text not null check (char_length(zona) between 2 and 60),
  nota text check (char_length(nota) <= 140),
  cupo int check (cupo between 2 and 50),                        -- cuántas personas en total; sin cupo, las que quieran
  alcance text not null default 'grupos' check (alcance in ('grupos','todos')),
  creado timestamptz not null default now()
);
create index planes_fecha on app.planes (fecha);
create table app.plan_gente (
  plan uuid not null references app.planes on delete cascade, usuario uuid not null references app.perfiles on delete cascade,
  creado timestamptz not null default now(), primary key (plan, usuario)
);
create index plan_gente_usuario on app.plan_gente (usuario);

create table app.bloqueos (
  quien uuid not null references app.perfiles on delete cascade, a uuid not null references app.perfiles on delete cascade,
  creado timestamptz not null default now(), primary key (quien, a)
);
create function app.bloqueados(x uuid, y uuid) returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from app.bloqueos where (quien = x and a = y) or (quien = y and a = x))
$$;

-- Con el enlace directo cualquiera lo abre y se suma, como con el código de un grupo: el identificador no se puede adivinar.
create function app.abre_plan(u uuid, p app.planes) returns boolean language sql stable set search_path = '' as $$
  select p.id is not null and (p.creador = u or (not app.bloqueados(u, p.creador) and exists (select 1 from app.perfiles where id = p.creador and estado = 'activo')))
$$;
-- En el calendario aparece solo a quienes corresponde.
create function app.ve_plan(u uuid, p app.planes) returns boolean language sql stable set search_path = '' as $$
  select app.abre_plan(u, p) and (p.creador = u or p.alcance = 'todos' or app.comparten_grupo(u, p.creador) or exists (select 1 from app.plan_gente where plan = p.id and usuario = u))
$$;

create function app.plan_json(u uuid, p app.planes) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'deporte', p.deporte, 'nombre', d.nombre, 'pose', d.pose, 'fecha', p.fecha, 'hora', to_char(p.hora, 'HH24:MI'), 'minutos', p.minutos,
    'zona', p.zona, 'nota', p.nota, 'cupo', p.cupo, 'alcance', p.alcance, 'es_mio', p.creador = u, 'creador', app.ficha(p.creador),
    'voy', p.creador = u or exists (select 1 from app.plan_gente where plan = p.id and usuario = u),
    'gente', (select coalesce(jsonb_agg(app.ficha(g.usuario) order by g.creado), '[]') from app.plan_gente g join app.perfiles z on z.id = g.usuario where g.plan = p.id and z.estado = 'activo'))
  from app.deportes d where d.id = p.deporte
$$;

create function public.planes() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := app.usuario(); h date := app.hoy(u);
begin
  return jsonb_build_object('hoy', h, 'planes', (select coalesce(jsonb_agg(app.plan_json(u, t.p) order by (t.p).fecha, (t.p).hora), '[]')
    from (select p from app.planes p where p.fecha between h - 1 and h + 60 and app.ve_plan(u, p) order by p.fecha, p.hora limit 200) t));
end $$;

create function public.ver_plan(p_id uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := app.usuario(); p app.planes;
begin
  select * into p from app.planes where id = p_id;
  if not app.abre_plan(u, p) then raise exception 'Ese plan ya no está.'; end if;
  return app.plan_json(u, p);
end $$;

create function public.crear_plan(p_deporte text, p_fecha date, p_hora text, p_minutos int, p_zona text, p_nota text, p_cupo int, p_alcance text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); h date := app.hoy(u); p app.planes;
begin
  if not exists (select 1 from app.deportes where id = p_deporte and activo) then raise exception 'Elegí una actividad de la lista.'; end if;
  if p_fecha is null or p_fecha < h or p_fecha > h + 60 then raise exception 'Elegí un día entre hoy y los próximos dos meses.'; end if;
  if coalesce(p_hora, '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then raise exception 'Elegí la hora.'; end if;
  if p_minutos is null or p_minutos not between 5 and 600 then raise exception 'El tiempo tiene que estar entre 5 minutos y 10 horas.'; end if;
  if char_length(btrim(coalesce(p_zona, ''))) not between 2 and 60 then raise exception 'Contá en qué zona lo vas a hacer (2 a 60 letras).'; end if;
  if char_length(btrim(coalesce(p_nota, ''))) > 140 then raise exception 'La nota puede tener hasta 140 letras.'; end if;
  if p_cupo is not null and p_cupo not between 2 and 50 then raise exception 'El cupo va de 2 a 50 personas.'; end if;
  if (select count(*) from app.planes where creador = u and fecha >= h) >= 20 then raise exception 'Ya tenés 20 planes por delante. Borrá alguno para sumar otro.'; end if;
  insert into app.planes (creador, deporte, fecha, hora, minutos, zona, nota, cupo, alcance)
  values (u, p_deporte, p_fecha, p_hora::time, p_minutos, btrim(p_zona), nullif(btrim(coalesce(p_nota, '')), ''), p_cupo, case when p_alcance = 'todos' then 'todos' else 'grupos' end) returning * into p;
  return app.plan_json(u, p);
end $$;

create function public.sumarse_plan(p_id uuid, p_voy boolean) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); p app.planes;
begin
  select * into p from app.planes where id = p_id for update;
  if not app.abre_plan(u, p) then raise exception 'Ese plan ya no está.'; end if;
  if p.creador = u then raise exception 'Es tu plan: ya estás.'; end if;
  if p_voy then
    if p.fecha < app.hoy(u) then raise exception 'Ese plan ya pasó.'; end if;
    if p.cupo is not null and not exists (select 1 from app.plan_gente where plan = p.id and usuario = u) and (select count(*) + 1 from app.plan_gente where plan = p.id) >= p.cupo then raise exception 'Ya se completó el cupo.'; end if;
    insert into app.plan_gente (plan, usuario) values (p.id, u) on conflict do nothing;
  else delete from app.plan_gente where plan = p.id and usuario = u; end if;
  return app.plan_json(u, p);
end $$;

create function public.borrar_plan(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario();
begin
  delete from app.planes where id = p_id and creador = u;
  if not found then raise exception 'Solo quien armó el plan puede borrarlo.'; end if;
end $$;

-- ───────────── Mensajes de aliento, de persona a persona ─────────────
create table app.mensajes (
  id bigint generated always as identity primary key,
  de uuid not null references app.perfiles on delete cascade, para uuid not null references app.perfiles on delete cascade,
  texto text not null check (char_length(texto) between 1 and 280),
  creado timestamptz not null default now(), leido timestamptz, check (de <> para)
);
create index mensajes_par on app.mensajes (least(de, para), greatest(de, para), id);
create index mensajes_sin_leer on app.mensajes (para) where leido is null;

-- Solo entre gente que comparte un grupo o un plan: nadie desconocido puede escribir.
create function app.puede_escribir(u uuid, a uuid) returns boolean language sql stable set search_path = '' as $$
  select u <> a and not app.bloqueados(u, a) and exists (select 1 from app.perfiles where id = a and estado = 'activo' and acepta_mensajes) and (select acepta_mensajes from app.perfiles where id = u)
    and (app.comparten_grupo(u, a) or exists (select 1 from app.planes p where (p.creador = u or exists (select 1 from app.plan_gente where plan = p.id and usuario = u))
      and (p.creador = a or exists (select 1 from app.plan_gente where plan = p.id and usuario = a))))
$$;

create function public.mensajes() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := app.usuario();
begin
  return (with m as (select case when de = u then para else de end otro, max(id) ultimo, count(*) filter (where para = u and leido is null) sin_leer
      from app.mensajes where u in (de, para) group by 1)
    select jsonb_build_object(
      'charlas', (select coalesce(jsonb_agg(app.ficha(m.otro) || jsonb_build_object('sin_leer', m.sin_leer, 'texto', x.texto, 'mio', x.de = u, 'creado', x.creado) order by m.ultimo desc), '[]')
        from m join app.mensajes x on x.id = m.ultimo join app.perfiles p on p.id = m.otro where p.estado = 'activo' and not app.bloqueados(u, m.otro)),
      'gente', (select coalesce(jsonb_agg(app.ficha(q.id) order by lower(q.alias)), '[]') from (select distinct p.id, p.alias from app.grupo_miembros yo join app.grupo_miembros g on g.grupo = yo.grupo
        join app.perfiles p on p.id = g.usuario where yo.usuario = u and not exists (select 1 from m where m.otro = p.id) and app.puede_escribir(u, p.id) limit 60) q),
      'bloqueadas', (select coalesce(jsonb_agg(app.ficha(b.a)), '[]') from app.bloqueos b where b.quien = u)));
end $$;

create function public.charla(p_persona uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario();
begin
  if app.bloqueados(u, p_persona) or not (app.puede_escribir(u, p_persona) or exists (select 1 from app.mensajes where (de = u and para = p_persona) or (de = p_persona and para = u))) then
    raise exception 'Podés escribirle a quienes comparten un grupo o un plan con vos.'; end if;
  update app.mensajes set leido = now() where de = p_persona and para = u and leido is null;
  return jsonb_build_object('persona', app.ficha(p_persona), 'puedo', app.puede_escribir(u, p_persona),
    'mensajes', (select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'mio', q.de = u, 'texto', q.texto, 'creado', q.creado, 'leido', q.leido is not null) order by q.id), '[]')
      from (select * from app.mensajes where (de = u and para = p_persona) or (de = p_persona and para = u) order by id desc limit 100) q));
end $$;

create function public.enviar_mensaje(p_persona uuid, p_texto text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); t text := btrim(coalesce(p_texto, ''));
begin
  if char_length(t) not between 1 and 280 then raise exception 'El mensaje puede tener hasta 280 letras.'; end if;
  perform pg_advisory_xact_lock(hashtext('mensajes:' || u));
  if not app.puede_escribir(u, p_persona) then raise exception 'No podés escribirle a esta persona.'; end if;
  if (select count(*) from app.mensajes where de = u and creado > now() - interval '1 day') >= 200 then raise exception 'Llegaste al máximo de mensajes por hoy.'; end if;
  if (select count(*) from app.mensajes where de = u and para = p_persona and creado > now() - interval '1 day'
      and id > coalesce((select max(id) from app.mensajes where de = p_persona and para = u), 0)) >= 10 then raise exception 'Ya le mandaste 10 mensajes. Esperá a que te conteste.'; end if;
  insert into app.mensajes (de, para, texto) values (u, p_persona, t);
  return public.charla(p_persona);
end $$;

create function public.bloquear(p_persona uuid, p_si boolean) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario();
begin
  if p_si then
    if p_persona = u then raise exception 'Opción no válida.'; end if;
    insert into app.bloqueos (quien, a) values (u, p_persona) on conflict do nothing;
    delete from app.plan_gente g using app.planes p where p.id = g.plan and ((p.creador = u and g.usuario = p_persona) or (p.creador = p_persona and g.usuario = u));
  else delete from app.bloqueos where quien = u and a = p_persona; end if;
end $$;

create function public.puedo_escribir(p_persona uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select app.puede_escribir(app.usuario(), p_persona)
$$;

-- ───────────── Reloj: actividades que llegan solas ─────────────
create table app.externas (
  usuario uuid not null references app.perfiles on delete cascade, externo text not null,
  actividad uuid references app.actividades on delete set null,   -- vacío: ya estaba cargada a mano, o la persona la borró
  creada timestamptz not null default now(), primary key (usuario, externo)
);
create index externas_actividad on app.externas (actividad);
create table app.tipos_reloj (tipo text primary key, deporte text not null references app.deportes);
insert into app.tipos_reloj select t, d from (values
  ('caminar', '{walking,casual_walking,speed_walking,indoor_walking}'), ('correr', '{running,street_running,track_running,trail_running,treadmill_running,indoor_running,virtual_run,ultra_run,obstacle_run}'),
  ('senderismo', '{hiking,mountaineering,rucking}'), ('bici', '{cycling,road_biking,mountain_biking,gravel_cycling,cyclocross,downhill_biking,track_cycling,recumbent_cycling,bmx,e_bike_fitness}'),
  ('bici_fija', '{indoor_cycling,virtual_ride}'), ('natacion', '{swimming,lap_swimming,open_water_swimming}'), ('pesas', '{strength_training}'), ('funcional', '{indoor_cardio,fitness_equipment}'),
  ('hiit', '{hiit}'), ('yoga', '{yoga}'), ('pilates', '{pilates}'), ('eliptico', '{elliptical}'), ('escaleras', '{stair_climbing,floor_climbing}'), ('remo', '{indoor_rowing}'),
  ('kayak', '{rowing,rowing_v2,kayaking,kayaking_v2,paddling,paddling_v2}'), ('sup', '{stand_up_paddleboarding,stand_up_paddleboarding_v2}'), ('surf', '{surfing,surfing_v2}'),
  ('tenis', '{tennis,tennis_v2,platform_tennis}'), ('padel', '{padel,paddelball}'), ('squash', '{squash}'), ('tenis_mesa', '{table_tennis}'), ('badminton', '{badminton}'),
  ('futbol', '{soccer}'), ('basquet', '{basketball}'), ('voley', '{volleyball}'), ('rugby', '{rugby}'), ('hockey', '{field_hockey}'), ('softbol', '{softball,baseball,cricket}'), ('frisbee', '{ultimate_disc}'),
  ('boxeo', '{boxing}'), ('marciales', '{mixed_martial_arts}'), ('escalada', '{rock_climbing,bouldering,indoor_climbing}'), ('esqui', '{resort_skiing,resort_snowboarding,resort_skiing_snowboarding_ws,backcountry_skiing,backcountry_snowboarding,cross_country_skiing_ws,skate_skiing_ws}'),
  ('patin', '{inline_skating,skating_ws}'), ('caballo', '{horseback_riding}'), ('golf', '{golf}'), ('soga', '{jump_rope}'), ('bailar', '{dance}')) x(d, l), unnest(l::text[]) t;

-- El esfuerzo sale de la velocidad cuando el Compendio la usa para ese deporte; en el resto, medio.
create function app.esfuerzo_reloj(d text, ms numeric) returns text language sql immutable set search_path = '' as $$
  select case when ms is null or ms <= 0 then 'medio'
    when d = 'correr' then case when ms * 3.6 >= 9.7 then 'fuerte' when ms * 3.6 >= 8 then 'medio' else 'suave' end
    when d = 'caminar' then case when ms * 3.6 >= 5.6 then 'fuerte' when ms * 3.6 >= 4.5 then 'medio' else 'suave' end
    when d = 'bici' then case when ms * 3.6 >= 22.5 then 'fuerte' when ms * 3.6 >= 16 then 'medio' else 'suave' end
    else 'medio' end
$$;

create function app.importar(u uuid, lista jsonb) returns jsonb language plpgsql set search_path = '' as $$
declare x jsonb; d text; f date; mins int; n uuid; e text; van int := 0; no int := 0; ext text;
begin
  if jsonb_typeof(lista) <> 'array' or jsonb_array_length(lista) > 60 then raise exception 'La lista del reloj no es válida.'; end if;
  perform pg_advisory_xact_lock(hashtext('xp:' || u));
  for x in select * from jsonb_array_elements(lista) loop
    ext := left(x->>'id', 60); continue when ext is null or exists (select 1 from app.externas where usuario = u and externo = ext);
    select deporte into d from app.tipos_reloj where tipo = x->>'tipo';
    f := (x->>'fecha')::date; mins := round((x->>'segundos')::numeric / 60);
    if d is null or mins < 5 then no := no + 1; continue; end if;
    -- si ya la cargó a mano (mismo deporte, mismo día, tiempo parecido) no se duplica
    if exists (select 1 from app.actividades a where a.usuario = u and a.fecha = f and a.deporte = d and abs(a.minutos - mins) <= greatest(5, mins * 0.2)
        and not exists (select 1 from app.externas z where z.actividad = a.id)) then
      insert into app.externas (usuario, externo) values (u, ext); no := no + 1; continue; end if;
    begin
      e := app.esfuerzo_reloj(d, (x->>'velocidad')::numeric);
      n := app.insertar_actividad(u, d, e, least(mins, 600), f, md5('reloj:' || ext)::uuid, null);
      insert into app.externas (usuario, externo, actividad) values (u, ext, n);
      perform app.recalcular(u, f); van := van + 1;
    exception when raise_exception then no := no + 1; -- fuera de fecha o más de 24 h en el día: no se carga
    end;
  end loop;
  return jsonb_build_object('cargadas', van, 'salteadas', no);
end $$;

-- Lo llama el script de Google con la clave personal de Garmin de quien administra, y solo para su propia cuenta:
-- Garmin no permite usar una clave personal para otras personas.
create function public.reloj(p_clave text, p_actividades jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid;
begin
  perform app.con_clave(p_clave);
  select id into u from app.perfiles where es_admin and estado = 'activo' order by creado limit 1;
  if u is null then raise exception 'Todavía no hay una cuenta de administración.'; end if;
  return app.importar(u, p_actividades);
end $$;

-- ───────────── Lo que pasa alrededor (para Inicio, Grupos y el menú) ─────────────
create function public.comunidad() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); h date := app.hoy(u); s date := app.inicio_periodo('semana', h);
begin
  perform app.premiar_desafio(u, s - 7); perform app.premiar_desafio(u, s);
  return jsonb_build_object(
    'sin_leer', (select count(*) from app.mensajes m where m.para = u and m.leido is null and not app.bloqueados(u, m.de)),
    'desafios', (select coalesce(jsonb_agg(app.desafio(g.id, s) || jsonb_build_object('grupo', g.id, 'nombre', g.nombre, 'miembros', c.n) order by g.creado), '[]')
      from app.grupos g join app.grupo_miembros gm on gm.grupo = g.id and gm.usuario = u cross join lateral (select count(*) n from app.grupo_miembros where grupo = g.id) c where c.n >= 2),
    'desafio_ganado', exists (select 1 from app.xp where usuario = u and clave = 'desafio:' || s having sum(puntos) > 0),
    'planes', (select coalesce(jsonb_agg(app.plan_json(u, t.p) order by (t.p).fecha, (t.p).hora), '[]')
      from (select p from app.planes p where p.fecha between h and h + 14 and app.ve_plan(u, p) order by p.fecha, p.hora limit 6) t),
    'reloj', (select coalesce(jsonb_agg(app.actividad_json(a) || jsonb_build_object('llego', z.creada) order by z.creada desc), '[]')
      from (select * from app.externas where usuario = u and actividad is not null and creada > now() - interval '2 days' order by creada desc limit 5) z join app.actividades a on a.id = z.actividad),
    'reloj_ultima', (select max(creada) from app.externas where usuario = u));
end $$;

-- La semana que terminó, para el resumen de los lunes.
create function public.resumen_semana() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := app.usuario(); s date := app.inicio_periodo('semana', app.hoy(u)) - 7;
begin
  return (select jsonb_build_object('inicio', s, 'minutos', coalesce(sum(minutos), 0), 'actividades', count(*), 'dias', count(distinct fecha),
      'xp', (select coalesce(sum(puntos), 0) from app.xp where usuario = u and fecha between s and s + 6),
      'xp_anterior', (select coalesce(sum(puntos), 0) from app.xp where usuario = u and fecha between s - 7 and s - 1),
      'record', (select coalesce(max(t.p), 0) from (select sum(puntos) p from app.xp where usuario = u and fecha < s group by app.inicio_periodo('semana', fecha)) t),
      'aplausos', (select count(*) from app.aplausos z join app.actividades b on b.id = z.actividad where b.usuario = u and b.fecha between s and s + 6),
      'deportes', (select coalesce(jsonb_agg(to_jsonb(q)), '[]') from (select d.id, d.nombre, d.pose, sum(b.minutos)::int minutos from app.actividades b join app.deportes d on d.id = b.deporte
        where b.usuario = u and b.fecha between s and s + 6 group by 1, 2, 3 order by 4 desc limit 4) q),
      'por_dia', (select jsonb_agg(coalesce((select sum(minutos)::int from app.actividades where usuario = u and fecha = g::date), 0) order by g) from generate_series(s::timestamp, (s + 6)::timestamp, interval '1 day') g))
    from app.actividades where usuario = u and fecha between s and s + 6);
end $$;

create or replace function public.exportar_datos() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := app.usuario();
begin
  return jsonb_build_object('perfil', public.yo(),
    'actividades', (select coalesce(jsonb_agg(app.actividad_json(a) order by a.fecha), '[]') from app.actividades a where a.usuario = u),
    'xp', (select coalesce(jsonb_agg(jsonb_build_object('fecha', fecha, 'puntos', puntos, 'motivo', motivo) order by id), '[]') from app.xp where usuario = u),
    'metas', (select coalesce(jsonb_agg(to_jsonb(m) - 'usuario' order by inicio), '[]') from app.metas m where m.usuario = u),
    'planes', (select coalesce(jsonb_agg(to_jsonb(p) - 'creador' order by fecha), '[]') from app.planes p where p.creador = u),
    'mensajes', (select coalesce(jsonb_agg(jsonb_build_object('de', (select alias from app.perfiles where id = m.de), 'para', (select alias from app.perfiles where id = m.para), 'texto', texto, 'fecha', creado) order by id), '[]')
      from app.mensajes m where u in (m.de, m.para)));
end $$;

-- ───────────── Permisos: igual que en 0001 y 0004, para todo lo nuevo ─────────────
do $$ declare t text; f record; begin
  for t in select unnest(array['ropas','ligas','planes','plan_gente','bloqueos','mensajes','externas','tipos_reloj']) loop
    execute format('alter table app.%I enable row level security', t);
    execute format('revoke all on app.%I from public, anon, authenticated', t);
  end loop;
  for f in select p.oid::regprocedure s from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'app' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.s);
  end loop;
  for f in select p.oid::regprocedure s, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('actualizar_perfil','exportar_datos','ranking','mi_liga','planes','ver_plan','crear_plan','sumarse_plan','borrar_plan','mensajes','charla','enviar_mensaje',
      'bloquear','puedo_escribir','reloj','comunidad','resumen_semana') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.s);
    if f.proname = 'reloj' then execute format('grant execute on function %s to anon', f.s); else execute format('grant execute on function %s to authenticated', f.s); end if;
  end loop;
end $$;

commit;

select 'Listo: MOVE quedó actualizada.' as resultado;
