import { useRef, useState } from 'react'
import { ArrowRight, Dices, Lock, Undo2, X } from 'lucide-react'
import { hacer } from '../datos'
import { useYo, type Perfil } from '../Adentro'
import { A } from '../ruta'
import { Avatar, Desplegable, Elegir, Esperando, fallo, Fallo, fmt, UN } from '../comunes'
import { Cuadro, Figura } from '../Figura'
import { avance, Barra, comoSeGana, cortito, donde, Fondo, Muestra, proximos, puesto, usePremios, type Premio, type Tipo, Siguiente } from '../premios'
import { ETAPAS, ropaSobre } from '../ropas'
import { ElegirColor, ElegirCuerpo, ElegirPiel } from './Ingresar'

type Cambio = Partial<Pick<Perfil, 'cuerpo' | 'pelo' | 'ropa' | 'pose' | 'color' | 'piel' | 'tinte' | 'accesorio' | 'fondo' | 'corte' | 'barba'>>
const PARTES = [['cuerpo', 'Cuerpo'], ['pelo', 'Pelo'], ['ropa', 'Ropa'], ['lugar', 'Lugar'], ['deporte', 'Deporte']] as const

/** Los siete niveles como tramos: cuántos lleva. */
const Tramos = ({ n }: { n: number }) => <span className="tramos" data-n={n} aria-hidden="true">{Array.from({ length: 7 }, (_, i) => <u key={i} className={i < n ? 'si' : ''} />)}</span>

/** Lo que cambia "Sorprendeme": cómo se viste y dónde está. El cuerpo, la piel, el pelo y la barba son de cada uno. */
const SORPRESA = ['corte', 'ropa', 'accesorio', 'fondo'] as const

