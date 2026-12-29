# Arquitectura

```mermaid
flowchart LR
  A[Navegador: React + Vite] -->|solo funciones public.*| B[(Supabase: Postgres)]
  A -->|Google o código| C[Supabase Auth]
  C -->|SMTP| D[Gmail de MOVE]
  E[Apps Script, cada diez minutos] -->|con su clave: a quién avisar| B
  E -->|mail de las 18 h| F[Persona]
  E -->|señal vacía| I[Google, Apple, Mozilla, Microsoft] --> A
  E -->|copia de respaldo diaria| L[Drive privado de MOVE]
  J[Garmin de cada persona] -->|clave personal| K[Conector en su propia cuenta de Google] -->|actividades nuevas| B
  G[GitHub main] -->|pruebas y publicación| H[GitHub Pages: archivos estáticos] --> A
```

**La idea central:** el navegador pregunta y dibuja; Postgres decide. No hay servidor propio.

## Dos motores, una misma base

`src/datos.ts` elige según exista `VITE_SUPABASE_URL`:

| | Modo prueba | Producción |
|---|---|---|
| Archivo | `src/motorPrueba.ts` | `src/motorServidor.ts` |
| Base | PGlite (Postgres en WebAssembly) dentro del navegador | Supabase |
| Estructura | las **mismas** migraciones, más `supabase/local` | `supabase/migrations` |
| Ingreso | un botón; quien prueba ve el panel de administración | Google o código |

Si cambia una migración, la base de prueba se rearma sola y se pierden sus datos.

## Carpetas

| Ruta | Contenido |
|---|---|
| `src/marca.ts` | Nombre, titular, contacto |
| `src/ruta.tsx`, `src/App.tsx`, `src/Adentro.tsx` | Rutas, entrada y marco de la app |
| `src/pantallas/` | Una pantalla por archivo |
| `src/Figura.tsx`, `src/atletas.json`, `public/atleta/` | El atleta animado: componente, medidas e imágenes |
| `scripts/atleta/` | Modelo 3D y gestos. Generan las imágenes con `npm run atleta` |
| `src/salud.ts` | Datos de salud con fuente |
| `src/reglas.ts` | Copia de las reglas para la vista previa de las calorías |
| `src/estilos.css` | Todo el estilo |
| `supabase/migrations/` | Tablas, catálogo, motor de calorías y funciones públicas |
| `supabase/plantillas/` | Mail con el código |
| `supabase/local/` | Solo para pruebas. Nunca en Supabase |
| `supabase/instalar.sql` | Las migraciones en un solo archivo. Se genera con `npm run sql` |
| `supabase/actualizar-0005.sql` a `actualizar-0016.sql` | Lo mismo, para una base que ya está andando. Uno por cada migración posterior a la instalación |
| `src/frases.json` | 24 frases textuales de deportistas argentinos, con medio y enlace. Las usan el inicio y el aviso |
| `src/comunidad.ts` | Mensajes sin leer, planes próximos, desafío y lo que llegó del reloj, en una sola consulta |
| `src/reloj.ts` | Lee archivos FIT, TCX, GPX y ZIP en el dispositivo |
| `src/conector.ts` | Completa `apps-script/garmin.gs` con la dirección de la base y, para una copia propia, el código de la persona |
| `src/ropas.ts` | Ropas, pieles, tintes, accesorios, fondos, etapas del dibujo y qué se ve bien sobre cada fondo |
| `src/premios.tsx` | Lo que se desbloquea: cómo se gana, cuánto falta y qué está más cerca |
| `src/entrenar.ts`, `src/carrera.ts`, `src/semanas.ts` | Ejercicios, rutinas y planes para correr, con sus fuentes. Lo que la persona anota queda en el dispositivo |
| `src/Gesto.tsx`, `src/gestos.json`, `public/gestos/` | Los movimientos animados de Entrenar. Se generan con `npm run gimnasio` |
| `src/tarjeta.ts` | Imagen para compartir |
| `src/avisos.ts`, `src/instalacion.ts` | Avisos al celular y fijar en el inicio |
| `.github/workflows/publicar.yml` | Pruebas y publicación automática |
| `apps-script/` | `recordatorio.gs`: avisos al celular, recordatorio por mail y copia de respaldo (corre en la casilla de MOVE). `garmin.gs` es el conector: una página que publica el dueño y corre en la cuenta de Google de cada persona, o una copia propia |
| `tests/` | Pruebas contra un Postgres real en memoria |

