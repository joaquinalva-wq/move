import { PGlite } from '@electric-sql/pglite'
import { readFileSync, readdirSync } from 'node:fs'
import { randomUUID } from 'node:crypto'

const raiz = new URL('../supabase/', import.meta.url)
export const migraciones = readdirSync(new URL('migrations/', raiz)).sort()

/** Las migraciones se corren una vez por archivo de pruebas; cada prueba recibe su propia copia limpia. */
let molde: Promise<PGlite> | undefined
async function armar() {
  const db = new PGlite()
  await db.exec(readFileSync(new URL('local/00_supabase_simulado.sql', raiz), 'utf8'))
  for (const m of migraciones) await db.exec(readFileSync(new URL('migrations/' + m, raiz), 'utf8'))
  return db
}
export async function base() {
  const db = await (await (molde ??= armar())).clone() as PGlite

  /** Llama a una función pública con el rol y la identidad reales, igual que Supabase. */
  async function como<T = any>(quien: string | null, fn: string, args: Record<string, unknown> = {}): Promise<T> {
    return db.transaction(async tx => {
      await tx.query(`select set_config('request.jwt.claims', $1, true)`, [quien ? JSON.stringify({ sub: quien }) : ''])
      await tx.exec(`set local role ${quien ? 'authenticated' : 'anon'}`)
      const k = Object.keys(args)
      const r = await tx.query<{ r: T }>(`select public.${fn}(${k.map((n, i) => `${n} => $${i + 1}`).join(', ')}) as r`, k.map(n => args[n]))
      return r.rows[0].r
    })
  }
  async function persona(alias: string, extra: Record<string, unknown> = {}) {
    const id = randomUUID()
    await db.query('insert into auth.users values ($1, $2)', [id, alias + '@ejemplo.test'])
    await como(id, 'crear_perfil', { p_alias: alias, p_en_ranking: true, p_color: 'indigo', p_pose: 'correr', p_zona: 'America/Argentina/Buenos_Aires', ...extra })
    return id
  }
  const hoy = (await db.query<{ d: string }>(`select ((now() at time zone 'America/Argentina/Buenos_Aires')::date)::text d`)).rows[0].d
  const dia = (n: number) => { const d = new Date(hoy + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }
  const cargar = (u: string, deporte: string, esfuerzo: string | null, minutos: number, n = 0, clave = randomUUID(), dato: number | null = null) =>
    como(u, 'cargar_actividad', { p_deporte: deporte, p_esfuerzo: esfuerzo, p_minutos: minutos, p_fecha: dia(n), p_clave: clave, p_dato: dato })
  return { db, como, persona, cargar, hoy, dia }
}
