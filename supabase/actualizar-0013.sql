-- MOVE · Actualización 0013. Se corre UNA sola vez, en la base que ya está andando. No toca lo que la gente cargó.
-- Archivo generado con "npm run sql" a partir de supabase/migrations: no editarlo a mano.
-- Va todo junto en una transacción: si algo falla, no queda nada a medio actualizar.
begin;

-- MOVE · 0013 · El muro de cada grupo (me gusta y comentarios), aliento a cualquiera, deportes nuevos y calorías por día, semana, mes y año
-- Se pega una sola vez en el SQL Editor de Supabase, después de la 0012. No borra ni cambia nada de lo cargado.

do $$ begin
  if to_regclass('app.act_comentarios') is not null then raise exception 'Esta actualización ya está hecha: no hace falta pegarla de nuevo.'; end if;
  if to_regclass('app.pasos') is null then raise exception 'Antes de esta falta pegar la actualización 0012.'; end if;
end $$;

create function app.parche(fn text, viejo text, nuevo text) returns void language plpgsql set search_path = '' as $$
declare d text;
begin
  select pg_get_functiondef(p.oid) into d from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname || '.' || p.proname = fn;
  if d is null or position(viejo in d) = 0 then raise exception 'No se pudo actualizar %: avisá antes de seguir.', fn; end if;
  execute replace(d, viejo, nuevo);
