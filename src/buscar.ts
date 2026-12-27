export const pelar = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
/** Todas las palabras, en cualquier orden, en el nombre, el tipo o los otros nombres (`buscar`, 0013). Primero lo que se llama así. */
export function buscarDeportes<T extends { nombre: string; categoria: string; buscar?: string }>(l: T[], q: string): T[] {
  const que = pelar(q.trim()), palabras = que.split(/\s+/)
  const lugar = (d: T) => { const n = pelar(d.nombre); return n.startsWith(que) ? 0 : n.includes(que) ? 1 : 2 }
  return l.filter(d => { const t = pelar(`${d.nombre} ${d.categoria} ${d.buscar ?? ''}`); return palabras.every(p => t.includes(p)) }).sort((a, b) => lugar(a) - lugar(b))
}
