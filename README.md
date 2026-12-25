# MOVE

**Todo lo que te movés, suma.** Aplicación web para cargar cualquier actividad física en segundos y ver cuántas calorías gastaste: niveles, metas con estrellas, rankings, grupos, competencias por equipos y planes para moverse con otros.

## Probarla ahora

Con [Node.js](https://nodejs.org) 22 o superior:

```powershell
npm install
```

```powershell
npm run dev
```

Abrir <http://localhost:5180>, **Ingresar** y **Probar ahora**. Es el modo prueba: usa una base de datos dentro del navegador, con personas de ejemplo.

## Guías

| Quiero... | Leer |
|---|---|
| Publicarla con usuarios reales | [Puesta en marcha](docs/PUESTA_EN_MARCHA.md) |
| Seguir desde otra computadora | [Computadora nueva](docs/COMPUTADORA_NUEVA.md) |
| Saber qué es y qué se decidió | [Producto](docs/PRODUCT_SPEC.md) · [Decisiones](docs/DECISIONS.md) · [Hoja de ruta](docs/ROADMAP.md) |
| Entender las calorías y las metas | [Calorías y metas](docs/GAMIFICATION.md) |
| Entender los números de salud | [Metodología](docs/SCIENTIFIC_METHODOLOGY.md) |
| Ver cómo está hecha | [Arquitectura](docs/ARCHITECTURE.md) · [Base de datos](docs/DATABASE.md) · [Seguridad](docs/SECURITY.md) · [Diseño](DESIGN.md) |

## Cambiar cosas sin programar

- **Nombre, titular y contacto:** [src/marca.ts](src/marca.ts)
- **Puntos, nombres de deportes, personas:** panel de administración
- **Textos del recordatorio:** el comienzo de [recordatorio.gs](apps-script/recordatorio.gs)
