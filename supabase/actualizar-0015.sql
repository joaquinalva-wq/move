-- MOVE · Actualización 0015. Se corre UNA sola vez, en la base que ya está andando. No toca lo que la gente cargó.
-- Archivo generado con "npm run sql" a partir de supabase/migrations: no editarlo a mano.
-- Va todo junto en una transacción: si algo falla, no queda nada a medio actualizar.
begin;

-- MOVE · 0015 · Hábitos: cada uno anota los suyos, los tilda cada día y, si quiere, recibe un recordatorio a la hora que eligió.
-- No suman ni restan calorías, no entran en ningún ranking y nadie más los ve. A los 21 días tildados desbloquean lugares para el atleta.

do $$ begin
  if to_regclass('app.habitos') is not null then raise exception 'Esta actualización ya está hecha: no hace falta pegarla de nuevo.'; end if;
  if to_regprocedure('app.inicio_meta(text,date,date)') is null then raise exception 'Antes de esta falta pegar la actualización 0014.'; end if;
end $$;

create function app.parche(fn text, viejo text, nuevo text) returns void language plpgsql set search_path = '' as $$
declare d text;
begin
  select pg_get_functiondef(p.oid) into d from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname || '.' || p.proname = fn;
  if d is null or position(viejo in d) = 0 then raise exception 'No se pudo actualizar %: avisá antes de seguir.', fn; end if;
  execute replace(d, viejo, nuevo);
end $$;
select app.parche('public.yo', '''base'', 14,', '''base'', 15,');

-- ───────────── Los hábitos ─────────────
create table app.habitos (
  id uuid primary key default gen_random_uuid(),
  usuario uuid not null references app.perfiles on delete cascade,
  nombre text not null check (length(nombre) between 2 and 60),
  minutos smallint check (minutos between 5 and 60),   -- con cronómetro (pomodoro): cuánto dura el foco. Sin esto, se tilda y listo
  hora time,                                           -- a qué hora recordarlo, en la zona de la persona. Sin hora, no se recuerda
  desde date not null,
  creado timestamptz not null default now(),
  hasta timestamptz                                    -- cuándo lo dejó: deja de aparecer, pero lo hecho queda
);
create index habitos_usuario on app.habitos (usuario);
create table app.habito_dias (
  habito uuid not null references app.habitos on delete cascade, fecha date not null, primary key (habito, fecha)
);

create function app.habitos_de(u uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('hoy', h,
    'lista', coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'nombre', x.nombre, 'minutos', x.minutos, 'hora', to_char(x.hora, 'HH24:MI'), 'desde', x.desde, 'dias', d.n, 'hoy', d.hoy, 'ultimos', d.ultimos) order by x.creado) filter (where x.id is not null and x.hasta is null), '[]'),
    'dejados', coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'nombre', x.nombre, 'dias', d.n) order by x.hasta desc) filter (where x.hasta is not null), '[]'))
  from (select app.hoy(u) h) t left join app.habitos x on x.usuario = u
    left join lateral (select count(*) n, coalesce(bool_or(fecha = h), false) hoy, coalesce(jsonb_agg(fecha order by fecha) filter (where fecha > h - 7), '[]') ultimos from app.habito_dias where habito = x.id) d on true
  group by h
