# Base de datos

Todo está en el esquema privado `app`, que la API no expone. La web llama funciones de `public`.

## Tablas

| Tabla | Guarda |
|---|---|
| `reglas` | Versiones de las reglas de XP. Una sola activa |
| `ajustes` | Clave y valor. Hoy, la huella de la clave del recordatorio y la clave pública de los avisos |
| `niveles`, `insignias` | Catálogos de progreso |
| `deportes`, `deporte_met` | 50 deportes y sus tres MET oficiales con código |
| `perfiles` | Alias, figura, color, contextura, peinado, ropa, peso opcional, zona horaria, privacidad, si acepta mensajes, permiso de administración |
| `ropas` | Ropa del atleta y desde qué nivel |
| `actividades` | Lo cargado, con MET, energía y versión de reglas del momento |
| `partidos`, `partido_jugadores` | Actividad compartida y quién está confirmado |
| `xp` | Libro contable. Nunca se edita |
| `metas`, `metas_fijas` | Metas por período y las que se repiten |
| `insignias_ganadas` | Insignias por persona |
| `grupos`, `grupo_miembros` | Grupos y empresas |
| `competencias`, `equipos`, `equipo_miembros` | Competencias de 1 a 4 por equipo |
| `aplausos` | Quién aplaudió qué actividad. No da XP |
| `avisos` | Dispositivos con aviso diario y su horario |
| `ligas` | Liga de cada persona en cada semana |
| `planes`, `plan_gente` | Qué, cuándo, zona, cupo, quién lo ve y quiénes se sumaron |
| `mensajes`, `bloqueos` | Mensajes de aliento y quién bloqueó a quién |
| `externas`, `tipos_reloj` | Lo que ya llegó del reloj, para no repetir, y a qué deporte corresponde cada tipo |
| `auditoria` | Cada acción de administración |

Borrar una persona de `auth.users` elimina en cascada todo lo suyo. Los grupos y competencias que creó pasan a otro integrante.

## Libro de XP

| Motivo | Clave | Cuándo |
|---|---|---|
| `actividad` | `act:<id>` | Cada actividad |
| `juntos` | `jun:<id>` | Bono ×2 |
| `dia` | `dia:<fecha>` | Primeros 10 minutos del día |
| `meta` | `meta:<período>:<id>` | Meta cumplida |
| `desafio` | `desafio:<lunes>` | Desafío de la semana del grupo, una vez por semana |

El total de una persona es la suma de sus líneas. Corregir es agregar una línea con la diferencia.

## Funciones públicas

| Tema | Funciones |
|---|---|
| Persona | `yo`, `crear_perfil`, `actualizar_perfil`, `exportar_datos`, `borrar_cuenta` |
| Actividad | `catalogo`, `cargar_actividad`, `borrar_actividad`, `historial`, `inicio`, `estadisticas`, `resumen_semana` |
| ×2 | `crear_partido`, `ver_partido`, `sumarse_partido`, `responder_partido` |
| Metas | `mis_metas`, `simular_meta`, `fijar_meta` |
| Social | `comunidad`, `ranking`, `mi_liga`, `mis_grupos`, `crear_grupo`, `invitacion`, `unirse_grupo`, `quitar_de_grupo`, `novedades`, `aplaudir` |
| Planes | `planes`, `ver_plan`, `crear_plan`, `sumarse_plan`, `borrar_plan` |
| Mensajes | `mensajes`, `charla`, `enviar_mensaje`, `puedo_escribir`, `bloquear` |
| Competencias | `crear_competencia`, `ver_competencia`, `unirse_competencia`, `salir_competencia` |
| Administración | `admin_panel`, `admin_persona`, `admin_deporte`, `admin_reglas` |
| Avisos | `avisar_alta`, `avisar_baja` |
| Automático | `recordatorios`, `avisos`, `reloj` |

Sin cuenta solo se pueden llamar `catalogo`, `invitacion`, `recordatorios`, `avisos` y `reloj` (las tres últimas exigen la clave).

## Cambiar la base

Las migraciones `0001` a `0004` están instaladas en el Supabase real desde el 25 de diciembre de 2026 y no se editan. La `0005` tampoco, desde que se corre. Cada cambio es un archivo nuevo:

1. Crear `supabase/migrations/0006_que_hace.sql`.
2. Correr `npm test`; el modo prueba lo toma solo.
3. Correr `npm run sql`: rehace `instalar.sql` (base vacía) y crea `actualizar-0006.sql` (base andando).
4. Pegar ese último, una vez, en el SQL Editor.
5. Anotar el motivo en [DECISIONS](DECISIONS.md) si cambia el producto.

**Agregar un deporte:** buscar sus MET en el Compendio 2024, sumar las filas en `deportes` y `deporte_met`, y los valores en `tests/met-oficiales.json`.