## Rutas

Públicas: `/`, `/bases`, `/privacidad`, `/metodo`, `/salud`, `/ideas`, `/i/código` (invitación a grupo o competencia), `/p/código` (actividad compartida), `/plan/id` (plan compartido: muestra el ingreso y vuelve al plan).
Con cuenta: `/inicio`, `/cargar`, `/ranking`, `/metas`, `/grupos`, `/grupo/id`, `/grupo/id/actividad`, `/competencia/id`, `/planes`, `/plan/nuevo`, `/mensajes`, `/mensajes/id`, `/semana`, `/yo`, `/atleta`, `/gente`, `/entrenar`, `/entrenar/id`, `/pasos`, `/habitos`, `/habitos/foco/id` (el pomodoro), `/recomendar`, `/alimentacion`, `/alimentacion/id`, `/niveles`, `/persona/id`, `/ajustes`, `/garmin` (tutorial y estado de la conexión), `/admin`.

Los enlaces que se comparten van siempre por la raíz (`/?i=`, `/?p=`, `/?plan=`, `/?de=`, `/?ir=`) y `src/ruta.tsx` los traduce. La carpeta de publicación se define con `BASE` y la dirección pública con `SITIO`.

## Qué pasa al cargar una actividad

1. La pantalla llama a `cargar_actividad` con una clave única: un doble toque no carga dos veces.
2. Postgres valida, busca el MET (por la velocidad o los vatios; si no hay, por la opción elegida), calcula energía y guarda.
3. `app.recalcular(persona, fecha)` toma un candado por persona y rehace el día: calorías de cada actividad, metas, insignias y desbloqueos.
4. `app.ajustar_xp` compara lo que hay en el libro con lo que debería haber y agrega solo la diferencia.
5. Vuelve el resultado y arranca el festejo.

## Pruebas

`npm test` levanta Postgres en memoria, corre las migraciones y llama a las funciones con los mismos roles que usa Supabase. Cubre calorías, intensidad, repetición, metas, racha, actividades compartidas, paso de XP a calorías, competencias, permisos, privacidad, administración, catálogo MET y el script de Google con sus servicios simulados.

## Avisos en el celular

| Aviso | Cuándo | Límite |
|---|---|---|
| Te escribieron | Hay mensajes sin leer desde hace más de un minuto. Dice quién, nunca qué | Entre los dos, tres por día y nunca de 22 a 8. Uno por persona que escribe y por día |
| Comentaron algo tuyo en un grupo | Hay comentarios nuevos de las últimas 12 horas. Dice quién y en qué deporte, nunca el texto | El mismo |
| Alguien se suma a tu plan | Se sumó en las últimas 12 horas | El mismo |
| Tu plan empieza en una hora | Entre 10 y 70 minutos antes | Siempre, salvo que lo hayas armado o te hayas sumado hace menos de dos horas |
| La frase del día | En el horario que eligió | Una por día |

Cada persona prende o apaga cada uno (`perfiles.avisa`). El recorrido:

1. Apps Script llama a `avisos` cada diez minutos. `app.por_avisar` decide qué hay, lo deja en espera en `avisos.muestra` con vencimiento y lo anota en `avisados` para no repetir.
2. El script manda a esos dispositivos una señal **vacía**, firmada. Los que ya no existen se borran solos.
3. `sw.js` se despierta y le pregunta a `aviso_para`, con su propia dirección, qué mostrar. Si no hay nada, o no contesta en 8 segundos, muestra la frase del día, que ya tiene guardada.
4. Al tocarlo se abre la charla o el plan (`/?ir=mensajes/ID`). Si la app ya estaba abierta, va ahí sin recargar.

`vite.config.ts` escribe en `sw.js` la dirección y la clave pública de la base al compilar.

