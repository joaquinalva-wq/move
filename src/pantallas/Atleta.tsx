import { useState } from 'react'
import { ArrowRight, Lock, X } from 'lucide-react'
import { hacer } from '../datos'
import { useYo, type Perfil } from '../Adentro'
import { A } from '../ruta'
import { Avatar, Elegir, Esperando, fallo, Fallo } from '../comunes'
import { Cuadro, Figura } from '../Figura'
import { avance, Barra, comoSeGana, cortito, donde, Fondo, Muestra, proximos, puesto, usePremios, type Premio, type Tipo, Siguiente } from '../premios'
import { ETAPAS } from '../ropas'
import { ElegirColor, ElegirCuerpo, ElegirPiel } from './Ingresar'

type Cambio = Partial<Pick<Perfil, 'cuerpo' | 'pelo' | 'ropa' | 'pose' | 'color' | 'piel' | 'tinte' | 'accesorio' | 'fondo'>>
const PARTES = [['cuerpo', 'Cuerpo'], ['pelo', 'Pelo'], ['ropa', 'Ropa'], ['lugar', 'Lugar'], ['deporte', 'Deporte']] as const

/** El atleta de cada persona: se ve moviéndose mientras se lo arma, y cada cambio se guarda solo. Lo que falta ganar se puede probar. */
export default function Atleta() {
  const guardado = useYo(), [cambio, setCambio] = useState<Cambio>({}), yo = { ...guardado, ...cambio }, { datos: d, error, recargar } = usePremios(), con = (yo.base ?? 0) >= 11
  const [parte, setParte] = useState<typeof PARTES[number][0]>('cuerpo'), [prueba, setPrueba] = useState<Premio | null>(null)
  if (!d) return error ? <Fallo error={error} recargar={recargar} /> : <Esperando />
  const cambiar = (c: Cambio) => {
    setPrueba(null); setCambio(x => ({ ...x, ...c }))
    hacer('actualizar_perfil', { p_cambios: c }).catch(e => { setCambio({}); fallo(e) })
  }
  const puestos: Record<Tipo, string> = { ropa: yo.ropa ?? 'naranja', pelo: String(yo.cuerpo ? yo.pelo ?? 0 : 4), tinte: yo.tinte ?? 'negro', accesorio: yo.accesorio ?? 'nada', fondo: yo.fondo ?? 'liso', pose: yo.pose }
  const elegir = (p: Premio) => p.tengo ? cambiar(p.tipo === 'pelo' ? { cuerpo: yo.cuerpo ?? 'a', pelo: Number(p.valor) } : { [p.tipo]: p.valor }) : setPrueba(p)
  const base = { ...yo, etapa: con ? yo.etapa ?? 0 : undefined }, look = prueba ? puesto(base, prueba) : base, etapa = yo.etapa ?? 0
  // Es una función y no un componente: si no, cada toque volvería a dibujar todas las muestras.
  const cosas = (tipo: Tipo, titulo: string) => {
    const l = d.lista.filter(p => p.tipo === tipo), tengo = l.filter(p => p.tengo).length
    return l.length ? <section key={tipo}><div className="titulo"><h2>{titulo}</h2>{tengo < l.length && <p>{tengo} de {l.length}</p>}</div>
      <div className={'cosas cosas-' + tipo}>{l.map(p => <button key={p.id} className={p.tengo ? '' : 'falta'} aria-pressed={prueba ? prueba.id === p.id : puestos[tipo] === p.valor} onClick={() => elegir(p)}>
        <Muestra p={p} de={base} color={yo.color} /><b>{p.nombre}</b>{!p.tengo ? <small><Lock />{cortito(p)}</small> : p.regla !== 'inicio' && <small>Ganado</small>}</button>)}</div></section> : null
  }
  const mios = d.lista.filter(p => p.tengo).length, siguen = proximos(d)
  return <div className="atleta">
    <section className="atleta-escena" data-c={yo.color}><Fondo cual={look.fondo ?? undefined} /><h1>Tu atleta</h1>
      <Figura pose={prueba?.tipo === 'pose' ? prueba.valor : yo.pose} de={look} sobre={yo.color} ropa={prueba?.tipo === 'ropa' ? prueba.valor : undefined} titulo="Tu atleta en movimiento" />
      {prueba ? <div className="atleta-prueba" role="status"><p><b><Lock />{prueba.nombre}</b>{comoSeGana(prueba)}{avance(prueba, d).dice && `. Llevás ${avance(prueba, d).dice}`}.</p><Barra v={avance(prueba, d).v} />
        <div><A href={donde(prueba.regla)[0]} className="b">{donde(prueba.regla)[1]}</A><button className="redondo" aria-label="Dejar de probarlo" onClick={() => setPrueba(null)}><X /></button></div></div>
        : <div className="atleta-alias"><Avatar de={base} tam={52} /><p><b>{yo.alias}</b>Así te ven los demás</p></div>}
    </section>
    <div className="atleta-datos">
      {con && etapa === 0 && <p className="atleta-boceto"><b>Recién empieza.</b> Con tu primera actividad gana volumen y relieve, y con cada nivel se ve más real. <A href="/cargar">Cargar la primera</A></p>}
      <Elegir etiqueta="Qué cambiar" clase="vestuario" valor={parte} cambiar={setParte} opciones={PARTES.map(([id, nombre]) => ({ id, nombre }))} />
      {parte === 'cuerpo' && <><section><h2>Contextura</h2><ElegirCuerpo look={base} cambiar={cambiar} grande={(yo.base ?? 0) >= 9} /></section>
        {con && <section><h2>Piel</h2><ElegirPiel piel={yo.piel} setPiel={piel => cambiar({ piel })} /></section>}</>}
      {parte === 'pelo' && <>{cosas('pelo', 'Peinado')}{cosas('tinte', 'Color de pelo')}</>}
      {parte === 'ropa' && <>{cosas('ropa', 'Ropa')}{cosas('accesorio', 'Accesorio')}</>}
      {parte === 'lugar' && <><section><h2>Tu color</h2><ElegirColor color={yo.color} setColor={c => cambiar({ color: c })} /></section>{cosas('fondo', 'Dónde está')}</>}
      {parte === 'deporte' && <>{cosas('pose', 'Qué hace')}<p className="nota">Cada actividad nueva que cargás le enseña un movimiento.</p></>}
      {con && <section className="crece"><div className="titulo"><h2>Así va creciendo</h2><p>{etapa ? `Nivel ${etapa} de 7` : 'Por empezar'}</p></div>
        <ol>{ETAPAS.map((t, i) => <li key={t} className={i === etapa ? 'actual' : i < etapa ? 'hecho' : ''} aria-current={i === etapa ? 'step' : undefined}><span data-c={yo.color}><Cuadro pose="correr" de={{ ...yo, etapa: i }} sobre={yo.color} /></span><b>{i ? 'Nivel ' + i : 'Al empezar'}</b><small>{t}</small></li>)}</ol></section>}
      {siguen.length > 0 && <section><div className="titulo"><h2>Lo más cerca de ganar</h2>{con && <p>Ya tenés {mios} de {d.lista.length}</p>}</div><ul className="siguen">{siguen.map(p => <li key={p.id}><Siguiente p={p} de={base} color={yo.color} va={avance(p, d)} /></li>)}</ul></section>}
      <A href="/yo" className="b b-suave b-grande">Listo<ArrowRight /></A>
    </div>
  </div>
}
