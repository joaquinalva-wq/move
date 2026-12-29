# Base de datos

Todo está en el esquema privado `app`, que la API no expone. La web llama funciones de `public`.

## Tablas

| Tabla | Guarda |
|---|---|
| `pasos` | Pasos de cada día que la persona anotó. Lo estimado no se guarda: se calcula al mirar |
| `habitos`, `habito_dias` | Lo que cada uno quiere hacer todos los días, con su recordatorio, y los días que lo tildó. Solo lo ve su dueño |
| `recomendados` | Quién entró con el enlace de quién. En `perfiles`, `amigo` es el código de cada uno y `compartio`, cuándo lo recomendó por primera vez |
| `publicaciones`, `publi_gusta`, `publi_comentarios` | El muro de alimentación |
| `denuncias` | Avisos sobre una publicación o un comentario, uno por persona |
| `reglas` | Versiones de las reglas de cálculo. Una sola activa |
| `ajustes` | Clave y valor. Hoy, la huella de la clave del script y la clave pública de los avisos |
| `niveles`, `insignias` | Catálogos de progreso |
| `deportes`, `deporte_met` | 64 deportes, con sus otros nombres en `buscar`. `medida` dice qué dato se pide (km, metros o vatios) y `tope`, el máximo creíble. En `deporte_met`, las filas con `desde` son ritmos medidos; las que tienen `texto`, opciones para elegir; las demás son suave, medio y fuerte de antes, para el historial |
| `perfiles` | Alias, figura, color, contextura, piel, peinado, tinte, ropa, prenda (`corte`), barba, accesorio, fondo, etapa del dibujo, si aparece en Gente (`visible`), a qué hora quiere el aviso, peso opcional, zona horaria, privacidad, si acepta mensajes, qué avisos quiere (`avisa`), permiso de administración |
| `ropas` | Ropas que existen. Cómo se gana cada una lo dice `premios` |
| `premios` | Todo lo que se puede desbloquear para el atleta: tipo, valor, regla y cuánto hace falta |
| `ganados` | Qué desbloqueó cada persona y si ya lo vio (`visto`) |
| `actividades` | Lo cargado, con el dato medido (`dato`), MET, energía y versión de reglas del momento |
| `partidos`, `partido_jugadores` | Actividad compartida y quién está confirmado |
| `xp` | Libro contable en kcal. Nunca se edita |
| `metas`, `metas_fijas` | Metas por período y las que se repiten |
| `programas` | El plan de 4 semanas de cada persona: cuándo empezó, días, minutos y fuerza por semana. Uno por persona |
| `insignias_ganadas` | Insignias por persona |
| `grupos`, `grupo_miembros` | Grupos, empresas y colegios. `grupos.modo`: competencia, equipo o equipos. `grupo_miembros.a_cargo`: quienes ayudan a llevarlo |
| `duelos`, `duelo_gente` | Desafíos entre dos grupos: quién propuso, si aceptaron, las fechas y quiénes estaban en cada lado |
| `bandos` | Los equipos de un grupo en modo equipos. No confundir con `equipos`, que son los de una competencia |
| `competencias`, `equipos`, `equipo_miembros` | Competencias de 1 a 4 por equipo |
| `aplausos` | Quién aplaudió qué actividad. No suma calorías |
| `avisos` | Dispositivos con avisos, su horario para la frase del día y lo que cada uno tiene para mostrar (`muestra`), con vencimiento |
| `avisados` | Lo que ya se avisó, para no repetir y contar cuántos van en el día. Se limpia a los 30 días |
| `ligas` | Liga de cada persona en cada semana |
| `planes`, `plan_gente` | Qué, cuándo, zona, cupo, quién lo ve y quiénes se sumaron. `partido` une a quienes lo cargaron desde ahí |
| `series`, `serie_gente` | Los planes que se repiten cada semana y quiénes van siempre |
| `habitos`, `habito_dias`, `habito_pares` | Hábitos, los días hechos y los que dos personas hacen a la par |
| `mensajes`, `bloqueos` | Mensajes de aliento y quién bloqueó a quién |
| `relojes` | Quién conectó su Garmin, la huella del código y la última señal. Nunca la clave de Garmin |
| `externas`, `tipos_reloj` | Lo que ya llegó del reloj, para no repetir, y a qué deporte corresponde cada tipo |
| `auditoria` | Cada acción de administración |

Borrar una persona de `auth.users` elimina en cascada todo lo suyo. Los grupos y competencias que creó pasan a otro integrante.

## El libro

| Motivo | Clave | Cuándo |
|---|---|---|
| `actividad` | `act:<id>` | Cada actividad: sus kcal activas con 70 kg |
| `juntos` | `jun:<id>` | Hasta la 0005: bono ×2 |
| `dia` | `dia:<fecha>` | Hasta la 0005: primeros 10 minutos del día |
| `meta` | `meta:<período>:<id>` | Hasta la 0005: meta cumplida |
| `desafio` | `desafio:<lunes>` | Hasta la 0005: desafío de la semana |

