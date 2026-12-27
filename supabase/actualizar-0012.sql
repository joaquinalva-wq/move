-- MOVE · Actualización 0012. Se corre UNA sola vez, en la base que ya está andando. No toca lo que la gente cargó.
-- Archivo generado con "npm run sql" a partir de supabase/migrations: no editarlo a mano.
-- Va todo junto en una transacción: si algo falla, no queda nada a medio actualizar.
begin;

-- MOVE · 0012 · Pasos por día, recomendar MOVE a un amigo y el muro de alimentación.
-- Nada de esto cambia cuántas calorías suma cada uno: los pasos se miran, y recomendar da insignias, estrellas y ropa.

do $$ begin
  if to_regclass('app.pasos') is not null then raise exception 'Esta actualización ya está hecha: no hace falta pegarla de nuevo.'; end if;
  if to_regclass('app.premios') is null then raise exception 'Antes de esta falta pegar la actualización 0011.'; end if;
end $$;

create function app.parche(fn text, viejo text, nuevo text) returns void language plpgsql set search_path = '' as $$
declare d text;
begin
  select pg_get_functiondef(p.oid) into d from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname || '.' || p.proname = fn;
  if d is null or position(viejo in d) = 0 then raise exception 'No se pudo actualizar %: avisá antes de seguir.', fn; end if;
  execute replace(d, viejo, nuevo);
end $$;

-- ───────────── Los colores de MOVE pasan a violeta y negro ─────────────
-- Los identificadores no cambian: cada uno sigue con la ropa que eligió o ganó.
update app.premios set nombre = 'Violeta MOVE' where id = 'ropa:naranja';
update app.premios set nombre = 'Naranja' where id = 'ropa:violeta';
update app.ropas set nombre = 'Violeta MOVE' where id = 'naranja';
update app.ropas set nombre = 'Naranja' where id = 'violeta';

-- ───────────── Pasos ─────────────
create table app.pasos (
  usuario uuid not null references app.perfiles on delete cascade, fecha date not null,
  pasos int not null check (pasos between 1 and 100000), cargado timestamptz not null default now(), primary key (usuario, fecha)
);
-- El día que nadie cargó el número del celular o del reloj, se muestra un piso hecho con sus caminatas y corridas: 100 pasos por minuto
-- es una caminata moderada y 130 el comienzo de lo vigoroso (Tudor-Locke y otros, 2018). Va siempre marcado como estimado.
create function app.pasos_de(u uuid, d date, h date) returns table (fecha date, pasos int, estimado boolean) language sql stable set search_path = '' as $$
  select g::date, coalesce(p.pasos, e.n, 0), p.pasos is null and e.n is not null
  from generate_series(d::timestamp, h::timestamp, interval '1 day') g
  left join app.pasos p on p.usuario = u and p.fecha = g::date
  left join lateral (select sum(a.minutos * case when a.deporte = 'correr' then 130 else 100 end)::int n from app.actividades a
    where a.usuario = u and a.fecha = g::date and a.deporte in ('caminar','correr','senderismo')) e on true
$$;
create function public.mis_pasos() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := app.usuario(); h date := app.hoy(u);
begin
  return (with q as (select * from app.pasos_de(u, h - 27, h))
    select jsonb_build_object('hoy', h,
      'dias', jsonb_agg(jsonb_build_object('fecha', q.fecha, 'pasos', q.pasos, 'estimado', q.estimado) order by q.fecha),
      'semana', (sum(q.pasos) filter (where q.fecha > h - 7))::int, 'antes', (sum(q.pasos) filter (where q.fecha between h - 13 and h - 7))::int,
      'promedio', round(avg(q.pasos) filter (where q.fecha > h - 7 and q.pasos > 0))::int,
      'mejor', (select jsonb_build_object('fecha', p.fecha, 'pasos', p.pasos) from app.pasos p where p.usuario = u order by p.pasos desc, p.fecha limit 1),
      'total', (select coalesce(sum(p.pasos), 0) from app.pasos p where p.usuario = u)) from q);
