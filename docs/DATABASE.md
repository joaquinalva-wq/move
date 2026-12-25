# Base de datos

Todo está en el esquema privado `app`, que la API no expone. La web llama funciones de `public`.

## Tablas

| Tabla | Guarda |
|---|---|
| `reglas` | Versiones de las reglas de XP. Una sola activa |
| `ajustes` | Clave y valor. Hoy, la huella de la clave del recordatorio |
| `niveles`, `insignias` | Catálogos de progreso |
| `deportes`, `deporte_met` | 50 deportes y sus tres MET oficiales con código |
| `perfiles` | Alias, figura, color, peso opcional, zona, privacidad, permiso de administración |
| `actividades` | Lo cargado, con MET, energía y versión de reglas del momento |
| `partidos`, `partido_jugadores` | Actividad compartida y quién está confirmado |
| `xp` | Libro contable. Nunca se edita |
| `metas`, `metas_fijas` | Metas por período y las que se repiten |
| `insignias_ganadas` | Insignias por persona |
| `grupos`, `grupo_miembros` | Grupos y empresas |
| `competencias`, `equipos`, `equipo_miembros` | Competencias de 1 a 4 por equipo |
| `auditoria` | Cada acción de administración |

Borrar una persona de `auth.users` elimina en cascada todo lo suyo. Los grupos y competencias que creó pasan a otro integrante.

## Libro de XP

| Motivo | Clave | Cuándo |
|---|---|---|
| `actividad` | `act:<id>` | Cada actividad |
| `juntos` | `jun:<id>` | Bono ×2 |
| `dia` | `dia:<fecha>` | Primeros 10 minutos del día |
| `meta` | `meta:<período>:<id>` | Meta cumplida |

El total de una persona es la suma de sus líneas. Corregir es agregar una línea con la diferencia.

## Funciones públicas

| Tema | Funciones |
|---|---|
| Persona | `yo`, `crear_perfil`, `actualizar_perfil`, `exportar_datos`, `borrar_cuenta` |
| Actividad | `catalogo`, `cargar_actividad`, `borrar_actividad`, `historial`, `inicio`, `estadisticas` |
| ×2 | `crear_partido`, `ver_partido`, `sumarse_partido`, `responder_partido` |
| Metas | `mis_metas`, `simular_meta`, `fijar_meta` |
| Social | `ranking`, `mis_grupos`, `crear_grupo`, `invitacion`, `unirse_grupo`, `quitar_de_grupo` |
| Competencias | `crear_competencia`, `ver_competencia`, `unirse_competencia`, `salir_competencia` |
| Administración | `admin_panel`, `admin_persona`, `admin_deporte`, `admin_reglas` |
| Automático | `recordatorios(p_clave, p_limite)` |

Sin cuenta solo se pueden llamar `catalogo`, `invitacion` y `recordatorios` (esta última exige la clave).

## Cambiar la base

Mientras no exista el proyecto real, se editan los cuatro archivos. Después, cada cambio es un archivo nuevo:

1. Crear `supabase/migrations/0005_que_hace.sql`.
2. Correr `npm test`; el modo prueba lo toma solo.
3. Ejecutarlo una vez en el SQL Editor.
4. Anotar el motivo en [DECISIONS](DECISIONS.md) si cambia el producto.

**Agregar un deporte:** buscar sus MET en el Compendio 2024, sumar las filas en `deportes` y `deporte_met`, y los valores en `tests/met-oficiales.json`.
