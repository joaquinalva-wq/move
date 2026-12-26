-- SOLO MODO PRUEBA. Un grupo en modo equipo y otro con equipos que compiten, con las personas inventadas del archivo anterior.
do $$
declare g uuid; d uuid; u uuid[];
begin
  select array_agg(id order by alias) into u from app.perfiles;
  insert into app.grupos (nombre, codigo, publico, tipo, color, duenio, modo) values ('Nos movemos juntos', 'JUNTOS23', true, 'grupo', 'verde', u[1], 'equipo') returning id into g;
  insert into app.grupo_miembros (grupo, usuario) select g, x from unnest(u[1:6]) x;
  insert into app.grupos (nombre, codigo, publico, tipo, color, duenio) values ('Oficina en marcha', 'MARCHA23', true, 'empresa', 'oro', u[1]) returning id into d;
  insert into app.grupo_miembros (grupo, usuario) select d, x from unnest(u) x;
  perform app.poner_modo(d, 'equipos', array['Ventas', 'Administración', 'Depósito']);
end $$;
