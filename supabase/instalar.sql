-- MOVE · Instalación completa de la base. Se corre UNA sola vez, en un proyecto de Supabase vacío.
-- Archivo generado con "npm run sql" a partir de supabase/migrations: no editarlo a mano.
-- Va todo junto en una transacción: si algo falla, no queda nada a medio instalar.
begin;

-- MOVE · 0001 · Tablas
-- Todo vive en el esquema privado "app", que la API de Supabase no expone.
-- La web solo puede llamar a las funciones públicas de 0003 y 0004.
create schema if not exists app;
revoke all on schema app from public, anon, authenticated;

-- Reglas de XP versionadas: cada actividad recuerda con qué versión se calculó.
create table app.reglas (
  version int primary key,
  activa boolean not null default false,
  valores jsonb not null,
  creada timestamptz not null default now()
);
create unique index una_regla_activa on app.reglas (activa) where activa;

create table app.ajustes (clave text primary key, valor text not null);

create table app.niveles (
  orden int primary key, nombre text not null, desde int not null unique, lema text not null
);

create table app.deportes (
  id text primary key,
  nombre text not null,
  categoria text not null,
  pose text not null,
  aerobico boolean not null default true,
  fuerza boolean not null default false,
  aproximado boolean not null default false,
  activo boolean not null default true,
  orden int not null default 100
);

-- Valores MET oficiales del Compendio 2024. No se editan: se citan con su código.
create table app.deporte_met (
  deporte text not null references app.deportes on delete cascade,
  esfuerzo text not null check (esfuerzo in ('suave','medio','fuerte')),
  met numeric(4,1) not null check (met between 1 and 25),
  codigo text not null,
  primary key (deporte, esfuerzo)
);

create table app.perfiles (
  id uuid primary key references auth.users on delete cascade,
  alias text not null check (alias ~ '^[[:alnum:]_.áéíóúüñÁÉÍÓÚÜÑ-]{3,20}$'),
  color text not null default 'indigo',
  pose text not null default 'correr',
  peso_kg numeric(5,1) check (peso_kg between 20 and 350),
  zona text not null default 'America/Argentina/Buenos_Aires',
  en_ranking boolean not null default false,
  comparte text not null default 'grupos' check (comparte in ('todos','grupos','nadie')),
  recordatorio boolean not null default true,
  recordado date,
  es_admin boolean not null default false,
  estado text not null default 'activo' check (estado in ('activo','suspendido')),
  creado timestamptz not null default now()
);
create unique index alias_unico on app.perfiles (lower(alias));

create table app.partidos (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  creador uuid not null references app.perfiles on delete cascade,
  deporte text not null references app.deportes,
  fecha date not null,
  creado timestamptz not null default now()
);

create table app.actividades (
  id uuid primary key default gen_random_uuid(),
  usuario uuid not null references app.perfiles on delete cascade,
  deporte text not null references app.deportes,
  esfuerzo text not null check (esfuerzo in ('suave','medio','fuerte')),
  minutos int not null check (minutos between 1 and 600),
  fecha date not null,
  met numeric(4,1) not null,
  kcal_activas numeric(8,1) not null,
  kcal_brutas numeric(8,1) not null,
  kcal_ref numeric(8,1) not null,   -- con 70 kg para todos: única que se usa en rankings
  regla int not null references app.reglas,
  partido uuid references app.partidos on delete set null,
  clave uuid not null,              -- evita que un doble toque cargue dos veces
  creada timestamptz not null default now(),
  unique (usuario, clave)
);
create index act_usuario_fecha on app.actividades (usuario, fecha desc);
create index act_fecha on app.actividades (fecha);

create table app.partido_jugadores (
  partido uuid not null references app.partidos on delete cascade,
  usuario uuid not null references app.perfiles on delete cascade,
  actividad uuid references app.actividades on delete cascade,
  confirmado boolean not null default false,
  primary key (partido, usuario)
);

-- Libro mayor de XP: nunca se edita ni se borra una línea; se corrige con otra.
create table app.xp (
  id bigint generated always as identity primary key,
  usuario uuid not null references app.perfiles on delete cascade,
  fecha date not null,
  puntos int not null check (puntos <> 0),
  motivo text not null check (motivo in ('actividad','dia','juntos','meta')),
  clave text not null,
  creado timestamptz not null default now()
);
create index xp_usuario_fecha on app.xp (usuario, fecha);
create index xp_clave on app.xp (usuario, clave);
create index xp_fecha on app.xp (fecha);

create table app.metas (
  id uuid primary key default gen_random_uuid(),
  usuario uuid not null references app.perfiles on delete cascade,
  periodo text not null check (periodo in ('semana','mes','anio')),
  inicio date not null,
  tipo text not null check (tipo in ('dias','minutos')),
  objetivo int not null check (objetivo > 0),
  estrellas int not null check (estrellas between 1 and 5),
  cumplida timestamptz,
  creada timestamptz not null default now(),
  unique (usuario, periodo, inicio)
);
-- Plantilla "la misma para todos los períodos"
create table app.metas_fijas (
  usuario uuid not null references app.perfiles on delete cascade,
  periodo text not null check (periodo in ('semana','mes','anio')),
  tipo text not null check (tipo in ('dias','minutos')),
  objetivo int not null check (objetivo > 0),
  desde date not null,
  primary key (usuario, periodo)
);

create table app.insignias (
  id text primary key, nombre text not null, detalle text not null, forma int not null, orden int not null
);
create table app.insignias_ganadas (
  usuario uuid not null references app.perfiles on delete cascade,
  insignia text not null references app.insignias,
  ganada timestamptz not null default now(),
  primary key (usuario, insignia)
);

create table app.grupos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (char_length(nombre) between 3 and 40),
  codigo text not null unique,
  publico boolean not null default false,
  tipo text not null default 'grupo' check (tipo in ('grupo','empresa')),
  color text not null default 'indigo',
  duenio uuid not null references app.perfiles on delete cascade,
  creado timestamptz not null default now()
);
create table app.grupo_miembros (
  grupo uuid not null references app.grupos on delete cascade,
  usuario uuid not null references app.perfiles on delete cascade,
  desde timestamptz not null default now(),
  primary key (grupo, usuario)
);
create index gm_usuario on app.grupo_miembros (usuario);

create table app.competencias (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (char_length(nombre) between 3 and 40),
  codigo text not null unique,
  tamanio int not null check (tamanio between 1 and 4),
  inicio date not null,
  fin date not null,
  publica boolean not null default false,
  duenio uuid not null references app.perfiles on delete cascade,
  creada timestamptz not null default now(),
  check (fin >= inicio and fin - inicio <= 366)
);
create table app.equipos (
  id uuid primary key default gen_random_uuid(),
  competencia uuid not null references app.competencias on delete cascade,
  nombre text not null check (char_length(nombre) between 2 and 30),
  creado timestamptz not null default now()
);
create unique index equipo_nombre on app.equipos (competencia, lower(nombre));
create table app.equipo_miembros (
  competencia uuid not null references app.competencias on delete cascade,
  equipo uuid not null references app.equipos on delete cascade,
  usuario uuid not null references app.perfiles on delete cascade,
  primary key (competencia, usuario)
);
create index em_equipo on app.equipo_miembros (equipo);

-- Un aplauso por persona y por actividad.
create table app.aplausos (
  actividad uuid not null references app.actividades on delete cascade,
  usuario uuid not null references app.perfiles on delete cascade,
  creado timestamptz not null default now(),
  primary key (actividad, usuario)
);
create index aplausos_usuario on app.aplausos (usuario);

-- Aviso diario: la dirección que da el navegador para despertar a ese dispositivo.
-- Solo se aceptan los servicios de Google, Apple, Mozilla y Microsoft: el script no llama a ninguna otra dirección.
create table app.avisos (
  endpoint text primary key check (char_length(endpoint) <= 1000
    and endpoint ~ '^https://([a-z0-9-]+\.)*(googleapis\.com|google\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)/'),
  usuario uuid not null references app.perfiles on delete cascade,
  hora int not null default 9 check (hora in (9, 13, 19)),
  enviado date,
  creado timestamptz not null default now()
);
create index avisos_usuario on app.avisos (usuario);

create table app.auditoria (
  id bigint generated always as identity primary key,
  admin uuid, accion text not null, detalle jsonb not null default '{}', creada timestamptz not null default now()
);

-- Doble candado: aunque alguien expusiera el esquema, sin políticas no se lee nada.
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'app' loop
    execute format('alter table app.%I enable row level security', t);
    execute format('revoke all on app.%I from public, anon, authenticated', t);
  end loop;
end $$;

-- MOVE · 0002 · Catálogo inicial
insert into app.reglas (version, activa, valores) values (1, true, '{
  "por_minuto": 2, "tope_minutos": 90, "tope_diario": 400,
  "factor": {"suave": 1.0, "medio": 1.15, "fuerte": 1.3},
  "dia_activo": 30, "dia_activo_minutos": 10,
  "meta_xp": {"semana": 40, "mes": 200, "anio": 1500},
  "dias_atras": 7, "peso_ref": 70
}');

insert into app.niveles values
 (1,'Primer paso',0,'Empezaste. Es la parte más difícil.'),
 (2,'En movimiento',500,'Ya no es casualidad.'),
 (3,'Explorador',2000,'Probás, mezclás, seguís.'),
 (4,'Constante',6000,'Tu semana ya tiene ritmo.'),
 (5,'Imparable',15000,'Nadie te tiene que recordar nada.'),
 (6,'Inspirador',35000,'Otros empiezan porque te ven.'),
 (7,'Leyenda del movimiento',75000,'Dejaste huella.');

insert into app.deportes (id,nombre,categoria,pose,aerobico,fuerza,aproximado,orden) values
 ('caminar','Caminar','Todos los días','caminar',true,false,false,1),
 ('correr','Correr','Aire libre','correr',true,false,false,2),
 ('futbol','Fútbol','Pelota','patada',true,false,false,3),
 ('futbol5','Fútbol 5','Pelota','patada',true,false,false,4),
 ('padel','Pádel','Raqueta','raqueta',true,false,true,5),
 ('pesas','Gimnasio / pesas','Fuerza','fuerza',false,true,false,6),
 ('bici','Bicicleta','Aire libre','bici',true,false,false,7),
 ('natacion','Natación','Agua','nadar',true,false,false,8),
 ('funcional','Funcional','Fuerza','fuerza',true,true,false,9),
 ('yoga','Yoga','Cuerpo y mente','yoga',false,false,false,10),
 ('tenis','Tenis','Raqueta','raqueta',true,false,false,11),
 ('basquet','Básquet','Pelota','salto',true,false,false,12),
 ('voley','Vóley','Pelota','salto',true,false,false,13),
 ('bailar','Bailar','Ritmo','baile',true,false,false,14),
 ('zumba','Zumba','Ritmo','baile',true,false,false,15),
 ('pilates','Pilates','Cuerpo y mente','yoga',false,false,false,16),
 ('hockey','Hockey','Pelota','golf',true,false,false,17),
 ('rugby','Rugby','Pelota','correr',true,false,false,18),
 ('handball','Handball','Pelota','salto',true,false,false,19),
 ('beach_voley','Beach vóley','Pelota','salto',true,false,false,20),
 ('boxeo','Boxeo','Combate','boxeo',true,false,false,21),
 ('marciales','Artes marciales','Combate','patada',true,false,false,22),
 ('hiit','HIIT','Fuerza','salto',true,true,false,23),
 ('calistenia','Calistenia','Fuerza','fuerza',false,true,false,24),
 ('bici_fija','Bici fija / spinning','Gimnasio','bici',true,false,false,25),
 ('eliptico','Elíptico','Gimnasio','caminar',true,false,false,26),
 ('remo','Remo ergómetro','Gimnasio','remo',true,false,false,27),
 ('escaleras','Subir escaleras','Todos los días','trepar',true,false,false,28),
 ('soga','Saltar la soga','Gimnasio','salto',true,false,false,29),
 ('aquagym','Aquagym','Agua','nadar',true,false,false,30),
 ('kayak','Kayak / canoa','Agua','remo',true,false,false,31),
 ('sup','Stand up paddle','Agua','remo',true,false,false,32),
 ('surf','Surf','Agua','patinar',true,false,false,33),
 ('senderismo','Senderismo','Aire libre','trepar',true,false,false,34),
 ('escalada','Escalada','Aire libre','trepar',true,true,false,35),
 ('patin','Patín / rollers','Aire libre','patinar',true,false,false,36),
 ('skate','Skate','Aire libre','patinar',true,false,false,37),
 ('esqui','Esquí / snowboard','Aire libre','patinar',true,false,false,38),
 ('caballo','Andar a caballo','Aire libre','bici',true,false,false,39),
 ('golf','Golf','Aire libre','golf',true,false,false,40),
 ('tenis_mesa','Ping pong','Raqueta','raqueta',true,false,false,41),
 ('badminton','Bádminton','Raqueta','raqueta',true,false,false,42),
 ('squash','Squash','Raqueta','raqueta',true,false,false,43),
 ('gimnasia','Gimnasia artística','Cuerpo y mente','yoga',true,false,false,44),
 ('frisbee','Ultimate frisbee','Pelota','salto',true,false,false,45),
 ('softbol','Sóftbol / béisbol','Pelota','golf',true,false,false,46),
 ('taichi','Tai chi','Cuerpo y mente','yoga',false,false,false,47),
 ('estirar','Estiramiento','Cuerpo y mente','yoga',false,false,false,48),
 ('huerta','Jardín y huerta','Todos los días','remo',true,false,false,49),
 ('limpieza','Limpiar la casa','Todos los días','remo',true,false,false,50);