El aviso figura activo solo si coinciden el celular y el servidor. Si algo falla, la hoja explica la causa y muestra el detalle técnico del navegador, para poder ayudar a distancia. Una página abierta en el navegador no puede saber si está fijada en el inicio: se recuerda en el dispositivo (`move.fijada`) cuando lo informa el sistema, al abrirla desde el ícono o con el botón «Ya la fijé».

## Copia de respaldo

Una vez por día, el mismo script pide `respaldo` y guarda `move-AAAA-MM-DD.json` en una carpeta privada del Drive de MOVE. Conserva 14; las anteriores van a la papelera. Qué trae y cómo se vuelve a poner: [DATABASE](DATABASE.md#copia-de-respaldo).

## Reloj

Dos caminos que terminan en las mismas reglas:

- **Archivo, para cualquiera.** `src/reloj.ts` lo lee en el dispositivo y completa la pantalla de carga; la persona confirma. El archivo no se sube.
- **Garmin automático, opcional, para quien lo conecte.** En `/garmin`, `conectar_reloj` crea un código de 64 caracteres y la app entrega un programa ya completo. Hay dos maneras de ponerlo a andar, con el mismo `garmin.gs`:
  - **Desde el celular.** El dueño lo publica una vez como aplicación web que se ejecuta como quien la abre, y su dirección va en `garmin`, en `src/marca.ts`. `/garmin` la abre con el código de la persona; ella pega ahí su clave. `vincular` la prueba con Garmin y con MOVE antes de guardarla en las propiedades de usuario y crear el disparador, las dos cosas en la cuenta de Google de esa persona. Un enlace viejo no pisa una conexión que anda.
  - **Con una copia propia.** La persona lo pega en su Apps Script. Es el único camino mientras `garmin` esté vacío.

  En ninguna de las dos MOVE recibe la clave. Cada hora, el programa cambia la clave por un pase de 24 horas, pide lo nuevo y llama a `reloj` con el código. La primera vez pide desde la inscripción; después, desde una semana antes de la última vez que salió bien. Solo cuenta como señal si Garmin contestó, así la app avisa cuando vence la clave.

`app.importar` descarta lo anterior a la inscripción, lo ya traído (`app.externas`) y lo que la persona ya cargó a mano, traduce el tipo (`app.tipos_reloj`) y pasa por `app.insertar_actividad` y `app.recalcular`. Al desconectar se borra el código y el programa se apaga solo en su próxima pasada.

## Web nueva con base anterior

La web se publica sola; la base se actualiza a mano. Por eso las pantallas nuevas preguntan con `useNueva()` si la base ya tiene la 0005 y, si no, muestran lo de antes. La unidad también la dice la base: `yo()` devuelve `unidad` desde la 0006, y mientras no venga la app sigue mostrando XP y suave, medio y fuerte. Lo mismo con Garmin: sin la 0007, `yo()` no trae `reloj` y la pantalla ofrece solo el archivo. Y con los avisos: sin la 0008 no trae `avisa` y Ajustes ofrece solo el aviso diario. Desde la 0009, `yo()` dice en `base` qué número de actualización tiene: lo nuevo se muestra con `(yo.base ?? 0) >= 9`.

## La sesión

Queda guardada en el dispositivo y se renueva sola. Si no hay señal o el servidor tarda, la app espera y reintenta: solo vuelve a pedir el mail cuando el servidor dice que la sesión ya no vale, o al tocar «Salir». En iPhone, el ícono del inicio guarda su sesión aparte de Safari: hay que entrar una vez desde el ícono.

## Sin conexión y versiones nuevas

Al compilar, `vite.config.ts` escribe en `sw.js` la versión y la lista de archivos de la app. El navegador los guarda en la primera visita, por eso después abre sin internet (los datos no: esos vienen siempre de la base). Si se publica una versión con la página abierta, `src/main.tsx` recarga una vez para tomar la nueva.

Una actividad cargada sin señal se guarda en `localStorage`, por persona (`src/pendientes.ts`), y se manda al volver la conexión. `src/fallas.ts` separa lo que conviene reintentar (sin señal, servidor caído, ingreso vencido) de lo que el servidor rechazó: eso queda a la vista con su motivo.
