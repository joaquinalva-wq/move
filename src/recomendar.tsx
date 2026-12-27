import { useYo } from './Adentro'
import { rpc, refrescar } from './datos'
import { BASE, enlace } from './ruta'
import { avisar, Whatsapp } from './comunes'
import type { ReactNode } from 'react'

export const TOPE = 4
/** Lo que se manda. Corto, en primera persona y con lo que hay que hacer al final. */
export const MENSAJE = 'Estoy usando MOVE y te lo recomiendo: contás lo que te movés, ves cuántas calorías gastaste, te ponés metas y armás planes o grupos con amigos. Es gratis y se usa desde el celular, sin bajar nada. Hacete un usuario y nos movemos juntos:'

/** El enlace propio, las estrellas ganadas y el aviso a la base de que la persona lo compartió. */
export function useRecomendar() {
  const yo = useYo(), doce = (yo.base ?? 0) >= 12, trajo = yo.trajo ?? 0, conto = !!yo.compartio
  return { doce, trajo, conto, estrellas: (conto ? 1 : 0) + Math.min(TOPE, trajo),
    url: yo.amigo ? enlace('de=' + yo.amigo) : `${location.origin}${BASE}/`,
    contado: () => { if (doce && !conto) rpc('recomendar').then(() => { refrescar(); avisar('Gracias por contarlo: ganaste una estrella y la ropa celeste.') }, () => { /* se puede volver a contar cuando haya conexión */ }) } }
}
export function PorWhatsapp({ children = 'Mandar por WhatsApp', clase }: { children?: ReactNode; clase?: string }) {
  const r = useRecomendar()
  return <Whatsapp texto={MENSAJE} url={r.url} clase={clase} alTocar={r.contado}>{children}</Whatsapp>
}