-- (deporte, suave, código, medio, código, fuerte, código)
insert into app.deporte_met (deporte, esfuerzo, met, codigo)
select d, e.esfuerzo, e.met, e.codigo from (values
 ('caminar',2.8,'17152',3.8,'17190',4.8,'17200'),
 ('correr',7.5,'12020',8.5,'12030',9.3,'12050'),
 ('futbol',3.5,'15615',7.0,'15610',9.5,'15605'),
 ('futbol5',7.8,'15195',7.8,'15195',7.8,'15195'),
 ('padel',6.0,'15500',6.0,'15500',6.0,'15500'),
 ('pesas',3.5,'02054',5.0,'02052',6.0,'02050'),
 ('bici',4.3,'01015',7.0,'01016',9.0,'01017'),
 ('natacion',5.8,'18240',8.0,'18290',9.8,'18230'),
 ('funcional',3.5,'02034',5.0,'02035',7.5,'02040'),
 ('yoga',2.3,'02150',3.5,'02180',4.0,'02160'),
 ('tenis',5.0,'15695',6.8,'15675',8.0,'15676'),
 ('basquet',5.0,'15070',6.0,'15050',8.0,'15040'),
 ('voley',3.0,'15720',4.0,'15710',6.0,'15711'),
 ('bailar',3.0,'03040',4.5,'03025',9.8,'03031'),
 ('zumba',6.5,'02310',6.5,'02310',6.5,'02310'),
 ('pilates',1.8,'02103',2.8,'02105',2.8,'02105'),
 ('hockey',7.8,'15350',7.8,'15350',7.8,'15350'),
 ('rugby',6.3,'15562',6.3,'15562',8.3,'15560'),
 ('handball',8.0,'15330',8.0,'15330',8.0,'15330'),
 ('beach_voley',8.0,'15725',8.0,'15725',8.0,'15725'),
 ('boxeo',5.8,'15110',7.8,'15120',9.3,'15125'),
 ('marciales',5.3,'15425',5.3,'15425',10.3,'15430'),
 ('hiit',7.0,'02210',7.0,'02210',11.0,'02214'),
 ('calistenia',2.8,'02024',3.8,'02022',7.5,'02020'),
 ('bici_fija',5.0,'01216',6.8,'01200',9.0,'01270'),
 ('eliptico',5.0,'02048',5.0,'02048',9.0,'02049'),
 ('remo',5.0,'02071',7.5,'02072',11.0,'02073'),
 ('escaleras',4.5,'17133',6.8,'17131',9.3,'17134'),
 ('soga',8.3,'15552',11.8,'15551',12.3,'15550'),
 ('aquagym',3.8,'18356',5.5,'18355',7.5,'18358'),
 ('kayak',3.5,'18070',5.0,'18100',9.0,'18106'),
 ('sup',6.5,'18224',6.5,'18224',6.5,'18224'),
 ('surf',3.0,'18220',3.0,'18220',5.0,'18222'),
 ('senderismo',3.8,'17081',5.3,'17082',6.0,'17080'),
 ('escalada',5.8,'15537',7.3,'15535',8.8,'15534'),
 ('patin',7.0,'15590',7.5,'15591',9.8,'15592'),
 ('skate',5.0,'15580',5.0,'15580',6.0,'15582'),
 ('esqui',4.3,'19150',6.3,'19160',8.0,'19170'),
 ('caballo',3.8,'15400',5.5,'15370',5.8,'15390'),
 ('golf',3.5,'15290',4.3,'15265',4.5,'15255'),
 ('tenis_mesa',4.0,'15660',4.0,'15660',4.0,'15660'),
 ('badminton',5.5,'15030',7.0,'15020',9.0,'15025'),
 ('squash',7.3,'15652',7.3,'15652',12.0,'15650'),
 ('gimnasia',3.8,'15300',3.8,'15300',3.8,'15300'),
 ('frisbee',8.0,'15250',8.0,'15250',8.0,'15250'),
 ('softbol',5.0,'15620',5.0,'15620',5.0,'15620'),
 ('taichi',3.3,'15670',3.3,'15670',3.3,'15670'),
 ('estirar',2.3,'02101',2.3,'02101',2.3,'02101'),
 ('huerta',3.5,'08045',5.0,'08050',7.3,'08052'),
 ('limpieza',2.5,'05040',3.3,'05030',3.8,'05012')
) v(d,m1,c1,m2,c2,m3,c3)
cross join lateral (values ('suave',m1,c1),('medio',m2,c2),('fuerte',m3,c3)) e(esfuerzo,met,codigo);

insert into app.insignias values
 ('primera','Arrancaste','Cargaste tu primera actividad.',1,1),
 ('tres_dias','Tres en la semana','Te moviste 3 días en una misma semana.',2,2),
 ('racha7','Semana entera','Llegaste a una racha de 7 días activos.',3,3),
 ('racha30','Ya es costumbre','Llegaste a una racha de 30 días activos.',4,4),
 ('juntos1','De a dos','Confirmaste una actividad hecha con otra persona.',5,5),
 ('juntos10','Siempre hay equipo','Diez actividades compartidas y confirmadas.',6,6),
 ('variado5','Curioso','Probaste 5 deportes distintos.',7,7),
 ('variado10','Todoterreno','Probaste 10 deportes distintos.',8,8),
 ('horas10','Diez horas','Sumaste 10 horas de movimiento.',9,9),
 ('horas50','Cincuenta horas','Sumaste 50 horas de movimiento.',10,10),
 ('horas100','Cien horas','Sumaste 100 horas de movimiento.',11,11),
 ('oms','Semana recomendada','150 minutos equivalentes en una semana, lo que recomienda la OMS.',12,12),
 ('meta1','Lo dijiste, lo hiciste','Cumpliste tu primera meta.',13,13),
 ('meta5e','Diamante','Cumpliste una meta de 5 estrellas.',14,14);

-- MOVE · 0003 · Motor de XP (funciones internas, nadie las llama desde la web)

create function app.usuario() returns uuid language plpgsql stable security definer set search_path = '' as $$
declare u uuid := auth.uid(); e text;
begin
  if u is null then raise exception 'Tenés que ingresar para hacer esto.'; end if;
  select estado into e from app.perfiles where id = u;
  if e is null then raise exception 'Primero elegí tu alias.'; end if;
  if e <> 'activo' then raise exception 'Tu cuenta está suspendida. Escribinos si creés que es un error.'; end if;
  return u;
end $$;

create function app.hoy(u uuid) returns date language sql stable set search_path = '' as $$
  select (now() at time zone (select zona from app.perfiles where id = u))::date
$$;

create function app.codigo(largo int) returns text language plpgsql volatile set search_path = '' as $$
declare abc text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; b bytea; s text := '';
begin
  while length(s) < largo loop
    b := uuid_send(gen_random_uuid());
    s := s || substr(abc, 1 + get_byte(b, 0) % 31, 1) || substr(abc, 1 + get_byte(b, 1) % 31, 1)
           || substr(abc, 1 + get_byte(b, 2) % 31, 1) || substr(abc, 1 + get_byte(b, 3) % 31, 1);
  end loop;
  return substr(s, 1, largo);
end $$;

create function app.fin_periodo(p text, i date) returns date language sql immutable set search_path = '' as $$
  select case p when 'semana' then i + 6
                when 'mes' then (i + interval '1 month')::date - 1
                else (i + interval '1 year')::date - 1 end
$$;
create function app.inicio_periodo(p text, f date) returns date language sql immutable set search_path = '' as $$
  select date_trunc(case p when 'semana' then 'week' when 'mes' then 'month' else 'year' end, f::timestamp)::date
$$;

create function app.nivel(x int) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('orden', n.orden, 'nombre', n.nombre, 'lema', n.lema, 'desde', n.desde, 'hasta', s.desde,
    'siguiente', s.nombre,
    'paso', case when s.desde is null then 5 else least(5, 1 + (x - n.desde) * 5 / (s.desde - n.desde)) end)
  from app.niveles n left join app.niveles s on s.orden = n.orden + 1
  where n.desde <= greatest(x, 0) order by n.desde desc limit 1
$$;

create function app.xp_total(u uuid) returns int language sql stable set search_path = '' as $$
  select coalesce(sum(puntos), 0)::int from app.xp where usuario = u
$$;

-- Corazón del sistema: deja la suma de una clave en "esperado" agregando solo la diferencia.
-- Llamarla dos veces no duplica nada; bajar el esperado genera la reversión.
create function app.ajustar_xp(u uuid, k text, f date, m text, esperado int) returns void
language plpgsql set search_path = '' as $$
declare actual int; orig date;
begin
  select coalesce(sum(puntos), 0), min(fecha) into actual, orig from app.xp where usuario = u and clave = k;
  if esperado <> actual then
    insert into app.xp (usuario, fecha, puntos, motivo, clave) values (u, coalesce(orig, f), esperado - actual, m, k);
  end if;
end $$;

create function app.xp_base(regla int, esfuerzo text, minutos int) returns int language sql stable set search_path = '' as $$
  select round(least(minutos, (valores->>'tope_minutos')::int) * (valores->>'por_minuto')::numeric
             * (valores->'factor'->>esfuerzo)::numeric)::int
  from app.reglas where version = regla
$$;

create function app.dias_activos(u uuid, d date, h date) returns table (fecha date, minutos int)
language sql stable set search_path = '' as $$
  select a.fecha, sum(a.minutos)::int from app.actividades a
  where a.usuario = u and a.fecha between d and h group by a.fecha having sum(a.minutos) >= (select (valores->>'dia_activo_minutos')::int from app.reglas where activa)
$$;

create function app.progreso_meta(u uuid, p text, i date, t text) returns int language sql stable set search_path = '' as $$
  select case t
    when 'dias' then (select count(*)::int from app.dias_activos(u, i, app.fin_periodo(p, i)))
    else (select coalesce(sum(minutos), 0)::int from app.actividades where usuario = u and fecha between i and app.fin_periodo(p, i)) end
$$;

