import type { ReactNode } from 'react'
import { A } from '../ruta'
import { guardado, Marca } from '../comunes'
import { Pie } from './Pie'

/** Página de lectura: índice al costado y texto. */
export interface Parte { id: string; titulo: string; cuerpo: ReactNode }
export const Lectura = ({ titulo, bajada, partes }: { titulo: string; bajada: ReactNode; partes: Parte[] }) => <div className="lectura">
  <header className="lectura-tapa"><div className="ancho"><A href="/" aria-label="Ir a la portada"><Marca /></A><A href={guardado.leer('dentro') ? '/inicio' : '/ingresar'} className="b b-suave">{guardado.leer('dentro') ? 'Mi inicio' : 'Entrar'}</A></div></header>
  <main className="ancho lectura-cuerpo"><div className="lectura-titulo"><h1>{titulo}</h1><p>{bajada}</p></div>
    <nav aria-label="En esta página"><ul>{partes.map(p => <li key={p.id}><a href={'#' + p.id}>{p.titulo}</a></li>)}</ul></nav>
    <article>{partes.map(p => <section id={p.id} key={p.id}><h2>{p.titulo}</h2>{p.cuerpo}</section>)}</article>
  </main><Pie />
</div>
