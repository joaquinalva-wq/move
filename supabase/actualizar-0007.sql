-- MOVE · Actualización 0007. Se corre UNA sola vez, en la base que ya está andando. No toca lo que la gente cargó.
-- Archivo generado con "npm run sql" a partir de supabase/migrations: no editarlo a mano.
-- Va todo junto en una transacción: si algo falla, no queda nada a medio actualizar.
begin;

-- MOVE · 0007 · Garmin para cada persona
-- Cada uno conecta su reloj con un código propio. La clave de Garmin no pasa nunca por MOVE: queda en la cuenta de Google de su dueño.

do $$ begin
  if to_regclass('app.relojes') is not null then raise exception 'Esta actualización ya está hecha: no hace falta pegarla de nuevo.'; end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'app' and table_name = 'actividades' and column_name = 'dato') then
    raise exception 'Antes de esta falta pegar la actualización 0006.'; end if;
end $$;

-- Del código se guarda solo la huella. visto: la última vez que el conector habló con MOVE, haya traído algo o no.
create table app.relojes (
  usuario uuid primary key references app.perfiles on delete cascade, codigo_sha256 text not null unique,
  creado timestamptz not null default now(), visto timestamptz
);

-- ───────────── Intensidad medida por el reloj ─────────────
-- Qué opción corresponde a cada intensidad, solo donde las opciones de un deporte se distinguen por el esfuerzo.
-- Donde se distinguen por otra cosa (dobles o singles, amigos o torneo) el pulso no lo puede saber: vale la habitual.
alter table app.deporte_met add column intensidad text check (intensidad in ('suave','media','fuerte'));
create unique index deporte_met_intensidad on app.deporte_met (deporte, intensidad);
update app.deporte_met m set intensidad = v.i from (values
  ('correr','12010','suave'), ('correr','12020','media'), ('correr','12145','fuerte'),
  ('bici','01015','suave'), ('bici','01016','media'), ('bici','01017','fuerte'),
  ('remo','02071','suave'), ('remo','02070','fuerte'),
  ('eliptico','02048','suave'), ('eliptico','02049','fuerte'),
  ('funcional','02034','suave'), ('funcional','02035','media'), ('funcional','02040','fuerte'),
  ('pesas','02054','media'), ('pesas','02055','fuerte'),
  ('hiit','02210','media'), ('hiit','02214','fuerte'),
  ('marciales','15425','suave'), ('marciales','15430','fuerte'),
  ('bailar','03072','media'), ('bailar','03031','fuerte'),
  ('squash','15652','media'), ('squash','15650','fuerte'),
  ('esqui','19150','suave'), ('esqui','19160','media'), ('esqui','19170','fuerte')) v(d, c, i)
where m.deporte = v.d and m.codigo = v.c and m.texto is not null;

-- ───────────── Lo del reloj vale desde el día en que la persona se inscribió ─────────────
-- Está medido, así que no corre el límite de días de la carga a mano.
do $$ declare s text; n text; begin
  s := pg_get_functiondef('app.insertar_actividad(uuid,text,text,int,date,uuid,uuid,numeric)'::regprocedure);
  n := replace(replace(s, 'dt numeric DEFAULT NULL::numeric)', 'dt numeric DEFAULT NULL::numeric, medida_por_reloj boolean DEFAULT false)'),
    'if f < h - (v->>''dias_atras'')::int then', 'if not medida_por_reloj and f < h - (v->>''dias_atras'')::int then');
  if length(n) <> length(s) + length(', medida_por_reloj boolean DEFAULT false') + length('not medida_por_reloj and ') then
    raise exception 'No se pudo actualizar la carga de actividades: avisá antes de seguir.'; end if;
  drop function app.insertar_actividad(uuid, text, text, int, date, uuid, uuid, numeric);
  execute n;
end $$;

create function app.inscripcion(u uuid) returns date language sql stable set search_path = '' as $$
  select (creado at time zone zona)::date from app.perfiles where id = u
$$;

