import { useEffect, useState } from 'react'
import { Check, Copy, Users } from 'lucide-react'
import { hacer, useDatos } from '../datos'
import type { Ficha } from '../comunidad'
import { avisar, Avatar, Boton, Confirmar, copiar, Esperando, Fallo, fallo, fecha, Hoja, plural, sumarDias, Vacio, Whatsapp } from '../comunes'
import { A, enlace, ir } from '../ruta'
import type { Habito } from './TusHabitos'

/** Con quién se hace un hábito: solo se ve lo de ese hábito. `juntos` cuenta los días en que los dos cumplieron. */
export interface Con extends Ficha { hoy: boolean; ultimos: string[]; juntos: number }

/** La cara de la otra persona, con una marca cuando ya cumplió hoy. */
export const ConQuien = ({ c, tam = 44 }: { c: Con; tam?: number }) => <span className={'con-quien' + (c.hoy ? ' si' : '')}><Avatar de={c} tam={tam} />{c.hoy && <i><Check /></i>}</span>

/** La semana de la otra persona, alineada con la propia. */
export function Pareja({ h, c, hoy }: { h: Habito; c: Con; hoy: string }) {
  return <section className="pareja" aria-label={`De a dos con ${c.alias}`}>
    <A href={'/persona/' + c.id} className="pareja-quien"><ConQuien c={c} /><span><b>Con {c.alias}</b><small>{c.hoy ? h.hoy ? 'Hoy cumplieron los dos' : 'Ya lo hizo hoy' : h.hoy ? 'Todavía no lo hizo hoy' : 'Hoy, ninguno todavía'}</small></span></A>
    <p className="pareja-dias"><b>{c.juntos}</b><small>{c.juntos === 1 ? 'día los dos' : 'días los dos'}</small></p>
    <ol className="habito-dias" aria-label={`Últimos siete días de ${c.alias}`}>{Array.from({ length: 7 }, (_, i) => sumarDias(hoy, i - 6)).map(f => { const si = c.ultimos.includes(f)
      return <li key={f}><i className={si ? 'si' : ''} role="img" aria-label={`${f === hoy ? 'Hoy' : fecha(f, { weekday: 'long' })}: ${si ? 'cumplido' : 'sin tildar'}`}>{si && <Check />}</i></li> })}</ol>
  </section>
}

/** Va en «Cambiar»: cortar es fácil, pero no está a la vista todos los días. */
export function Separar({ h, listo }: { h: Pick<Habito, 'id'> & { con: Con }; listo: () => void }) {
  const [corta, setCorta] = useState(false)
  return <><Boton tipo="texto" onClick={() => setCorta(true)}>Seguir por separado de {h.con.alias}</Boton>
    {corta && <Confirmar titulo="¿Seguir por separado?" texto={`Cada uno se queda con su hábito y con todos sus días. ${h.con.alias} deja de ver los tuyos, y vos los suyos.`} si="Seguir por separado" hacer={async () => { await hacer('separar_habito', { p_id: h.id }); avisar('Cada uno sigue por su lado, con sus días'); listo() }} alCerrar={() => setCorta(false)} />}</>
}

/** Invitar: un enlace para una sola persona. */
export function DeADos({ h, alCerrar }: { h: Habito; alCerrar: () => void }) {
  const [codigo, setCodigo] = useState(h.codigo ?? '')
  // El enlace se arma al abrir, así WhatsApp sale de un solo toque.
  useEffect(() => { if (!codigo) hacer<string>('invitar_habito', { p_id: h.id }).then(setCodigo).catch(e => { fallo(e); alCerrar() }) }, [])
  const url = enlace('ir=habito/' + codigo)
  return <Hoja titulo="Hacerlo de a dos" alCerrar={alCerrar}>
    <div className="apilar">
      <p>Mandale el enlace a quien quieras que haga <b>«{h.nombre}»</b> con vos. Cada uno tilda lo suyo y ven los días del otro.</p>
      <ul className="claves"><li><Check />Solo se comparte este hábito. Los demás siguen siendo tuyos.</li><li><Check />Si uno saltea un día, el otro no pierde nada.</li><li><Check />Cualquiera de los dos puede cortarlo cuando quiera.</li></ul>
      {codigo ? <><Whatsapp clase="b-grande" texto={`¿Hacemos esto juntos? «${h.nombre}», todos los días. Cada uno marca el suyo y vemos cómo vamos:`} url={url}>Invitar por WhatsApp</Whatsapp><Boton tipo="suave" hacer={() => copiar(url)}><Copy />Copiar el enlace</Boton></> : <Esperando />}
      <p className="nota">Sirve para una persona y dura 30 días.</p>
    </div>
  </Hoja>
}

/** Lo que ve quien abre el enlace. */
export function HabitoEnlace({ codigo }: { codigo: string }) {
  const { datos: d, error, recargar } = useDatos<{ nombre: string; minutos: number | null; de: Ficha; mio: boolean; tengo: boolean }>('ver_habito', { p_codigo: codigo })
  if (!d) return error ? <Fallo error={error} recargar={recargar} /> : <Esperando />
  if (d.mio) return <Vacio pose="yoga" titulo="Esta invitación es tuya"><p>Mandásela a quien quieras que haga «{d.nombre}» con vos.</p><A className="b b-grande" href="/habitos">Ver mis hábitos</A></Vacio>
  return <section className="habito-invita">
    <Avatar de={d.de} tam={148} />
    <h1><small>{d.de.alias} te propone</small>{d.nombre}</h1>
    <p>Todos los días{d.minutos ? `, ${plural(d.minutos, 'minuto', 'minutos')}` : ''}. Cada uno marca el suyo y ven cómo va el otro.</p>
    <Boton tipo="xp" className="b-grande" hacer={async () => { await hacer('aceptar_habito', { p_codigo: codigo }); ir('/habitos', true); avisar(`Listo. Ahora es de a dos, con ${d.de.alias}.`) }}><Users />Hacerlo juntos</Boton>
    <p className="nota">{d.tengo ? 'Ya tenés este hábito: se une el tuyo, con todos tus días.' : `${d.de.alias} ve solo este hábito, ninguno de los demás.`}</p>
  </section>
}
