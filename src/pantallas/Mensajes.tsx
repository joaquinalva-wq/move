import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Ban, Check, CheckCheck, Megaphone, SendHorizontal } from 'lucide-react'
import { hacer, refrescar, useDatos } from '../datos'
import { A, ir } from '../ruta'
import { Avatar, avisar, Boton, Confirmar, Esperando, fallo, Fallo, fecha, sumarDias, Vacio } from '../comunes'
import { Figura } from '../Figura'
import { ALIENTO } from '../aliento'
import { useYo } from '../Adentro'
import type { Ficha } from '../comunidad'
import { Juntos } from './Juntos'

interface Charla { persona: Ficha; puedo: boolean; /** Desde la 0013: a quien no comparte un grupo con vos se le manda una frase por día. */ aliento?: boolean; ya_hoy?: boolean; mensajes: { id: number; mio: boolean; texto: string; creado: string; leido: boolean }[] }
interface Todas { charlas: (Ficha & { sin_leer: number; texto: string; mio: boolean; creado: string })[]; gente: Ficha[]; bloqueadas: Ficha[] }
const dia = (t: string) => new Date(t).toLocaleDateString('sv'), reloj = (t: string) => new Date(t).toLocaleTimeString('es-AR', { hour: 'numeric', minute: '2-digit', hour12: false })
const nombreDia = (f: string) => { const h = new Date().toLocaleDateString('sv'); return f === h ? 'Hoy' : f === sumarDias(h, -1) ? 'Ayer' : fecha(f, { weekday: 'long', day: 'numeric', month: 'long' }) }

export function Mensajes() {
  const { datos: d, error, recargar } = useDatos<Todas>('mensajes'), trece = (useYo().base ?? 0) >= 13
  if (!d) return error ? <Fallo error={error} recargar={recargar} /> : <Esperando />
  return <div className="ancho-app mensajes"><Juntos en="mensajes" /><h1>Mensajes</h1>
    {d.charlas.length > 0 && <ul className="lista charlas">{d.charlas.map(c => <li key={c.id}><A href={'/mensajes/' + c.id} className={'lista-persona' + (c.sin_leer ? ' nuevo' : '')}><Avatar de={c} tam={52} /><span><b>{c.alias}</b><small>{c.mio && 'Vos: '}{c.texto}</small></span><time dateTime={c.creado}>{dia(c.creado) === dia(new Date().toISOString()) ? reloj(c.creado) : fecha(dia(c.creado), { day: 'numeric', month: 'short' })}</time>{c.sin_leer > 0 && <i className="cuenta">{c.sin_leer}<span className="solo-lector"> sin leer</span></i>}</A></li>)}</ul>}
    {d.gente.length > 0 ? <section><h2>{d.charlas.length ? 'Alguien más' : 'Mandá el primer aliento'}</h2>{!d.charlas.length && <p>Un «¡vamos!» a tiempo hace que alguien salga a moverse. Elegí a quién.</p>}
      <ul className="gente-aliento">{d.gente.map(g => <li key={g.id}><A href={'/mensajes/' + g.id}><Avatar de={g} tam={72} /><b>{g.alias}</b></A></li>)}</ul></section>
      : !d.charlas.length && <section className="falta-gente"><Figura pose="baile" /><div><h2>Falta tu gente</h2><p>Podés escribirte con quienes comparten un grupo o un plan con vos.</p><div className="fila"><A href="/grupos" className="b">Ir a grupos</A><A href="/planes" className="b b-suave">Ver planes</A></div></div></section>}
    {trece && <A href="/gente" className="b b-suave alentar-mas"><Megaphone />Alentar a alguien de MOVE</A>}
    {d.bloqueadas.length > 0 && <section><h2>Bloqueadas</h2><ul className="lista">{d.bloqueadas.map(b => <li key={b.id}><Avatar de={b} /><span><b>{b.alias}</b></span><Boton tipo="suave" hacer={async () => { await hacer('bloquear', { p_persona: b.id, p_si: false }); avisar(`Desbloqueaste a ${b.alias}`) }}>Desbloquear</Boton></li>)}</ul></section>}
  </div>
}