-- Más exigente = más estrellas. Días: proporción del período. Minutos: equivalente semanal.
create function app.estrellas(p text, i date, t text, objetivo int) returns int language sql immutable set search_path = '' as $$
  with d as (select (app.fin_periodo(p, i) - i + 1)::numeric dias)
  select case when t = 'dias' then
      case when objetivo / dias < 0.25 then 1 when objetivo / dias < 0.45 then 2
           when objetivo / dias < 0.60 then 3 when objetivo / dias < 0.80 then 4 else 5 end
    else
      case when objetivo * 7 / dias < 75 then 1 when objetivo * 7 / dias < 149.5 then 2
           when objetivo * 7 / dias < 225 then 3 when objetivo * 7 / dias < 300 then 4 else 5 end
    end from d
$$;

create function app.asegurar_metas(u uuid, f date) returns void language sql set search_path = '' as $$
  insert into app.metas (usuario, periodo, inicio, tipo, objetivo, estrellas)
  select u, mf.periodo, i, mf.tipo, o, app.estrellas(mf.periodo, i, mf.tipo, o)
  from app.metas_fijas mf
  cross join lateral (select app.inicio_periodo(mf.periodo, f) i) a
  cross join lateral (select case when mf.tipo = 'dias' then least(mf.objetivo, app.fin_periodo(mf.periodo, i) - i + 1) else mf.objetivo end o) b
  where mf.usuario = u and i >= mf.desde
  on conflict (usuario, periodo, inicio) do nothing
$$;

create function app.evaluar_metas(u uuid, f date) returns void language plpgsql set search_path = '' as $$
declare m record; ok boolean; premio int;
begin
  perform app.asegurar_metas(u, f);
  for m in select * from app.metas where usuario = u and inicio = app.inicio_periodo(periodo, f) loop
    ok := app.progreso_meta(u, m.periodo, m.inicio, m.tipo) >= m.objetivo;
    select (valores->'meta_xp'->>m.periodo)::int * m.estrellas into premio from app.reglas where activa;
    -- una meta ya cumplida conserva el premio con el que se cumplió
    if ok and m.cumplida is null then
      perform app.ajustar_xp(u, 'meta:'||m.periodo||':'||m.id, f, 'meta', premio);
      update app.metas set cumplida = now() where id = m.id;
    elsif not ok and m.cumplida is not null then
      perform app.ajustar_xp(u, 'meta:'||m.periodo||':'||m.id, f, 'meta', 0);
      update app.metas set cumplida = null where id = m.id;
    end if;
  end loop;
end $$;

-- Racha: días activos seguidos, con un descanso por semana que no la corta. Hoy nunca la corta.
create function app.racha(u uuid) returns int language plpgsql stable set search_path = '' as $$
declare h date := app.hoy(u); d date; prim date; n int := 0; usado date := null; act date[];
begin
  select array_agg(fecha), min(fecha) into act, prim from app.dias_activos(u, h - 800, h);
  if act is null then return 0; end if;
  d := case when h = any(act) then h else h - 1 end;
  while d >= prim loop
    if d = any(act) then n := n + 1;
    elsif usado is distinct from date_trunc('week', d::timestamp)::date then usado := date_trunc('week', d::timestamp)::date;
    else exit; end if;
    d := d - 1;
  end loop;
  return n;
end $$;

create function app.salud_semana(u uuid, i date) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'equivalentes', coalesce(sum(case when d.aerobico and a.met >= 6 then a.minutos * 2 when d.aerobico and a.met >= 3 then a.minutos else 0 end), 0),
    'mmeth', round(coalesce(sum(case when d.aerobico then (a.met - 1) * a.minutos / 60 else 0 end), 0), 1),
    'dias_fuerza', count(distinct a.fecha) filter (where d.fuerza),
    'minutos', coalesce(sum(a.minutos), 0),
    'metmin', round(coalesce(sum(a.met * a.minutos), 0)),
    'kcal', round(coalesce(sum(a.kcal_activas), 0)))
  from app.actividades a join app.deportes d on d.id = a.deporte
  where a.usuario = u and a.fecha between i and i + 6
$$;

create function app.dar_insignias(u uuid, f date) returns void language plpgsql set search_path = '' as $$
declare r int := app.racha(u); mins int; dep int; jun int; g text[] := '{}';
begin
  select coalesce(sum(minutos), 0), count(distinct deporte) into mins, dep from app.actividades where usuario = u;
  select count(*) into jun from (select clave from app.xp where usuario = u and motivo = 'juntos' group by clave having sum(puntos) > 0) s;
  if mins > 0 then g := g || 'primera'::text; end if;
  if (select count(*) from app.dias_activos(u, app.inicio_periodo('semana', f), app.inicio_periodo('semana', f) + 6)) >= 3 then g := g || 'tres_dias'::text; end if;
  if r >= 7 then g := g || 'racha7'::text; end if;
  if r >= 30 then g := g || 'racha30'::text; end if;
  if jun >= 1 then g := g || 'juntos1'::text; end if;
  if jun >= 10 then g := g || 'juntos10'::text; end if;
  if dep >= 5 then g := g || 'variado5'::text; end if;
  if dep >= 10 then g := g || 'variado10'::text; end if;
  if mins >= 600 then g := g || 'horas10'::text; end if;
  if mins >= 3000 then g := g || 'horas50'::text; end if;
  if mins >= 6000 then g := g || 'horas100'::text; end if;
  if (app.salud_semana(u, app.inicio_periodo('semana', f))->>'equivalentes')::int >= 150 then g := g || 'oms'::text; end if;
  if exists (select 1 from app.metas where usuario = u and cumplida is not null) then g := g || 'meta1'::text; end if;
  if exists (select 1 from app.metas where usuario = u and cumplida is not null and estrellas = 5) then g := g || 'meta5e'::text; end if;
  insert into app.insignias_ganadas (usuario, insignia) select u, unnest(g) on conflict do nothing;
end $$;

-- Recalcula un día completo de una persona. Es la única puerta por la que entra XP.
create function app.recalcular(u uuid, f date) returns void language plpgsql set search_path = '' as $$
declare a record; base int; acum int := 0; mins int := 0; comun int; v jsonb; bono int;
begin
  perform pg_advisory_xact_lock(hashtext('xp:' || u));
  select valores into v from app.reglas where activa;
  for a in select * from app.actividades where usuario = u and fecha = f order by creada, id loop
    base := greatest(0, least(app.xp_base(a.regla, a.esfuerzo, a.minutos), (v->>'tope_diario')::int - acum));
    acum := acum + base; mins := mins + a.minutos;
    perform app.ajustar_xp(u, 'act:' || a.id, f, 'actividad', base);
    bono := 0;
    if a.partido is not null and exists (select 1 from app.partido_jugadores where actividad = a.id and confirmado) then
      select max(o.minutos) into comun from app.partido_jugadores j join app.actividades o on o.id = j.actividad
        where j.partido = a.partido and j.usuario <> u and j.confirmado;
      if comun is not null then bono := least(base, app.xp_base(a.regla, a.esfuerzo, least(a.minutos, comun))); end if;
    end if;
    perform app.ajustar_xp(u, 'jun:' || a.id, f, 'juntos', bono);
  end loop;
  perform app.ajustar_xp(u, 'dia:' || f, f, 'dia', case when mins >= (v->>'dia_activo_minutos')::int then (v->>'dia_activo')::int else 0 end);
  perform app.evaluar_metas(u, f);
  perform app.dar_insignias(u, f);
end $$;

create function app.comparten_grupo(a uuid, b uuid) returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from app.grupo_miembros x join app.grupo_miembros y on y.grupo = x.grupo where x.usuario = a and y.usuario = b)
$$;
create function app.puede_ver(quien uuid, a uuid) returns boolean language sql stable set search_path = '' as $$
  select quien = a or exists (select 1 from app.perfiles p where p.id = a and p.estado = 'activo'
    and (p.comparte = 'todos' or (p.comparte = 'grupos' and app.comparten_grupo(quien, a))))
$$;

create function app.ficha(u uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', id, 'alias', alias, 'color', color, 'pose', pose) from app.perfiles where id = u
$$;

create function app.actividad_json(a app.actividades) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', a.id, 'deporte', a.deporte, 'nombre', d.nombre, 'pose', d.pose, 'esfuerzo', a.esfuerzo,
    'minutos', a.minutos, 'fecha', a.fecha, 'met', a.met, 'kcal', round(a.kcal_activas), 'kcal_brutas', round(a.kcal_brutas),
    'xp', (select coalesce(sum(puntos), 0) from app.xp where usuario = a.usuario and clave in ('act:'||a.id, 'jun:'||a.id)),
    'juntos', (select coalesce(sum(puntos), 0) > 0 from app.xp where usuario = a.usuario and clave = 'jun:'||a.id),
    'partido', (select codigo from app.partidos where id = a.partido))
  from app.deportes d where d.id = a.deporte
$$;

create function app.insertar_actividad(u uuid, d text, e text, mins int, f date, k uuid, p uuid) returns uuid
language plpgsql set search_path = '' as $$
declare m numeric; kg numeric; r int; v jsonb; nuevo uuid; h date := app.hoy(u);
begin
  select version, valores into r, v from app.reglas where activa;
  if mins is null or mins < 1 or mins > 600 then raise exception 'El tiempo tiene que estar entre 1 minuto y 10 horas.'; end if;
  if f > h then raise exception 'Todavía no llegó ese día.'; end if;
  if f < h - (v->>'dias_atras')::int then raise exception 'Podés cargar hasta % días para atrás.', v->>'dias_atras'; end if;
  if (select coalesce(sum(minutos), 0) + mins from app.actividades where usuario = u and fecha = f) > 1440 then
    raise exception 'Ese día ya suma más de 24 horas de actividad.'; end if;
  select dm.met into m from app.deporte_met dm join app.deportes dd on dd.id = dm.deporte where dm.deporte = d and dm.esfuerzo = e and dd.activo;
  if m is null then raise exception 'Elegí un deporte y un esfuerzo de la lista.'; end if;
  select coalesce(peso_kg, (v->>'peso_ref')::numeric) into kg from app.perfiles where id = u;
  insert into app.actividades (usuario, deporte, esfuerzo, minutos, fecha, met, kcal_activas, kcal_brutas, kcal_ref, regla, partido, clave)
  values (u, d, e, mins, f, m, greatest(m - 1, 0) * 3.5 * kg * mins / 200, m * 3.5 * kg * mins / 200,
          greatest(m - 1, 0) * 3.5 * (v->>'peso_ref')::numeric * mins / 200, r, p, k)
  on conflict (usuario, clave) do nothing returning id into nuevo;
  return nuevo;
end $$;

do $$ declare f record; begin
  for f in select p.oid::regprocedure s from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'app' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.s);
  end loop;
end $$;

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

-- MOVE · 0006 · Se compite por calorías, y la intensidad sale de datos concretos (distancia, vatios o qué se hizo).
-- El libro app.xp sigue siendo la única cuenta de puntos, con las mismas funciones: desde acá, 1 punto = 1 kcal.
do $$ begin
  if to_regclass('app.planes') is null then raise exception 'Falta la actualización anterior: pegá primero actualizar-0005.sql y después este archivo.'; end if;
  if exists (select 1 from information_schema.columns where table_schema = 'app' and table_name = 'actividades' and column_name = 'dato') then raise exception 'Esta actualización ya está hecha: no hace falta pegarla de nuevo.'; end if;
end $$;

-- Cambia una línea de una función ya instalada; si la línea no está, frena todo en vez de seguir a medias.
create function app.parche(fn text, viejo text, nuevo text) returns void language plpgsql set search_path = '' as $$
declare d text; begin
  select pg_get_functiondef(p.oid) into d from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname || '.' || p.proname = fn;
  if d is null or position(viejo in d) = 0 then raise exception 'No se pudo actualizar %: avisá antes de seguir.', fn; end if;
  execute replace(d, viejo, nuevo);
end $$;

