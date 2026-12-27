-- MOVE · Actualización 0014. Se corre UNA sola vez, en la base que ya está andando. No toca lo que la gente cargó.
-- Archivo generado con "npm run sql" a partir de supabase/migrations: no editarlo a mano.
-- Va todo junto en una transacción: si algo falla, no queda nada a medio actualizar.
begin;

-- MOVE · 0014 · La meta del mes y la del año empiezan el día en que cada uno se la pone
-- Se pega una sola vez en el SQL Editor de Supabase, después de la 0013. Las metas que ya están en marcha siguen igual, con sus fechas.

do $$ begin
  if to_regprocedure('app.inicio_meta(text,date,date)') is not null then raise exception 'Esta actualización ya está hecha: no hace falta pegarla de nuevo.'; end if;
  if to_regclass('app.act_comentarios') is null then raise exception 'Antes de esta falta pegar la actualización 0013.'; end if;
end $$;

create function app.parche(fn text, viejo text, nuevo text) returns void language plpgsql set search_path = '' as $$
declare d text;
begin
  select pg_get_functiondef(p.oid) into d from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname || '.' || p.proname = fn;
  if d is null or position(viejo in d) = 0 then raise exception 'No se pudo actualizar %: avisá antes de seguir.', fn; end if;
  execute replace(d, viejo, nuevo);