$$;
create function public.mis_habitos() returns jsonb language sql stable security definer set search_path = '' as $$ select app.habitos_de(app.usuario()) $$;
select app.parche('public.inicio', '    ''recientes'', (select', '    ''habitos'', app.habitos_de(u),
    ''recientes'', (select');

-- Uno nuevo (p_id null) o cambiar uno que ya está. Si la hora elegida ya pasó, el primer recordatorio es mañana.
create function public.guardar_habito(p_id uuid, p_nombre text, p_minutos int, p_hora text) returns uuid language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); h date := app.hoy(u); n text := regexp_replace(btrim(coalesce(p_nombre, '')), '\s+', ' ', 'g'); t time; r uuid;
begin
  if length(n) not between 2 and 60 then raise exception 'Escribí el hábito en hasta 60 letras. Por ejemplo: leer 2 páginas.'; end if;
  if p_minutos not between 5 and 60 then raise exception 'El cronómetro va de 5 a 60 minutos.'; end if;
  if p_hora !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then raise exception 'Revisá la hora del recordatorio.'; end if;
  t := p_hora::time;
  perform 1 from app.perfiles where id = u for update;
  if exists (select 1 from app.habitos where usuario = u and hasta is null and lower(nombre) = lower(n) and id is distinct from p_id) then raise exception 'Ese hábito ya está en tu lista.'; end if;
  if p_id is null then
    if (select count(*) from app.habitos where usuario = u and hasta is null) >= 8 then raise exception 'Ya tenés 8 hábitos en marcha. Dejá uno para sumar otro.'; end if;
    if (select count(*) from app.habitos where usuario = u) >= 100 then raise exception 'Llegaste al máximo de hábitos guardados.'; end if;
    insert into app.habitos (usuario, nombre, minutos, hora, desde) values (u, n, p_minutos, t, h) returning id into r;
  else
    update app.habitos set nombre = n, minutos = p_minutos, hora = t where id = p_id and usuario = u and hasta is null returning id into r;
    if r is null then raise exception 'Ese hábito ya no está.'; end if;
  end if;
  delete from app.avisados where usuario = u and clave = 'b:' || r || ':' || h;
  if t <= (now() at time zone (select zona from app.perfiles where id = u))::time then insert into app.avisados (usuario, clave, tipo) values (u, 'b:' || r || ':' || h, 'habito'); end if;
  return r;
end $$;

-- Dejarlo (o retomarlo). Si nunca se tildó, se borra: no hay nada que guardar.
create function public.dejar_habito(p_id uuid, p_dejar boolean) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario();
begin
  perform 1 from app.perfiles where id = u for update;
  if not p_dejar and (select count(*) from app.habitos where usuario = u and hasta is null) >= 8 then raise exception 'Ya tenés 8 hábitos en marcha. Dejá uno para sumar otro.'; end if;
  if p_dejar then delete from app.habitos x where id = p_id and usuario = u and not exists (select 1 from app.habito_dias where habito = x.id); end if;
  update app.habitos set hasta = case when p_dejar then now() end where id = p_id and usuario = u;
end $$;

-- Se tilda hoy y, si a la noche se pasó, también ayer. Lo que se gana sale de contar los días, nunca de lo que diga la pantalla.
create function public.tildar_habito(p_id uuid, p_fecha date, p_si boolean) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); h date := app.hoy(u); x app.habitos; f date := coalesce(p_fecha, h); n int; nuevo boolean := false;
begin
  select * into x from app.habitos where id = p_id and usuario = u and hasta is null for update;
  if x.id is null then raise exception 'Ese hábito ya no está.'; end if;
  if f not between h - 1 and h then raise exception 'Se puede tildar el día de hoy o el de ayer.'; end if;
  if f < x.desde then raise exception 'Ese día todavía no tenías este hábito.'; end if;
  if p_si then insert into app.habito_dias values (x.id, f) on conflict do nothing; nuevo := found;
  else delete from app.habito_dias where habito = x.id and fecha = f; end if;
  select count(*) into n from app.habito_dias where habito = x.id;
  insert into app.insignias_ganadas (usuario, insignia) select u, i from (values ('habito21', 21), ('habito66', 66)) v (i, d) where n >= d on conflict do nothing;
  perform app.premiar(u);
  return jsonb_build_object('dias', n, 'llego', nuevo and n in (21, 66));
end $$;

-- ───────────── Lo que se gana: lugares propios de los hábitos, distintos de los que se ganan moviéndose ─────────────
insert into app.insignias values ('habito21', 'En flor', 'Cumpliste 21 días con un hábito.', 20, 20), ('habito66', 'Ya es parte tuya', 'Cumpliste 66 días con un mismo hábito.', 21, 21);
select app.parche('public.mis_insignias', '''racha7'', array[r, 7],', '''racha7'', array[r, 7], ''habito21'', array[app.habito_mayor(u), 21], ''habito66'', array[app.habito_mayor(u), 66],');
create function app.habito_mayor(u uuid) returns int language sql stable set search_path = '' as $$
  select coalesce(max(n), 0)::int from (select count(*) n from app.habito_dias d join app.habitos x on x.id = d.habito where x.usuario = u group by x.id) t
$$;
alter table app.premios drop constraint premios_regla_check, add constraint premios_regla_check check (regla in ('inicio','nivel','metas','dias','juntos','deportes','hacer','comparte','trajo','habitos'));
insert into app.premios (id, tipo, valor, nombre, regla, cuanto, orden) values
  ('fondo:jacaranda', 'fondo', 'jacaranda', 'Jacarandá', 'habitos', 1, 104), ('fondo:amanecer', 'fondo', 'amanecer', 'Amanecer', 'habitos', 2, 105),
  ('fondo:biblioteca', 'fondo', 'biblioteca', 'Biblioteca', 'habitos', 3, 106), ('fondo:estrellas', 'fondo', 'estrellas', 'Noche estrellada', 'habitos', 5, 107);
select app.parche('app.cuenta', 'jsonb_build_object(''comparte''', 'jsonb_build_object(''habitos'', (select count(*) from (select 1 from app.habito_dias z join app.habitos y on y.id = z.habito where y.usuario = u group by y.id having count(*) >= 21) t), ''comparte''');
select app.parche('public.yo', '''nombre'', r.nombre) order by r.orden)', '''nombre'', r.nombre, ''regla'', r.regla) order by r.orden)');