-- ───────────── Reglas: sin factores, topes ni premios ─────────────
update app.reglas set activa = false where activa;
insert into app.reglas (version, activa, valores)
  select max(version) + 1, true, '{"unidad": "kcal", "dia_activo_minutos": 10, "dias_atras": 7, "peso_ref": 70}' from app.reglas;

-- ───────────── Intensidad: opciones que se pueden comprobar ─────────────
-- medida: qué dato se pide · tope: el máximo creíble de km/h, metros por minuto o vatios · nota: cómo contar el tiempo
alter table app.deportes add column medida text check (medida in ('km','m','w')), add column tope numeric(6,1), add column nota text;
update app.deportes d set medida = v.m, tope = v.t from (values ('caminar','km',9), ('correr','km',24), ('bici','km',60), ('patin','km',45), ('natacion','m',120), ('bici_fija','w',500), ('remo','w',600)) v(id, m, t) where d.id = v.id;
update app.deportes set nota = 'Contá solo el tiempo bajando, sin la fila ni la aerosilla.' where id = 'esqui';
update app.deportes set nota = 'Contá el tiempo de juego, sin el entretiempo ni las pausas largas.' where categoria in ('Pelota','Raqueta');
update app.deportes set nota = 'Contá la rutina con sus descansos normales, sin las charlas largas.' where categoria = 'Fuerza';

-- desde: a partir de qué km/h, m/min o vatios vale esa fila. Las filas sin texto son las de antes (suave, medio, fuerte): quedan para el historial.
alter table app.deporte_met drop constraint deporte_met_esfuerzo_check;
alter table app.deporte_met add column texto text, add column detalle text, add column orden int not null default 0, add column desde numeric(5,1), add column defecto boolean not null default false;
alter table app.actividades drop constraint actividades_esfuerzo_check;
alter table app.actividades add column dato numeric(8,2) check (dato > 0);   -- km, metros o vatios, según el deporte

-- Ritmos medidos. El corte es la velocidad más baja de cada fila del Compendio (millas por hora pasadas a km/h).
insert into app.deporte_met (deporte, esfuerzo, met, codigo, desde)
select d, 'r' || c, m, c, v from (values
  ('caminar',0,2.3,'17151'),('caminar',3.2,2.8,'17152'),('caminar',4.0,3.0,'17170'),('caminar',4.5,3.8,'17190'),('caminar',5.6,4.8,'17200'),('caminar',6.4,5.5,'17220'),('caminar',7.2,7.0,'17230'),('caminar',8.0,8.5,'17231'),
  ('correr',0,3.3,'12026'),('correr',6.4,6.5,'12028'),('correr',6.9,7.8,'12029'),('correr',8.0,8.5,'12030'),('correr',8.8,9.0,'12045'),('correr',9.6,9.3,'12050'),('correr',10.7,10.5,'12060'),('correr',11.2,11.0,'12070'),
  ('correr',12.0,11.8,'12080'),('correr',12.8,12.0,'12090'),('correr',13.8,12.5,'12100'),('correr',14.4,13.0,'12110'),('correr',14.9,14.8,'12115'),('correr',17.7,16.8,'12130'),('correr',19.3,18.5,'12132'),('correr',20.9,19.8,'12134'),('correr',22.5,23.0,'12135'),
  ('bici',0,3.5,'01018'),('bici',8.9,4.0,'01010'),('bici',15.1,5.8,'01019'),('bici',16.0,6.8,'01020'),('bici',19.3,8.0,'01030'),('bici',22.5,10.0,'01040'),('bici',25.7,12.0,'01050'),('bici',32.2,16.8,'01060'),
  ('patin',0,7.0,'15590'),('patin',14.4,7.5,'15591'),('patin',17.7,9.8,'15592'),('patin',21.0,12.3,'15593'),('patin',24.0,15.5,'15594'),
  ('natacion',0,5.8,'18292'),('natacion',45.0,8.0,'18290'),('natacion',68.0,10.5,'18280'),('natacion',82.0,14.5,'18294'),
  ('bici_fija',0,3.5,'01210'),('bici_fija',50,4.0,'01214'),('bici_fija',60,5.0,'01216'),('bici_fija',70,5.8,'01218'),('bici_fija',90,6.0,'01220'),('bici_fija',101,6.8,'01224'),('bici_fija',126,8.0,'01228'),('bici_fija',151,10.3,'01232'),
  ('bici_fija',200,10.8,'01236'),('bici_fija',230,12.5,'01240'),('bici_fija',270,13.8,'01244'),('bici_fija',325,16.3,'01248'),
  ('remo',0,5.0,'02071'),('remo',100,7.5,'02072'),('remo',150,11.0,'02073'),('remo',200,14.0,'02074')) v(d, v, m, c);

-- Lo que se hizo, con palabras que cualquiera puede comprobar. "Podías charlar / solo palabras sueltas" es la prueba del habla de los CDC.
insert into app.deporte_met (deporte, esfuerzo, met, codigo, texto, detalle, orden, defecto)
select d, 'o' || c, m, c, t, x, row_number() over (), f from (values
  ('caminar',3.0,'17165','Paseo con el perro','Con sus paradas',false),
  ('caminar',3.5,'17160','Paseo','Por gusto, sin apuro',false),
  ('caminar',4.0,'17270','Para llegar a algún lado','Al trabajo, a clase, a hacer un trámite',true),
  ('caminar',5.3,'17034','Con subidas suaves','A buen paso',false),
  ('correr',6.0,'12010','Troté y caminé','Menos de 10 minutos seguidos de trote',false),
  ('correr',7.5,'12020','Trote','Podías decir frases cortas',true),
  ('correr',10.5,'12145','Corrida','Solo te salían palabras sueltas',false),
  ('bici',4.3,'01015','Tranquilo','Podías charlar todo el camino',false),
  ('bici',7.0,'01016','A buen ritmo','Podías decir frases cortas',true),
  ('bici',9.0,'01017','Exigente','Solo te salían palabras sueltas',false),
  ('bici',8.5,'01009','Mountain bike','Por sendero o montaña',false),
  ('patin',7.0,'15590','Patinada','Si no mediste la distancia',true),
  ('natacion',6.0,'18310','En la pileta, sin contar','Nadar por gusto, no largos seguidos',true),
  ('natacion',6.0,'18300','En lago, mar o río','Nadar en aguas abiertas',false),
  ('bici_fija',6.8,'01200','Bici fija','Si el tablero no muestra los vatios',true),
  ('bici_fija',9.0,'01270','Clase de spinning','Con música y alguien que la guía',false),
  ('remo',5.0,'02071','A ritmo cómodo','Podías charlar',true),
  ('remo',7.3,'02070','Exigente','Solo te salían palabras sueltas',false),
  ('futbol',3.5,'15615','Fútbol caminado','La versión en la que no se corre',false),
  ('futbol',7.0,'15610','Partido entre amigos','Un picado, sin nada en juego',true),
  ('futbol',9.5,'15605','Partido de torneo','Por los puntos, a fondo',false),
  ('futbol5',7.8,'15195','Partido',null,true),
  ('padel',6.0,'15500','Partido',null,true),
  ('pesas',3.5,'02054','Rutina con varios ejercicios','Series de 8 a 15 repeticiones, con descanso',true),
  ('pesas',5.0,'02052','Sentadillas o peso muerto','Fueron lo principal de la rutina',false),
  ('pesas',5.8,'02055','En circuito','De un ejercicio a otro, casi sin parar',false),
  ('pesas',6.0,'02050','Mucho peso','Powerlifting o culturismo, a esfuerzo alto',false),
  ('funcional',3.5,'02034','Clase tranquila','Podías charlar mientras trabajabas',false),
  ('funcional',5.0,'02035','Clase común','Podías decir frases cortas',true),
  ('funcional',6.0,'02032','Con el peso del cuerpo','Circuito sin pesas',false),
  ('funcional',7.5,'02040','Con pesas y sin pausa','Solo te salían palabras sueltas',false),
  ('yoga',2.3,'02150','Hatha','Posturas quietas y respiración',true),
  ('yoga',2.7,'02185','Vinyasa','Una postura fluye hacia la otra',false),
  ('yoga',3.5,'02180','Saludos al sol','La secuencia, repetida',false),
  ('yoga',4.0,'02160','Power yoga','Fuerza y ritmo',false),
  ('tenis',5.0,'15695','Peloteo o clase','Sin jugar un partido',false),
  ('tenis',6.0,'15680','Partido de dobles',null,true),
  ('tenis',8.0,'15690','Partido de singles',null,false),
  ('basquet',5.0,'15070','Tiros al aro',null,false),
  ('basquet',6.0,'15050','Práctica suelta','Sin jugar un partido',true),
  ('basquet',8.0,'15040','Partido',null,false),
  ('basquet',9.3,'15072','Entrenamiento con ejercicios','Pasadas, defensa, repeticiones',false),
  ('voley',3.0,'15720','Entre amigos','Un partido recreativo',false),
  ('voley',4.0,'15710','Entrenamiento o partido común',null,true),
  ('voley',6.0,'15711','Partido de torneo','En gimnasio, por los puntos',false),
  ('bailar',3.0,'03040','Lento, en pareja','Vals, bolero, tango',false),
  ('bailar',4.3,'03072','En una fiesta',null,true),
  ('bailar',4.5,'03025','Salsa, merengue, flamenco',null,false),
  ('bailar',5.0,'03010','Clase de danza','Clásica, jazz o contemporánea',false),
  ('bailar',9.8,'03031','A fondo','Folclore o boliche: solo te salían palabras sueltas',false),
  ('zumba',5.5,'02315','En casa, con un video',null,false),
  ('zumba',6.5,'02310','En una clase',null,true),
  ('pilates',1.8,'02103','Clásico, en colchoneta',null,false),
  ('pilates',2.8,'02105','Clase general','Si no sabés cuál, es esta',true),
  ('hockey',7.8,'15350','Partido',null,true),
  ('rugby',6.3,'15562','Tocata','Sin tackle',false),
  ('rugby',8.3,'15560','Partido','Con tackle',true),
  ('handball',8.0,'15330','Partido',null,true),
  ('beach_voley',8.0,'15725','Partido',null,true),
  ('boxeo',5.8,'15110','Bolsa, con pausas',null,true),
  ('boxeo',7.0,'15113','Bolsa sin parar','Cerca de 1 golpe por segundo',false),
  ('boxeo',7.8,'15120','Sparring','Con otra persona',false),
  ('boxeo',8.5,'15115','Bolsa rápida','Cerca de 2 golpes por segundo',false),
  ('boxeo',9.3,'15125','Rounds de entrenamiento','Como en una pelea, sin rival',false),
  ('marciales',5.3,'15425','Práctica lenta','Técnica, o recién empezás',true),
  ('marciales',7.3,'15457','Kickboxing',null,false),
  ('marciales',10.3,'15430','Clase a buen ritmo','Judo, karate, taekwondo, muay thai',false),
  ('hiit',7.0,'02210','Intervalos moderados','Podías decir frases cortas',true),
  ('hiit',11.0,'02214','Tabata, burpees, saltos','Solo te salían palabras sueltas',false),
  ('calistenia',2.8,'02024','Abdominales y planchas',null,false),
  ('calistenia',3.8,'02022','Flexiones, dominadas, estocadas','Con descanso entre series',true),
  ('calistenia',7.5,'02020','Burpees, saltos, sin pausa','Solo te salían palabras sueltas',false),
  ('eliptico',5.0,'02048','A ritmo cómodo','Podías charlar',true),
  ('eliptico',9.0,'02049','Exigente','Solo te salían palabras sueltas',false),
  ('escaleras',4.5,'17133','Despacio',null,false),
  ('escaleras',6.8,'17131','A paso normal',null,true),
  ('escaleras',7.5,'17138','Subir y bajar, varias veces',null,false),
  ('escaleras',9.3,'17134','Rápido','De a un escalón, sin parar',false),
  ('soga',8.3,'15552','Menos de 100 saltos por minuto','Contá 15 segundos y multiplicá por 4',true),
  ('soga',11.8,'15551','De 100 a 120 por minuto','Casi 2 saltos por segundo',false),
  ('soga',12.3,'15550','Más de 120 por minuto','2 saltos por segundo, o más',false),
  ('aquagym',3.8,'18356','Con resistencia','Flotadores o pesas de agua, sin apuro',false),
  ('aquagym',5.5,'18355','Clase común',null,true),
  ('aquagym',7.5,'18358','Clase intensa','Solo te salían palabras sueltas',false),
  ('kayak',3.5,'18070','Paseo',null,true),
  ('kayak',5.0,'18100','A ritmo sostenido',null,false),
  ('kayak',9.0,'18106','Slalom','Entre boyas',false),
  ('kayak',13.5,'18104','Regata','Compitiendo',false),
  ('sup',6.5,'18224','Remada',null,true),
  ('surf',3.0,'18220','Sesión común','Con la espera entre olas',true),
  ('surf',5.0,'18222','Competencia',null,false),
  ('senderismo',3.8,'17081','Paseo por el campo','Lento y sin carga',false),
  ('senderismo',5.3,'17082','A paso normal','Sin carga',true),
  ('senderismo',7.0,'17035','Con cuestas','Subidas marcadas, a buen paso',false),
  ('senderismo',7.8,'17012','Travesía con mochila','Mochila de un día',false),
  ('escalada',5.8,'15537','Vía fácil o media',null,true),
  ('escalada',7.3,'15535','Vía difícil',null,false),
  ('escalada',8.8,'15534','Boulder','Bloques, sin cuerda',false),
  ('skate',5.0,'15580','Sesión común',null,true),
  ('skate',6.0,'15582','Competencia','O entrenando para una',false),
  ('esqui',4.3,'19150','Bajadas tranquilas','Podías charlar',false),
  ('esqui',6.3,'19160','Bajadas a buen ritmo','Podías decir frases cortas',true),
  ('esqui',8.0,'19170','Bajadas exigentes','Solo te salían palabras sueltas',false),
  ('esqui',8.5,'19090','Esquí de fondo','En terreno parejo, a ritmo medio',false),
  ('caballo',3.8,'15400','Al paso',null,true),
  ('caballo',5.8,'15390','Al trote',null,false),
  ('caballo',7.3,'15395','Al galope',null,false),
  ('caballo',9.0,'15402','Con saltos',null,false),
  ('golf',3.5,'15290','En carrito',null,false),
  ('golf',4.3,'15265','Caminando con la bolsa al hombro',null,true),
  ('golf',4.5,'15285','Caminando y tirando del carro',null,false),
  ('tenis_mesa',4.0,'15660','Partido',null,true),
  ('badminton',5.5,'15030','Entre amigos',null,true),
  ('badminton',7.0,'15020','Entrenamiento de competencia',null,false),
  ('badminton',9.0,'15025','Partido de torneo',null,false),
  ('squash',7.3,'15652','Peloteo o partido tranquilo',null,true),
  ('squash',12.0,'15650','Partido a fondo','Solo te salían palabras sueltas',false),
  ('gimnasia',3.8,'15300','Clase',null,true),
  ('frisbee',3.0,'15240','Pasarse el disco',null,false),
  ('frisbee',8.0,'15250','Partido de ultimate',null,true),
  ('softbol',4.0,'15625','Práctica',null,false),
  ('softbol',5.0,'15620','Partido',null,true),
  ('softbol',6.0,'15640','Partido, lanzando',null,false),
  ('taichi',3.3,'15670','Clase',null,true),
  ('estirar',2.3,'02101','Estiramiento',null,true),
  ('huerta',3.8,'08245','Jardinería en general','Plantar, podar, trasplantar',true),
  ('huerta',4.5,'08240','Sacar yuyos',null,false),
  ('huerta',5.0,'08050','Cavar o puntear la tierra',null,false),
  ('huerta',7.3,'08052','Cavar sin parar','Solo te salían palabras sueltas',false),
  ('limpieza',2.5,'05040','Ordenar','Tender camas, sacar la basura',false),
  ('limpieza',3.3,'05030','Limpiar la casa',null,true),
  ('limpieza',3.8,'05012','Barrer rápido',null,false),
  ('limpieza',6.5,'05132','Fregar de rodillas','Pisos o baño, con fuerza',false)) v(d, m, c, t, x, f);

