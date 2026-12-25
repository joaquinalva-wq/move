-- MOVE · Actualización 0006. Se corre UNA sola vez, en la base que ya está andando. No toca lo que la gente cargó.
-- Archivo generado con "npm run sql" a partir de supabase/migrations: no editarlo a mano.
-- Va todo junto en una transacción: si algo falla, no queda nada a medio actualizar.
begin;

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

commit;

select 'Listo: MOVE quedó actualizada.' as resultado;