/** El atleta de cada persona: se ve moviéndose mientras se lo arma, y cada cambio se guarda solo. Lo que falta ganar se puede probar. */
export default function Atleta() {
  const guardado = useYo(), [cambio, setCambio] = useState<Cambio>({}), yo = { ...guardado, ...cambio }, { datos: d, error, recargar } = usePremios(), con = (yo.base ?? 0) >= 11
  const [parte, setParte] = useState<typeof PARTES[number][0]>('cuerpo'), [prueba, setPrueba] = useState<Premio | null>(null)
  const [antes, setAntes] = useState<Cambio | null>(null), [festeja, setFesteja] = useState(0), [salta, setSalta] = useState(false), reloj = useRef(0)
  if (!d) return error ? <Fallo error={error} recargar={recargar} /> : <Esperando />
  const cambiar = (c: Cambio) => {
    setPrueba(null); setAntes(null); setCambio(x => ({ ...x, ...c }))
    hacer('actualizar_perfil', { p_cambios: c }).catch(e => { setCambio({}); fallo(e) })
  }
  const puestos: Record<Tipo, string> = { corte: yo.corte ?? 'remera', barba: yo.barba ?? 'nada', ropa: yo.ropa ?? 'naranja', pelo: String(yo.cuerpo ? yo.pelo ?? 0 : 1), tinte: yo.tinte ?? 'negro', accesorio: yo.accesorio ?? 'nada', fondo: yo.fondo ?? 'liso', pose: yo.pose }
  const elegir = (p: Premio) => p.tengo ? cambiar(p.tipo === 'pelo' ? { cuerpo: yo.cuerpo ?? 'a', pelo: Number(p.valor) } : { [p.tipo]: p.valor }) : setPrueba(p)
  const base = { ...yo, etapa: con ? yo.etapa ?? 0 : undefined }, look = prueba ? puesto(base, prueba) : base, etapa = yo.etapa ?? 0
  // Es una función y no un componente: si no, cada toque volvería a dibujar todas las muestras.
  const cosas = (tipo: Tipo, titulo: string) => {
    const l = d.lista.filter(p => p.tipo === tipo), tengo = l.filter(p => p.tengo).length
    return l.length ? <section key={tipo}><div className="titulo"><h2>{titulo}</h2>{tengo < l.length && <p>{tengo} de {l.length}</p>}</div>
      <div className={'cosas cosas-' + tipo}>{l.map(p => <button key={p.id} className={p.tengo ? '' : 'falta'} aria-pressed={prueba ? prueba.id === p.id : puestos[tipo] === p.valor} onClick={() => elegir(p)}>
        <Muestra p={p} de={base} color={yo.color} /><b>{p.nombre}</b>{!p.tengo ? <small><Lock />{cortito(p)}</small> : p.regla !== 'inicio' && <small>Ganado</small>}</button>)}</div></section> : null
  }
  const sorprender = () => {
    const vuelve: Cambio = {}, c: Cambio = {}
    for (const t of SORPRESA) { const l = d.lista.filter(p => p.tipo === t && p.tengo && p.valor !== puestos[t] && (t !== 'ropa' || ropaSobre(p.valor, yo.color).id === p.valor)); if (l.length) { c[t] = l[Math.floor(Math.random() * l.length)].valor; vuelve[t] = puestos[t] } }
    cambiar(c); setAntes(vuelve); setFesteja(n => n + 1)
  }
  const saltar = () => { setFesteja(n => n + 1); setSalta(true); navigator.vibrate?.(20); clearTimeout(reloj.current); reloj.current = window.setTimeout(() => setSalta(false), 2600) }
  const n = yo.nivel, hoy = { ...base, etapa }
  const mios = d.lista.filter(p => p.tengo).length, siguen = proximos(d)
  return <div className="atleta">
    <section className="atleta-escena" data-c={yo.color}><Fondo cual={look.fondo ?? undefined} /><div className="atleta-nivel"><h1>Tu atleta</h1>{con && <A href="/niveles"><b>Nivel {n.orden}<small> de 7</small></b><Barra v={n.hasta ? (yo.xp - n.desde) / (n.hasta - n.desde) : 1} /><span>{n.hasta ? `Faltan ${fmt(n.hasta - yo.xp)} ${UN} para el nivel ${n.orden + 1}` : 'Llegaste al último'}</span></A>}</div>
      <Figura pose={prueba?.tipo === 'pose' ? prueba.valor : salta ? 'salto' : yo.pose} de={look} sobre={yo.color} ropa={prueba?.tipo === 'ropa' ? prueba.valor : undefined} titulo="Tu atleta en movimiento" nivel={con} festeja={festeja} />
      <button className="atleta-toque" aria-label="Que tu atleta salte" onClick={saltar} />
      {prueba ? <div className="atleta-prueba" role="status"><p><b><Lock />{prueba.nombre}</b>{comoSeGana(prueba)}{avance(prueba, d).dice && `. Llevás ${avance(prueba, d).dice}`}.</p><Barra v={avance(prueba, d).v} />
        <div><A href={donde(prueba.regla)[0]} className="b">{donde(prueba.regla)[1]}</A><button className="redondo" aria-label="Dejar de probarlo" onClick={() => setPrueba(null)}><X /></button></div></div>
        : <div className="atleta-alias"><Avatar de={base} tam={52} /><p><b>{yo.alias}</b>Así te ven los demás</p></div>}
      {con && !prueba && <div className="atleta-juega">{antes && <button aria-label="Volver a como estaba" onClick={() => cambiar(antes)}><Undo2 /></button>}<button onClick={sorprender}><Dices />Sorprendeme</button></div>}
    </section>
    <div className="atleta-datos">
      {con && etapa === 0 && <p className="atleta-boceto"><b>Recién empieza.</b> Con tu primera actividad gana volumen y relieve, y con cada nivel se ve más real. <A href="/cargar">Cargar la primera</A></p>}
      <Elegir etiqueta="Qué cambiar" clase="vestuario" valor={parte} cambiar={setParte} opciones={PARTES.map(([id, nombre]) => ({ id, nombre }))} />
      {parte === 'cuerpo' && <><section><h2>Contextura</h2><ElegirCuerpo look={base} cambiar={cambiar} grande={(yo.base ?? 0) >= 9} /></section>
        {con && <section><h2>Piel</h2><ElegirPiel piel={yo.piel} setPiel={piel => cambiar({ piel })} /></section>}</>}
      {parte === 'pelo' && <>{cosas('pelo', 'Peinado')}{cosas('barba', 'Barba')}{cosas('tinte', 'Color de pelo')}</>}
      {parte === 'ropa' && <>{cosas('corte', 'Prenda')}{cosas('ropa', 'Color')}{cosas('accesorio', 'Accesorio')}</>}
      {parte === 'lugar' && <><section><h2>Tu color</h2><ElegirColor color={yo.color} setColor={c => cambiar({ color: c })} /></section>{cosas('fondo', 'Dónde está')}</>}
      {parte === 'deporte' && <>{cosas('pose', 'Qué hace')}<p className="nota">Cada actividad nueva que cargás le enseña un movimiento.</p></>}
      {con && <section className="progreso"><div className="titulo"><h2>Tu progreso</h2><p>{etapa ? `Nivel ${etapa} de 7` : 'Por empezar'}</p></div>
        <ol data-c={yo.color}>
          {etapa > 0 && <li><span><Cuadro pose="correr" de={{ ...hoy, etapa: 0, ropa: 'naranja', corte: 'remera', accesorio: 'nada' }} sobre={yo.color} /><Tramos n={0} /></span><b>Al empezar</b><small>{ETAPAS[0]}</small></li>}
          <li className="hoy" aria-current="step"><span><Cuadro pose="correr" de={hoy} sobre={yo.color} nivel /><Tramos n={etapa} /></span><b>Hoy</b><small>{ETAPAS[etapa]}</small></li>
          {etapa < 7 && <li><span><Cuadro pose="correr" de={{ ...hoy, etapa: etapa + 1 }} sobre={yo.color} nivel /><Tramos n={etapa + 1} /></span><b>{etapa ? `Nivel ${etapa + 1}` : 'Con la primera'}</b><small>{ETAPAS[etapa + 1]}</small></li>}
        </ol></section>}
      {con && <Desplegable id="etapas" titulo="Los siete niveles" clase="crece"><ol>{ETAPAS.map((t, i) => <li key={t} className={i === etapa ? 'actual' : i < etapa ? 'hecho' : ''} aria-current={i === etapa ? 'step' : undefined}><span data-c={yo.color}><Cuadro pose="correr" de={{ ...yo, etapa: i }} sobre={i <= etapa ? yo.color : 'blanco'} nivel /></span><b>{i ? 'Nivel ' + i : 'Al empezar'}</b><small>{t}</small></li>)}</ol></Desplegable>}
      {siguen.length > 0 && <section><div className="titulo"><h2>Lo más cerca de ganar</h2>{con && <p className="cuenta-de">{mios} de {d.lista.length}</p>}</div>{con && <Barra v={mios / d.lista.length} />}<ul className="siguen">{siguen.map(p => <li key={p.id}><Siguiente p={p} de={base} color={yo.color} va={avance(p, d)} /></li>)}</ul></section>}
      <A href="/yo" className="b b-suave b-grande">Listo<ArrowRight /></A>
    </div>
  </div>
}