create or replace function public.catalogo() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'deportes', (select jsonb_agg(to_jsonb(d) || jsonb_build_object(
        'met', (select jsonb_object_agg(esfuerzo, jsonb_build_object('valor', met, 'codigo', codigo)) from app.deporte_met where deporte = d.id and esfuerzo in ('suave','medio','fuerte')),
        'opciones', (select jsonb_agg(jsonb_build_object('id', esfuerzo, 'texto', texto, 'detalle', detalle, 'met', met, 'codigo', codigo, 'defecto', defecto) order by orden) from app.deporte_met where deporte = d.id and texto is not null),
        'ritmos', (select jsonb_agg(jsonb_build_object('id', esfuerzo, 'desde', desde, 'met', met, 'codigo', codigo) order by desde) from app.deporte_met where deporte = d.id and desde is not null)) order by d.orden) from app.deportes d where d.activo),
    'niveles', (select jsonb_agg(to_jsonb(n) order by orden) from app.niveles n),
    'insignias', (select jsonb_agg(to_jsonb(i) order by orden) from app.insignias i),
    'reglas', (select valores from app.reglas where activa))
$$;

-- ───────────── Cargar: con un dato medido, el ritmo lo decide el servidor ─────────────
drop function app.insertar_actividad(uuid, text, text, int, date, uuid, uuid);
create function app.insertar_actividad(u uuid, d text, e text, mins int, f date, k uuid, p uuid, dt numeric default null) returns uuid
language plpgsql set search_path = '' as $$
declare m numeric; kg numeric; r int; v jsonb; nuevo uuid; h date := app.hoy(u); dep app.deportes; ritmo numeric;
begin
  select version, valores into r, v from app.reglas where activa;
  if mins is null or mins < 1 or mins > 600 then raise exception 'El tiempo tiene que estar entre 1 minuto y 10 horas.'; end if;
  if f > h then raise exception 'Todavía no llegó ese día.'; end if;
  if f < h - (v->>'dias_atras')::int then raise exception 'Podés cargar hasta % días para atrás.', v->>'dias_atras'; end if;
  if (select coalesce(sum(minutos), 0) + mins from app.actividades where usuario = u and fecha = f) > 1440 then
    raise exception 'Ese día ya suma más de 24 horas de actividad.'; end if;
  select * into dep from app.deportes where id = d and activo;
  if dep.id is null then raise exception 'Elegí una actividad de la lista.'; end if;
  if dt is not null and dep.medida is not null then
    ritmo := case dep.medida when 'km' then dt * 60 / mins when 'm' then dt / mins else dt end;
    if dt <= 0 or ritmo > dep.tope then
      raise exception '%', case when dep.medida = 'w' then 'Revisá los vatios: ese número no parece posible.'
        when d = 'caminar' and ritmo <= 24 and dt > 0 then 'A esa velocidad ya no es caminar. Revisá los números o cargala como Correr.'
        else 'Esa distancia no entra en ese tiempo. Revisá los dos números.' end; end if;
    select esfuerzo, met into e, m from app.deporte_met where deporte = d and desde <= ritmo order by desde desc limit 1;
  else
    dt := null;
    select met into m from app.deporte_met where deporte = d and esfuerzo = e and desde is null;
    if m is null then raise exception 'Elegí cómo fue, de la lista.'; end if;
  end if;
  select coalesce(peso_kg, (v->>'peso_ref')::numeric) into kg from app.perfiles where id = u;
  insert into app.actividades (usuario, deporte, esfuerzo, minutos, fecha, met, kcal_activas, kcal_brutas, kcal_ref, regla, partido, clave, dato)
  values (u, d, e, mins, f, m, greatest(m - 1, 0) * 3.5 * kg * mins / 200, m * 3.5 * kg * mins / 200,
          greatest(m - 1, 0) * 3.5 * (v->>'peso_ref')::numeric * mins / 200, r, p, k, dt)
  on conflict (usuario, clave) do nothing returning id into nuevo;
  return nuevo;
end $$;

drop function public.cargar_actividad(text, text, int, date, uuid);
create function public.cargar_actividad(p_deporte text, p_esfuerzo text, p_minutos int, p_fecha date, p_clave uuid, p_dato numeric default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); antes jsonb; n uuid; f date := coalesce(p_fecha, app.hoy(u));
begin
  perform pg_advisory_xact_lock(hashtext('xp:' || u));
  antes := app.foto(u);
  n := app.insertar_actividad(u, p_deporte, p_esfuerzo, p_minutos, f, coalesce(p_clave, gen_random_uuid()), null, p_dato);
  if n is null then select id into n from app.actividades where usuario = u and clave = p_clave;
  else perform app.recalcular(u, f); end if;
  return app.resultado(u, antes, n);
end $$;

drop function public.sumarse_partido(text, text, int, uuid);
create function public.sumarse_partido(p_codigo text, p_esfuerzo text, p_minutos int, p_clave uuid, p_dato numeric default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); p app.partidos; n uuid; antes jsonb;
begin
  select * into p from app.partidos where codigo = upper(btrim(p_codigo));
  if p.id is null then raise exception 'Ese enlace no corresponde a ninguna actividad.'; end if;
  if exists (select 1 from app.partido_jugadores where partido = p.id and usuario = u) then raise exception 'Ya estás en esta actividad.'; end if;
  if (select count(*) from app.partido_jugadores where partido = p.id) >= 40 then raise exception 'Esta actividad ya está completa.'; end if;
  perform pg_advisory_xact_lock(hashtext('xp:' || u));
  antes := app.foto(u);
  n := app.insertar_actividad(u, p.deporte, p_esfuerzo, p_minutos, p.fecha, coalesce(p_clave, gen_random_uuid()), p.id, p_dato);
  if n is not null then
    insert into app.partido_jugadores values (p.id, u, n, false);
    perform app.recalcular(u, p.fecha);
  end if;
  return app.resultado(u, antes, n);
