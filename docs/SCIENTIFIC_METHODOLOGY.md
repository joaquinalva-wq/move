# Metodología

La misma explicación, para usuarios, está en la app en `/metodo`.

## Energía

- **MET:** del Compendio 2024 de Actividades Físicas para Adultos, con su código, **sin modificar**. `tests/met-oficiales.json` guarda los valores publicados y una prueba compara todo el catálogo contra ellos.
- **Energía activa:** `(MET − 1) × 3,5 × kg × minutos / 200`. Es la que se muestra. Resta el reposo, que se gasta igual sentado; por eso da menos que otras aplicaciones.
- **Energía total:** `MET × 3,5 × kg × minutos / 200`.
- **Peso:** el que cargó la persona, opcional; si no, 70 kg. En rankings, niveles y totales, siempre 70 kg: así se compara lo que se hizo y nadie puede deducir el peso de otro.
- "Aproximada" señala las actividades que no figuran con ese nombre en el Compendio y usan la más parecida. Por ejemplo, el entrenamiento de fútbol combina los códigos de circuito y de fútbol según qué se hizo.

## Intensidad: de lo más exacto a lo menos

Nadie elige "suave, medio o fuerte". En este orden:

1. **Una medida.** Caminar, correr, bici, patín y natación: distancia y tiempo dan la velocidad. Bici fija y remo: los vatios promedio del tablero. El Compendio tiene un MET por escalón y se usa el que ya se alcanzó, sin interpolar. Se rechazan velocidades y vatios imposibles.
2. **Qué hiciste.** Opciones con las palabras del Compendio, que cualquiera puede comprobar: partido o entrenamiento, dobles o singles, con subidas o en llano.
3. **La prueba del habla**, donde no hay otra referencia: si podías charlar, moderado; si solo salían palabras sueltas, intenso. Es la que recomiendan los [CDC](https://www.cdc.gov/physical-activity-basics/measuring/index.html).

Los límites de velocidad son los más bajos de cada fila del Compendio, pasados de millas por hora a km/h. Qué opción aparece marcada de entrada, los máximos creíbles y las frases cortas son decisiones de MOVE.

## Lo que llega del reloj

Se usan el deporte, la duración y la distancia, con los mismos escalones de arriba. En los deportes sin distancia, Garmin aporta la intensidad según las pulsaciones: **fuerte** si al menos la mitad del tiempo fue vigoroso, **media** si al menos la mitad fue moderado o vigoroso, **suave** si no. Ese corte es una regla de MOVE sobre los minutos de intensidad que calcula el reloj (si no vienen, zona 3 como moderado y 4 y 5 como vigoroso). Sin pulsaciones se toma la opción habitual; con el archivo, la persona puede cambiarla antes de guardar. Las calorías del reloj no se importan: MOVE calcula las suyas igual para todos.

## Pasos

- **Lo anotado manda:** el número del celular o del reloj, que la persona copia. Una web no puede leer ese contador.
- **Lo estimado es un piso:** minutos de caminata o senderismo × 100 y de corrida × 130. Son los umbrales de cadencia de Tudor-Locke: 100 pasos por minuto es una caminata moderada y 130, el comienzo de lo vigoroso. No incluye lo que se camina sin cargar.
- **La referencia, 7.000 por día,** sale de Ding y otros, 2025. Es una comparación entre poblaciones, no una meta obligatoria.

## Semana según la OMS

Recomendación para adultos: 150 a 300 minutos de actividad aeróbica moderada, o 75 a 150 de vigorosa, más fuerza dos o más días.

- **Minutos equivalentes:** aeróbicas de 3 a 5,9 MET valen 1; de 6 o más, 2; por debajo de 3, no cuentan (pero suman calorías).
- **MET-minutos:** MET × minutos. **MET marginales-hora:** (MET − 1) × horas, la unidad de Garcia 2023.
- **Fuerza:** días de la semana con al menos una actividad de fuerza.

## Estudios citados

| Fuente | Qué se usa |
|---|---|
| [Garcia y otros, BJSM 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10423495/). 196 estudios, más de 30 millones de participantes | 150 min/sem de actividad moderada se asocian con 31 % menos mortalidad total, 29 % menos mortalidad cardiovascular, 15 % menos mortalidad por cáncer. Con 75 min: 23 %, 19 % y 10 % |
| [Pearce y otros, JAMA Psychiatry 2022](https://pubmed.ncbi.nlm.nih.gov/35416941/). 15 estudios, 191.130 personas | Media dosis: 18 % menos riesgo de depresión. Dosis completa: 25 % |
| [Momma y otros, BJSM 2022](https://pubmed.ncbi.nlm.nih.gov/35228201/). 16 estudios | Fuerza: 10 a 17 % menos mortalidad total, enfermedad cardiovascular, cáncer, diabetes y cáncer de pulmón |
| [Aral y Nicolaides, Nature Communications 2017](https://www.nature.com/articles/ncomms14753). 1,1 millones de personas, 5 años | Por cada km de más que corren los amigos, 0,3 km más ese mismo día |
| [Patel y otros (STEP UP), JAMA Internal Medicine 2019](https://jamanetwork.com/journals/jamainternalmedicine/fullarticle/2749761). Ensayo con 602 adultos con sobrepeso u obesidad, 24 semanas más 12 de seguimiento | Pasos diarios más que con meta sola: competencia 920, apoyo 689, colaboración 637. En el seguimiento, 569, 428 y 126; solo la primera significativa |
| [Hanson y Jones, BJSM 2015](https://pmc.ncbi.nlm.nih.gov/articles/PMC4453623/). 42 estudios de grupos de caminata, 1.843 personas | Antes y después: menos presión, pulso en reposo y síntomas de depresión. Buena constancia |
| [OMS, actividad física](https://www.who.int/news-room/fact-sheets/detail/physical-activity) | Recomendaciones semanales |
| [OMS, alimentación saludable](https://www.who.int/news-room/fact-sheets/detail/healthy-diet) | Frutas y verduras, azúcar, sal, integrales |
| [Ding y otros, Lancet Public Health 2025](https://pubmed.ncbi.nlm.nih.gov/40713949/) | 7.000 pasos por día frente a 2.000: 47 % menos mortalidad total, 38 % menos demencia, 25 % menos enfermedad cardiovascular, 22 % menos síntomas de depresión, 14 % menos diabetes tipo 2 |
| [Tudor-Locke y otros, BJSM 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC6029645/) | 100 pasos por minuto como caminata moderada y 130 como comienzo de lo vigoroso |
| [Ding y otros, BJSM 2022](https://pubmed.ncbi.nlm.nih.gov/35811091/). 346.627 personas | Actividad y alimentación juntas: una no compensa la otra |
| [Buffey y otros, Sports Medicine 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC9325803/) | Cortar el tiempo sentado con caminatas cortas y la glucosa después de comer |
| [ISSN, proteína 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5477153/) y [horarios](https://pmc.ncbi.nlm.nih.gov/articles/PMC5596471/) | 20 a 40 g de proteína por comida, cada 3 o 4 horas, en quien entrena |
| [MedlinePlus, nutrición y rendimiento deportivo](https://medlineplus.gov/spanish/ency/article/002458.htm), revisión del 20 de agosto de 2026 | Antes: 3 o 4 horas después de una comida completa, hidratos si la actividad pasa de una hora, unos 600 ml de agua entre una y dos horas antes. Durante: 120 a 240 ml cada 15 a 20 minutos; agua la primera hora |
| [Guías Alimentarias para la Población Argentina](https://www.argentina.gob.ar/sites/default/files/bancos/2020-08/guias-alimentarias-para-la-poblacion-argentina.pdf) | Medio plato de verduras, ocho vasos de agua |
| [Plato de Harvard](https://nutritionsource.hsph.harvard.edu/healthy-eating-plate/) | Reparto del resto del plato |
| [FoodData Central](https://fdc.nal.usda.gov/) | Proteína y azúcar de cada alimento |
| [Lally y otros, European Journal of Social Psychology 2010](https://doi.org/10.1002/ejsp.674). 96 personas, 12 semanas | Un hábito tardó entre 18 y 254 días en salir solo; la mitad, 66 o menos. Saltear una vez no lo frenó |
| Maxwell Maltz, *Psycho-Cybernetics*, 1960 | De ahí viene la idea de los 21 días. Es la observación de un cirujano, no un estudio, y la app lo dice |
| Francesco Cirillo, técnica Pomodoro, años 80 | 25 minutos de foco y 5 de pausa; una pausa larga cada cuatro. Es un método, no un resultado de salud |
| [Quote Investigator](https://quoteinvestigator.com/2013/01/10/watch-your-thoughts/) | La frase «tus pensamientos serán tus palabras…» no tiene autor comprobado: se muestra sin firma |
| [Compendio 2024](https://pubmed.ncbi.nlm.nih.gov/38242596/) | Valores MET |

## Entrenar

Los números de la biblioteca salen de estas fuentes. Son para personas adultas sanas y no reemplazan a un profesional.

| Fuente | Qué se usa |
|---|---|
| [ACSM 2026](https://journals.lww.com/acsm-msse/fulltext/2026/04000/american_college_of_sports_medicine_position.21.aspx). 137 revisiones, más de 30.000 participantes | Cuántas series y cuántos días por semana, y que más series por músculo ayudan a ganar tamaño |
| [ACSM 2009](https://tourniquets.org/wp-content/uploads/PDFs/ACSM-Progression-models-in-resistance-training-for-healthy-adults-2009.pdf) | 8 a 12 repeticiones para empezar, 1 a 2 minutos de descanso y subir el peso de 2 a 10 % |
| [NHS, Couch to 5K](https://www.nhs.uk/better-health/get-active/get-running-with-couch-to-5k/couch-to-5k-running-plan/) | La progresión de 0 a 5 km en 9 semanas |
| [Br J Sports Med 2025](https://doi.org/10.1136/bjsports-2024-109380) | Más lesiones cuando una salida supera en más de 10 % a la más larga del último mes. Leído en el resumen |
| [Bosquet y otros, MSSE 2007](https://doi.org/10.1249/mss.0b013e31806010e0) | Bajar el volumen las dos últimas semanas antes de la carrera. Leído en el resumen |

Los planes de 10 km, media y maratón son propios, armados con esas reglas; `tests/entrenar.test.ts` controla que ninguna semana las rompa.

## El consejo del inicio

Es una regla fija, no un cálculo (`src/despues.ts`): si hay un plan para hoy, qué comer o tomar antes; si ya hubo actividad, qué comer o tomar después de ese tipo de esfuerzo; si no, uno de siete, distinto cada día. Siempre con su fuente a la vista. Va igual para todos: no conoce enfermedades, alergias ni peso, y por eso no da cantidades personales.

## Reglas para agregar un dato

1. Leer la publicación original, no una nota de prensa.
2. Cargarlo en `src/salud.ts` con cita, enlace y tamaño de la muestra.
3. Redactarlo como **asociación en poblaciones**. Nunca "tu riesgo bajó", "previene" ni "cura".
4. No sumar porcentajes de estudios distintos.

## Lo que no se puede afirmar

El gasto real varía mucho entre personas de igual peso. Sin distancia ni vatios, la intensidad depende de lo que la persona elige. Los estudios son observacionales. Más calorías no es igual a más salud: por eso la semana de la OMS se muestra aparte.
