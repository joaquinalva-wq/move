import { useState, type ReactNode } from 'react'
import { MoreHorizontal, ShieldCheck, ShieldOff, UserMinus } from 'lucide-react'
import { hacer } from '../datos'
import { avisar, Avatar, Boton, Esperando, fallo, Hoja, plural } from '../comunes'
import type { Conjunto, Integrante } from './EntreTodos'

const CARGO = { creo: 'Creó el grupo', ayuda: 'A cargo' }
/** Quiénes están en el grupo, quién lo lleva y, para quien puede, qué hacer con cada persona. */
export function Integrantes({ id, t, duenio, cargo, conCargos, invitar, sacar, alCerrar }: { id: string; t?: Conjunto; duenio: boolean; cargo: boolean; conCargos: boolean; invitar: ReactNode; sacar: (f: Integrante) => void; alCerrar: () => void }) {
  const [abierto, setAbierto] = useState(''), l = t?.integrantes, ayudan = l?.filter(f => f.cargo === 'ayuda').length ?? 0
  const poner = async (f: Integrante) => { const si = f.cargo !== 'ayuda'; await hacer('poner_a_cargo', { p_grupo: id, p_usuario: f.id, p_si: si }); setAbierto(''); avisar(si ? `${f.alias} ahora ayuda a llevar el grupo` : `${f.alias} ya no está a cargo`) }
  return <Hoja titulo="Integrantes" alCerrar={alCerrar}><p>Para agregar gente, mandale la invitación. Quien la abre queda adentro.</p><div className="fila">{invitar}</div>
    {duenio && conCargos && (l?.length ?? 0) > 1 && <p className="nota">{ayudan ? `${plural(ayudan, 'persona te ayuda', 'personas te ayudan')} a llevar el grupo.` : '¿Lo llevás con alguien más? Tocá los tres puntos y dejá a cargo a quien quieras, hasta 5 personas.'} Pueden dar la bienvenida, ver el panel, cambiar el modo y los equipos, cuidar el muro y sacar gente.</p>}
    {!t && <Esperando />}
    <ul className="lista integrantes">{l?.map(f => {
      const puedo = !f.soy_yo && (duenio || (cargo && !f.cargo)), eq = t!.equipos
      return <li key={f.id}><Avatar de={f} /><span><b>{f.alias}{f.soy_yo && ' (vos)'}{f.cargo && <em className="cargo"><ShieldCheck />{CARGO[f.cargo]}</em>}</b>
        {eq && cargo ? <label className="de-equipo"><span className="solo-lector">Equipo de {f.alias}</span><select value={f.equipo ?? ''} onChange={e => hacer('elegir_equipo', { p_grupo: id, p_usuario: f.id, p_equipo: e.target.value }).then(() => avisar('Equipo cambiado'), fallo)}>{[...eq].sort((a, b) => a.orden - b.orden).map(e => <option key={e.id} value={e.id}>{e.nombre}</option>)}</select></label>
          : <small>{[eq?.find(e => e.id === f.equipo)?.nombre, f.dias ? plural(f.dias, 'día activo', 'días activos') + ' esta semana' : 'Todavía sin actividades esta semana'].filter(Boolean).join(', ')}</small>}</span>
        {puedo && <Boton tipo="texto" className="solo-icono" aria-label={`Opciones para ${f.alias}`} aria-expanded={abierto === f.id} onClick={() => setAbierto(abierto === f.id ? '' : f.id)}><MoreHorizontal /></Boton>}
        {puedo && abierto === f.id && <div className="integrante-opciones">{duenio && conCargos && <Boton tipo="suave" hacer={() => poner(f)}>{f.cargo ? <ShieldOff /> : <ShieldCheck />}{f.cargo ? 'Que no esté más a cargo' : 'Dejar a cargo'}</Boton>}<Boton tipo="suave" onClick={() => sacar(f)}><UserMinus />Sacar del grupo</Boton></div>}</li>
    })}</ul></Hoja>
}
