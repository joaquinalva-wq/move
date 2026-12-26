-- MOVE · Actualización 0011. Se corre UNA sola vez, en la base que ya está andando. No toca lo que la gente cargó.
-- Archivo generado con "npm run sql" a partir de supabase/migrations: no editarlo a mano.
-- Va todo junto en una transacción: si algo falla, no queda nada a medio actualizar.
begin;

-- MOVE · 0011 · Lo que se desbloquea para el atleta, etapas, horario libre del aviso y la gente de MOVE a la vista.
-- Nada de esto cambia cuántas calorías suma cada uno. Lo que ya se anunció no se pierde nunca.

do $$ begin
  if to_regclass('app.premios') is not null then raise exception 'Esta actualización ya está hecha: no hace falta pegarla de nuevo.'; end if;
  if to_regclass('app.bandos') is null then raise exception 'Antes de esta falta pegar la actualización 0010.'; end if;
end $$;

create function app.parche(fn text, viejo text, nuevo text) returns void language plpgsql set search_path = '' as $$
declare d text;
begin
  select pg_get_functiondef(p.oid) into d from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname || '.' || p.proname = fn;
  if d is null or position(viejo in d) = 0 then raise exception 'No se pudo actualizar %: avisá antes de seguir.', fn; end if;
  execute replace(d, viejo, nuevo);
