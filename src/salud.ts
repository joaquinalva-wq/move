/**
 * Datos de salud verificados en su publicación original. Reglas para tocar este archivo:
 * nada sin fuente, siempre como asociación en poblaciones y nunca como promesa personal.
 */
export const FUENTES = {
  garcia: { cita: 'Garcia y otros, British Journal of Sports Medicine, 2023', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10423495/', muestra: '196 estudios con más de 30 millones de participantes' },
  pearce: { cita: 'Pearce y otros, JAMA Psychiatry, 2022', url: 'https://pubmed.ncbi.nlm.nih.gov/35416941/', muestra: '15 estudios con 191.130 personas' },
  momma: { cita: 'Momma y otros, British Journal of Sports Medicine, 2022', url: 'https://pubmed.ncbi.nlm.nih.gov/35228201/', muestra: '16 estudios' },
  oms: { cita: 'OMS, actividad física', url: 'https://www.who.int/news-room/fact-sheets/detail/physical-activity', muestra: '' },
  comida: { cita: 'OMS, alimentación saludable, 2026', url: 'https://www.who.int/news-room/fact-sheets/detail/healthy-diet', muestra: '' },
  compendio: { cita: 'Compendio de Actividades Físicas para Adultos, 2024', url: 'https://pubmed.ncbi.nlm.nih.gov/38242596/', muestra: '' },
}
/** Garcia 2023: dosis semanal en mMET-h y diferencia de riesgo contra no hacer nada, en %. */
export const DOSIS = [
  { minutos: 0, mmeth: 0, total: 0, cardio: 0, cancer: 0 },
  { minutos: 75, mmeth: 4.375, total: 23, cardio: 19, cancer: 10 },
  { minutos: 150, mmeth: 8.75, total: 31, cardio: 29, cancer: 15 },
  { minutos: 300, mmeth: 17.5, total: 34, cardio: 35, cancer: null },
]
export const PLATO = [
  { cuanto: '400 g', que: 'de frutas y verduras por día', como: 'Unas cinco porciones: una fruta con cada comida y verdura al mediodía y a la noche.' },
  { cuanto: '12 cucharaditas', que: 'de azúcar agregada, como máximo', como: 'Son unos 50 gramos en una dieta de 2.000 kcal. Cuenta la de las gaseosas, los jugos y el mate dulce.' },
  { cuanto: '5 g', que: 'de sal por día, como máximo', como: 'Una cucharadita al ras, sumando la que ya traen el pan, los fiambres y los snacks.' },
  { cuanto: 'Integrales', que: 'y legumbres como base', como: 'La mayor parte de los hidratos, desde granos integrales, verduras, frutas y legumbres.' },
]
