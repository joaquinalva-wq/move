import { useState } from 'react'
import { ArrowRight, Lock } from 'lucide-react'
import { hacer } from '../datos'
import { useYo, type Perfil } from '../Adentro'
import { A } from '../ruta'
import { Avatar, fallo } from '../comunes'
import { Cuadro, Figura } from '../Figura'
import { ROPAS } from '../ropas'
import { ElegirColor, ElegirLook, ElegirPose } from './Ingresar'

type Cambio = Partial<Pick<Perfil, 'cuerpo' | 'pelo' | 'ropa' | 'pose' | 'color'>>
/** El atleta de cada persona: se ve moviéndose mientras se lo arma, y cada cambio se guarda solo. */
export default function Atleta() {
  const guardado = useYo(), [cambio, setCambio] = useState<Cambio>({}), yo = { ...guardado, ...cambio }, completo = guardado.cuerpo !== undefined, nivel = guardado.nivel.orden
  const cambiar = (c: Cambio) => {
    setCambio(x => ({ ...x, ...c }))
    hacer('actualizar_perfil', { p_cambios: c }).catch(e => { setCambio({}); fallo(e) })
  }
  const proxima = ROPAS.find(r => r.nivel > nivel)
  return <div className="atleta">
    <section className="atleta-escena" data-c={yo.color}><h1>Tu atleta</h1><Figura pose={yo.pose} de={yo} sobre={yo.color} titulo="Tu atleta en movimiento" /><div className="atleta-alias"><Avatar de={yo} tam={52} /><p><b>{yo.alias}</b>Así te ven los demás</p></div></section>
    <div className="atleta-datos">
      {completo && <>
        <section><h2>Contextura y peinado</h2><ElegirLook look={yo} cambiar={cambiar} grande={(yo.base ?? 0) >= 9} /></section>
        <section><div className="titulo"><h2>Ropa</h2><A href="/niveles">Ver niveles</A></div><p>{proxima ? `Cada nivel suma una. La próxima es la ${proxima.nombre.toLowerCase().replace('naranja move', 'naranja')}.` : 'Tenés el ropero completo.'}</p>
          <fieldset className="ropero"><legend className="solo-lector">Ropa</legend>{ROPAS.map(r => { const falta = r.nivel > nivel
            return <label key={r.id} className={falta ? 'falta' : ''}><input type="radio" name="ropa" disabled={falta} checked={(yo.ropa ?? 'naranja') === r.id} onChange={() => cambiar({ ropa: r.id })} /><span><Cuadro pose="correr" de={yo} ropa={r.id} /><b>{r.nombre}</b><small>{falta ? <><Lock />Nivel {r.nivel}</> : r.nivel > 1 ? 'Ganada' : 'De entrada'}</small></span></label> })}</fieldset>
          <p className="nota">Sobre un fondo del mismo color se ve en blanco o en negro, para que no se pierda.</p></section>
      </>}
      <section><h2>Tu deporte</h2><ElegirPose pose={yo.pose} setPose={p => cambiar({ pose: p })} /></section>
      <section><h2>Tu color</h2><ElegirColor color={yo.color} setColor={c => cambiar({ color: c })} /></section>
      <A href="/yo" className="b b-suave b-grande">Listo<ArrowRight /></A>
    </div>
  </div>
}
