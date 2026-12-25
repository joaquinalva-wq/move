# Metodología

La misma explicación, para usuarios, está en la app en `/metodo`.

## Energía

- **MET:** del Compendio 2024 de Actividades Físicas para Adultos, con su código, **sin modificar**. `tests/met-oficiales.json` guarda los valores publicados y una prueba compara todo el catálogo contra ellos.
- **Energía activa:** `(MET − 1) × 3,5 × kg × minutos / 200`. Es la que se muestra. Resta el reposo, que se gasta igual sentado; por eso da menos que otras aplicaciones.
- **Energía total:** `MET × 3,5 × kg × minutos / 200`.
- **Peso:** el que cargó la persona, opcional; si no, 70 kg. En rankings siempre 70 kg.
- "Aproximada" señala las actividades que no figuran con ese nombre en el Compendio y usan la más parecida.

## Lo que llega del reloj

Se usan el deporte, la duración y la velocidad. Las calorías del reloj no se importan: MOVE calcula las suyas igual para todos. El esfuerzo sale de la velocidad media en los tres deportes donde el Compendio la usa para distinguir intensidades; en el resto se toma **medio**.

| km/h | Suave | Medio | Fuerte |
|---|---|---|---|
| Correr | menos de 8 | 8 a 9,6 | 9,7 o más |
| Caminar | menos de 4,5 | 4,5 a 5,5 | 5,6 o más |
| Bici | menos de 16 | 16 a 22,4 | 22,5 o más |

Los cortes son una decisión de MOVE a partir de esos rangos de velocidad. Con el archivo, la persona puede cambiar el esfuerzo antes de guardar.

## Semana según la OMS

Recomendación para adultos: 150 a 300 minutos de actividad aeróbica moderada, o 75 a 150 de vigorosa, más fuerza dos o más días.

- **Minutos equivalentes:** aeróbicas de 3 a 5,9 MET valen 1; de 6 o más, 2; por debajo de 3, no cuentan (pero suman XP).
- **MET-minutos:** MET × minutos. **MET marginales-hora:** (MET − 1) × horas, la unidad de Garcia 2023.
- **Fuerza:** días de la semana con al menos una actividad de fuerza.

## Estudios citados

| Fuente | Qué se usa |
|---|---|
| [Garcia y otros, BJSM 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10423495/). 196 estudios, más de 30 millones de participantes | 150 min/sem de actividad moderada se asocian con 31 % menos mortalidad total, 29 % menos mortalidad cardiovascular, 15 % menos mortalidad por cáncer. Con 75 min: 23 %, 19 % y 10 % |
| [Pearce y otros, JAMA Psychiatry 2022](https://pubmed.ncbi.nlm.nih.gov/35416941/). 15 estudios, 191.130 personas | Media dosis: 18 % menos riesgo de depresión. Dosis completa: 25 % |
| [Momma y otros, BJSM 2022](https://pubmed.ncbi.nlm.nih.gov/35228201/). 16 estudios | Fuerza: 10 a 17 % menos mortalidad total, enfermedad cardiovascular, cáncer, diabetes y cáncer de pulmón |
| [OMS, actividad física](https://www.who.int/news-room/fact-sheets/detail/physical-activity) | Recomendaciones semanales |
| [OMS, alimentación saludable](https://www.who.int/news-room/fact-sheets/detail/healthy-diet) | Frutas y verduras, azúcar, sal, integrales |
| [Ding y otros, Lancet Public Health 2025](https://pubmed.ncbi.nlm.nih.gov/40713949/) | 7.000 pasos por día frente a 2.000: 47 % menos mortalidad total, 38 % menos demencia, 25 % menos enfermedad cardiovascular, 22 % menos síntomas de depresión, 14 % menos diabetes tipo 2 |
| [Ding y otros, BJSM 2022](https://pubmed.ncbi.nlm.nih.gov/35811091/). 346.627 personas | Actividad y alimentación juntas: una no compensa la otra |
| [Buffey y otros, Sports Medicine 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC9325803/) | Cortar el tiempo sentado con caminatas cortas y la glucosa después de comer |
| [ISSN, proteína 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5477153/) y [horarios](https://pmc.ncbi.nlm.nih.gov/articles/PMC5596471/) | 20 a 40 g de proteína por comida, cada 3 o 4 horas, en quien entrena |
| [Guías Alimentarias para la Población Argentina](https://www.argentina.gob.ar/sites/default/files/bancos/2020-08/guias-alimentarias-para-la-poblacion-argentina.pdf) | Medio plato de verduras, ocho vasos de agua |
| [Plato de Harvard](https://nutritionsource.hsph.harvard.edu/healthy-eating-plate/) | Reparto del resto del plato |
| [FoodData Central](https://fdc.nal.usda.gov/) | Proteína y azúcar de cada alimento |
| [Compendio 2024](https://pubmed.ncbi.nlm.nih.gov/38242596/) | Valores MET |

## Reglas para agregar un dato

1. Leer la publicación original, no una nota de prensa.
2. Cargarlo en `src/salud.ts` con cita, enlace y tamaño de la muestra.
3. Redactarlo como **asociación en poblaciones**. Nunca "tu riesgo bajó", "previene" ni "cura".
4. No sumar porcentajes de estudios distintos.

## Lo que no se puede afirmar

El gasto real varía mucho entre personas de igual peso. El esfuerzo es autopercibido. Los estudios son observacionales. El XP es un puntaje de juego, no una medida de salud.