-- ───────────── El recordatorio: a la hora elegida y solo si ese día falta tildarlo ─────────────
-- Lo pidió la persona, así que no gasta los tres avisos del día ni depende del horario de los demás. Si coinciden varios, llega uno solo con todos.
alter table app.avisados drop constraint avisados_tipo_check, add constraint avisados_tipo_check check (tipo in ('mensaje','plan','hora','premio','nuevo','muro','habito'));
select app.parche('app.por_avisar', 'a.tipo <> ''hora''', 'a.tipo not in (''hora'', ''habito'')');
select app.parche('app.por_avisar', '  nuevo as (', '  habito as (
    select g.id, ''habito'', array_agg(''b:'' || x.id || '':'' || l.t::date), least(min(l.t::date + x.hora) + interval ''4 hours'', l.t::date + interval ''1 day'') at time zone g.zona, 1, now(),
        jsonb_build_object(''que'', jsonb_agg(x.nombre order by x.hora, x.creado), ''dias'', min((select count(*) from app.habito_dias d where d.habito = x.id)), ''ir'', ''habitos'')
      from g cross join lateral (select now() at time zone g.zona t) l join app.habitos x on x.usuario = g.id and x.hasta is null
      where l.t >= l.t::date + x.hora and l.t < l.t::date + x.hora + interval ''3 hours'' and not exists (select 1 from app.habito_dias d where d.habito = x.id and d.fecha = l.t::date)
        and not exists (select 1 from app.avisados a where a.usuario = g.id and a.clave = ''b:'' || x.id || '':'' || l.t::date) group by g.id, g.zona, l.t),
  nuevo as (');
select app.parche('app.por_avisar', 'union all select * from muro) t', 'union all select * from muro union all select * from habito) t');

-- ───────────── Descarga de los datos propios, respaldo y permisos ─────────────
select app.parche('public.exportar_datos', '''planes'', (select', '''habitos'', (select coalesce(jsonb_agg(jsonb_build_object(''nombre'', x.nombre, ''minutos'', x.minutos, ''recordatorio'', to_char(x.hora, ''HH24:MI''), ''desde'', x.desde, ''hasta'', x.hasta, ''dias'', (select coalesce(jsonb_agg(d.fecha order by d.fecha), ''[]'') from app.habito_dias d where d.habito = x.id)) order by x.creado), ''[]'') from app.habitos x where x.usuario = u),
    ''planes'', (select');
select app.parche('app.del_respaldo', 'insignias_ganadas,ganados,', 'insignias_ganadas,ganados,habitos,habito_dias,');

-- ───────────── El panel de colegios y empresas, los domingos a la noche ─────────────
-- Tomaba el día en hora universal: un grupo creado un domingo después de las 21 quedaba en la semana siguiente y el panel salía vacío.
select app.parche('public.panel_grupo', 'minimo int := 5;', 'minimo int := 5; zo text := (select zona from app.perfiles where id = u);');
select app.parche('public.panel_grupo', 'g.creado::date', '(g.creado at time zone zo)::date');
select app.parche('public.panel_grupo', 'gm.desde::date', '(gm.desde at time zone zo)::date');

drop function app.parche(text, text, text);
do $$ declare t text; f record; begin
  foreach t in array '{habitos,habito_dias}'::text[] loop
    execute format('alter table app.%I enable row level security', t);
    execute format('revoke all on app.%I from public, anon, authenticated', t);
  end loop;
  for f in select p.oid::regprocedure s from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'app' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.s);
  end loop;
  for f in select p.oid::regprocedure s from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('mis_habitos','guardar_habito','dejar_habito','tildar_habito') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.s);
    execute format('grant execute on function %s to authenticated', f.s);
  end loop;
end $$;

commit;

select 'Listo: MOVE quedó actualizada.' as resultado;
