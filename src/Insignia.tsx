import { Icono } from './Figura'
const POSE: Record<string, string> = { primera: 'salto', tres_dias: 'caminar', racha7: 'correr', racha30: 'trepar', juntos1: 'raqueta', juntos10: 'patada', variado5: 'baile', variado10: 'patinar', horas10: 'bici', horas50: 'remo', horas100: 'nadar', oms: 'yoga', meta1: 'golf', meta5e: 'boxeo' }
const COLOR = ['#FFB3D1', '#9AD7FF', '#FFC21A', '#8FDDB6']
/** Cada insignia tiene su propia silueta: pétalos, engranajes y olas según su número. */
function silueta(forma: number) {
  const k = forma + 3, amp = [0.09, 0.15, 0.06][forma % 3], p: string[] = []
  for (let i = 0; i < 180; i++) { const a = (i / 180) * 2 * Math.PI, r = 44 * (1 - amp + amp * Math.cos(k * a)); p.push(`${(50 + r * Math.sin(a)).toFixed(1)} ${(50 - r * Math.cos(a)).toFixed(1)}`) }
  return 'M' + p.join('L') + 'Z'
}
export const Insignia = ({ id, forma, falta }: { id: string; forma: number; falta?: boolean }) => <span className={'insignia' + (falta ? ' falta' : '')} aria-hidden="true">
  <svg viewBox="0 0 100 100"><path d={silueta(forma)} fill={falta ? 'var(--linea)' : COLOR[forma % 4]} /></svg><Icono pose={POSE[id] ?? 'correr'} /></span>
