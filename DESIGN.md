---
name: MOVE
description: Violeta y negro, con blanco y celeste. Cada exposición del atleta es un día que apareciste.
colors:
  negro: "#0B0B0C"
  grafito: "#1B1B1D"
  carbon: "#333336"
  gris: "#626266"
  medio: "#C9C9C6"
  linea: "#E0E0DE"
  plano: "#F2F2F0"
  blanco: "#FFFFFF"
  xp: "#6D28FF"
  xp2: "#5B16E8"
  xpt: "#A98BFF"
  xps: "#ECE5FF"
  cielo: "#5CC8FF"
  cielo2: "#0A6FB3"
  verde: "#00804A"
  amarillo: "#FFC800"
  rojo: "#E0103A"
  mal: "#C00D2E"
typography:
  display:
    fontFamily: "Sofia Sans Extra Condensed Variable, Arial Narrow, sans-serif"
    fontWeight: 900
    lineHeight: 0.92
  body:
    fontFamily: "Sofia Sans Variable, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  control: "8px"
  chico: "14px"
  bloque: "20px"
  grande: "30px"
  fila: "99px"
  avatar: "50%"
---

# Diseño de MOVE

Describe lo construido. Los valores viven en `src/estilos.css`.

## La idea

**Cronofotografía.** Un atleta en blanco y negro deja a su paso las exposiciones anteriores del mismo gesto. En la app, cada exposición es un día: la semana se ve como un movimiento que se va completando. Eso es la constancia, dibujada.

Referencia de tono: las marcas deportivas grandes. Tipografía condensada enorme, violeta y negro, blanco para respirar, celeste como acento y bloques de puntas redondeadas. No se usan sus logos, letras ni fotos.

## Reglas

1. **El violeta es la energía:** calorías, acción principal, ropa del atleta y tapas de sección. Encima va texto blanco. Sobre negro, los números en violeta usan `xpt`, que se lee. La ropa que cada uno ganó (`src/ropas.ts`) lleva su propio color.
   **El celeste es el segundo:** pasos, agua, comparaciones y una palabra de acento sobre violeta o negro. Sobre blanco, para texto e íconos, `cielo2`. Nunca un botón principal.
   Fuera de esos dos, el color aparece solo donde distingue cosas: deportes en un gráfico, tipos de publicación, equipos y personas.
2. **Las calorías son el número más grande de cada pantalla**, en itálica. La itálica se reserva para ellas y para la marca.
3. **Puntas redondeadas.** Cuanto más grande el bloque, más curva: 8, 14, 20 y 30 px (`--r1` a `--r4`). Botones y campos, 14 px; solo las barras de avance terminan en semicírculo (`--fila`). Una esquina nunca queda recta al lado de una curva. Sin sombras, vidrio ni degradados.
4. Negro para elegir y seleccionar. Verde para lo confirmado. Rojo `mal` solo para errores.
5. Títulos y botones en mayúscula condensada; el texto que se lee, en minúscula y a 62 caracteres por línea como mucho.
6. Solo tema claro. Se usa al sol.
7. **Un botón nunca queda gris porque falta un dato.** Se deja tocar y avisa qué falta (`falta` de `Boton`); además lleva al primer campo vacío. Gris, solo mientras trabaja.

## Color de cada persona

El identificador guardado en la base no cambia; cambia el color que se ve.

| Id | Nombre | Color | Texto encima |
|---|---|---|---|
| `indigo` | Azul | `#1746FF` | Blanco |
| `rosa` | Rojo | `#E0103A` | Blanco |
| `celeste` | Celeste | `#6CC6FF` | Negro |
| `oro` | Amarillo | `#FFC800` | Negro |
| `verde` | Verde | `#00804A` | Blanco |

## El atleta

- Modelo 3D propio, con cara, manos, pliegues en la tela y mechones de pelo. La cara no es la de nadie en particular. Tres contexturas (fina, ancha y grande), seis tonos de piel, ocho peinados, once tintes, siete prendas, tres barbas y seis accesorios.
- **Etapas** (`ETAPAS`): el dibujo empieza simple y con cada nivel suma volumen, sombra, luz, contraste, estela y chispas. Con `nivel`, `Figura` lo para en una base de siete tramos que se encienden de a uno. El `Avatar` lleva el mismo aro. Los colores elegidos se ven desde el primer día.
- Son 35 gestos. `scripts/atleta/poses.ts` define cada uno y `npm run atleta` genera las tiras en `public/atleta/` y las medidas en `src/atletas.json`. `npm run atleta -- correr` rehace uno solo y `-- correr grande`, solo su contextura grande. `-- nuevas` dibuja solo prendas, barbas y accesorios, sin tocar el cuerpo.
- La tira viene en gris y otras aparte marcan ropa, piel, prendas, barbas, pelo y accesorios: `Figura` pinta por capas en el navegador, así las mismas imágenes sirven para todas las combinaciones. Cada tira tiene una versión liviana (`-m`) para los tamaños chicos. Se dibuja con los puntos reales de la pantalla, hasta tres por punto de diseño.
- La ropa se pinta en gris primero y con el color encima después, así la sombra que deja en la piel no se tiñe. `tenir` (lienzo) y `armar` (app) tienen que hacerlo igual.
- Al regenerar las imágenes hay que subir `V` en `src/Figura.tsx` y `ATLETAS` en `public/sw.js`, o cada celular sigue mostrando las que tenía guardadas.
- Si la ropa elegida no se despega del fondo, `ropaSobre` pone una lisa.
- `Figura` anima, `Retrato` es el avatar, `Icono` la versión chica. `rastro` muestra las exposiciones anteriores.
- `poseDe` elige el gesto de cada deporte (`MEJOR`, en `src/ropas.ts`).