end $$;
select app.parche('public.yo', '''base'', 13,', '''base'', 14,');

-- La vuelta de una meta que se repite en la que cae el día f. Cada una arranca al día siguiente de que termina la anterior, sin huecos.
-- La semana sigue siendo de lunes a domingo, como el ranking y la recomendación de la OMS.
create function app.inicio_meta(p text, desde date, f date) returns date language plpgsql immutable set search_path = '' as $$
declare i date := desde;
begin
  if p = 'semana' then return app.inicio_periodo(p, f); end if;
  while app.fin_periodo(p, i) < f loop i := app.fin_periodo(p, i) + 1; end loop;
  return i;
end $$;

create or replace function app.asegurar_metas(u uuid, f date) returns void language sql set search_path = '' as $$
  insert into app.metas (usuario, periodo, inicio, tipo, objetivo, estrellas)
  select u, mf.periodo, i, mf.tipo, o, app.estrellas(mf.periodo, i, mf.tipo, o)
  from app.metas_fijas mf
  cross join lateral (select app.inicio_meta(mf.periodo, mf.desde, f) i) a
  cross join lateral (select case when mf.tipo = 'dias' then least(mf.objetivo, app.fin_periodo(mf.periodo, i) - i + 1) else mf.objetivo end o) b
  where mf.usuario = u and i >= mf.desde and f >= mf.desde
  on conflict (usuario, periodo, inicio) do nothing
$$;

create or replace function app.evaluar_metas(u uuid, f date) returns void language plpgsql set search_path = '' as $$
declare m record; ok boolean;
begin
  perform app.asegurar_metas(u, f);
  for m in select * from app.metas where usuario = u and f between inicio and app.fin_periodo(periodo, inicio) loop
    ok := app.progreso_meta(u, m.periodo, m.inicio, m.tipo) >= m.objetivo;
    if ok <> (m.cumplida is not null) then update app.metas set cumplida = case when ok then now() end where id = m.id; end if;
  end loop;
end $$;

create or replace function public.simular_meta(p_periodo text, p_inicio date, p_tipo text, p_objetivo int) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('estrellas', app.estrellas(p_periodo, case p_periodo when 'semana' then app.inicio_periodo(p_periodo, p_inicio) else p_inicio end, p_tipo, p_objetivo))
$$;

create or replace function public.fijar_meta(p_periodo text, p_inicio date, p_tipo text, p_objetivo int, p_repetir boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); h date := app.hoy(u); i date; f date; largo int; alta date; ya app.metas; va int; quedan int; propia boolean := p_periodo <> 'semana';
begin
  if p_periodo not in ('semana','mes','anio') or p_tipo not in ('dias','minutos') then raise exception 'Meta no válida.'; end if;
  perform pg_advisory_xact_lock(hashtext('xp:' || u));
  if propia then
    -- El mes y el año arrancan hoy. Si la que está en marcha ya se cumplió, la nueva arranca cuando esa termina: así no se juntan estrellas dos veces en el mismo mes.
    perform app.asegurar_metas(u, h);
    i := greatest(h, coalesce(p_inicio, h));
    select greatest(i, max(app.fin_periodo(periodo, inicio)) + 1) into i from app.metas where usuario = u and periodo = p_periodo and cumplida is not null;
  else i := app.inicio_periodo(p_periodo, coalesce(p_inicio, h)); end if;
  f := app.fin_periodo(p_periodo, i); largo := f - i + 1;
  if f < h then raise exception 'Ese período ya terminó.'; end if;
  if i > h + 400 then raise exception 'Elegí un período más cercano.'; end if;
  if p_objetivo is null or p_objetivo < 1 or (p_tipo = 'dias' and p_objetivo > largo) or (p_tipo = 'minutos' and p_objetivo > largo * 300) then
    raise exception 'Revisá el número de la meta.'; end if;
  -- Piso de una vez por semana: sin esto, 'un día en el año' valdría el premio anual.
  if p_objetivo < (case p_tipo when 'dias' then 1 else 30 end) * (case p_periodo when 'semana' then 1 when 'mes' then 4 else 52 end) then
    raise exception 'Esa meta es muy baja: poné al menos %.', case when p_tipo = 'dias' then 'un día activo por semana' else '30 minutos por semana' end; end if;
  if not propia then
    select * into ya from app.metas where usuario = u and periodo = p_periodo and inicio = i;
    if ya.cumplida is not null then raise exception 'Esta meta ya la cumpliste. La próxima la podés subir.'; end if;
    -- La semana es de lunes a domingo: se fija en la primera mitad. Quien recién llega, puede en cualquier momento.
    select (creado at time zone zona)::date into alta from app.perfiles where id = u;
    if h - i >= (largo + 1) / 2 and alta < i then
      raise exception 'Ya pasó la mitad del período. Fijá la meta del próximo.'; end if;
  end if;
  va := app.progreso_meta(u, p_periodo, i, p_tipo); quedan := f - greatest(h, i) + 1;
  if va >= p_objetivo then raise exception 'Con lo que ya hiciste, esa meta está cumplida. Subila un poco.'; end if;
  if p_objetivo - va > quedan * (case p_tipo when 'dias' then 1 else 300 end) then
    raise exception 'Ya no quedan días suficientes. Fijá la meta del próximo período.'; end if;
  -- Hay una sola meta por período: la nueva reemplaza a la que estaba sin cumplir.
  if propia then delete from app.metas where usuario = u and periodo = p_periodo and cumplida is null and app.fin_periodo(periodo, inicio) >= i; end if;
  insert into app.metas (usuario, periodo, inicio, tipo, objetivo, estrellas)
  values (u, p_periodo, i, p_tipo, p_objetivo, app.estrellas(p_periodo, i, p_tipo, p_objetivo))
  on conflict (usuario, periodo, inicio) do update set tipo = excluded.tipo, objetivo = excluded.objetivo, estrellas = excluded.estrellas;
  if p_repetir then
    insert into app.metas_fijas values (u, p_periodo, p_tipo, p_objetivo, i)
    on conflict (usuario, periodo) do update set tipo = excluded.tipo, objetivo = excluded.objetivo, desde = excluded.desde;
  elsif p_repetir is false and (propia or i <= h) then
    delete from app.metas_fijas where usuario = u and periodo = p_periodo;
  end if;
  if i <= h then perform app.evaluar_metas(u, h); perform app.dar_insignias(u, h); end if;
  return public.mis_metas();
end $$;

-- En el Inicio, las que están en marcha hoy: primero la de la semana, después la del mes y la del año.
select app.parche('public.inicio', 'jsonb_agg(app.meta_json(m) order by m.inicio desc), ''[]'') from app.metas m where m.usuario = u and m.inicio = app.inicio_periodo(m.periodo, h))',
  'jsonb_agg(app.meta_json(m) order by array_position(array[''semana'',''mes'',''anio''], m.periodo)), ''[]'') from app.metas m where m.usuario = u and h between m.inicio and app.fin_periodo(m.periodo, m.inicio))');
-- En el grupo y la comunidad se cuentan las metas cumplidas en esos días, sin importar cuándo empezó cada una.
select app.parche('app.conjunto', '''cumplidas'', count(cumplida), ''personas'', count(distinct usuario) filter (where cumplida is not null)) from app.metas where usuario = any(q) and inicio between d and f)',
  '''cumplidas'', count(*) filter (where t.hecha between d and f + 1), ''personas'', count(distinct t.usuario) filter (where t.hecha between d and f + 1))
      from (select m.usuario, m.inicio, app.fin_periodo(m.periodo, m.inicio) fin, (m.cumplida at time zone p.zona)::date hecha from app.metas m join app.perfiles p on p.id = m.usuario where m.usuario = any(q)) t
      where t.inicio <= f and t.fin >= d or t.hecha between d and f + 1)');

drop function app.parche(text, text, text);
do $$ declare f record; begin
  for f in select p.oid::regprocedure s from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'app' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.s);
  end loop;
end $$;

commit;

select 'Listo: MOVE quedó actualizada.' as resultado;
