/**
 * Datos de salud verificados en su publicación original. Reglas para tocar este archivo:
 * nada sin fuente, siempre como asociación en poblaciones y nunca como promesa personal.
 */
export const FUENTES = {
  garcia: { cita: 'Garcia y otros, British Journal of Sports Medicine, 2023', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10423495/', muestra: '196 estudios con más de 30 millones de participantes' },
  pearce: { cita: 'Pearce y otros, JAMA Psychiatry, 2022', url: 'https://pubmed.ncbi.nlm.nih.gov/35416941/', muestra: '15 estudios con 191.130 personas' },
  momma: { cita: 'Momma y otros, British Journal of Sports Medicine, 2022', url: 'https://pubmed.ncbi.nlm.nih.gov/35228201/', muestra: '16 estudios' },
  habla: { cita: 'CDC, cómo medir la intensidad', url: 'https://www.cdc.gov/physical-activity-basics/measuring/index.html', muestra: '' },
  oms: { cita: 'OMS, actividad física', url: 'https://www.who.int/news-room/fact-sheets/detail/physical-activity', muestra: '' },
  comida: { cita: 'OMS, alimentación saludable, 2026', url: 'https://www.who.int/news-room/fact-sheets/detail/healthy-diet', muestra: '' },
  ding: { cita: 'Ding y otros, British Journal of Sports Medicine, 2022', url: 'https://pubmed.ncbi.nlm.nih.gov/35811091/', muestra: '346.627 personas del Reino Unido' },
  pasos: { cita: 'Ding y otros, The Lancet Public Health, 2025', url: 'https://pubmed.ncbi.nlm.nih.gov/40713949/', muestra: '' },
  cadencia: { cita: 'Tudor-Locke y otros, British Journal of Sports Medicine, 2018', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6029645/', muestra: '' },
  sentado: { cita: 'Buffey y otros, Sports Medicine, 2022', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9325803/', muestra: '' },
  proteina: { cita: 'Sociedad Internacional de Nutrición Deportiva, 2017', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5477153/', muestra: '' },
  momento: { cita: 'Sociedad Internacional de Nutrición Deportiva, horarios de comida, 2017', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5596471/', muestra: '' },
  medline: { cita: 'MedlinePlus, Institutos Nacionales de Salud de EE. UU., 2026', url: 'https://medlineplus.gov/spanish/ency/article/002458.htm', muestra: '' },
  gapa: { cita: 'Guías Alimentarias para la Población Argentina, Ministerio de Salud', url: 'https://www.argentina.gob.ar/sites/default/files/bancos/2020-08/guias-alimentarias-para-la-poblacion-argentina.pdf', muestra: '' },
  harvard: { cita: 'Plato para comer saludable, Escuela de Salud Pública de Harvard', url: 'https://nutritionsource.hsph.harvard.edu/healthy-eating-plate/', muestra: '' },
  usda: { cita: 'FoodData Central, Departamento de Agricultura de EE. UU.', url: 'https://fdc.nal.usda.gov/', muestra: '' },
  aral: { cita: 'Aral y Nicolaides, Nature Communications, 2017', url: 'https://www.nature.com/articles/ncomms14753', muestra: '1,1 millones de personas durante cinco años' },
  stepup: { cita: 'Patel y otros, JAMA Internal Medicine, 2019', url: 'https://jamanetwork.com/journals/jamainternalmedicine/fullarticle/2749761', muestra: '602 adultos con sobrepeso u obesidad' },
  caminata: { cita: 'Hanson y Jones, British Journal of Sports Medicine, 2015', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4453623/', muestra: '42 estudios con 1.843 personas' },
  habitos: { cita: 'Lally y otros, European Journal of Social Psychology, 2010', url: 'https://onlinelibrary.wiley.com/doi/10.1002/ejsp.674', muestra: '96 personas durante 12 semanas' },
  dicho: { cita: 'Quote Investigator, 2013', url: 'https://quoteinvestigator.com/2013/01/10/watch-your-thoughts/', muestra: '' },
  pomodoro: { cita: 'Técnica Pomodoro, Wikipedia', url: 'https://en.wikipedia.org/wiki/Pomodoro_Technique', muestra: '' },
  compendio: { cita: 'Compendio de Actividades Físicas para Adultos, 2024', url: 'https://pubmed.ncbi.nlm.nih.gov/38242596/', muestra: '' },
}
/** Garcia 2023: dosis semanal en mMET-h y diferencia en el riesgo de MORIR (no de enfermar) contra no hacer nada, en %. */
export const DOSIS = [
  { minutos: 0, mmeth: 0, total: 0, cardio: 0, cancer: 0 },
  { minutos: 75, mmeth: 4.375, total: 23, cardio: 19, cancer: 10 },
  { minutos: 150, mmeth: 8.75, total: 31, cardio: 29, cancer: 15 },
  { minutos: 300, mmeth: 17.5, total: 34, cardio: 35, cancer: 18 },
]
export const PLATO = [
  { cuanto: '400 g', que: 'de frutas y verduras por día', como: 'Unas cinco porciones: una fruta con cada comida y verdura al mediodía y a la noche.' },
  { cuanto: '12 cucharaditas', que: 'de azúcares libres, como máximo', como: 'Son unos 50 gramos en una dieta de 2.000 kcal. Cuentan la del mate dulce, las gaseosas, la miel y también los jugos, aunque sean exprimidos.' },
  { cuanto: '5 g', que: 'de sal por día, como máximo', como: 'Una cucharadita al ras, sumando la que ya traen el pan, los fiambres y los snacks.' },
  { cuanto: 'Integrales', que: 'y legumbres como base', como: 'La mayor parte de los hidratos, desde granos integrales, verduras, frutas y legumbres.' },
]
/** Los pasos por día que en el estudio más grande se comparan contra 2.000. */
export const REFERENCIA = 7000
/** Ding 2025: 7.000 pasos por día contra 2.000, en % menos. Las tres primeras son enfermedad o muerte; no se mezclan con DOSIS. */
export const PASOS = [
  { que: 'Muerte por cualquier causa', menos: 47 },
  { que: 'Demencia', menos: 38 },
  { que: 'Enfermedad cardiovascular', menos: 25 },
  { que: 'Síntomas de depresión', menos: 22 },
  { que: 'Diabetes tipo 2', menos: 14 },
]
/** Medio plato: Guías Alimentarias argentinas. Los dos cuartos: plato saludable de Harvard. */
export const PARTES_PLATO = [
  { id: 'verduras', nombre: 'Verduras', parte: 'Medio plato', ejemplos: 'Tomate, zanahoria, zapallo, acelga, lechuga, brócoli. Crudas o cocidas, y cuantos más colores, mejor. La papa no cuenta acá: va con los cereales.', suma: 'Con medio plato al mediodía, medio a la noche y dos o tres frutas llegás a las cinco porciones diarias.' },
  { id: 'energia', nombre: 'Cereales y papa', parte: 'Un cuarto', ejemplos: 'Arroz, fideos, polenta, pan, papa, batata, choclo. Integrales siempre que puedas.', suma: 'Es el combustible de los músculos. Si ese día entrenás fuerte o largo, esta parte puede crecer.' },
  { id: 'proteina', nombre: 'Proteínas', parte: 'Un cuarto', ejemplos: 'Lentejas, porotos, garbanzos, huevo, pollo, pescado, carne magra, queso.', suma: 'Con esto se reparan los músculos después de moverte. Las legumbres suman además fibra y son baratas.' },
] as const
/** Gramos de proteína por porción, desde los valores por 100 g de la base del Departamento de Agricultura de EE. UU. */
export const PROTEINAS = [
  { que: 'Pechuga de pollo', porcion: '100 g cocida', g: 31 },
  { que: 'Carne magra', porcion: '100 g cocida', g: 29 },
  { que: 'Atún al natural', porcion: '100 g escurrido', g: 25 },
  { que: 'Lentejas', porcion: 'un plato, 200 g cocidas', g: 18 },
  { que: 'Huevo duro', porcion: 'dos unidades', g: 13 },
  { que: 'Yogur natural', porcion: 'un pote, 200 g', g: 7 },
]
/** Cucharaditas (unos 4 g) de azúcares libres. Tope de la OMS: 12 por día en una dieta de 2.000 kcal; ideal, la mitad. */
export const BEBIDAS = [
  { id: 'cola', nombre: 'Gaseosa cola', c: 12, nota: 'Una botella chica de 500 ml, de la común, tiene unos 50 gramos: el máximo de todo el día.' },
  { id: 'mate', nombre: 'Mate dulce', c: 10, nota: 'Diez mates con una cucharadita cada uno. Bajar a media ya es un montón.' },
  { id: 'jugo', nombre: 'Jugo exprimido', c: 5, nota: 'Un vaso de 250 ml. Al exprimir la fruta, su azúcar pasa a contar como libre y se pierde casi toda la fibra.' },
  { id: 'fruta', nombre: 'Naranja entera', c: 0, nota: 'El azúcar de la fruta entera no cuenta como libre: viene con fibra, agua y vitaminas.' },
  { id: 'agua', nombre: 'Agua', c: 0, nota: 'La mejor compañera del deporte. Con o sin gas, da igual.' },
]
