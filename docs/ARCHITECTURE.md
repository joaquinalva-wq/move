# Arquitectura

```mermaid
flowchart LR
  A[Navegador: React + Vite] -->|solo funciones public.*| B[(Supabase: Postgres)]
  A -->|Google o código| C[Supabase Auth]
  C -->|SMTP| D[Gmail de MOVE]
  E[Apps Script, cada hora] -->|recordatorios con clave| B
  E -->|mail de las 18 h| F[Persona]
  E -->|aviso diario, vacío| I[Google, Apple, Mozilla, Microsoft] --> F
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
| `src/reglas.ts` | Copia de las reglas para la vista previa del XP |
| `src/estilos.css` | Todo el estilo |
| `supabase/migrations/` | Tablas, catálogo, motor de XP y funciones públicas |
| `supabase/plantillas/` | Mail con el código |
| `supabase/local/` | Solo para pruebas. Nunca en Supabase |
| `supabase/instalar.sql` | Las migraciones en un solo archivo. Se genera con `npm run sql` |
| `src/mensajes.json` | Las 60 historias del aviso diario |
| `src/avisos.ts`, `src/instalacion.ts` | Avisos al celular y fijar en el inicio |
| `.github/workflows/publicar.yml` | Pruebas y publicación automática |
| `apps-script/` | Aviso al celular y recordatorio por mail |
| `tests/` | Pruebas contra un Postgres real en memoria |

## Rutas

Públicas: `/`, `/bases`, `/privacidad`, `/metodo`, `/salud`, `/i/código` (invitación a grupo o competencia), `/p/código` (actividad compartida).
Con cuenta: `/inicio`, `/cargar`, `/ranking`, `/metas`, `/grupos`, `/grupo/id`, `/competencia/id`, `/yo`, `/persona/id`, `/ajustes`, `/admin`.

Los enlaces que se comparten van siempre por la raíz (`/?i=`, `/?p=`, `/?ir=`) y `src/ruta.tsx` los traduce. La carpeta de publicación se define con `BASE` y la dirección pública con `SITIO`.

## Qué pasa al cargar una actividad

1. La pantalla llama a `cargar_actividad` con una clave única: un doble toque no carga dos veces.
2. Postgres valida, busca el MET, calcula energía y guarda.
3. `app.recalcular(persona, fecha)` toma un candado por persona y rehace el día: actividades, ×2, día activo, metas e insignias.
4. `app.ajustar_xp` compara lo que hay en el libro con lo que debería haber y agrega solo la diferencia.
5. Vuelve el resultado y arranca el festejo.

## Pruebas

`npm test` levanta Postgres en memoria, corre las migraciones y llama a las funciones con los mismos roles que usa Supabase. Cubre XP, topes, repetición, metas, racha, ×2, competencias, permisos, privacidad, administración, catálogo MET y el script de Google con sus servicios simulados.

## Aviso diario

Apps Script pregunta cada hora a `avisos` a qué dispositivos les toca y les manda una señal vacía, firmada. `sw.js` se despierta y muestra la historia del día, que ya tiene guardada; es la misma que aparece en el inicio. Los dispositivos que ya no existen se borran solos.

El aviso figura activo solo si coinciden el celular y el servidor. Si algo falla, la hoja explica la causa y muestra el detalle técnico del navegador, para poder ayudar a distancia. Una página abierta en el navegador no puede saber si está fijada en el inicio: se recuerda en el dispositivo (`move.fijada`) cuando lo informa el sistema, al abrirla desde el ícono o con el botón «Ya la fijé».

## Sin conexión y versiones nuevas

Al compilar, `vite.config.ts` escribe en `sw.js` la versión y la lista de archivos de la app. El navegador los guarda en la primera visita, por eso después abre sin internet (los datos no: esos vienen siempre de la base). Si se publica una versión con la página abierta, `src/main.tsx` recarga una vez para tomar la nueva.