end $$;
create function public.cargar_pasos(p_fecha date, p_pasos int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); h date := app.hoy(u);
begin
  if p_fecha is null or p_fecha > h or p_fecha < h - 27 then raise exception 'Elegí un día de las últimas cuatro semanas.'; end if;
  if p_pasos is null or p_pasos not between 0 and 100000 then raise exception 'Revisá el número: van de 0 a 100.000 pasos por día.'; end if;
  if p_pasos = 0 then delete from app.pasos where usuario = u and fecha = p_fecha;
  else insert into app.pasos (usuario, fecha, pasos) values (u, p_fecha, p_pasos) on conflict (usuario, fecha) do update set pasos = excluded.pasos, cargado = now(); end if;
  return public.mis_pasos();
end $$;

-- ───────────── Recomendar MOVE ─────────────
-- Dos partes: tocar "Recomendar" (WhatsApp no avisa si después se mandó) y que alguien se haga un usuario desde ese enlace.
alter table app.perfiles add column amigo text not null default app.codigo(7), add column compartio timestamptz;
create unique index perfiles_amigo on app.perfiles (amigo);
create table app.recomendados (
  usuario uuid primary key references app.perfiles on delete cascade, por uuid not null references app.perfiles on delete cascade,
  creado timestamptz not null default now(), check (usuario <> por)
);
create index recomendados_por on app.recomendados (por);

insert into app.insignias values ('compartio', 'Boca en boca', 'Le recomendaste MOVE a alguien.', 17, 17), ('trajo1', 'Uno más', 'Alguien se hizo un usuario con tu enlace.', 18, 18), ('trajo5', 'Buena compañía', 'Cinco personas se hicieron un usuario con tu enlace.', 19, 19);

alter table app.premios drop constraint premios_regla_check, add constraint premios_regla_check check (regla in ('inicio','nivel','metas','dias','juntos','deportes','hacer','comparte','trajo'));
insert into app.premios (id, tipo, valor, nombre, regla, cuanto, orden) values
  ('ropa:cielo', 'ropa', 'cielo', 'Celeste', 'comparte', 1, 101), ('tinte:celeste', 'tinte', 'celeste', 'Celeste', 'trajo', 1, 102), ('ropa:noche', 'ropa', 'noche', 'Violeta y negra', 'trajo', 3, 103);
insert into app.ropas select valor, null, nombre from app.premios where tipo = 'ropa' on conflict do nothing;
select app.parche('app.cuenta', 'jsonb_build_object(''nivel''', 'jsonb_build_object(''comparte'', (select (compartio is not null)::int from app.perfiles where id = u), ''trajo'', (select count(*) from app.recomendados where por = u), ''nivel''');

-- Una estrella por recomendarlo y una por cada persona que se suma, hasta cinco en total.
create function app.estrellas_amigos(u uuid) returns int language sql stable set search_path = '' as $$
  select (compartio is not null)::int + least(4, (select count(*) from app.recomendados where por = u))::int from app.perfiles where id = u
$$;
select app.parche('public.mis_metas', '''estrellas'', (select coalesce(sum(estrellas), 0) from app.metas where usuario = u and cumplida is not null)',
  '''estrellas'', (select coalesce(sum(estrellas), 0) from app.metas where usuario = u and cumplida is not null) + app.estrellas_amigos(u)');
create function app.por_recomendar(u uuid) returns void language plpgsql set search_path = '' as $$
declare n int := (select count(*) from app.recomendados where por = u);
begin
  insert into app.insignias_ganadas (usuario, insignia) select u, x.i from (values ('compartio', (select compartio is not null from app.perfiles where id = u)), ('trajo1', n >= 1), ('trajo5', n >= 5)) x (i, va) where x.va on conflict do nothing;
  perform app.premiar(u);
end $$;
create function public.recomendar() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario();
begin
  update app.perfiles set compartio = now() where id = u and compartio is null;
  perform app.por_recomendar(u);
  return public.yo();
end $$;
-- Lo llama la web apenas alguien termina de crear su perfil, si había llegado con un enlace.
create function public.vengo_de(p_codigo text) returns boolean language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); q uuid;
begin
  select id into q from app.perfiles where amigo = upper(btrim(p_codigo)) and estado = 'activo' and id <> u;
  if q is null or not exists (select 1 from app.perfiles where id = u and creado > now() - interval '1 day') then return false; end if;
  insert into app.recomendados (usuario, por) values (u, q) on conflict do nothing;
  if not found then return false; end if;
  update app.perfiles set compartio = now() where id = q and compartio is null;
  perform app.por_recomendar(q);
  return true;