end $$;
select app.parche('public.ver_partido', '''ya_estoy'', exists', '''dato'', (select a.dato from app.partido_jugadores j join app.actividades a on a.id = j.actividad where j.partido = p.id and j.usuario = p.creador), ''ya_estoy'', exists');
select app.parche('public.inicio', 'select deporte, esfuerzo, minutos, count(*) veces', 'select deporte, esfuerzo, minutos, dato, count(*) veces');
select app.parche('public.inicio', 'group by 1, 2, 3 order by count(*) desc, max(fecha) desc limit 3', 'group by 1, 2, 3, 4 order by count(*) desc, max(fecha) desc limit 3');

-- El reloj trae la distancia: se guarda. En lo demás vale la opción habitual de ese deporte.
drop function app.esfuerzo_reloj(text, numeric);
create function app.dato_reloj(d text, ms numeric, segundos numeric) returns numeric language sql stable set search_path = '' as $$
  select nullif(case when ms > 0 and medida = 'km' then round(least(ms * 3.6, tope) * round(segundos / 60) / 60, 2) when ms > 0 and medida = 'm' then round(least(ms * 60, tope) * round(segundos / 60)) end, 0) from app.deportes where id = d
$$;
select app.parche('app.importar', 'app.esfuerzo_reloj(d, (x->>''velocidad'')::numeric)', '(select esfuerzo from app.deporte_met where deporte = d and defecto)');
select app.parche('app.importar', 'md5(''reloj:'' || ext)::uuid, null)', 'md5(''reloj:'' || ext)::uuid, null, app.dato_reloj(d, (x->>''velocidad'')::numeric, least((x->>''segundos'')::numeric, 36000)))');

-- ───────────── Puntos = kcal activas con el mismo peso para todos (peso_ref) ─────────────
-- Así compara lo que se hizo y no cuánto pesa cada uno, y nadie puede deducir el peso de otra persona.
create function app.fue_juntos(a app.actividades) returns boolean language sql stable set search_path = '' as $$
  select a.partido is not null and exists (select 1 from app.partido_jugadores where actividad = a.id and confirmado)
    and exists (select 1 from app.partido_jugadores where partido = a.partido and usuario <> a.usuario and confirmado)
$$;
create or replace function app.recalcular(u uuid, f date) returns void language plpgsql set search_path = '' as $$
declare a record;
begin
  perform pg_advisory_xact_lock(hashtext('xp:' || u));
  for a in select * from app.actividades where usuario = u and fecha = f order by creada, id loop
    perform app.ajustar_xp(u, 'act:' || a.id, f, 'actividad', round(a.kcal_ref)::int);
  end loop;
  perform app.evaluar_metas(u, f);
  perform app.dar_insignias(u, f);
end $$;
drop function app.xp_base(int, text, int);

-- Una meta da estrellas; un desafío de grupo, una insignia. Las calorías son solo las que se gastaron.
create or replace function app.evaluar_metas(u uuid, f date) returns void language plpgsql set search_path = '' as $$
declare m record; ok boolean;
begin
  perform app.asegurar_metas(u, f);
  for m in select * from app.metas where usuario = u and inicio = app.inicio_periodo(periodo, f) loop
    ok := app.progreso_meta(u, m.periodo, m.inicio, m.tipo) >= m.objetivo;
    if ok <> (m.cumplida is not null) then update app.metas set cumplida = case when ok then now() end where id = m.id; end if;
  end loop;
end $$;
create or replace function app.meta_json(m app.metas) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', m.id, 'periodo', m.periodo, 'inicio', m.inicio, 'fin', app.fin_periodo(m.periodo, m.inicio), 'tipo', m.tipo,
    'objetivo', m.objetivo, 'estrellas', m.estrellas, 'cumplida', m.cumplida is not null, 'progreso', app.progreso_meta(m.usuario, m.periodo, m.inicio, m.tipo))
$$;
create or replace function public.simular_meta(p_periodo text, p_inicio date, p_tipo text, p_objetivo int) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('estrellas', app.estrellas(p_periodo, app.inicio_periodo(p_periodo, p_inicio), p_tipo, p_objetivo))
$$;

insert into app.insignias values ('desafio1', 'Empuje de grupo', 'Aportaste a un desafío de la semana que tu grupo cumplió.', 15, 15);
create function app.gano_desafio(u uuid, s date) returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from app.actividades where usuario = u and fecha between s and s + 6) and exists (
    select 1 from app.grupo_miembros gm where gm.usuario = u and (select count(*) from app.grupo_miembros where grupo = gm.grupo) >= 2 and (app.desafio(gm.grupo, s)->>'cumplido')::boolean)
$$;
create or replace function app.premiar_desafio(u uuid, s date) returns void language sql set search_path = '' as $$
  insert into app.insignias_ganadas (usuario, insignia) select u, 'desafio1' where app.gano_desafio(u, s) on conflict do nothing
$$;
select app.parche('public.comunidad', 'exists (select 1 from app.xp where usuario = u and clave = ''desafio:'' || s having sum(puntos) > 0)', 'app.gano_desafio(u, s)');
select app.parche('app.dar_insignias', '(select clave from app.xp where usuario = u and motivo = ''juntos'' group by clave having sum(puntos) > 0) s', 'app.actividades s where s.usuario = u and app.fue_juntos(s)');

create or replace function app.actividad_json(a app.actividades) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', a.id, 'deporte', a.deporte, 'nombre', d.nombre, 'pose', d.pose, 'esfuerzo', a.esfuerzo,
    'dato', a.dato, 'medida', d.medida, 'opcion', (select texto from app.deporte_met where deporte = a.deporte and esfuerzo = a.esfuerzo),
    'minutos', a.minutos, 'fecha', a.fecha, 'met', a.met, 'kcal', round(a.kcal_activas), 'kcal_brutas', round(a.kcal_brutas),
    'xp', (select coalesce(sum(puntos), 0) from app.xp where usuario = a.usuario and clave = 'act:'||a.id),
    'juntos', app.fue_juntos(a), 'partido', (select codigo from app.partidos where id = a.partido))
  from app.deportes d where d.id = a.deporte
$$;

create or replace function app.tabla(quienes uuid[], d date, h date, metrica text, periodo text) returns table (usuario uuid, valor int)
language sql stable set search_path = '' as $$
  select q.u, (case when metrica in ('xp','kcal') then (select coalesce(sum(puntos), 0) from app.xp x where x.usuario = q.u and x.fecha between d and h)
    when metrica = 'minutos' then (select coalesce(sum(minutos), 0) from app.actividades a where a.usuario = q.u and a.fecha between d and h)
    else (select count(*) from app.dias_activos(q.u, d, h)) end)::int
  from unnest(quienes) q(u)
$$;

-- unidad: le dice a la web que los puntos ya son calorías
create or replace function public.yo() returns jsonb language sql stable security definer set search_path = '' as $$
  select to_jsonb(p) - 'recordado' || jsonb_build_object('unidad', 'kcal', 'xp', app.xp_total(p.id), 'nivel', app.nivel(app.xp_total(p.id)), 'racha', app.racha(p.id),
      'avisos', jsonb_build_object('clave', (select valor from app.ajustes where clave = 'aviso_clave_publica'), 'hora', (select max(hora) from app.avisos where usuario = p.id)))
  from app.perfiles p where p.id = auth.uid()
$$;

drop function public.admin_reglas(jsonb);   -- ya no hay puntos que configurar

-- ───────────── Lo ya cargado pasa a calorías: se corrige con líneas nuevas, no se borra nada ─────────────
do $$ declare x record; begin
  for x in select t.usuario, t.clave, t.fecha, t.motivo, coalesce(round(a.kcal_ref)::int, 0) kcal
    from (select usuario, clave, min(fecha) fecha, min(motivo) motivo from app.xp group by 1, 2) t
    left join app.actividades a on t.clave = 'act:' || a.id loop
    perform app.ajustar_xp(x.usuario, x.clave, x.fecha, x.motivo, x.kcal);
  end loop;
  -- por si alguna actividad no había sumado puntos por el tope diario de antes
  for x in select * from app.actividades loop perform app.ajustar_xp(x.usuario, 'act:' || x.id, x.fecha, 'actividad', round(x.kcal_ref)::int); end loop;
end $$;
drop function app.parche(text, text, text);

-- ───────────── Permisos ─────────────
do $$ declare f record; begin
  for f in select p.oid::regprocedure s from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'app' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.s);
  end loop;
  for f in select p.oid::regprocedure s, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('cargar_actividad','sumarse_partido','catalogo','yo','simular_meta') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.s);
    execute format('grant execute on function %s to authenticated', f.s);
    if f.proname = 'catalogo' then execute format('grant execute on function %s to anon', f.s); end if;
  end loop;
end $$;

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

-- MOVE · 0008 · Avisos de mensajes y planes, y copia de respaldo
-- La señal que despierta al celular sigue viajando vacía: el celular le pregunta a MOVE qué mostrar y MOVE le contesta solo a él.

do $$ begin
  if to_regclass('app.avisados') is not null then raise exception 'Esta actualización ya está hecha: no hace falta pegarla de nuevo.'; end if;
  if to_regclass('app.relojes') is null then raise exception 'Antes de esta falta pegar la actualización 0007.'; end if;
end $$;

create function app.parche(fn text, viejo text, nuevo text) returns void language plpgsql set search_path = '' as $$
declare d text; begin
  select pg_get_functiondef(p.oid) into d from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname || '.' || p.proname = fn;
  if d is null or position(viejo in d) = 0 then raise exception 'No se pudo actualizar %: avisá antes de seguir.', fn; end if;
  execute replace(d, viejo, nuevo);
end $$;