end $$;
select app.parche('public.yo', '''base'', 10,', '''base'', 11,');

-- ───────────── Qué se puede desbloquear ─────────────
-- regla: inicio (ya viene) · nivel · metas cumplidas · dias distintos en movimiento · juntos (días con otra persona) · deportes distintos · hacer (una vez un deporte con ese gesto)
create table app.premios (
  id text primary key,
  tipo text not null check (tipo in ('ropa','pelo','tinte','accesorio','fondo','pose')),
  valor text not null,
  nombre text not null,
  regla text not null check (regla in ('inicio','nivel','metas','dias','juntos','deportes','hacer')),
  cuanto int not null default 1 check (cuanto > 0),
  orden int not null,
  unique (tipo, valor)
);
insert into app.premios (id, tipo, valor, nombre, regla, cuanto, orden) select tipo || ':' || valor, tipo, valor, nombre, regla, cuanto, row_number() over () from (values
  ('ropa','naranja','Naranja MOVE','inicio',1), ('ropa','blanca','Blanca','inicio',1), ('ropa','roja','Roja','metas',1), ('ropa','negra','Negra','nivel',2), ('ropa','rosa','Rosa','juntos',2),
  ('ropa','azul','Azul','nivel',3), ('ropa','lima','Lima','deportes',5), ('ropa','violeta','Violeta','dias',12), ('ropa','verde','Verde','nivel',4), ('ropa','cebra','Negra y blanca','metas',10),
  ('ropa','argentina','Celeste y blanca','nivel',5), ('ropa','tigre','Naranja y negra','nivel',6), ('ropa','oro','Dorada','nivel',7),
  ('pelo','0','Al ras','inicio',1), ('pelo','1','Corto','inicio',1), ('pelo','2','Rulos','inicio',1), ('pelo','3','Rodete','inicio',1), ('pelo','4','Cola','inicio',1), ('pelo','5','Melena','inicio',1),
  ('pelo','6','Trenza','dias',5), ('pelo','7','Cresta','metas',3),
  ('tinte','negro','Negro','inicio',1), ('tinte','oscuro','Castaño oscuro','inicio',1), ('tinte','castano','Castaño','inicio',1), ('tinte','rubio','Rubio','inicio',1), ('tinte','colorado','Colorado','inicio',1), ('tinte','cano','Canoso','inicio',1),
  ('tinte','azul','Azul','dias',8), ('tinte','rosa','Rosa','juntos',4), ('tinte','verde','Verde','deportes',7), ('tinte','violeta','Violeta','metas',6), ('tinte','platino','Platino','nivel',5),
  ('accesorio','nada','Sin accesorio','inicio',1), ('accesorio','lentes','Lentes deportivos','dias',3), ('accesorio','gorra','Gorra','metas',2), ('accesorio','auriculares','Auriculares','dias',15), ('accesorio','medalla','Medalla','metas',8),
  ('fondo','liso','Liso','inicio',1), ('fondo','pista','Pista','nivel',2), ('fondo','cancha','Cancha','juntos',1), ('fondo','cerro','Cerro','deportes',3), ('fondo','ciudad','Ciudad','dias',7), ('fondo','playa','Playa','dias',20), ('fondo','estadio','Estadio','nivel',6),
  ('pose','correr','Correr','inicio',1), ('pose','caminar','Caminar','inicio',1), ('pose','patada','Fútbol','inicio',1), ('pose','raqueta','Raqueta','inicio',1), ('pose','bici','Bici','inicio',1), ('pose','nadar','Nadar','inicio',1),
  ('pose','fuerza','Fuerza','inicio',1), ('pose','yoga','Yoga','inicio',1), ('pose','baile','Bailar','inicio',1), ('pose','estirar','Estirar','inicio',1),
  ('pose','basquet','Básquet','hacer',1), ('pose','remate','Vóley','hacer',1), ('pose','hockey','Hockey','hacer',1), ('pose','rugby','Rugby','hacer',1), ('pose','pilates','Pilates','hacer',1), ('pose','flexion','Flexiones','hacer',1),
  ('pose','soga','Soga','hacer',1), ('pose','boxeo','Boxeo','hacer',1), ('pose','marcial','Artes marciales','hacer',1), ('pose','sendero','Senderismo','hacer',1), ('pose','escalar','Escalada','hacer',1), ('pose','trepar','Subir','hacer',1),
  ('pose','patinar','Patinar','hacer',1), ('pose','skate','Skate','hacer',1), ('pose','remo','Remo','hacer',1), ('pose','kayak','Kayak','hacer',1), ('pose','sup','Stand up paddle','hacer',1), ('pose','surf','Surf','hacer',1),
  ('pose','esqui','Esquí','hacer',1), ('pose','golf','Golf','hacer',1), ('pose','bate','Sóftbol','hacer',1), ('pose','vertical','Gimnasia','hacer',1), ('pose','taichi','Tai chi','hacer',1), ('pose','salto','Saltar','hacer',1), ('pose','barrer','En casa','hacer',1)
) as t (tipo, valor, nombre, regla, cuanto);

create table app.ganados (
  usuario uuid not null references app.perfiles on delete cascade, premio text not null references app.premios,
  creado timestamptz not null default now(), visto timestamptz, primary key (usuario, premio)
);

-- La ropa deja de depender solo del nivel: la lista que manda es app.premios.
alter table app.ropas alter column nivel drop not null;
insert into app.ropas select valor, null, nombre from app.premios where tipo = 'ropa' on conflict do nothing;

alter table app.perfiles drop constraint perfiles_pelo_check, add constraint perfiles_pelo_check check (pelo between 0 and 7),
  add column piel smallint check (piel between 1 and 6),       -- sin elegir: la web invita a elegirla
  add column tinte text not null default 'negro',
  add column accesorio text not null default 'nada',
  add column fondo text not null default 'liso',
  add column etapa smallint not null default 0,                -- 0: todavía sin actividades · 1 a 7: su nivel
  add column visible boolean not null default true;            -- aparece en la lista de gente de MOVE, con alias y atleta

create or replace function app.ficha(u uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', id, 'alias', alias, 'color', color, 'pose', pose, 'cuerpo', cuerpo, 'pelo', pelo, 'ropa', ropa,
    'piel', piel, 'tinte', tinte, 'accesorio', accesorio, 'fondo', fondo, 'etapa', etapa) from app.perfiles where id = u
$$;

-- Lo que lleva hecho una persona, con la misma vara para todas las reglas.
create function app.cuenta(u uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('nivel', (app.nivel(app.xp_total(u))->>'orden')::int, 'metas', (select count(*) from app.metas where usuario = u and cumplida is not null),
    'dias', count(distinct a.fecha), 'deportes', count(distinct a.deporte), 'juntos', count(distinct a.fecha) filter (where a.partido is not null and app.fue_juntos(a)), 'hacer', coalesce(jsonb_agg(distinct d.pose), '[]'))
  from app.actividades a join app.deportes d on d.id = a.deporte where a.usuario = u
$$;
create function app.premiar(u uuid) returns void language plpgsql set search_path = '' as $$
declare k jsonb := app.cuenta(u);
  van text[] := array(select p.id from app.premios p where p.regla <> 'inicio'
    and case when p.regla = 'hacer' then k->'hacer' ? p.valor else (k->>p.regla)::int >= p.cuanto end);
  e int := case when (k->>'dias')::int > 0 then (k->>'nivel')::int else 0 end;
begin
  insert into app.ganados (usuario, premio) select u, unnest(van) on conflict do nothing;
  -- Si se deshace una carga recién hecha, lo que todavía no se anunció tampoco se ganó. Lo ya anunciado no se quita nunca.
  delete from app.ganados where usuario = u and visto is null and premio <> all (van);
  update app.perfiles set etapa = e where id = u and etapa <> e;
end $$;
select app.parche('app.recalcular', '  perform app.dar_insignias(u, f);', '  perform app.dar_insignias(u, f);
  perform app.premiar(u);');

create function public.premios() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := app.usuario();
begin
  return jsonb_build_object('cuenta', app.cuenta(u) - 'hacer', 'xp', app.xp_total(u), 'niveles', (select jsonb_agg(desde order by orden) from app.niveles),
    'lista', (select jsonb_agg(jsonb_build_object('id', p.id, 'tipo', p.tipo, 'valor', p.valor, 'nombre', p.nombre, 'regla', p.regla, 'cuanto', p.cuanto,
        'tengo', p.regla = 'inicio' or g.premio is not null, 'nuevo', g.premio is not null and g.visto is null) order by p.orden)
      from app.premios p left join app.ganados g on g.premio = p.id and g.usuario = u));
end $$;
create function public.premios_vistos() returns void language sql security definer set search_path = '' as $$
  update app.ganados set visto = now() where usuario = auth.uid() and visto is null
$$;
select app.parche('public.yo', '''base'', 11,', '''base'', 11, ''nuevos'', (select coalesce(jsonb_agg(jsonb_build_object(''id'', r.id, ''tipo'', r.tipo, ''valor'', r.valor, ''nombre'', r.nombre) order by r.orden), ''[]'') from app.ganados g join app.premios r on r.id = g.premio where g.usuario = p.id and g.visto is null),');

create or replace function public.actualizar_perfil(p_cambios jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); c jsonb := p_cambios; a text := btrim(c->>'alias'); k text; r app.premios; antes jsonb;
begin
  if a is not null then
    if a !~ '^[[:alnum:]_.áéíóúüñÁÉÍÓÚÜÑ-]{3,20}$' then raise exception 'El alias lleva entre 3 y 20 letras o números, sin espacios.'; end if;
    if exists (select 1 from app.perfiles where lower(alias) = lower(a) and id <> u) then raise exception 'Ese alias ya está tomado. Probá con otro.'; end if;
  end if;
  if (c->>'peso_kg')::numeric not between 20 and 350 then raise exception 'Revisá el peso: tiene que estar entre 20 y 350 kg.'; end if;
  if c ? 'comparte' and c->>'comparte' not in ('todos','grupos','nadie') then raise exception 'Opción no válida.'; end if;
  if c ? 'cuerpo' and coalesce(c->>'cuerpo', '') not in ('a','b','c') then raise exception 'Opción no válida.'; end if;
  if c ? 'piel' and coalesce(c->>'piel', '') not in ('1','2','3','4','5','6') then raise exception 'Opción no válida.'; end if;
  if c ? 'avisa' and (jsonb_typeof(c->'avisa') <> 'array' or not c->'avisa' <@ '["dia","mensaje","plan","hora","premio","nuevo"]') then raise exception 'Opción no válida.'; end if;
  -- Ropa, peinado, color de pelo, accesorio, escenario y gesto: tienen que existir y estar desbloqueados. Lo que ya lleva puesto siempre vale.
  select to_jsonb(p) into antes from app.perfiles p where id = u;
  foreach k in array array['ropa','pelo','tinte','accesorio','fondo','pose'] loop
    continue when not c ? k or c->>k = antes->>k;
    select * into r from app.premios where tipo = k and valor = c->>k;
    if r.id is null then raise exception 'Opción no válida.'; end if;
    if r.regla <> 'inicio' and not exists (select 1 from app.ganados where usuario = u and premio = r.id) then raise exception '"%" todavía no está desbloqueado.', r.nombre; end if;
  end loop;
  update app.perfiles set
    alias = coalesce(a, alias), color = coalesce(left(c->>'color', 20), color), pose = coalesce(c->>'pose', pose),
    cuerpo = coalesce(c->>'cuerpo', cuerpo), pelo = coalesce((c->>'pelo')::smallint, pelo), ropa = coalesce(c->>'ropa', ropa),
    piel = coalesce((c->>'piel')::smallint, piel), tinte = coalesce(c->>'tinte', tinte), accesorio = coalesce(c->>'accesorio', accesorio), fondo = coalesce(c->>'fondo', fondo),
    avisa = case when c ? 'avisa' then array(select distinct jsonb_array_elements_text(c->'avisa')) else avisa end,
    peso_kg = case when c ? 'peso_kg' then (c->>'peso_kg')::numeric else peso_kg end,
    en_ranking = coalesce((c->>'en_ranking')::boolean, en_ranking), visible = coalesce((c->>'visible')::boolean, visible), comparte = coalesce(c->>'comparte', comparte),
    recordatorio = coalesce((c->>'recordatorio')::boolean, recordatorio), acepta_mensajes = coalesce((c->>'acepta_mensajes')::boolean, acepta_mensajes)
  where id = u;
  return public.yo();
end $$;

-- ───────────── El aviso del día, a la hora que cada uno quiera ─────────────
alter table app.avisos drop constraint avisos_hora_check, add constraint avisos_hora_check check (hora between 6 and 22);
alter table app.perfiles add column avisa_hora smallint not null default 9 check (avisa_hora between 6 and 22);
update app.perfiles p set avisa_hora = x.hora from (select usuario, max(hora) hora from app.avisos group by usuario) x where x.usuario = p.id;
select app.parche('public.avisar_alta', 'p_hora not in (9, 13, 19)', 'p_hora not between 6 and 22');
select app.parche('public.avisar_alta', 'Elegí uno de los tres horarios.', 'Elegí un horario entre las 6 y las 22.');
select app.parche('public.avisar_alta', '  update app.avisos set hora = p_hora where usuario = u;', '  update app.avisos set hora = p_hora where usuario = u; update app.perfiles set avisa_hora = p_hora where id = u;');
create function public.avisar_hora(p_hora int) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario();
begin
  if p_hora is null or p_hora not between 6 and 22 then raise exception 'Elegí un horario entre las 6 y las 22.'; end if;
  update app.perfiles set avisa_hora = p_hora where id = u;
  update app.avisos set hora = p_hora where usuario = u;
end $$;
select app.parche('public.yo', '''hora'', (select max(hora) from app.avisos where usuario = p.id)', '''hora'', (select max(hora) from app.avisos where usuario = p.id), ''quiero'', p.avisa_hora');

-- ───────────── Dos avisos más: desbloqueaste algo y alguien propone un plan ─────────────
alter table app.avisados drop constraint avisados_tipo_check, add constraint avisados_tipo_check check (tipo in ('mensaje','plan','hora','premio','nuevo'));
alter table app.perfiles drop constraint perfiles_avisa_check, add constraint perfiles_avisa_check check (avisa <@ '{dia,mensaje,plan,hora,premio,nuevo}'), alter column avisa set default '{dia,mensaje,plan,hora,premio,nuevo}';
update app.perfiles set avisa = avisa || '{premio,nuevo}';
select app.parche('app.por_avisar', 'group by g.id, pl.id, pl.nombre, pl.fecha, pl.hora, pl.empieza)', 'group by g.id, pl.id, pl.nombre, pl.fecha, pl.hora, pl.empieza),
  premio as (
    select g.id, ''premio'', array_agg(''r:'' || x.premio), now() + interval ''12 hours'', 4, max(x.creado),
        jsonb_build_object(''que'', (array_agg(r.nombre order by r.orden))[1], ''clase'', (array_agg(r.tipo order by r.orden))[1], ''mas'', count(*) - 1, ''ir'', ''atleta'')
      from g join app.ganados x on x.usuario = g.id and x.visto is null and x.creado between now() - interval ''1 day'' and now() - interval ''10 minutes'' join app.premios r on r.id = x.premio
      where ''premio'' = any(g.avisa) and g.libre and not exists (select 1 from app.avisados a where a.usuario = g.id and a.clave = ''r:'' || x.premio) group by g.id),
  -- Un plan nuevo de alguien de un grupo suyo, o abierto a todos y de un deporte que ya hizo. Uno por día.
  nuevo as (
    select g.id, ''nuevo'', array[''n:'' || pl.id], pl.empieza, 5, pl.creado,
        jsonb_build_object(''quien'', z.alias, ''deporte'', pl.nombre, ''fecha'', pl.fecha, ''hora'', to_char(pl.hora, ''FMHH24:MI''), ''zona'', pl.zona, ''ir'', ''plan/'' || pl.id)
      from g join pl on pl.creador <> g.id and pl.creado between now() - interval ''12 hours'' and now() - interval ''10 minutes'' and pl.empieza > now() + interval ''1 hour''
      join app.planes q on q.id = pl.id and app.ve_plan(g.id, q) join app.perfiles z on z.id = pl.creador
      where ''nuevo'' = any(g.avisa) and g.libre and (pl.cupo is null or pl.van < pl.cupo) and not exists (select 1 from app.plan_gente v where v.plan = pl.id and v.usuario = g.id)
        and (app.comparten_grupo(g.id, pl.creador) or exists (select 1 from app.actividades a where a.usuario = g.id and a.deporte = pl.deporte))
        and not exists (select 1 from app.avisados a where a.usuario = g.id and a.tipo = ''nuevo'' and a.creado > now() - interval ''20 hours''))');
select app.parche('app.por_avisar', 'union all select * from plan) t', 'union all select * from plan union all select * from premio union all select * from nuevo) t');

-- ───────────── La gente de MOVE: alias y atleta de todos, para poder encontrarse ─────────────
-- Sin números. El nivel, solo de quien aparece en el ranking; qué deportes hace, solo si comparte sus estadísticas.
create function public.gente(p_busca text, p_desde int) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := app.usuario(); b text := replace(replace(btrim(coalesce(p_busca, '')), '%', ''), '_', '\_'); h date := app.hoy(u);
begin
  return (with q as (select p.*, app.comparten_grupo(u, p.id) grupo from app.perfiles p where p.estado = 'activo' and (p.visible or p.en_ranking or p.id = u) and (b = '' or p.alias ilike '%' || b || '%') and not app.bloqueados(u, p.id)),
      s as (select * from q order by id = u desc, grupo desc, etapa desc, lower(alias) limit 40 offset greatest(coalesce(p_desde, 0), 0))
    select jsonb_build_object('total', (select count(*) from q), 'personas', coalesce(jsonb_agg(app.ficha(s.id) || jsonb_build_object('soy_yo', s.id = u, 'grupo', s.grupo and s.id <> u,
        'nivel', case when s.en_ranking or s.id = u then app.nivel(app.xp_total(s.id))->>'nombre' end,
        'hace', case when app.puede_ver(u, s.id) then (select coalesce(jsonb_agg(x.nombre), '[]') from (select d.nombre from app.actividades a join app.deportes d on d.id = a.deporte where a.usuario = s.id and a.fecha > h - 90 group by d.nombre order by count(*) desc, d.nombre limit 2) x) else '[]' end,
        'plan', (select jsonb_build_object('id', p.id, 'nombre', d.nombre, 'fecha', p.fecha, 'hora', to_char(p.hora, 'HH24:MI')) from app.planes p join app.deportes d on d.id = p.deporte
          where p.creador = s.id and p.fecha >= h and app.ve_plan(u, p) order by p.fecha, p.hora limit 1)) order by s.id = u desc, s.grupo desc, s.etapa desc, lower(s.alias)), '[]')) from s);
end $$;
select app.parche('public.estadisticas', '    raise exception ''No encontramos ese perfil.'';', '    if exists (select 1 from app.perfiles where id = u and estado = ''activo'' and visible) and not app.bloqueados(yo, u) then return jsonb_build_object(''privado'', true, ''persona'', app.ficha(u)); end if;
    raise exception ''No encontramos ese perfil.'';');

-- ───────────── Quienes ya están: conservan lo que usan y al entrar se enteran de lo que ya se ganaron ─────────────
insert into app.ganados (usuario, premio, visto) select p.id, r.id, now() from app.perfiles p join app.premios r on r.regla <> 'inicio' and ((r.tipo = 'pose' and r.valor = p.pose) or (r.tipo = 'ropa' and r.valor = p.ropa));
do $$ declare x uuid; begin for x in select id from app.perfiles loop perform app.premiar(x); end loop; end $$;

-- ───────────── Respaldo y permisos ─────────────
select app.parche('app.del_respaldo', 'insignias_ganadas,', 'insignias_ganadas,ganados,');

drop function app.parche(text, text, text);
alter table app.premios enable row level security;
alter table app.ganados enable row level security;
revoke all on app.premios, app.ganados from public, anon, authenticated;
do $$ declare f record; begin
  for f in select p.oid::regprocedure s from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'app' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.s);
  end loop;
  for f in select p.oid::regprocedure s from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('premios','premios_vistos','avisar_hora','gente','actualizar_perfil') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.s);
    execute format('grant execute on function %s to authenticated', f.s);
  end loop;
end $$;

commit;

select 'Listo: MOVE quedó actualizada.' as resultado;