end $$;
select app.parche('public.yo', '''base'', 11,', '''base'', 12, ''trajo'', (select count(*) from app.recomendados where por = p.id), ''pasos'', (select x.pasos from app.pasos x where x.usuario = p.id and x.fecha = app.hoy(p.id)),');
select app.parche('public.mis_insignias', '''racha7'', array[r, 7],', '''racha7'', array[r, 7], ''compartio'', array[(select (compartio is not null)::int from app.perfiles where id = u), 1], ''trajo1'', array[(select least(count(*), 1)::int from app.recomendados where por = u), 1], ''trajo5'', array[(select least(count(*), 5)::int from app.recomendados where por = u), 5],');

-- ───────────── Muro de alimentación ─────────────
create table app.publicaciones (
  id uuid primary key default gen_random_uuid(), autor uuid not null references app.perfiles on delete cascade,
  tipo text not null check (tipo in ('receta','producto','marca','libro','emprendimiento','idea')),
  titulo text not null check (char_length(titulo) between 3 and 80), texto text not null check (char_length(texto) between 1 and 1500),
  enlace text check (enlace ~ '^https://[^[:space:]<>"]{4,250}$'),
  creado timestamptz not null default now(), oculta timestamptz, revisada boolean not null default false
);
create index publicaciones_autor on app.publicaciones (autor, creado);
create table app.publi_gusta (
  publi uuid not null references app.publicaciones on delete cascade, usuario uuid not null references app.perfiles on delete cascade,
  creado timestamptz not null default now(), primary key (publi, usuario)
);
create index publi_gusta_usuario on app.publi_gusta (usuario);
create table app.publi_comentarios (
  id bigint generated always as identity primary key, publi uuid not null references app.publicaciones on delete cascade, autor uuid not null references app.perfiles on delete cascade,
  texto text not null check (char_length(texto) between 1 and 500), creado timestamptz not null default now(), oculto timestamptz, revisado boolean not null default false
);
create index publi_comentarios_publi on app.publi_comentarios (publi, id);
create index publi_comentarios_autor on app.publi_comentarios (autor, creado);
create table app.denuncias (
  id bigint generated always as identity primary key, quien uuid not null references app.perfiles on delete cascade,
  publi uuid not null references app.publicaciones on delete cascade, comentario bigint references app.publi_comentarios on delete cascade,
  creado timestamptz not null default now(), unique nulls not distinct (quien, publi, comentario)
);
create index denuncias_publi on app.denuncias (publi, comentario);

create function app.ve_publi(u uuid, p app.publicaciones) returns boolean language sql stable set search_path = '' as $$
  select p.id is not null and (p.autor = u or (p.oculta is null and not app.bloqueados(u, p.autor) and exists (select 1 from app.perfiles where id = p.autor and estado = 'activo')))
$$;
create function app.ve_comentario(u uuid, c app.publi_comentarios) returns boolean language sql stable set search_path = '' as $$
  select c.autor = u or (c.oculto is null and not app.bloqueados(u, c.autor) and exists (select 1 from app.perfiles where id = c.autor and estado = 'activo'))
$$;
create function app.publi_json(u uuid, p app.publicaciones) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'tipo', p.tipo, 'titulo', p.titulo, 'texto', p.texto, 'enlace', p.enlace, 'creado', p.creado, 'autor', app.ficha(p.autor), 'mia', p.autor = u, 'oculta', p.oculta is not null,
    'gustan', (select count(*) from app.publi_gusta where publi = p.id), 'me_gusta', exists (select 1 from app.publi_gusta where publi = p.id and usuario = u),
    'comentarios', (select count(*) from app.publi_comentarios c where c.publi = p.id and app.ve_comentario(u, c)))
$$;
-- De más a menos "me gusta"; a igual cantidad, primero lo más nuevo. Con p_orden = 'nuevo', por fecha.
create function public.muro(p_tipo text, p_orden text, p_desde int) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := app.usuario();
begin
  return (with q as (select p, (select count(*) from app.publi_gusta g where g.publi = p.id) n from app.publicaciones p where (p_tipo is null or p.tipo = p_tipo) and app.ve_publi(u, p)),
      s as (select row_number() over (order by case when p_orden = 'nuevo' then 0 else q.n end desc, (q.p).creado desc, (q.p).id) k, q.p from q)
    select jsonb_build_object('total', (select count(*) from q), 'publicaciones', coalesce((select jsonb_agg(app.publi_json(u, t.p) order by t.k) from (select * from s order by s.k limit 20 offset greatest(coalesce(p_desde, 0), 0)) t), '[]')));
end $$;
create function public.ver_publicacion(p_id uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := app.usuario(); p app.publicaciones;
begin
  select * into p from app.publicaciones where id = p_id;
  if not app.ve_publi(u, p) then raise exception 'Esa publicación ya no está.'; end if;
  return app.publi_json(u, p) || jsonb_build_object('charla', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'texto', c.texto, 'creado', c.creado, 'autor', app.ficha(c.autor), 'mio', c.autor = u, 'oculto', c.oculto is not null) order by c.id), '[]')
    from (select * from app.publi_comentarios x where x.publi = p.id and app.ve_comentario(u, x) order by x.id desc limit 200) c));