create or replace function app.importar(u uuid, lista jsonb) returns jsonb language plpgsql set search_path = '' as $$
declare x jsonb; dep app.deportes; f date; seg numeric; mins int; n uuid; e text; dt numeric; van int := 0; no int := 0; ext text; alta date := app.inscripcion(u);
begin
  if jsonb_typeof(lista) is distinct from 'array' or jsonb_array_length(lista) > 60 then raise exception 'La lista del reloj no es válida.'; end if;
  perform pg_advisory_xact_lock(hashtext('xp:' || u));
  for x in select * from jsonb_array_elements(lista) loop
    ext := left(x->>'id', 60); continue when ext is null or exists (select 1 from app.externas where usuario = u and externo = ext);
    dep := null; select d.* into dep from app.tipos_reloj t join app.deportes d on d.id = t.deporte where t.tipo = x->>'tipo';
    f := (x->>'fecha')::date; seg := least((x->>'segundos')::numeric, 36000); mins := round(seg / 60);
    if dep.id is null or f is null or f < alta or coalesce(mins, 0) < 5 then no := no + 1; continue; end if;
    -- si ya la cargó a mano (mismo deporte, mismo día, tiempo parecido) no se duplica
    if exists (select 1 from app.actividades a where a.usuario = u and a.fecha = f and a.deporte = dep.id and abs(a.minutos - mins) <= greatest(5, mins * 0.2)
        and not exists (select 1 from app.externas z where z.actividad = a.id)) then
      insert into app.externas (usuario, externo) values (u, ext); no := no + 1; continue; end if;
    -- La distancia o los vatios mandan. Sin ellos, la intensidad que midió el reloj; y si tampoco está, la opción habitual.
    dt := case when dep.medida = 'w' then nullif(least(round((x->>'vatios')::numeric), dep.tope), 0) else app.dato_reloj(dep.id, (x->>'velocidad')::numeric, seg) end;
    select esfuerzo into e from app.deporte_met where deporte = dep.id and texto is not null and (intensidad = x->>'intensidad' or defecto) order by (intensidad = x->>'intensidad') desc nulls last limit 1;
    begin
      n := app.insertar_actividad(u, dep.id, e, mins, f, md5('reloj:' || ext)::uuid, null, dt, true);
      insert into app.externas (usuario, externo, actividad) values (u, ext, n);
      perform app.recalcular(u, f); van := van + 1;
    exception when raise_exception then no := no + 1; -- fecha futura o más de 24 h en el día: no se carga
    end;
  end loop;
  return jsonb_build_object('cargadas', van, 'salteadas', no);
end $$;

-- ───────────── Conectar, consultar y desconectar ─────────────
create function public.conectar_reloj() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); c text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  -- un código nuevo reemplaza al anterior, que deja de servir
  insert into app.relojes (usuario, codigo_sha256) values (u, encode(sha256(convert_to(c, 'UTF8')), 'hex'))
  on conflict (usuario) do update set codigo_sha256 = excluded.codigo_sha256, creado = now(), visto = null;
  return jsonb_build_object('codigo', c);
end $$;

create function public.desconectar_reloj() returns void language plpgsql security definer set search_path = '' as $$
begin delete from app.relojes where usuario = app.usuario(); end $$;

create function public.mi_reloj() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := app.usuario();
begin
  return jsonb_build_object('desde', app.inscripcion(u), 'creado', (select creado from app.relojes where usuario = u), 'visto', (select visto from app.relojes where usuario = u),
    'traidas', (select count(*) from app.externas where usuario = u and actividad is not null),
    'ultima', (select app.actividad_json(a) from app.externas z join app.actividades a on a.id = z.actividad where z.usuario = u order by a.fecha desc, z.creada desc limit 1));
end $$;

-- Lo llama el conector de cada persona, con su código. Sin lista (null) solo responde desde qué día mirar.
-- Con lista, aunque venga vacía, quiere decir que Garmin contestó: recién ahí cuenta como señal.
drop function public.reloj(text, jsonb);
create function public.reloj(p_codigo text, p_actividades jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid; r jsonb;
begin
  select z.usuario into u from app.relojes z join app.perfiles p on p.id = z.usuario and p.estado = 'activo'
    where length(p_codigo) = 64 and z.codigo_sha256 = encode(sha256(convert_to(p_codigo, 'UTF8')), 'hex');
  if u is null then raise exception 'Este conector ya no está conectado a MOVE.'; end if;
  if coalesce(jsonb_typeof(p_actividades), 'null') = 'null' then return jsonb_build_object('cargadas', 0, 'salteadas', 0, 'desde', app.inscripcion(u)); end if;
  r := app.importar(u, p_actividades);
  update app.relojes set visto = now() where usuario = u;
  return r || jsonb_build_object('desde', app.inscripcion(u));
end $$;

create or replace function public.yo() returns jsonb language sql stable security definer set search_path = '' as $$
  select to_jsonb(p) - 'recordado' || jsonb_build_object('unidad', 'kcal', 'xp', app.xp_total(p.id), 'nivel', app.nivel(app.xp_total(p.id)), 'racha', app.racha(p.id),
      'reloj', exists (select 1 from app.relojes where usuario = p.id and visto is not null),
      'avisos', jsonb_build_object('clave', (select valor from app.ajustes where clave = 'aviso_clave_publica'), 'hora', (select max(hora) from app.avisos where usuario = p.id)))
  from app.perfiles p where p.id = auth.uid()
$$;

-- ───────────── Permisos ─────────────
alter table app.relojes enable row level security;
revoke all on app.relojes from public, anon, authenticated;
do $$ declare f record; begin
  for f in select p.oid::regprocedure s from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'app' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.s);
  end loop;
  for f in select p.oid::regprocedure s, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('conectar_reloj','desconectar_reloj','mi_reloj','reloj','yo') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.s);
    execute format('grant execute on function %s to %I', f.s, case when f.proname = 'reloj' then 'anon' else 'authenticated' end);
  end loop;
end $$;

commit;

select 'Listo: MOVE quedó actualizada.' as resultado;
