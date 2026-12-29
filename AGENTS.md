# MOVE · instrucciones para quien programe acá

PWA gamificada de actividad física. El dueño es docente y **no programa**: hablarle en español, directo y corto; separar hecho, supuesto y recomendación; no pedirle que edite código si lo puede hacer el asistente.

## Leer según la tarea
| Tarea | Documento |
|---|---|
| Qué es, qué se decidió, qué falta | `docs/PRODUCT_SPEC.md`, `docs/DECISIONS.md`, `docs/ROADMAP.md` |
| Calorías, metas, estrellas, racha | `docs/GAMIFICATION.md` |
| Base y funciones | `docs/ARCHITECTURE.md`, `docs/DATABASE.md`, `docs/SECURITY.md` |
| Números de salud y calorías | `docs/SCIENTIFIC_METHODOLOGY.md` |
| Cualquier pantalla | `PRODUCT.md`, `DESIGN.md` |
| Publicar | `docs/PUESTA_EN_MARCHA.md` |

## Comandos
- `npm install` · `npm run dev` (http://localhost:5180) · `npm test` · `npm run build` (incluye tipos) · `npm run iconos` · `npm run atleta` (rehace las figuras; `-- correr` rehace una; con `grande`, solo esa contextura; con `nuevas`, solo prendas, barbas y accesorios) · `npm run gimnasio` (rehace los movimientos de Entrenar; `-- sentadilla` rehace uno) · `npm run sql` (rehace `supabase/instalar.sql` y los `actualizar-*.sql`)
- Sin `VITE_SUPABASE_URL` corre en **modo prueba**: Postgres real (PGlite) en el navegador con las mismas migraciones. No hace falta Supabase para desarrollar.

## Reglas que no se rompen
1. **El servidor calcula.** Calorías, estrellas, permisos y rankings salen de funciones Postgres. `src/reglas.ts` es solo una vista previa y una prueba controla que coincida.
2. **Se compite por kcal.** El libro sigue llamándose `app.xp`, pero desde la 0006 cada punto es 1 kcal activa. Todo pasa por `app.recalcular` y `app.ajustar_xp`: nunca un `insert` directo; el libro no se edita ni se borra. En pantalla no se dice "XP" (la unidad sale de `UN`, `src/comunes.tsx`).
3. **La web solo llama funciones `public.*`**, nunca tablas. Función nueva: `security definer`, `set search_path = ''`, sumarla a la lista de permisos del final de la migración y a `tests/privacidad.test.ts`.
4. **Migraciones:** `0001` a `0004` están instaladas en el Supabase real (25 de diciembre de 2026); de la `0005` a la `0016` ya se publicaron. Ninguna se edita más. Cada cambio es un archivo nuevo, `0017_...sql` en adelante; `npm run sql` arma `actualizar-0017.sql`, que el dueño pega una vez en el SQL Editor. La web se publica antes que la base: lo nuevo tiene que funcionar sin ella (`useNueva()`, `UN`, `yo.base`).
5. **MET oficiales sin modificar** y con código del Compendio 2024. Dato de salud: con fuente verificada, como asociación poblacional, jamás "tu riesgo bajó X %".
6. **Las calorías del ranking se calculan con 70 kg para todos**, sin bonos, topes ni premios: son solo las que se gastaron. Moverse juntos da marca e insignias; las metas, estrellas. No cumplir una meta nunca quita nada. **Salir primero no da premio.** No todo es competencia: un grupo en modo equipo no muestra puestos.
7. **Privacidad:** el alias y el atleta los ven todos los que tienen cuenta (**Gente**), salvo quien lo apaga. En rankings, solo alias, figura, nivel, días, minutos y calorías del ranking (con 70 kg). Nunca mail, peso ni kcal personales de otros.
8. **Violeta y negro, con blanco y celeste:** violeta para calorías, acción principal, ropa y tapas; celeste para pasos y acentos. Otros colores, solo si distinguen algo. En el código la ropa violeta se sigue llamando `naranja`. Lo que no hace falta a primera vista va en un `Desplegable`. Nombre y contacto solo en `src/marca.ts`.
9. **Lo que se desbloquea** está en `app.premios` y es solo estética: nunca suma calorías ni se compra. **Entrenar** (`src/entrenar.ts`) es una biblioteca aparte: no carga actividades ni toca el ranking, y cada número de series, peso o semanas sale de una fuente citada. **Hábitos** (`src/pantallas/Habitos.tsx`) tampoco suma calorías: son privados (salvo el que se elija hacer de a dos) y opcionales, y saltear un día no borra lo hecho.
10. Sin testimonios ni cifras inventadas. Una frase entra en `src/frases.json` solo si es textual y tiene enlace a la fuente. Sin culpa ni lenguaje de "cuerpo ideal".
11. **Secretos nunca en el repo, que es público durante el piloto.** Al navegador solo llega la clave pública.
12. MOVE es gratis y se dice así. Sin servicios pagos ni cambios destructivos sobre infraestructura sin permiso del dueño. No tocar sus otros proyectos de Supabase.

## Antes de decir "listo"
`npm test` y `npm run build` en verde, y la pantalla mirada a 375 px y a 1300 px. Si algo no se probó, decirlo. Actualizar el documento que corresponda en el mismo cambio.
