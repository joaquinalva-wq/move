import { Cuadro } from './Figura'
const POSE: Record<string, string> = { primera: 'salto', tres_dias: 'caminar', racha7: 'correr', racha30: 'trepar', juntos1: 'raqueta', juntos10: 'patada', variado5: 'baile', variado10: 'patinar', horas10: 'bici', horas50: 'remo', horas100: 'nadar', oms: 'yoga', meta1: 'golf', meta5e: 'boxeo', desafio1: 'trepar', programa1: 'caminar', compartio: 'remate', trajo1: 'raqueta', trajo5: 'baile', habito21: 'yoga', habito66: 'escalar' }
/** Medalla negra con el atleta saliéndose del borde. Las que faltan se ven en gris, para saber a qué apuntar. */
export const Insignia = ({ id, falta }: { id: string; falta?: boolean }) =>
  <span className={'insignia' + (falta ? ' falta' : '')} aria-hidden="true"><Cuadro pose={POSE[id] ?? 'correr'} /></span>