end $$;
create function public.publicar(p_tipo text, p_titulo text, p_texto text, p_enlace text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); ti text := btrim(coalesce(p_titulo, '')); te text := btrim(coalesce(p_texto, '')); en text := nullif(btrim(coalesce(p_enlace, '')), ''); p app.publicaciones;
begin
  if p_tipo is null or p_tipo not in ('receta','producto','marca','libro','emprendimiento','idea') then raise exception 'Elegí qué querés compartir.'; end if;
  if char_length(ti) not between 3 and 80 then raise exception 'El título lleva entre 3 y 80 letras.'; end if;
  if char_length(te) not between 1 and 1500 then raise exception 'Contalo en hasta 1.500 letras.'; end if;
  if en is not null and en !~ '^https://[^[:space:]<>"]{4,250}$' then raise exception 'El enlace tiene que empezar con https:// y no llevar espacios.'; end if;
  perform pg_advisory_xact_lock(hashtext('muro:' || u));
  if (select count(*) from app.publicaciones where autor = u and creado > now() - interval '1 day') >= 10 then raise exception 'Llegaste a 10 publicaciones por hoy. Mañana seguís.'; end if;
  insert into app.publicaciones (autor, tipo, titulo, texto, enlace) values (u, p_tipo, ti, te, en) returning * into p;
  return app.publi_json(u, p);
end $$;
create function public.gustar(p_id uuid, p_si boolean) returns int language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); p app.publicaciones;
begin
  select * into p from app.publicaciones where id = p_id;
  if not app.ve_publi(u, p) then raise exception 'Esa publicación ya no está.'; end if;
  if p_si then insert into app.publi_gusta (publi, usuario) values (p.id, u) on conflict do nothing; else delete from app.publi_gusta where publi = p.id and usuario = u; end if;
  return (select count(*) from app.publi_gusta where publi = p.id);
end $$;
create function public.comentar(p_id uuid, p_texto text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); t text := btrim(coalesce(p_texto, '')); p app.publicaciones;
begin
  if char_length(t) not between 1 and 500 then raise exception 'El comentario puede tener hasta 500 letras.'; end if;
  select * into p from app.publicaciones where id = p_id;
  if not app.ve_publi(u, p) then raise exception 'Esa publicación ya no está.'; end if;
  perform pg_advisory_xact_lock(hashtext('muro:' || u));
  if (select count(*) from app.publi_comentarios where autor = u and creado > now() - interval '1 day') >= 60 then raise exception 'Llegaste a 60 comentarios por hoy. Mañana seguís.'; end if;
  insert into app.publi_comentarios (publi, autor, texto) values (p.id, u, t);
  return public.ver_publicacion(p.id);
end $$;
create function public.borrar_del_muro(p_id uuid, p_comentario bigint) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario();
begin
  if p_comentario is null then delete from app.publicaciones where id = p_id and autor = u;
  -- Un comentario lo borra quien lo escribió o quien hizo la publicación.
  else delete from app.publi_comentarios c where c.id = p_comentario and c.publi = p_id and (c.autor = u or exists (select 1 from app.publicaciones where id = p_id and autor = u)); end if;
  if not found then raise exception 'Solo podés borrar lo que escribiste vos.'; end if;
