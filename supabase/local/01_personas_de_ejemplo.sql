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
