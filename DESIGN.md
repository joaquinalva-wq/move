---
name: MOVE
description: Planos de color que se mueven. El disco bermellón es el XP.
colors:
  papel: "#F3F5FA"
  plano: "#E6EAF5"
  linea: "#D5DBEC"
  blanco: "#FFFFFF"
  tinta: "#17123B"
  tinta2: "#544F78"
  indigo: "#3B2DD6"
  indigo2: "#2A1FA8"
  xp: "#FF4A26"
  oro: "#FFC21A"
  verde: "#12A66A"
  verde-texto: "#0B7A4D"
  rosa: "#FFB3D1"
  celeste: "#9AD7FF"
  menta: "#8FDDB6"
  mal: "#A3122E"
typography:
  display:
    fontFamily: "Anybody Variable, system-ui, sans-serif"
    fontWeight: 850
    lineHeight: 1.04
  body:
    fontFamily: "Onest Variable, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  base: "16px"
  grande: "26px"
  boton: "99px"
---

# Diseño de MOVE

Describe lo construido. Los valores viven en `src/estilos.css`.

## La idea

Una figura hecha de planos de color, en la tradición del afiche gráfico japonés, que **se transforma** de un deporte a otro. Siempre la acompaña un disco bermellón: pelota, sol o meta, según el caso. **Ese disco es el XP.** Al cargar una actividad crece hasta llenar la pantalla.

## Reglas

1. **Bermellón solo para XP.** Ni errores, ni adornos, ni botones que no sumen puntos. El texto encima va en tinta, nunca en blanco.
2. **Planos, no cajas.** Sin contornos, sombras duras, vidrio ni degradados. Las zonas se separan por color y espacio.
3. **El XP es el número más grande de cada pantalla.**
4. **El ancho también mide.** Anybody se estira: los números se ensanchan a medida que crece el progreso.
5. Oro para estrellas. Verde para lo confirmado. Índigo para acciones y selección.
6. Solo tema claro.

## Color por tema

`data-c` (`indigo`, `rosa`, `celeste`, `oro`, `verde`, `xp`) define fondo `--c`, texto `--ct` y los colores de la figura. Sirve para portadas, avatares y grupos.

## Tipografía

- **Anybody Variable:** títulos, números y códigos. Peso 750 a 900; ancho según jerarquía.
- **Onest Variable:** todo lo demás. Línea de hasta 62 caracteres.
- `h1` de 2 a 3,1 rem, `h2` de 1,3 a 1,65 rem.

## Medidas

Portada 1160 px, aplicación 980 px. El quiebre es a 900 px: debajo, navegación inferior con **Cargar** al centro; encima, lateral. Objetivos táctiles de 44 px como mínimo; botón principal, 56 px.

## Movimiento

| Dónde | Qué |
|---|---|
| Figura | Se mueve en su gesto y muta entre deportes; el ritmo sigue al esfuerzo |
| Festejo | El disco inunda la pantalla, cuenta el XP y avanza el nivel |
| Portada | Los planos crecen con el desplazamiento, donde el navegador lo permite |
| Pantallas | Transición de 200 a 240 ms |
| Espera | El disco pica como una pelota |

Curva `cubic-bezier(.16,1,.3,1)`. Con **reducir movimiento** activado, la figura queda quieta y no hay papelitos. Fuera de pantalla, la figura se detiene para no gastar batería.

## Voz

Español rioplatense, frases cortas, de vos. Alienta sin culpar. Cada error dice qué hacer. Sin emojis como íconos.

## No hacer

Cuerpos "ideales", fotos de gimnasio, lenguaje de peso, rótulos chicos en mayúscula sobre los títulos, grillas de tarjetas idénticas, texto con degradado, bordes de color a un costado.