## Medidas

Portada de 1240 px como máximo. El quiebre es a 900 px: debajo, navegación inferior con **Cargar** al centro; encima, barra lateral negra, que suma **Entrenar** y **Comer bien**. Objetivos táctiles de 44 px como mínimo; botones de 48.

## Movimiento

| Dónde | Qué |
|---|---|
| Portada | El atleta corre dejando rastro y cambia de deporte |
| Así funciona | La escena queda fija y cambia con el desplazamiento |
| Festejo | Tres intensidades: una carga común, un logro y un nivel nuevo. Las calorías cuentan hacia arriba y avanza el nivel. La entrada depende del deporte (`src/festejo.ts`). Un récord se dice con el valor nuevo y el anterior |
| Inicio | La semana en siete exposiciones: las llenas son los días con actividad |
| Consejo del día | El plato se sirve o el vaso se llena una sola vez, al aparecer. El agua es celeste: el violeta sigue siendo energía |
| Frases | Pasan solas; se detienen al tocarlas o al apretar pausa. A pantalla completa, una por vez |
| Ranking | Las filas se acomodan y marcan cuántos puestos cambió cada una |
| Pantallas | Entrada corta, sin demorar la lectura |

Curva `cubic-bezier(.16,1,.3,1)`. Con **reducir movimiento** activado, el atleta queda quieto. Fuera de pantalla se detiene, para no gastar batería.

## Calendario de planes

Día grande en condensada, hora y zona arriba de todo. El bloque lleva el color y el atleta de quien propone, así se reconoce a la persona antes de leer. Dos vistas: por día y por persona.

Los filtros van en una sola fila que se desliza y solo aparecen si hay algo que filtrar. Lo que ya pasó y falta cargar va primero, con el botón violeta.

## Desbloqueos

Cada cosa se muestra puesta en el atleta propio, no como ícono suelto. Lo que falta lleva candado, qué hacer y una barra de avance. Siempre se ve lo más cercano.

## Hábitos

Cada hábito es un jacarandá que se llena con los días: 21 flores y la copa está completa. Es el único adorno; el resto es el nombre, el día y un botón grande para tildar. El pomodoro es una pantalla negra con el tiempo gigante y nada más.

En el inicio, lo de hoy se tilda sin salir. Sin hábitos hay una sola invitación, que se puede cerrar.

## Accesos directos

Debajo del marcador, una grilla de íconos con nombre lleva a todo. En el celular el marcador es más bajo para que se vean sin desplazar.

## Entrenar

Una sección aparte: tapa negra, el movimiento animado con botón de pausa y el músculo que trabaja marcado. Pasos numerados cortos. El violeta queda para la acción principal.

## Plan, récords y mes

- **Plan de 4 semanas:** una escalera de cuatro escalones. La altura son los minutos de esa semana y el relleno, lo hecho.
- **Récords:** el número grande y, al lado, cuándo fue. Sin medallas ni podios: es contra uno mismo.
- **Destacados:** el atleta de cada persona y una frase con su dato. Nunca una lista ordenada.
- **Tu mes:** pantallas llenas en violeta, blanco y negro, una idea en cada una. Se pasan tocando, deslizando o con las flechas; nunca solas.

## Empresas y colegios

- **Panel:** título, cuatro totales y un gráfico por pregunta, cada uno con su tabla para leer los números.
- **Papel:** el informe sale en dos hojas A4 y el afiche en una, en blanco y negro con un solo acento. Lo que solo sirve en pantalla no se imprime.
- **Pantalla grande:** fondo negro, letras para leer a cuatro metros, escenas que rotan. El QR queda siempre a la vista.

## Datos

Todo en `src/graficos.tsx`. Se animan al aparecer, se tocan para ver el número y tienen su texto para lectores de pantalla.

| Gráfico | Para qué |
|---|---|
| `Aros` | Hoy o la semana contra lo buscado |
| `Columnas` | Días o semanas. Violeta para calorías y minutos, celeste para pasos. Lo estimado va más claro y se dice |
| `Reparto` | Cuánto fue de cada deporte. Es el único que usa la paleta `--g1` a `--g5`, siempre con nombre y porcentaje al lado; si hay más de cinco, cuatro y «Otras» en gris |

Los textos van en negro o gris, nunca en el color del dato. Un solo eje por gráfico. Todo número de salud lleva su fuente al lado.

## A la vista y plegado

Cada pantalla muestra primero lo que se viene a hacer o a mirar. Lo demás sigue estando, dentro de un `Desplegable`: título y, al lado, un dato corto que dice qué hay adentro sin abrirlo. Se acuerda en el dispositivo de lo que cada uno dejó abierto. **Nunca se pliega** la acción principal, un error, algo que espera respuesta ni el dato que da nombre a la pantalla.

## Muro de alimentación

Cada tipo de publicación tiene color, ícono y nombre, los tres juntos. El título es lo más grande; me gusta, comentarios y pasar van debajo. Sin fotos.

## WhatsApp

Botón negro con el logo en su verde, que no aparece en ningún otro lado. El texto se ve antes de mandarlo.

## Voz

Español rioplatense, frases cortas, de vos. Alienta sin culpar. Cada error dice qué hacer. Sin emojis como íconos.

## No hacer

Fotos de gimnasio, lenguaje de peso, rótulos chicos en mayúscula sobre los títulos, grillas de tarjetas idénticas, texto con degradado, bordes de color a un costado, más colores que el violeta y el celeste sin que distingan algo, desplegables adentro de desplegables.
