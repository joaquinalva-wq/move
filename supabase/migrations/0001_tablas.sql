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