export function ConPersona({ id }: { id: string }) {
  const args = { p_persona: id }, { datos: d, error, recargar } = useDatos<Charla>('charla', args), [t, setT] = useState(''), [chau, setChau] = useState(false), fin = useRef<HTMLLIElement>(null), n = d?.mensajes.length ?? 0
  // Mientras la charla está abierta se fija cada tanto si contestaron; con la pantalla apagada, no.
  useEffect(() => { const x = setInterval(() => { if (document.visibilityState === 'visible') recargar() }, 12000); return () => clearInterval(x) }, [recargar])
  useEffect(() => { fin.current?.scrollIntoView({ block: 'end' }) }, [n])
  const abierta = !!d; useEffect(() => { if (abierta) refrescar() }, [abierta]) // al abrirla quedan leídos: actualiza el contador del menú
  if (!d) return error ? <Vacio pose="yoga" titulo="No se puede abrir"><p>{error}</p><A className="b" href="/mensajes">Volver a mensajes</A></Vacio> : <Esperando />
  const mandar = async (texto: string) => { await hacer('enviar_mensaje', { p_persona: id, p_texto: texto }); await recargar() }
  let antes = ''
  return <div className="charla">
    <header><button className="redondo" aria-label="Volver a mensajes" onClick={() => ir('/mensajes')}><ArrowLeft /></button><A href={'/persona/' + id}><Avatar de={d.persona} tam={48} /><h1>{d.persona.alias}</h1></A><button className="redondo" aria-label={`Bloquear a ${d.persona.alias}`} onClick={() => setChau(true)}><Ban /></button></header>
    {n ? <ol className="globos" aria-live="polite">{d.mensajes.map(m => { const f = dia(m.creado), corte = f !== antes; antes = f; return <li key={m.id} className={m.mio ? 'mio' : ''}>{corte && <h2>{nombreDia(f)}</h2>}<p>{m.texto}<small>{reloj(m.creado)}{m.mio && (m.leido ? <CheckCheck aria-label="Leído" /> : <Check aria-label="Enviado" />)}</small></p></li> })}<li ref={fin} aria-hidden="true" /></ol>
      : <div className="charla-vacia"><Figura pose={d.persona.pose} de={d.persona} /><p>Mandale a {d.persona.alias} un empujón para que hoy se mueva.</p></div>}
    {d.puedo ? <div className="escribir"><div className="rapidos">{ALIENTO.map(x => <Boton key={x} tipo="suave" hacer={() => mandar(x)}>{x}</Boton>)}</div>
      <form onSubmit={e => e.preventDefault()}><label><span className="solo-lector">Tu mensaje</span><input value={t} maxLength={280} onChange={e => setT(e.target.value)} placeholder="Escribile algo" autoComplete="off" enterKeyHint="send" /></label><Boton type="submit" tipo="xp" className="mandar" aria-label="Mandar" disabled={!t.trim()} hacer={async () => { const x = t; setT(''); try { await mandar(x) } catch (e) { setT(x); fallo(e) } }}><SendHorizontal /></Boton></form></div>
      : d.aliento ? <div className="escribir">{d.ya_hoy ? <p className="nota">Ya le mandaste aliento hoy. Mañana podés mandarle otro.</p> : <div className="rapidos">{ALIENTO.map(x => <Boton key={x} tipo="suave" hacer={async () => { await hacer('alentar', { p_persona: id, p_texto: x }); await recargar() }}>{x}</Boton>)}</div>}
        <p className="nota">Elegí una frase por día. Para escribirse lo que quieran, tienen que compartir un grupo o un plan.</p></div>
      : <p className="escribir nota">Ahora no se pueden escribir: dejaron de compartir un grupo o alguno de los dos no recibe mensajes.</p>}
    {chau && <Confirmar titulo={`¿Bloquear a ${d.persona.alias}?`} texto="No se van a poder escribir ni ver los planes del otro. No se le avisa, y lo podés deshacer desde Mensajes." si="Bloquear" hacer={async () => { ir('/mensajes', true); await hacer('bloquear', { p_persona: id, p_si: true }) }} alCerrar={() => setChau(false)} />}
  </div>
}
