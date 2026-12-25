-- SOLO modo prueba. Personas inventadas para que el ranking y los grupos no se vean vacíos.
-- Los puntos no se escriben a mano: los calcula el motor real a partir de estas actividades.
do $$
declare
  p record; q record; u uuid; g uuid; c uuid; e uuid; h date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
  r int; m numeric; f date; i int := 0;
begin
  select version into r from app.reglas where activa;
  for p in select * from (values
    ('Luna','rosa','baile',  array['bailar','caminar','yoga'], 45, 2),
    ('Tomi','celeste','patada', array['futbol5','correr','pesas'], 60, 2),
    ('Cande','oro','raqueta', array['padel','caminar','tenis'], 75, 3),
    ('Bauti','indigo','correr', array['correr','bici','natacion'], 50, 1),
    ('Mora','verde','yoga', array['yoga','caminar','pilates'], 35, 1),
    ('Fede','celeste','bici', array['bici','pesas','futbol'], 70, 3),
    ('Rocio','rosa','nadar', array['natacion','funcional','caminar'], 40, 2),
    ('Nacho','oro','salto', array['basquet','caminar','escaleras'], 55, 4),
    ('Abril','indigo','trepar', array['senderismo','escalada','caminar'], 65, 3)
  ) z(alias, color, pose, deportes, minutos, cada) loop
    i := i + 1; u := gen_random_uuid();
    insert into auth.users values (u, null);
    insert into app.perfiles (id, alias, color, pose, en_ranking, comparte, creado) values (u, p.alias, p.color, p.pose, true, 'todos', now() - interval '40 days');
    if i = 1 then
      insert into app.grupos (nombre, codigo, publico, tipo, color, duenio) values ('Pádel de los martes', 'PADEL234', true, 'grupo', 'celeste', u) returning id into g;
      insert into app.competencias (nombre, codigo, tamanio, inicio, fin, publica, duenio) values ('Copa de a dos', 'COPADEDS', 2, h - 12, h + 16, true, u) returning id into c;
    end if;
    for n in 0..34 loop
      continue when (n + i) % p.cada = 1 or (n * 7 + i * 3) % 5 = 0;
      f := h - n;
      select d.met into m from app.deporte_met d where d.deporte = p.deportes[1 + (n + i) % 3] and d.esfuerzo = (array['suave','medio','medio','fuerte'])[1 + (n * 3 + i) % 4];
      insert into app.actividades (usuario, deporte, esfuerzo, minutos, fecha, met, kcal_activas, kcal_brutas, kcal_ref, regla, clave, creada)
      select u, p.deportes[1 + (n + i) % 3], (array['suave','medio','medio','fuerte'])[1 + (n * 3 + i) % 4], x.min, f, m,
        (m - 1) * 3.5 * 70 * x.min / 200, m * 3.5 * 70 * x.min / 200, (m - 1) * 3.5 * 70 * x.min / 200, r, gen_random_uuid(), now() - n * interval '1 day'
      from (select p.minutos + ((n * 13 + i * 5) % 5 - 2) * 5 min) x;
    end loop;
    insert into app.metas (usuario, periodo, inicio, tipo, objetivo, estrellas)
      select u, 'semana', s::date, 'dias', 3, 2 from generate_series((app.inicio_periodo('semana', h) - 28)::timestamp, app.inicio_periodo('semana', h)::timestamp, interval '7 days') s;
    for q in select distinct fecha from app.actividades where usuario = u order by fecha loop perform app.recalcular(u, q.fecha); end loop;
    if i in (1, 2, 3, 6, 8) then insert into app.grupo_miembros values (g, u); end if;
    if i <= 8 then
      if i % 2 = 1 then insert into app.equipos (competencia, nombre) values (c, (array['Los Tortugas','Doble falta','Suma y sigue','Sin aliento'])[(i + 1) / 2]) returning id into e; end if;
      insert into app.equipo_miembros values (c, e, u);
    end if;
  end loop;
end $$;

-- Clave pública inventada, sin su par secreto: sirve para probar la activación del aviso diario, no para mandar.
insert into app.ajustes (clave, valor) values ('aviso_clave_publica', 'BMmYRbHjb9zbpi4VyB-p1SUSNvW784Lpr4YqeuR4zESuWxuA36VVaqJnJDp9VbrUcJsDhAZz-bbQx8MZs1TePn0') on conflict (clave) do update set valor = excluded.valor;

-- PLANES Y MENSAJES (desde la actualización 0005)
do $$ declare h date := (now() at time zone 'America/Argentina/Buenos_Aires')::date; p record; n uuid; begin
  for p in select * from (values ('Luna','b',5,'azul'), ('Tomi','b',1,'argentina'), ('Cande','a',4,'oro'), ('Bauti','b',2,'naranja'), ('Mora','a',3,'verde'), ('Fede','b',0,'tigre'), ('Rocio','a',5,'blanca'), ('Nacho','a',1,'azul'), ('Abril','a',2,'naranja')) z(alias, cuerpo, pelo, ropa) loop
    update app.perfiles x set cuerpo = p.cuerpo, pelo = p.pelo,
      ropa = case when (select nivel from app.ropas where id = p.ropa) <= (app.nivel(app.xp_total(x.id))->>'orden')::int then p.ropa else 'naranja' end where x.alias = p.alias;
  end loop;
  for p in select * from (values
    ('Cande', 1, '20:00', 'padel', 90, 'Palermo, CABA', 'Tengo la cancha. Nivel tranquilo.', 4, array['Luna','Tomi']),
    ('Bauti', 2, '07:30', 'correr', 45, 'Costanera Norte', 'Ritmo charlable, unos 6 km.', null, array['Nacho']),
    ('Mora', 3, '10:00', 'yoga', 60, 'Parque Centenario', 'Traé una lona.', 10, array['Luna','Rocio','Abril']),
    ('Tomi', 4, '21:00', 'futbol5', 60, 'Villa Urquiza', 'Faltan tres.', 10, array['Nacho','Fede','Bauti']),
    ('Abril', 6, '09:00', 'senderismo', 180, 'Tigre, Delta', 'Salimos en lancha. Llevá agua.', 8, array['Mora']),
    ('Fede', 9, '08:00', 'bici', 120, 'KDT, Palermo', null, null, array['Bauti'])) z(alias, dias, hora, deporte, minutos, zona, nota, cupo, van) loop
    insert into app.planes (creador, deporte, fecha, hora, minutos, zona, nota, cupo, alcance)
      select id, p.deporte, h + p.dias, p.hora::time, p.minutos, p.zona, p.nota, p.cupo, 'todos' from app.perfiles where alias = p.alias returning id into n;
    insert into app.plan_gente (plan, usuario) select n, id from app.perfiles where alias = any(p.van);
  end loop;
end $$;