-- ───────────── Qué quiere que le avisen cada persona ─────────────
-- dia: la frase del día · mensaje: le escribieron · plan: alguien se sumó a su plan · hora: su plan empieza en una hora
alter table app.perfiles add column avisa text[] not null default '{dia,mensaje,plan,hora}' check (avisa <@ '{dia,mensaje,plan,hora}');
select app.parche('public.actualizar_perfil', '  if c ? ''pelo'' and', '  if c ? ''avisa'' and (jsonb_typeof(c->''avisa'') <> ''array'' or not c->''avisa'' <@ ''["dia","mensaje","plan","hora"]'') then raise exception ''Opción no válida.''; end if;
  if c ? ''pelo'' and');
select app.parche('public.actualizar_perfil', '    peso_kg = case', '    avisa = case when c ? ''avisa'' then array(select distinct jsonb_array_elements_text(c->''avisa'')) else avisa end,
    peso_kg = case');

-- muestra: lo que ese dispositivo tiene para mostrar cuando lo despierten, en orden y con vencimiento.
alter table app.avisos add column muestra jsonb not null default '[]';
-- Si en el mismo dispositivo entra otra persona, lo que esperaba la anterior se descarta.
select app.parche('public.avisar_alta', 'hora = excluded.hora;', 'hora = excluded.hora, muestra = case when app.avisos.usuario = excluded.usuario then app.avisos.muestra else ''[]'' end;');

-- Lo que ya se avisó: para no repetir y para contar cuántos van en el día. Se limpia a los 30 días.
create table app.avisados (
  usuario uuid not null references app.perfiles on delete cascade, clave text not null,
  tipo text not null check (tipo in ('mensaje','plan','hora')), creado timestamptz not null default now(), primary key (usuario, clave)
);

-- Qué hay para avisar ahora, uno por persona. De mensajes y planes, hasta tres por día y nunca entre las 22 y las 8.
-- El de "tu plan es en una hora" llega siempre, salvo que lo haya armado o se haya sumado hace menos de dos horas.
create function app.por_avisar() returns table (usuario uuid, tipo text, claves text[], hasta timestamptz, datos jsonb) language sql stable set search_path = '' as $$
  with g as (
    select p.id, p.zona, p.avisa, extract(hour from now() at time zone p.zona) between 8 and 21
        and (select count(distinct a.creado) from app.avisados a where a.usuario = p.id and a.tipo <> 'hora' and (a.creado at time zone p.zona)::date = (now() at time zone p.zona)::date) < 3 libre
      from app.perfiles p where p.estado = 'activo' and exists (select 1 from app.avisos where usuario = p.id)),
  pl as (
    select p.*, d.nombre, c.estado, (p.fecha + p.hora) at time zone c.zona empieza,
        1 + (select count(*) from app.plan_gente x join app.perfiles z on z.id = x.usuario and z.estado = 'activo' where x.plan = p.id) van
      from app.planes p join app.perfiles c on c.id = p.creador and c.estado = 'activo' join app.deportes d on d.id = p.deporte
      where p.fecha >= current_date - 1),
  hora as (
    select g.id, 'hora' tipo, array['h:' || pl.id] claves, pl.empieza hasta, 1 orden, pl.empieza cuando,
        jsonb_build_object('deporte', pl.nombre, 'hora', to_char(pl.hora, 'FMHH24:MI'), 'zona', pl.zona, 'van', pl.van, 'ir', 'plan/' || pl.id) datos
      from g join pl on pl.empieza between now() + interval '10 minutes' and now() + interval '70 minutes'
      left join app.plan_gente v on v.plan = pl.id and v.usuario = g.id
      where 'hora' = any(g.avisa) and (pl.creador = g.id or v.usuario is not null) and coalesce(v.creado, pl.creado) < now() - interval '2 hours'
        and not exists (select 1 from app.avisados a where a.usuario = g.id and a.clave = 'h:' || pl.id)),
  -- Uno por tanda sin leer y por día: si ya se le avisó que Caro escribió, no se le avisa cada mensaje.
  carta as (
    select g.id, m.de, 'm:' || min(m.id) || ':' || (max(m.creado) at time zone g.zona)::date clave, max(m.creado) ultimo
      from g join app.mensajes m on m.para = g.id and m.leido is null join app.perfiles z on z.id = m.de and z.estado = 'activo'
      where 'mensaje' = any(g.avisa) and g.libre and not app.bloqueados(g.id, m.de)
      group by g.id, g.zona, m.de having max(m.creado) between now() - interval '12 hours' and now() - interval '1 minute'),
  mensaje as (
    select c.id, 'mensaje', array_agg(c.clave), now() + interval '6 hours', 2, max(c.ultimo),
        jsonb_build_object('quien', (array_agg(z.alias order by c.ultimo desc))[1], 'mas', count(*) - 1, 'ir', case when count(*) = 1 then 'mensajes/' || min(c.de::text) else 'mensajes' end)
      from carta c join app.perfiles z on z.id = c.de
      where not exists (select 1 from app.avisados a where a.usuario = c.id and a.clave = c.clave) group by c.id),
  plan as (
    select g.id, 'plan', array_agg('p:' || pl.id || ':' || v.usuario), least(now() + interval '6 hours', pl.empieza), 3, max(v.creado),
        jsonb_build_object('quien', (array_agg(z.alias order by v.creado desc))[1], 'mas', count(*) - 1, 'deporte', pl.nombre, 'fecha', pl.fecha, 'hora', to_char(pl.hora, 'FMHH24:MI'), 'ir', 'plan/' || pl.id)
      from g join pl on pl.creador = g.id and pl.empieza > now() join app.plan_gente v on v.plan = pl.id and v.creado > now() - interval '12 hours'
      join app.perfiles z on z.id = v.usuario and z.estado = 'activo'
      where 'plan' = any(g.avisa) and g.libre and not exists (select 1 from app.avisados a where a.usuario = g.id and a.clave = 'p:' || pl.id || ':' || v.usuario)
      group by g.id, pl.id, pl.nombre, pl.fecha, pl.hora, pl.empieza)
  select distinct on (t.id) t.id, t.tipo, t.claves, t.hasta, t.datos || jsonb_build_object('tipo', t.tipo)
    from (select * from hora union all select * from mensaje union all select * from plan) t order by t.id, t.orden, t.cuando desc
$$;

-- Lo llama Google Apps Script cada diez minutos: borra los dispositivos que ya no existen y devuelve a cuáles despertar ahora.
create or replace function public.avisos(p_clave text, p_vencidos text[], p_limite int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r text[] := '{}'; n text[]; x record; tope int := greatest(0, least(500, coalesce(p_limite, 0)));
begin
  perform app.con_clave(p_clave);
  delete from app.avisos where endpoint = any(p_vencidos);
  if tope = 0 then return '[]'; end if;
  perform pg_advisory_xact_lock(hashtext('avisos'));
  delete from app.avisados where creado < now() - interval '30 days';
  for x in select * from app.por_avisar() loop
    exit when cardinality(r) >= tope;
    insert into app.avisados (usuario, clave, tipo) select x.usuario, c, x.tipo from unnest(x.claves) c on conflict do nothing;
    with q as (
      update app.avisos v set muestra = (select coalesce(jsonb_agg(e), '[]') from jsonb_array_elements(v.muestra) e where (e->>'hasta')::timestamptz > now()) || jsonb_build_array(x.datos || jsonb_build_object('hasta', x.hasta))
      where v.usuario = x.usuario returning v.endpoint)
    select array_agg(endpoint) into n from q;
    r := r || n;
  end loop;
  -- La frase del día. A quien le acaba de tocar otro aviso, le llega en la próxima vuelta.
  with q as (
    update app.avisos v set enviado = app.hoy(v.usuario) where v.endpoint in (
      select y.endpoint from app.avisos y join app.perfiles p on p.id = y.usuario
      where p.estado = 'activo' and 'dia' = any(p.avisa) and y.endpoint <> all(r) and y.enviado is distinct from app.hoy(p.id) and extract(hour from now() at time zone p.zona) between y.hora and y.hora + 2
      order by y.enviado nulls first limit greatest(0, tope - cardinality(r)))
    returning v.endpoint)
  select r || coalesce(array_agg(endpoint), '{}') into r from q;
  return to_jsonb(r);
end $$;

-- Lo pregunta el celular cuando lo despiertan. Su dirección es larga y al azar: solo la conoce ese dispositivo.
-- Devuelve lo primero que tenga para mostrar y lo saca de la lista. Sin nada, null: le toca la frase del día.
create function public.aviso_para(p_endpoint text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare m jsonb; r jsonb;
begin
  select v.muestra into m from app.avisos v join app.perfiles p on p.id = v.usuario and p.estado = 'activo' where v.endpoint = p_endpoint for update of v;
  if m is null or m = '[]' then return null; end if;
  select coalesce(jsonb_agg(e order by o), '[]') into m from jsonb_array_elements(m) with ordinality t(e, o) where (e->>'hasta')::timestamptz > now();
  r := m->0;
  update app.avisos set muestra = coalesce(m - 0, '[]') where endpoint = p_endpoint;
  return r - 'hasta';
end $$;

-- ───────────── Copia de respaldo ─────────────
-- Qué entra, de lo que no depende de nada a lo que depende de lo anterior. Quedan afuera a propósito: los mensajes entre personas,
-- las direcciones de los avisos, las claves (ajustes) y la auditoría. Los catálogos (deportes, niveles, insignias) vuelven con instalar.sql.
create function app.del_respaldo() returns text[] language sql immutable set search_path = '' as $$
  select '{perfiles,partidos,actividades,partido_jugadores,xp,metas,metas_fijas,insignias_ganadas,grupos,grupo_miembros,competencias,equipos,equipo_miembros,aplausos,ligas,planes,plan_gente,bloqueos,externas,relojes}'::text[]
$$;

-- Lo pide Google Apps Script una vez por día, con la misma clave que los avisos. Todo en una sola consulta: es la foto de un instante.
create function public.respaldo(p_clave text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare s text; r jsonb;
begin
  perform app.con_clave(p_clave);
  select string_agg(format('%L, (select coalesce(jsonb_agg(to_jsonb(t)), ''[]'') from app.%I t)', x, x), ', ') into s from unnest(app.del_respaldo()) x;
  execute 'select jsonb_build_object(''hecho'', now(), ''personas'', (select coalesce(jsonb_agg(jsonb_build_object(''id'', z.id, ''email'', z.email)), ''[]'') from auth.users z join app.perfiles p on p.id = z.id),
    ''reglas'', (select jsonb_agg(to_jsonb(t)) from app.reglas t), ' || s || ')' into r;
  return r;
end $$;

-- Vuelve a poner lo que falte de una copia. No pisa ni borra lo que ya está. Se corre a mano desde el SQL Editor: nadie más puede llamarla.
create function app.restaurar(j jsonb) returns jsonb language plpgsql set search_path = '' as $$
declare t text; cols text; n int; r jsonb := '{}'; supa boolean := exists (select 1 from information_schema.columns where table_schema = 'auth' and table_name = 'users' and column_name = 'instance_id');
begin
  if jsonb_typeof(j->'personas') is distinct from 'array' or jsonb_typeof(j->'perfiles') is distinct from 'array' then raise exception 'Eso no es una copia de MOVE.'; end if;
  -- El ingreso es por código al mail o con Google: alcanza con que la cuenta exista con su mail.
  execute 'insert into auth.users (id, email' || case when supa then ', instance_id, aud, role, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change, email_change_token_new' else '' end
    || ') select (x->>''id'')::uuid, x->>''email''' || case when supa then ', ''00000000-0000-0000-0000-000000000000'', ''authenticated'', ''authenticated'', '''', now(), ''{"provider":"email","providers":["email"]}'', ''{}'', now(), now(), '''', '''', '''', ''''' else '' end
    || ' from jsonb_array_elements($1) x where not exists (select 1 from auth.users u where u.id = (x->>''id'')::uuid)' using j->'personas';
  get diagnostics n = row_count; r := jsonb_build_object('personas', n);
  insert into app.reglas (version, activa, valores, creada) select version, false, valores, creada from jsonb_populate_recordset(null::app.reglas, j->'reglas') on conflict do nothing;
  foreach t in array app.del_respaldo() loop
    -- Solo las columnas que trae la copia: si es vieja, las nuevas toman su valor de siempre.
    select string_agg(quote_ident(c.column_name), ', ') into cols from information_schema.columns c where c.table_schema = 'app' and c.table_name = t and j->t->0 ? c.column_name;
    continue when cols is null;
    execute format('insert into app.%I (%s) overriding system value select %s from jsonb_populate_recordset(null::app.%I, $1) on conflict do nothing', t, cols, cols, t) using j->t;
    get diagnostics n = row_count; r := r || jsonb_build_object(t, n);
  end loop;
  perform setval(pg_get_serial_sequence('app.xp', 'id'), greatest(1, (select max(id) from app.xp)));
  return r;
end $$;

-- ───────────── Permisos ─────────────
drop function app.parche(text, text, text);
alter table app.avisados enable row level security;
revoke all on app.avisados from public, anon, authenticated;
do $$ declare f record; begin
  for f in select p.oid::regprocedure s from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'app' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.s);
  end loop;
  for f in select p.oid::regprocedure s, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('actualizar_perfil','avisar_alta','avisos','aviso_para','respaldo') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.s);
    execute format('grant execute on function %s to %I', f.s, case when f.proname in ('avisos','aviso_para','respaldo') then 'anon' else 'authenticated' end);
  end loop;
end $$;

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

-- MOVE · 0010 · No todo es competir: grupos en modo equipo, equipos que compiten y la comunidad entera sumando.
-- El modo de un grupo cambia lo que se muestra, nunca cómo se calculan las calorías. Ganar no da ningún premio.

do $$ begin
  if to_regclass('app.bandos') is not null then raise exception 'Esta actualización ya está hecha: no hace falta pegarla de nuevo.'; end if;
  if to_regclass('app.programas') is null then raise exception 'Antes de esta falta pegar la actualización 0009.'; end if;
end $$;

create function app.parche(fn text, viejo text, nuevo text) returns void language plpgsql set search_path = '' as $$
declare d text;
begin
  select pg_get_functiondef(p.oid) into d from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname || '.' || p.proname = fn;
  if d is null or position(viejo in d) = 0 then raise exception 'No se pudo actualizar %: avisá antes de seguir.', fn; end if;
  execute replace(d, viejo, nuevo);
end $$;
select app.parche('public.yo', '''base'', 9,', '''base'', 10,');

-- ───────────── Modos ─────────────
-- competencia: cada uno por su cuenta, con ranking · equipo: se suma todo y no hay puestos · equipos: equipos dentro del grupo, comparados por promedio.
alter table app.grupos add column modo text not null default 'competencia' check (modo in ('competencia','equipo','equipos'));
create table app.bandos (
  id uuid primary key default gen_random_uuid(),
  grupo uuid not null references app.grupos on delete cascade,
  nombre text not null check (char_length(nombre) between 2 and 30),
  orden int not null,
  unique (grupo, orden)
);
alter table app.grupo_miembros add column bando uuid references app.bandos on delete set null;
create index gm_bando on app.grupo_miembros (bando);

-- Quien no tiene equipo va al que tiene menos gente, por orden de llegada.
create function app.repartir(g uuid) returns void language plpgsql set search_path = '' as $$
declare m uuid;
begin
  perform pg_advisory_xact_lock(hashtext('bandos:' || g));
  for m in select usuario from app.grupo_miembros where grupo = g and bando is null order by desde, usuario loop
    update app.grupo_miembros set bando = (select b.id from app.bandos b where b.grupo = g
      order by (select count(*) from app.grupo_miembros x where x.bando = b.id), b.orden limit 1) where grupo = g and usuario = m;
  end loop;
end $$;

create function app.poner_modo(g uuid, m text, nombres text[]) returns void language plpgsql set search_path = '' as $$
declare n text[];
begin
  if m is null or m not in ('competencia','equipo','equipos') then raise exception 'Elegí cómo quieren jugar.'; end if;
  update app.grupos set modo = m where id = g;
  if m <> 'equipos' then return; end if;
  n := array(select btrim(x) from unnest(nombres) with ordinality t(x, i) where btrim(coalesce(x, '')) <> '' order by i);
  if cardinality(n) not between 2 and 4 then raise exception 'Hacen falta entre 2 y 4 equipos, cada uno con su nombre.'; end if;
  if exists (select 1 from unnest(n) x where char_length(x) not between 2 and 30) then raise exception 'El nombre de cada equipo lleva entre 2 y 30 letras.'; end if;
  if (select count(distinct lower(x)) from unnest(n) x) < cardinality(n) then raise exception 'Hay dos equipos con el mismo nombre.'; end if;
  delete from app.bandos where grupo = g and orden > cardinality(n);
  insert into app.bandos (grupo, nombre, orden) select g, x, i from unnest(n) with ordinality t(x, i)
    on conflict (grupo, orden) do update set nombre = excluded.nombre;
  perform app.repartir(g);
end $$;

drop function public.crear_grupo(text, boolean, text, text);
create function public.crear_grupo(p_nombre text, p_publico boolean, p_tipo text, p_color text, p_modo text default null, p_equipos text[] default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario(); g app.grupos;
begin
  if char_length(btrim(coalesce(p_nombre, ''))) not between 3 and 40 then raise exception 'El nombre lleva entre 3 y 40 letras.'; end if;
  if (select count(*) from app.grupos where duenio = u) >= 20 then raise exception 'Llegaste al máximo de 20 grupos creados.'; end if;
  insert into app.grupos (nombre, codigo, publico, tipo, color, duenio)
  values (btrim(p_nombre), app.codigo(8), coalesce(p_publico, false), case when p_tipo in ('empresa','colegio') then p_tipo else 'grupo' end, left(coalesce(p_color, 'indigo'), 20), u) returning * into g;
  insert into app.grupo_miembros (grupo, usuario) values (g.id, u);
  perform app.poner_modo(g.id, coalesce(p_modo, 'competencia'), p_equipos);
  select * into g from app.grupos where id = g.id;
  return to_jsonb(g);
end $$;

create function public.cambiar_modo(p_grupo uuid, p_modo text, p_equipos text[] default null) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario();
begin
  if not exists (select 1 from app.grupos where id = p_grupo and duenio = u) then raise exception 'Solo quien creó el grupo puede cambiar el modo.'; end if;
  perform app.poner_modo(p_grupo, p_modo, p_equipos);
end $$;

-- Cada uno elige su equipo; quien creó el grupo puede acomodar a cualquiera.
create function public.elegir_equipo(p_grupo uuid, p_usuario uuid, p_equipo uuid) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := app.usuario();
begin
  if p_usuario is distinct from u and not exists (select 1 from app.grupos where id = p_grupo and duenio = u) then raise exception 'Solo quien creó el grupo puede cambiar de equipo a otra persona.'; end if;
  if not exists (select 1 from app.bandos b join app.grupos g on g.id = b.grupo where b.id = p_equipo and b.grupo = p_grupo and g.modo = 'equipos') then raise exception 'Ese equipo ya no existe.'; end if;
  update app.grupo_miembros set bando = p_equipo where grupo = p_grupo and usuario = p_usuario;
  if not found then raise exception 'Esa persona no es parte del grupo.'; end if;
end $$;

select app.parche('public.unirse_grupo', '  return jsonb_build_object', '  if g.modo = ''equipos'' then perform app.repartir(g.id); end if;
  return jsonb_build_object');
select app.parche('public.invitacion', '''nombre'', g.nombre, ''miembros''', '''nombre'', g.nombre, ''modo'', g.modo, ''miembros''');
select app.parche('public.mis_grupos', 'select g.id, g.nombre, g.codigo, g.color,', 'select g.id, g.nombre, g.codigo, g.color, g.modo,');

-- ───────────── Entre todos: totales y promedios ─────────────
-- Suma de un conjunto de personas entre dos fechas. Solo totales: nada de acá identifica a nadie.
create function app.suma(q uuid[], d date, h date) returns jsonb language sql stable set search_path = '' as $$
  with a as (select a.usuario, a.fecha, a.minutos, (case when z.aerobico and a.met >= 6 then a.minutos * 2 when z.aerobico and a.met >= 3 then a.minutos else 0 end) eq
      from app.actividades a join app.deportes z on z.id = a.deporte where a.usuario = any(q) and a.fecha between d and h)
  select jsonb_build_object('activas', (select count(distinct usuario) from a), 'actividades', (select count(*) from a), 'minutos', (select coalesce(sum(minutos), 0) from a),
    'kcal', (select coalesce(sum(puntos), 0) from app.xp where usuario = any(q) and fecha between d and h),
    'dias', (select count(*) from (select 1 from a group by usuario, fecha having sum(minutos) >= (select (valores->>'dia_activo_minutos')::int from app.reglas where activa)) t),
    'oms', (select count(*) from (select 1 from a group by usuario, app.inicio_periodo('semana', fecha) having sum(eq) >= 150) t))
$$;

create function app.conjunto(q uuid[], periodo text, f date) returns jsonb language plpgsql stable set search_path = '' as $$
declare s date := app.inicio_periodo('semana', f); d date; antes date; n int := coalesce(cardinality(q), 0);
begin
  d := case when periodo = 'siempre' then date '2000-01-01' else app.inicio_periodo(periodo, f) end;
  if periodo <> 'siempre' then antes := app.inicio_periodo(periodo, d - 1); end if;
  return jsonb_build_object('periodo', periodo, 'personas', n, 'ahora', app.suma(q, d, f + 1),
    -- El período anterior hasta la misma altura, para no comparar un martes con una semana entera.
    'antes', case when antes is not null then app.suma(q, antes, least(d - 1, antes + (f - d))) end,
    -- Ritmo de las últimas 4 semanas completas: minutos moderados equivalentes por persona y por semana.
    'ritmo', case when n > 0 then (select round(sum(case when a.met >= 6 then a.minutos * 2 else a.minutos end) / 4.0 / n) from app.actividades a join app.deportes z on z.id = a.deporte
      where z.aerobico and a.met >= 3 and a.usuario = any(q) and a.fecha between s - 28 and s - 1) end,
    'metas', (select jsonb_build_object('puestas', count(*), 'cumplidas', count(cumplida), 'personas', count(distinct usuario) filter (where cumplida is not null)) from app.metas where usuario = any(q) and inicio between d and f),
    'juntos', (select count(*) from (select j.partido from app.partido_jugadores j join app.actividades a on a.id = j.actividad where j.confirmado and j.usuario = any(q) and a.fecha between d and f + 1 group by 1 having count(*) >= 2) t),
    'aplausos', (select count(*) from app.aplausos p join app.actividades a on a.id = p.actividad where p.usuario = any(q) and a.usuario = any(q) and p.usuario <> a.usuario and a.fecha between d and f + 1),
    'semanas', (select jsonb_agg(jsonb_build_object('inicio', w::date, 'minutos', (select coalesce(sum(minutos), 0) from app.actividades where usuario = any(q) and fecha between w::date and w::date + 6)) order by w)
      from generate_series((s - 49)::timestamp, s::timestamp, interval '7 days') w));
end $$;

-- Los equipos de un grupo, por promedio de calorías por persona: así no gana el que tiene más gente.
create function app.marcador(u uuid, g uuid, periodo text, f date) returns jsonb language sql stable set search_path = '' as $$
  with m as (select gm.bando, gm.usuario from app.grupo_miembros gm join app.perfiles p on p.id = gm.usuario where gm.grupo = g and p.estado = 'activo'),
    t as (select b.id, b.nombre, b.orden, (select count(*)::int from m where m.bando = b.id) personas,
        app.suma(array(select m.usuario from m where m.bando = b.id), case when periodo = 'siempre' then date '2000-01-01' else app.inicio_periodo(periodo, f) end, f + 1) s
      from app.bandos b where b.grupo = g),
    r as (select t.*, case when personas > 0 then round((s->>'kcal')::numeric / personas)::int else 0 end promedio from t)
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nombre', nombre, 'orden', orden, 'personas', personas, 'promedio', promedio, 'kcal', s->'kcal', 'minutos', s->'minutos', 'dias', s->'dias', 'activas', s->'activas',
    'puesto', (select count(*) + 1 from r o where o.promedio > r.promedio), 'mio', exists (select 1 from m where m.bando = r.id and m.usuario = u)) order by promedio desc, orden), '[]') from r
$$;

-- Sin grupo: todos los que están en el ranking general. Con grupo: sus integrantes, por orden alfabético y sin puestos.
create function public.entre_todos(p_grupo uuid, p_periodo text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := app.usuario(); f date := app.hoy(u); q uuid[]; g app.grupos; d date;
begin
  if p_periodo is null or p_periodo not in ('semana','mes','anio','siempre') then raise exception 'Período no válido.'; end if;
  if p_grupo is null then
    select array_agg(id) into q from app.perfiles where estado = 'activo' and (en_ranking or id = u);
    return app.conjunto(q, p_periodo, f);
  end if;
  if not exists (select 1 from app.grupo_miembros where grupo = p_grupo and usuario = u) then raise exception 'No sos parte de ese grupo.'; end if;
  select * into g from app.grupos where id = p_grupo;
  select array_agg(m.usuario) into q from app.grupo_miembros m join app.perfiles p on p.id = m.usuario where m.grupo = p_grupo and p.estado = 'activo';
  d := case when p_periodo = 'siempre' then date '2000-01-01' else app.inicio_periodo(p_periodo, f) end;
  return app.conjunto(q, p_periodo, f) || jsonb_build_object('modo', g.modo,
    'integrantes', (select jsonb_agg(app.ficha(m.usuario) || jsonb_build_object('soy_yo', m.usuario = u, 'equipo', m.bando, 'dias', t.valor) order by lower(p.alias), p.id)
      from app.tabla(q, d, f + 1, 'dias', p_periodo) t join app.grupo_miembros m on m.usuario = t.usuario and m.grupo = p_grupo join app.perfiles p on p.id = t.usuario),
    'equipos', case when g.modo = 'equipos' then app.marcador(u, p_grupo, p_periodo, f) end);
end $$;

-- La pantalla grande muestra lo que corresponde a cada modo.
select app.parche('public.tv', '''nombre'', g.nombre,', '''nombre'', g.nombre, ''modo'', g.modo, ''equipos'', case when g.modo = ''equipos'' then app.marcador(u, p_grupo, ''semana'', h) end,
    ''conjunto'', app.conjunto(array(select m.usuario from app.grupo_miembros m join app.perfiles p on p.id = m.usuario where m.grupo = p_grupo and p.estado = ''activo''), ''semana'', h),');

-- ───────────── Respaldo y permisos ─────────────
select app.parche('app.del_respaldo', 'grupos,grupo_miembros', 'grupos,bandos,grupo_miembros');

drop function app.parche(text, text, text);
alter table app.bandos enable row level security;
revoke all on app.bandos from public, anon, authenticated;
do $$ declare f record; begin
  for f in select p.oid::regprocedure s from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'app' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.s);
  end loop;
  for f in select p.oid::regprocedure s from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('crear_grupo','cambiar_modo','elegir_equipo','entre_todos') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.s);
    execute format('grant execute on function %s to authenticated', f.s);
  end loop;
end $$;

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

-- Comprobación: tiene que devolver 50 y 7.
select (select count(*) from app.deportes) as deportes, (select count(*) from app.niveles) as niveles;
