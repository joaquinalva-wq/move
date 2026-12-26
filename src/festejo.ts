/** Cómo se festeja cada deporte: qué se dice y de qué manera entra la figura.
 *  `carrera` llega dejando rastro, `salto` cae desde arriba, `sube` trepa, `golpe` impacta y `calma` aparece despacio. */
export type Entrada = 'carrera' | 'salto' | 'sube' | 'golpe' | 'calma'
const MODOS: Record<Entrada, Record<string, string>> = {
  carrera: { correr: 'Buena corrida', caminar: 'Buena caminata', basquet: 'Buen partido', hockey: 'Buen partido', rugby: 'Buen partido', bici: 'Buena pedaleada', nadar: 'Buen nado', remo: 'Buena remada', kayak: 'Buena remada', sup: 'Buena remada', sendero: 'Buen recorrido', patinar: 'Buena patinada', surf: 'Buenas olas', skate: 'Buena sesión', esqui: 'Buena bajada' },
  salto: { salto: 'Buen entrenamiento', remate: 'Buen partido', soga: 'Buenos saltos', baile: 'Bien bailado', vertical: 'Buena práctica' },
  sube: { trepar: 'Buena subida', escalar: 'Buena escalada' },
  golpe: { patada: 'Buen partido', raqueta: 'Buen partido', bate: 'Buen partido', golf: 'Buena vuelta', boxeo: 'Buenos rounds', marcial: 'Buena práctica', fuerza: 'Buen entrenamiento', flexion: 'Buen entrenamiento' },
  calma: { yoga: 'Buena práctica', pilates: 'Buena práctica', taichi: 'Buena práctica', estirar: 'Buen estiramiento', barrer: 'Buen trabajo' },
}
export function festejo(pose: string): { entrada: Entrada; dice: string } {
  for (const e of Object.keys(MODOS) as Entrada[]) if (MODOS[e][pose]) return { entrada: e, dice: MODOS[e][pose] }
  return { entrada: 'carrera', dice: 'Sumaste' }
}
/** Los que no se desplazan entran enteros: sin rastro. */
export const rastroDe = (e: Entrada, n: number) => e === 'carrera' ? n : 0