El total de una persona es la suma de sus líneas. Corregir es agregar una línea con la diferencia. Así pasó la 0006 de XP a kcal: los motivos viejos quedaron compensados en cero, sin borrar nada.

## Funciones públicas

| Tema | Funciones |
|---|---|
| Persona | `yo`, `crear_perfil`, `actualizar_perfil`, `exportar_datos`, `borrar_cuenta` |
| Atleta | `premios`, `premios_vistos` |
| Actividad | `catalogo`, `cargar_actividad`, `borrar_actividad`, `historial`, `inicio`, `estadisticas`, `marcas`, `mis_insignias`, `resumen_semana`, `resumen_mes` |
| Hecho juntos | `crear_partido`, `ver_partido`, `sumarse_partido`, `responder_partido` |
| Pasos | `mis_pasos`, `cargar_pasos` |
| Hábitos | `mis_habitos`, `guardar_habito`, `tildar_habito`, `dejar_habito`; de a dos: `invitar_habito`, `ver_habito`, `aceptar_habito`, `separar_habito` |
| Recomendar | `recomendar`, `vengo_de` |
| Muro | `muro`, `ver_publicacion`, `publicar`, `gustar`, `comentar`, `borrar_del_muro`, `denunciar` |
| Metas | `mis_metas`, `simular_meta`, `fijar_meta` |
| Plan de 4 semanas | `programa`, `empezar_programa`, `dejar_programa` |
| Social | `comunidad`, `gente`, `ranking`, `mi_liga`, `mis_grupos`, `crear_grupo`, `invitacion`, `unirse_grupo`, `quitar_de_grupo`, `novedades`, `aplaudir` |
| Planes | `planes`, `ver_plan`, `crear_plan`, `sumarse_plan`, `borrar_plan` |
| Modos y comunidad | `cambiar_modo` (solo quien creó el grupo), `elegir_equipo` (uno mismo o quien creó el grupo), `entre_todos` (integrantes; sin grupo, la comunidad) |
| Empresas y colegios | `panel_grupo` (solo quien creó el grupo, solo totales), `tv` (integrantes) |
| Mensajes | `mensajes`, `charla`, `enviar_mensaje`, `puedo_escribir`, `bloquear` |
| Competencias | `crear_competencia`, `ver_competencia`, `unirse_competencia`, `salir_competencia` |
| Administración | `admin_panel`, `admin_persona`, `admin_deporte`, `admin_muro`, `admin_muro_resolver` |
| Avisos | `avisar_alta`, `avisar_baja`, `avisar_hora` |
| Reloj | `conectar_reloj`, `desconectar_reloj`, `mi_reloj` |
| Automático | `recordatorios`, `avisos`, `aviso_para`, `respaldo`, `reloj` |

Sin cuenta solo se pueden llamar `catalogo`, `invitacion`, `recordatorios`, `avisos`, `respaldo`, `aviso_para` y `reloj`. Las tres del script (`recordatorios`, `avisos`, `respaldo`) exigen su clave; `aviso_para`, la dirección que el navegador le dio a ese dispositivo; `reloj`, el código personal de quien conectó.

## Copia de respaldo

`respaldo` devuelve en un solo texto lo que no se puede rehacer: cuentas con su mail, perfiles, actividades, el libro, metas, el plan de 4 semanas, insignias, desbloqueos, hábitos, grupos, competencias, aplausos, ligas, desafíos, planes, pasos, recomendados, el muro, bloqueos y lo del reloj. **Quedan afuera** los mensajes, las direcciones de los avisos, las claves (`ajustes`) y la auditoría. Los catálogos vuelven con `instalar.sql`. Una tabla nueva se suma en `app.del_respaldo()`, después de las que necesita.

`app.restaurar(copia)` vuelve a poner lo que falte. Solo se puede correr desde el SQL Editor. No pisa ni borra lo que ya está y devuelve cuántas filas agregó en cada tabla. **Cuidado:** quien eliminó su cuenta después de esa copia volvería a aparecer; hay que eliminarla de nuevo. El paso a paso está en [PUESTA_EN_MARCHA](PUESTA_EN_MARCHA.md#recuperar-una-copia).

## Cambiar la base

Las migraciones `0001` a `0004` están instaladas en el Supabase real desde el 25 de diciembre de 2026 y no se editan. De la `0005` a la `0016` tampoco, porque ya se publicaron. Cada cambio es un archivo nuevo:

1. Crear `supabase/migrations/0017_que_hace.sql`.
2. Correr `npm test`; el modo prueba lo toma solo.
3. Correr `npm run sql`: rehace `instalar.sql` (base vacía) y crea `actualizar-0017.sql` (base andando).
4. Pegar ese último, una vez, en el SQL Editor.
5. Anotar el motivo en [DECISIONS](DECISIONS.md) si cambia el producto.

**Agregar un deporte:** buscar sus MET en el Compendio 2024, sumar las filas en `deportes` y `deporte_met` (opciones que se puedan comprobar, una con `defecto`), las palabras con las que se lo busca en la columna `buscar`, y los valores en `tests/met-oficiales.json`.
