import { useState } from 'react'
import { Send, X } from 'lucide-react'
import { hacer } from '../datos'
import { A } from '../ruta'
import { avisar, Avatar, Boton, fallo, Hoja, plural } from '../comunes'
import type { Ficha } from '../comunidad'

/** Quien se sumó a un grupo que llevo y todavía no saludé. Desde la 0016. */
export type Nuevo = Ficha & { grupo: string; nombre: string; desde: string; puedo: boolean }
const TEXTOS = (g: string) => [`¡Qué bueno que te sumaste a ${g}! Cualquier cosa, escribime.`, `¡Hola! Ya estás en ${g}. Cargá lo primero que hagas y te vemos en el muro.`, '¡Te damos la bienvenida! ¿Qué te gusta hacer? Así armamos algo juntos.']

/** Las personas que acaban de entrar, con la bienvenida a un toque. Se va cuando alguien a cargo saluda o la cierra. */
export function Bienvenida({ l, conGrupo = false }: { l: Nuevo[]; conGrupo?: boolean }) {
  const [a, setA] = useState<Nuevo | null>(null), [texto, setTexto] = useState('')
  if (!l.length) return null
  const listo = (n: Nuevo) => hacer('saludar', { p_grupo: n.grupo, p_usuario: n.id, p_texto: null }).catch(fallo)
  return <section className="recien" aria-label="Personas nuevas">
    <ul>{l.slice(0, 3).map(n => <li key={n.grupo + n.id}><A href={'/persona/' + n.id} className="recien-fig"><Avatar de={n} tam={64} /></A>
      <p><b>{n.alias}</b> se sumó{conGrupo && <> a <A href={'/grupo/' + n.grupo}>{n.nombre}</A></>}</p>
      {n.puedo ? <Boton tipo="xp" onClick={() => { setTexto(TEXTOS(n.nombre)[0]); setA(n) }}>Dar la bienvenida</Boton> : <small>No recibe mensajes</small>}
      <Boton tipo="texto" className="solo-icono" aria-label={`Cerrar el aviso de ${n.alias}`} onClick={() => listo(n)}><X /></Boton></li>)}</ul>
    {l.length > 3 && <small>Y {plural(l.length - 3, 'persona más', 'personas más')}. Aparecen a medida que saludás.</small>}
    {a && <Hoja titulo={`Bienvenida para ${a.alias}`} alCerrar={() => setA(null)}><div className="recien-textos">{TEXTOS(a.nombre).map(t => <button type="button" key={t} aria-pressed={t === texto} onClick={() => setTexto(t)}>{t}</button>)}</div>
      <label className="campo"><span>O escribilo a tu manera</span><textarea rows={3} maxLength={300} value={texto} onChange={e => setTexto(e.target.value)} /></label>
      <Boton className="b-grande" falta={texto.trim().length < 2 && 'Escribí un saludo, aunque sea corto.'} hacer={async () => { await hacer('saludar', { p_grupo: a.grupo, p_usuario: a.id, p_texto: texto.trim() }); setA(null); avisar(`Le diste la bienvenida a ${a.alias}`) }}><Send />Mandar</Boton></Hoja>}
  </section>
}