end $$;
-- Con tres avisos de personas distintas se oculta solo, hasta que lo mire quien administra. Lo que ya se revisó y quedó, no se vuelve a ocultar solo.
create function public.denunciar(p_id uuid, p_comentario bigint) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); p app.publicaciones; c app.publi_comentarios; n int;
begin
  select * into p from app.publicaciones where id = p_id;
  if not app.ve_publi(u, p) then raise exception 'Esa publicación ya no está.'; end if;
  if p_comentario is not null then
    select * into c from app.publi_comentarios where id = p_comentario and publi = p.id;
    if c.id is null then raise exception 'Ese comentario ya no está.'; end if;
  end if;
  if coalesce(c.autor, p.autor) = u then raise exception 'Es tuyo: lo podés borrar.'; end if;
  insert into app.denuncias (quien, publi, comentario) values (u, p.id, c.id) on conflict do nothing;
  select count(*) into n from app.denuncias where publi = p.id and comentario is not distinct from c.id;
  if n >= 3 then
    if c.id is null then update app.publicaciones set oculta = now() where id = p.id and oculta is null and not revisada;
    else update app.publi_comentarios set oculto = now() where id = c.id and oculto is null and not revisado; end if;
  end if;
end $$;
create function public.admin_muro() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform app.admin();
  return (select coalesce(jsonb_agg(to_jsonb(q) order by q.avisos desc), '[]') from (
    select p.id publi, null::bigint comentario, z.alias, p.titulo, p.texto, p.enlace, p.oculta is not null oculto, count(*) avisos
      from app.denuncias d join app.publicaciones p on p.id = d.publi join app.perfiles z on z.id = p.autor where d.comentario is null and not p.revisada group by p.id, z.alias
    union all
    select c.publi, c.id, z.alias, null, c.texto, null, c.oculto is not null, count(*)
      from app.denuncias d join app.publi_comentarios c on c.id = d.comentario join app.perfiles z on z.id = c.autor where not c.revisado group by c.id, z.alias) q);
end $$;
create function public.admin_muro_resolver(p_id uuid, p_comentario bigint, p_mostrar boolean) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := app.admin();
begin
  if p_mostrar is null then raise exception 'Opción no válida.'; end if;
  if p_comentario is null then update app.publicaciones set revisada = true, oculta = case when p_mostrar then null else now() end where id = p_id;
  else update app.publi_comentarios set revisado = true, oculto = case when p_mostrar then null else now() end where id = p_comentario and publi = p_id; end if;
  if not found then raise exception 'Eso ya no está.'; end if;
  insert into app.auditoria (admin, accion, detalle) values (u, 'muro', jsonb_build_object('publi', p_id, 'comentario', p_comentario, 'mostrar', p_mostrar));
end $$;

-- ───────────── Descarga de los datos propios, respaldo y permisos ─────────────
select app.parche('public.exportar_datos', '''planes'', (select', '''pasos'', (select coalesce(jsonb_agg(jsonb_build_object(''fecha'', x.fecha, ''pasos'', x.pasos) order by x.fecha), ''[]'') from app.pasos x where x.usuario = u),
    ''muro'', jsonb_build_object(''publicaciones'', (select coalesce(jsonb_agg(to_jsonb(x) - ''autor'' order by x.creado), ''[]'') from app.publicaciones x where x.autor = u), ''comentarios'', (select coalesce(jsonb_agg(jsonb_build_object(''texto'', x.texto, ''fecha'', x.creado) order by x.id), ''[]'') from app.publi_comentarios x where x.autor = u)),
    ''planes'', (select');
select app.parche('app.del_respaldo', 'insignias_ganadas,ganados,', 'insignias_ganadas,ganados,pasos,recomendados,publicaciones,publi_gusta,publi_comentarios,denuncias,');

drop function app.parche(text, text, text);
do $$ declare t text; f record; begin
  foreach t in array '{pasos,recomendados,publicaciones,publi_gusta,publi_comentarios,denuncias}'::text[] loop
    execute format('alter table app.%I enable row level security', t);
    execute format('revoke all on app.%I from public, anon, authenticated', t);
  end loop;
  for f in select p.oid::regprocedure s from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'app' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.s);
  end loop;
  for f in select p.oid::regprocedure s from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('mis_pasos','cargar_pasos','recomendar','vengo_de','muro','ver_publicacion','publicar','gustar','comentar','borrar_del_muro','denunciar','admin_muro','admin_muro_resolver') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.s);
    execute format('grant execute on function %s to authenticated', f.s);
  end loop;
end $$;

commit;

select 'Listo: MOVE quedó actualizada.' as resultado;