end $$;
select app.parche('public.yo', '''base'', 12,', '''base'', 13,');

-- ───────────── El muro del grupo ─────────────
-- Cada actividad de alguien del grupo es una entrada. El me gusta es el aplauso de siempre; el comentario queda en el grupo donde se escribió.
create table app.act_comentarios (
  id bigint generated always as identity primary key, actividad uuid not null references app.actividades on delete cascade, grupo uuid not null references app.grupos on delete cascade,
  autor uuid not null references app.perfiles on delete cascade, texto text not null check (char_length(texto) between 1 and 500), creado timestamptz not null default now()
);
create index act_comentarios_actividad on app.act_comentarios (actividad, grupo, id);
create index act_comentarios_autor on app.act_comentarios (autor, creado);

create function app.ve_comentario(u uuid, c app.act_comentarios) returns boolean language sql stable set search_path = '' as $$
  select c.autor = u or (not app.bloqueados(u, c.autor) and exists (select 1 from app.perfiles where id = c.autor and estado = 'activo'))
$$;
create function app.en_el_muro(u uuid, g uuid, a app.actividades) returns boolean language sql stable set search_path = '' as $$
  select a.id is not null and exists (select 1 from app.grupo_miembros where grupo = g and usuario = u) and exists (select 1 from app.grupo_miembros where grupo = g and usuario = a.usuario)
    and app.puede_ver(u, a.usuario) and not app.bloqueados(u, a.usuario)
$$;
create function app.act_comentario_json(u uuid, c app.act_comentarios, duenio uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', c.id, 'texto', c.texto, 'creado', c.creado, 'autor', app.ficha(c.autor), 'mio', c.autor = u,
    'borro', c.autor = u or duenio = u or exists (select 1 from app.grupos where id = c.grupo and duenio = u))
$$;
-- Sin calorías: qué hizo, cuánto tiempo y cuándo.
create function app.entrada_json(u uuid, g uuid, a app.actividades, cuantos int) returns jsonb language sql stable set search_path = '' as $$
  select app.ficha(a.usuario) || jsonb_build_object('actividad', a.id, 'deporte', d.id, 'nombre', d.nombre, 'pose_deporte', d.pose, 'minutos', a.minutos, 'fecha', a.fecha, 'creada', a.creada, 'soy_yo', a.usuario = u,
    'aplausos', (select count(*) from app.aplausos where actividad = a.id), 'aplaudi', exists (select 1 from app.aplausos where actividad = a.id and usuario = u),
    'quienes', (select coalesce(jsonb_agg(q.alias order by q.creado), '[]') from (select p.alias, z.creado from app.aplausos z join app.perfiles p on p.id = z.usuario and p.estado = 'activo'
      join app.grupo_miembros m on m.usuario = z.usuario and m.grupo = g where z.actividad = a.id and z.usuario <> u and not app.bloqueados(u, z.usuario) order by z.creado limit 2) q),
    'comentarios', (select count(*) from app.act_comentarios c where c.actividad = a.id and c.grupo = g and app.ve_comentario(u, c)),
    'charla', (select coalesce(jsonb_agg(app.act_comentario_json(u, c, a.usuario) order by c.id), '[]')
      from (select * from app.act_comentarios x where x.actividad = a.id and x.grupo = g and app.ve_comentario(u, x) order by x.id desc limit cuantos) c))
  from app.deportes d where d.id = a.deporte
$$;

create function public.muro_grupo(p_grupo uuid, p_desde int) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := app.usuario(); h date := app.hoy(u); r jsonb;
begin
  if not exists (select 1 from app.grupo_miembros where grupo = p_grupo and usuario = u) then raise exception 'No sos parte de ese grupo.'; end if;
  -- Se pide una de más: así se sabe si hay para seguir viendo.
  select coalesce(jsonb_agg(app.entrada_json(u, p_grupo, q, 2) order by q.fecha desc, q.creada desc), '[]') into r
    from (select a.* from app.actividades a join app.grupo_miembros m on m.usuario = a.usuario and m.grupo = p_grupo
      where a.fecha > h - 90 and app.puede_ver(u, a.usuario) and not app.bloqueados(u, a.usuario) order by a.fecha desc, a.creada desc limit 16 offset greatest(coalesce(p_desde, 0), 0)) q;
  return jsonb_build_object('hoy', h, 'entradas', case when jsonb_array_length(r) > 15 then r - 15 else r end, 'hay_mas', jsonb_array_length(r) > 15);
end $$;
create function public.ver_actividad(p_grupo uuid, p_actividad uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := app.usuario(); a app.actividades;
begin
  select * into a from app.actividades where id = p_actividad;
  if not app.en_el_muro(u, p_grupo, a) then raise exception 'Esa actividad ya no está en el grupo.'; end if;
  return app.entrada_json(u, p_grupo, a, 200) || jsonb_build_object('hoy', app.hoy(u), 'grupo', (select nombre from app.grupos where id = p_grupo));
end $$;
create function public.comentar_actividad(p_grupo uuid, p_actividad uuid, p_texto text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); t text := btrim(coalesce(p_texto, '')); a app.actividades;
begin
  if char_length(t) not between 1 and 500 then raise exception 'El comentario puede tener hasta 500 letras.'; end if;
  select * into a from app.actividades where id = p_actividad;
  if not app.en_el_muro(u, p_grupo, a) then raise exception 'Esa actividad ya no está en el grupo.'; end if;
  perform pg_advisory_xact_lock(hashtext('muro:' || u));
  if (select count(*) from app.act_comentarios where autor = u and creado > now() - interval '1 day') >= 100 then raise exception 'Llegaste a 100 comentarios por hoy. Mañana seguís.'; end if;
  insert into app.act_comentarios (actividad, grupo, autor, texto) values (a.id, p_grupo, u, t);
  return public.ver_actividad(p_grupo, a.id);
end $$;
-- Lo borra quien lo escribió, quien hizo la actividad o quien creó el grupo.
create function public.borrar_comentario(p_id bigint) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario();
begin
  delete from app.act_comentarios c using app.actividades a where c.id = p_id and a.id = c.actividad and (c.autor = u or a.usuario = u or exists (select 1 from app.grupos where id = c.grupo and duenio = u));
  if not found then raise exception 'Solo podés borrar lo que escribiste vos.'; end if;
end $$;
select app.parche('public.aplaudir', 'not app.puede_ver(u, d)', 'not app.puede_ver(u, d) or app.bloqueados(u, d)');
select app.parche('public.inicio', '    ''grupos'', (select count(*)', '    ''comentarios'', (select jsonb_build_object(''cantidad'', count(*), ''personas'', count(distinct q.autor), ''de'', (array_agg(q.alias order by q.id desc))[1], ''grupo'', (array_agg(q.grupo order by q.id desc))[1], ''actividad'', (array_agg(q.actividad order by q.id desc))[1])
      from (select c.*, p.alias from app.act_comentarios c join app.actividades a on a.id = c.actividad and a.usuario = u join app.grupo_miembros m on m.grupo = c.grupo and m.usuario = u join app.perfiles p on p.id = c.autor
        where c.autor <> u and app.ve_comentario(u, c) and c.creado > now() - interval ''7 days'') q),
    ''grupos'', (select count(*)');

-- ───────────── Aliento a cualquiera que esté en Gente ─────────────
-- Con quien compartís grupo o plan se escribe libre, como siempre. A los demás, una frase de esta lista por día: así nadie recibe algo que no quiera leer.
create function app.alientos() returns text[] language sql immutable set search_path = '' as $$
  select array['¡Vamos que se puede!', '¡Qué bien venís!', '¿Salimos juntos?', 'Hoy te toca a vos', 'Vi lo que hiciste. ¡Tremendo!', 'Paso a paso, pero hoy uno']
$$;
create function app.puede_alentar(u uuid, a uuid) returns boolean language sql stable set search_path = '' as $$
  select u <> a and not app.bloqueados(u, a) and (select acepta_mensajes from app.perfiles where id = u)
    and exists (select 1 from app.perfiles p where p.id = a and p.estado = 'activo' and p.acepta_mensajes and (p.visible or p.en_ranking or exists (select 1 from app.mensajes where de = a and para = u)))
$$;
create function public.alentar(p_persona uuid, p_texto text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario();
begin
  if p_texto is null or p_texto <> all(app.alientos()) then raise exception 'Elegí una de las frases.'; end if;
  if app.puede_escribir(u, p_persona) then return public.enviar_mensaje(p_persona, p_texto); end if;
  perform pg_advisory_xact_lock(hashtext('mensajes:' || u));
  if not app.puede_alentar(u, p_persona) then raise exception 'No podés escribirle a esta persona.'; end if;
  if exists (select 1 from app.mensajes where de = u and para = p_persona and creado > now() - interval '20 hours') then raise exception 'Ya le mandaste aliento hoy. Mañana podés mandarle otro.'; end if;
  if (select count(*) from app.mensajes where de = u and creado > now() - interval '1 day') >= 200 then raise exception 'Llegaste al máximo de mensajes por hoy.'; end if;
  insert into app.mensajes (de, para, texto) values (u, p_persona, p_texto);
  return public.charla(p_persona);
end $$;
select app.parche('public.charla', 'app.puede_escribir(u, p_persona) or', 'app.puede_escribir(u, p_persona) or app.puede_alentar(u, p_persona) or');
select app.parche('public.charla', '''puedo'', app.puede_escribir(u, p_persona),', '''puedo'', app.puede_escribir(u, p_persona), ''aliento'', app.puede_alentar(u, p_persona),
    ''ya_hoy'', exists (select 1 from app.mensajes where de = u and para = p_persona and creado > now() - interval ''20 hours''),');
create or replace function public.puedo_escribir(p_persona uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select app.puede_escribir(app.usuario(), p_persona) or app.puede_alentar(app.usuario(), p_persona)
$$;
select app.parche('public.gente', '''grupo'', s.grupo and s.id <> u,', '''grupo'', s.grupo and s.id <> u, ''alentar'', app.puede_escribir(u, s.id) or app.puede_alentar(u, s.id),');

-- ───────────── Aviso al celular: comentaron lo que hiciste ─────────────
alter table app.avisados drop constraint avisados_tipo_check, add constraint avisados_tipo_check check (tipo in ('mensaje','plan','hora','premio','nuevo','muro'));
alter table app.perfiles drop constraint perfiles_avisa_check, add constraint perfiles_avisa_check check (avisa <@ '{dia,mensaje,plan,hora,premio,nuevo,muro}'), alter column avisa set default '{dia,mensaje,plan,hora,premio,nuevo,muro}';
-- Quien apagó todos los avisos los sigue teniendo apagados.
update app.perfiles set avisa = avisa || '{muro}' where avisa <> '{}';
select app.parche('public.actualizar_perfil', '"premio","nuevo"]', '"premio","nuevo","muro"]');
select app.parche('app.por_avisar', '  nuevo as (', '  muro as (
    select g.id, ''muro'', array_agg(''c:'' || c.id), now() + interval ''6 hours'', 4, max(c.creado),
        jsonb_build_object(''quien'', (array_agg(z.alias order by c.id desc))[1], ''mas'', count(distinct c.autor) - 1, ''deporte'', (array_agg(d.nombre order by c.id desc))[1], ''ir'', ''grupo/'' || (array_agg(c.grupo || ''/'' || c.actividad order by c.id desc))[1])
      from g join app.actividades a on a.usuario = g.id join app.act_comentarios c on c.actividad = a.id and c.autor <> g.id and c.creado between now() - interval ''12 hours'' and now() - interval ''1 minute''
      join app.grupo_miembros m on m.grupo = c.grupo and m.usuario = g.id join app.perfiles z on z.id = c.autor join app.deportes d on d.id = a.deporte
      where ''muro'' = any(g.avisa) and g.libre and app.ve_comentario(g.id, c) and not exists (select 1 from app.avisados x where x.usuario = g.id and x.clave = ''c:'' || c.id) group by g.id),
  nuevo as (');
select app.parche('app.por_avisar', 'union all select * from nuevo) t', 'union all select * from nuevo union all select * from muro) t');

-- ───────────── Tus calorías, día por día desde el 1 de enero ─────────────
-- "Antes" es lo mismo a la misma altura: la semana, el mes y el año pasados hasta el día equivalente a hoy.
create function public.mis_calorias() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := app.usuario(); h date := app.hoy(u); s date := app.inicio_periodo('semana', h); m date := app.inicio_periodo('mes', h); y date := date_trunc('year', h)::date;
begin
  return jsonb_build_object('hoy', h, 'semana', s,
    'dias', (select coalesce(jsonb_agg(jsonb_build_object('fecha', q.fecha, 'kcal', q.kcal, 'minutos', q.minutos) order by q.fecha), '[]') from (
      select coalesce(k.fecha, a.fecha) fecha, coalesce(k.p, 0) kcal, coalesce(a.m, 0) minutos
      from (select fecha, sum(puntos) p from app.xp where usuario = u and fecha >= least(s, y) group by fecha) k
      full join (select fecha, sum(minutos) m from app.actividades where usuario = u and fecha >= least(s, y) group by fecha) a on a.fecha = k.fecha) q where q.kcal > 0 or q.minutos > 0),
    'antes', jsonb_build_object(
      'hoy', (select coalesce(sum(puntos), 0) from app.xp where usuario = u and fecha = h - 1),
      'semana', (select coalesce(sum(puntos), 0) from app.xp where usuario = u and fecha between s - 7 and h - 7),
      'mes', (select coalesce(sum(puntos), 0) from app.xp where usuario = u and fecha between (m - interval '1 month')::date and (h - interval '1 month')::date),
      'anio', (select coalesce(sum(puntos), 0) from app.xp where usuario = u and fecha between (y - interval '1 year')::date and (h - interval '1 year')::date)));
end $$;

-- ───────────── Deportes ─────────────
-- Con qué otras palabras se lo busca: judo encuentra artes marciales; running, correr.
alter table app.deportes add column buscar text not null default '';
update app.deportes set orden = orden * 10;
insert into app.deportes (id, nombre, categoria, pose, aerobico, fuerza, aproximado, orden, nota) values
 ('futbol_entreno', 'Entrenamiento de fútbol', 'Pelota', 'patada', true, false, true, 35, 'Contá el entrenamiento entero, sin las charlas largas.'),
 ('wakeboard', 'Wakeboard / esquí acuático', 'Agua', 'surf', true, false, false, 331, 'Contá el tiempo arriba de la tabla, sin la espera en la lancha.'),
 ('windsurf', 'Windsurf / kitesurf', 'Agua', 'surf', true, false, false, 332, null),
 ('vela', 'Vela', 'Agua', 'remo', true, false, false, 333, null),
 ('buceo', 'Buceo / snorkel', 'Agua', 'nadar', true, false, false, 334, 'Contá el tiempo en el agua.'),
 ('waterpolo', 'Waterpolo', 'Agua', 'nadar', true, false, false, 305, 'Contá el tiempo de juego, sin el entretiempo ni las pausas largas.'),
 ('paleta', 'Pelota paleta / frontón', 'Raqueta', 'raqueta', true, false, false, 431, 'Contá el tiempo de juego, sin el entretiempo ni las pausas largas.'),
 ('pickleball', 'Pickleball', 'Raqueta', 'raqueta', true, false, true, 432, 'Contá el tiempo de juego, sin el entretiempo ni las pausas largas.'),
 ('flag', 'Fútbol americano / flag', 'Pelota', 'rugby', true, false, false, 451, 'Contá el tiempo de juego, sin el entretiempo ni las pausas largas.'),
 ('atletismo', 'Atletismo', 'Aire libre', 'correr', true, false, false, 381, 'Para correr en pista usá Correr: ahí podés poner la distancia.'),
 ('patin_hielo', 'Patinaje sobre hielo', 'Aire libre', 'patinar', true, false, false, 382, null),
 ('cama_elastica', 'Cama elástica', 'Gimnasio', 'salto', true, false, false, 291, null),
 ('esgrima', 'Esgrima', 'Combate', 'marcial', true, false, false, 221, null),
 ('bochas', 'Bochas / bowling', 'Pelota', 'caminar', true, false, false, 461, 'Contá el tiempo de juego, sin el entretiempo ni las pausas largas.');

-- El Compendio no tiene un código propio para entrenar fútbol: va como aproximado, con los de circuito y fútbol según qué se hizo.
insert into app.deporte_met (deporte, esfuerzo, met, codigo, texto, detalle, orden, defecto)
select d, 'o' || c, m, c, t, x, row_number() over (), f from (values
  ('futbol_entreno', 5.0, '02035', 'Técnica y circuitos', 'Pases, conos y físico, con pausas', false),
  ('futbol_entreno', 7.0, '15610', 'Entrenamiento completo', 'Trabajo con pelota y un rato de fútbol', true),
  ('futbol_entreno', 9.5, '15605', 'A fondo', 'Casi todo fútbol, con ritmo de partido', false),
  ('wakeboard', 6.0, '18150', 'Sesión', 'Con wake, esquíes o en cable', true),
  ('windsurf', 5.0, '18380', 'Sesión tranquila', 'Sin buscar velocidad', true),
  ('windsurf', 11.0, '18385', 'Travesía', 'Windsurf o kite, sin parar', false),
  ('windsurf', 14.0, '18390', 'Regata', 'Compitiendo, bombeando la vela', false),
  ('vela', 3.0, '18120', 'Paseo', null, true),
  ('vela', 4.5, '18130', 'Regata', null, false),
  ('vela', 9.3, '18132', 'Regata a fondo', 'Con mucho viento y sin descanso', false),
  ('buceo', 5.0, '18210', 'Snorkel', 'En la superficie', true),
  ('buceo', 5.3, '18202', 'Buceo tranquilo', 'Con tanque', false),
  ('buceo', 5.8, '18204', 'Buceo con esfuerzo', 'Con corriente o más distancia', false),
  ('waterpolo', 10.0, '18360', 'Partido o práctica', null, true),
  ('paleta', 6.0, '15500', 'Partido entre amigos', null, true),
  ('paleta', 10.0, '15490', 'Partido de torneo', 'Por los puntos, a fondo', false),
  ('pickleball', 6.0, '15500', 'Partido', null, true),
  ('flag', 4.0, '15232', 'Práctica tranquila', 'Pases y jugadas, sin partido', false),
  ('flag', 8.0, '15230', 'Partido', 'Flag o touch', true),
  ('atletismo', 4.0, '15732', 'Lanzamientos', 'Bala, disco o martillo', false),
  ('atletismo', 6.0, '15733', 'Saltos y jabalina', 'Alto, largo, triple o garrocha', true),
  ('atletismo', 10.0, '15734', 'Vallas y obstáculos', null, false),
  ('patin_hielo', 5.5, '19020', 'Despacio', 'Podías charlar todo el tiempo', false),
  ('patin_hielo', 7.0, '19030', 'Patinada', null, true),
  ('patin_hielo', 9.0, '19040', 'Rápido', 'Solo te salían palabras sueltas', false),
  ('cama_elastica', 6.3, '15700', 'Por diversión', null, true),
  ('cama_elastica', 10.3, '15702', 'Entrenamiento', 'Rutinas y acrobacias', false),
  ('esgrima', 6.0, '15200', 'Clase o práctica', null, true),
  ('esgrima', 9.8, '15203', 'Combate de torneo', null, false),
  ('bochas', 3.3, '15465', 'Bochas', 'Al aire libre', true),
  ('bochas', 3.8, '15092', 'Bowling', 'En pista', false)) v(d, m, c, t, x, f);
-- Suave, medio y fuerte: lo que usan las metas y las versiones anteriores de la pantalla.
insert into app.deporte_met (deporte, esfuerzo, met, codigo)
select d.id, e.n, x.met, x.codigo from app.deportes d cross join (values ('suave'), ('medio'), ('fuerte')) e(n)
  cross join lateral (select met, codigo from app.deporte_met o where o.deporte = d.id and o.texto is not null
    order by case e.n when 'suave' then o.met when 'fuerte' then -o.met else (not o.defecto)::int end limit 1) x
  where not exists (select 1 from app.deporte_met y where y.deporte = d.id and y.esfuerzo = 'medio');
insert into app.deporte_met (deporte, esfuerzo, met, codigo, texto, orden) select 'caballo', 'o15510', 8.0, '15510', 'Polo', max(orden) + 1 from app.deporte_met where deporte = 'caballo';

update app.deportes d set buscar = v.b from (values
  ('caminar', 'pasear perro caminata marcha paseo'), ('correr', 'running trote trotar maraton cinta pista'), ('futbol', 'soccer picado once cancha futbol 11 futbol 7 futbol 8'), ('futbol5', 'futsal papi futbol salon picado baby'),
  ('futbol_entreno', 'soccer practica tecnica pelota club escuelita'), ('padel', 'paddle'), ('pesas', 'gym gimnasio musculacion mancuernas aparatos maquinas fuerza'), ('bici', 'ciclismo mountain bike mtb ruta bicicleta'), ('natacion', 'nadar pileta piscina crol'),
  ('funcional', 'crossfit cross circuito entrenamiento kettlebell'), ('yoga', 'vinyasa hatha power meditacion'), ('tenis', 'tennis peloteo singles dobles'), ('basquet', 'basket basketball baloncesto aro 3x3'), ('voley', 'volley volleyball newcom'),
  ('bailar', 'danza baile tango salsa folklore bachata cumbia reggaeton urbano ballet'), ('zumba', 'aerobica ritmos step'), ('pilates', 'reformer'), ('hockey', 'cesped patines palo'), ('rugby', 'seven touch'), ('handball', 'balonmano'),
  ('beach_voley', 'volley playa arena'), ('boxeo', 'box bolsa guantes'), ('marciales', 'judo karate taekwondo jiu jitsu bjj mma muay thai kickboxing kung fu lucha krav maga aikido defensa personal'), ('hiit', 'tabata intervalos burpees crossfit'),
  ('calistenia', 'barras dominadas flexiones street workout peso corporal'), ('bici_fija', 'spinning indoor cycling'), ('eliptico', 'escalador'), ('remo', 'remar maquina'), ('escaleras', 'escalones escalador'), ('soga', 'cuerda comba'),
  ('aquagym', 'gimnasia acuatica agua pileta'), ('kayak', 'canoa piragua remo rio rafting'), ('sup', 'paddle surf remo tabla'), ('surf', 'bodyboard tabla olas'), ('wakeboard', 'wake ski esqui nautico lancha wakesurf cable tabla'), ('windsurf', 'kite kitesurf viento tabla wing foil'),
  ('vela', 'velero navegar optimist laser regata barco'), ('buceo', 'snorkel apnea scuba'), ('waterpolo', 'polo acuatico pileta'), ('senderismo', 'trekking hiking montana sierra cerro excursion'), ('escalada', 'boulder palestra muro roca'), ('patin', 'rollers patinaje artistico'),
  ('skate', 'longboard patineta'), ('esqui', 'ski snowboard nieve fondo'), ('caballo', 'equitacion hipismo polo jinete salto'), ('golf', 'hoyos driving'), ('tenis_mesa', 'tenis de mesa ping pong'), ('badminton', 'volante pluma'), ('squash', 'racquetball'),
  ('paleta', 'fronton trinquete pelota vasca'), ('pickleball', 'pickle paddle'), ('gimnasia', 'ritmica deportiva acrobacia tela aro circo'), ('frisbee', 'disco'), ('softbol', 'baseball bate'), ('flag', 'football nfl touch'), ('atletismo', 'salto largo alto garrocha jabalina bala disco vallas pista'),
  ('patin_hielo', 'pista de hielo ice'), ('cama_elastica', 'trampolin saltar jump'), ('esgrima', 'florete espada sable'), ('bochas', 'bowling bolos petanca tejo'), ('taichi', 'chi kung qi gong'), ('estirar', 'elongar elongacion movilidad flexibilidad stretching'),
  ('huerta', 'jardineria pasto plantas'), ('limpieza', 'barrer aspirar ordenar casa')) v(id, b) where v.id = d.id;

-- ───────────── Respaldo y permisos ─────────────
select app.parche('public.exportar_datos', '''planes'', (select', '''comentarios_en_grupos'', (select coalesce(jsonb_agg(jsonb_build_object(''texto'', c.texto, ''creado'', c.creado) order by c.id), ''[]'') from app.act_comentarios c where c.autor = u),
    ''planes'', (select');
select app.parche('app.del_respaldo', 'aplausos,', 'aplausos,act_comentarios,');

drop function app.parche(text, text, text);
alter table app.act_comentarios enable row level security;
revoke all on app.act_comentarios from public, anon, authenticated;
do $$ declare f record; begin
  for f in select p.oid::regprocedure s from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'app' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.s);
  end loop;
  for f in select p.oid::regprocedure s from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('muro_grupo','ver_actividad','comentar_actividad','borrar_comentario','alentar','mis_calorias','puedo_escribir') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.s);
    execute format('grant execute on function %s to authenticated', f.s);
  end loop;
end $$;

commit;

select 'Listo: MOVE quedó actualizada.' as resultado;
