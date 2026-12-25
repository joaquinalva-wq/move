import { CalendarDays, MessageCircle, Users } from 'lucide-react'
import { A } from '../ruta'
import { useComunidad, useNueva } from '../comunidad'

/** Las tres partes de "Juntos". Con la base anterior solo existe Grupos, así que no se muestra. */
export function Juntos({ en }: { en: 'planes' | 'grupos' | 'mensajes' }) {
  const nueva = useNueva(), n = useComunidad()?.sin_leer ?? 0
  if (!nueva) return null
  return <nav className="partes" aria-label="Juntos">{([['planes', 'Planes', CalendarDays], ['grupos', 'Grupos', Users], ['mensajes', 'Mensajes', MessageCircle]] as const).map(([id, nombre, I]) =>
    <A key={id} href={'/' + id} aria-current={id === en ? 'page' : undefined}><I /><b>{nombre}</b>{id === 'mensajes' && n > 0 && <i className="cuenta">{n}<span className="solo-lector"> sin leer</span></i>}</A>)}</nav>
}
