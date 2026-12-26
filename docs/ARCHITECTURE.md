# Arquitectura

```mermaid
flowchart LR
  A[Navegador: React + Vite] -->|solo funciones public.*| B[(Supabase: Postgres)]
  A -->|Google o código| C[Supabase Auth]
  C -->|SMTP| D[Gmail de MOVE]
  E[Apps Script, cada hora] -->|recordatorios con clave| B
  E -->|mail de las 18 h| F[Persona]
  E -->|aviso diario, vacío| I[Google, Apple, Mozilla, Microsoft] --> F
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
| `supabase/actualizar-0005.sql`, `actualizar-0006.sql`, `actualizar-0007.sql` | Lo mismo, para una base que ya está andando. Uno por cada migración posterior a la instalación |
| `src/frases.json` | 24 frases textuales de deportistas argentinos, con medio y enlace. Las usan el inicio y el aviso |
| `src/comunidad.ts` | Mensajes sin leer, planes próximos, desafío y lo que llegó del reloj, en una sola consulta |
| `src/reloj.ts` | Lee archivos FIT, TCX, GPX y ZIP en el dispositivo |
| `src/conector.ts` | Completa `apps-script/garmin.gs` con la dirección y el código de cada persona |
| `src/ropas.ts` | Ropa por nivel y qué se ve bien sobre cada fondo |
| `src/tarjeta.ts` | Imagen para compartir |
| `src/avisos.ts`, `src/instalacion.ts` | Avisos al celular y fijar en el inicio |
| `.github/workflows/publicar.yml` | Pruebas y publicación automática |
| `apps-script/` | Aviso al celular y recordatorio por mail (`recordatorio.gs`) (corren en la casilla de MOVE). `garmin.gs` es el conector que cada persona copia desde la app |
| `tests/` | Pruebas contra un Postgres real en memoria |

## Rutas

Públicas: `/`, `/bases`, `/privacidad`, `/metodo`, `/salud`, `/i/código` (invitación a grupo o competencia), `/p/código` (actividad compartida), `/plan/id` (plan compartido: muestra el ingreso y vuelve al plan).
Con cuenta: `/inicio`, `/cargar`, `/ranking`, `/metas`, `/grupos`, `/grupo/id`, `/competencia/id`, `/planes`, `/plan/nuevo`, `/mensajes`, `/mensajes/id`, `/semana`, `/yo`, `/atleta`, `/niveles`, `/persona/id`, `/ajustes`, `/garmin` (tutorial y estado de la conexión), `/admin`.

Los enlaces que se comparten van siempre por la raíz (`/?i=`, `/?p=`, `/?plan=`, `/?ir=`) y `src/ruta.tsx` los traduce. La carpeta de publicación se define con `BASE` y la dirección pública con `SITIO`.

## Qué pasa al cargar una actividad

1. La pantalla llama a `cargar_actividad` con una clave única: un doble toque no carga dos veces.
2. Postgres valida, busca el MET (por la velocidad o los vatios; si no hay, por la opción elegida), calcula energía y guarda.
3. `app.recalcular(persona, fecha)` toma un candado por persona y rehace el día: calorías de cada actividad, metas e insignias.
4. `app.ajustar_xp` compara lo que hay en el libro con lo que debería haber y agrega solo la diferencia.
5. Vuelve el resultado y arranca el festejo.

## Pruebas

`npm test` levanta Postgres en memoria, corre las migraciones y llama a las funciones con los mismos roles que usa Supabase. Cubre calorías, intensidad, repetición, metas, racha, actividades compartidas, paso de XP a calorías, competencias, permisos, privacidad, administración, catálogo MET y el script de Google con sus servicios simulados.

## Aviso diario

Apps Script pregunta cada hora a `avisos` a qué dispositivos les toca y les manda una señal vacía, firmada. `sw.js` se despierta y muestra la frase del día, que ya tiene guardada. Los dispositivos que ya no existen se borran solos.

El aviso figura activo solo si coinciden el celular y el servidor. Si algo falla, la hoja explica la causa y muestra el detalle técnico del navegador, para poder ayudar a distancia. Una página abierta en el navegador no puede saber si está fijada en el inicio: se recuerda en el dispositivo (`move.fijada`) cuando lo informa el sistema, al abrirla desde el ícono o con el botón «Ya la fijé».

## Reloj

Dos caminos que terminan en las mismas reglas:

- **Archivo, para cualquiera.** `src/reloj.ts` lo lee en el dispositivo y completa la pantalla de carga; la persona confirma. El archivo no se sube.
- **Garmin automático, opcional, para quien lo conecte.** En `/garmin`, `conectar_reloj` crea un código de 64 caracteres y la app entrega un programa ya completo. La persona lo pega en su cuenta de Google con su clave de Garmin, que MOVE nunca recibe. Cada hora, el programa cambia la clave por un pase de 24 horas, pide lo nuevo y llama a `reloj` con el código. La primera vez pide desde la inscripción; después, desde una semana antes de la última vez que salió bien. Solo cuenta como señal si Garmin contestó, así la app avisa cuando vence la clave.

`app.importar` descarta lo anterior a la inscripción, lo ya traído (`app.externas`) y lo que la persona ya cargó a mano, traduce el tipo (`app.tipos_reloj`) y pasa por `app.insertar_actividad` y `app.recalcular`. Al desconectar se borra el código y el programa se apaga solo en su próxima pasada.

## Web nueva con base anterior

La web se publica sola; la base se actualiza a mano. Por eso las pantallas nuevas preguntan con `useNueva()` si la base ya tiene la 0005 y, si no, muestran lo de antes. La unidad también la dice la base: `yo()` devuelve `unidad` desde la 0006, y mientras no venga la app sigue mostrando XP y suave, medio y fuerte. Lo mismo con Garmin: sin la 0007, `yo()` no trae `reloj` y la pantalla ofrece solo el archivo.

## La sesión

Queda guardada en el dispositivo y se renueva sola. Si no hay señal o el servidor tarda, la app espera y reintenta: solo vuelve a pedir el mail cuando el servidor dice que la sesión ya no vale, o al tocar «Salir». En iPhone, el ícono del inicio guarda su sesión aparte de Safari: hay que entrar una vez desde el ícono.

## Sin conexión y versiones nuevas

Al compilar, `vite.config.ts` escribe en `sw.js` la versión y la lista de archivos de la app. El navegador los guarda en la primera visita, por eso después abre sin internet (los datos no: esos vienen siempre de la base). Si se publica una versión con la página abierta, `src/main.tsx` recarga una vez para tomar la nueva.

Una actividad cargada sin señal se guarda en `localStorage`, por persona (`src/pendientes.ts`), y se manda al volver la conexión. `src/fallas.ts` separa lo que conviene reintentar (sin señal, servidor caído, ingreso vencido) de lo que el servidor rechazó: eso queda a la vista con su motivo.
