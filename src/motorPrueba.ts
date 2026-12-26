import { PGlite } from '@electric-sql/pglite'
import type { Motor } from './datos'

/** Modo prueba: las MISMAS migraciones que van a Supabase, corriendo en un Postgres dentro del navegador. */
const texto = (o: Record<string, unknown>) => Object.keys(o).sort().map(k => o[k] as string)
const migraciones = texto(import.meta.glob('../supabase/migrations/*.sql', { query: '?raw', import: 'default', eager: true }))
const [simulado, ...ejemplos] = texto(import.meta.glob('../supabase/local/*.sql', { query: '?raw', import: 'default', eager: true }))
const YO = 'move.prueba'
let aviso: (id: string | null) => void = () => {}
let base: Promise<PGlite> | undefined

function huella(s: string) { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33) ^ s.charCodeAt(i); return (h >>> 0).toString(36) }
async function abrir() {
  const nombre = 'move-prueba-' + huella([simulado, ...migraciones, ...ejemplos].join())
  const db = new PGlite({ dataDir: 'idb://' + nombre, relaxedDurability: true })
  const { rows } = await db.query<{ ok: boolean }>(`select to_regclass('app.auditoria') is not null ok`)
  if (!rows[0].ok) await db.transaction(async tx => { for (const s of [simulado, ...migraciones, ...ejemplos]) await tx.exec(s) })
  // si las reglas cambiaron, la base de prueba anterior ya no sirve
  for (const d of (await indexedDB.databases?.()) ?? []) if (d.name?.includes('move-prueba-') && !d.name.includes(nombre)) indexedDB.deleteDatabase(d.name)
  return db
}
const db = () => (base ??= abrir().catch(e => { base = undefined; throw e }))

async function como(quien: string | null, fn: string, args: Record<string, unknown>) {
  return (await db()).transaction(async tx => {
    await tx.query(`select set_config('request.jwt.claims', $1, true)`, [quien ? JSON.stringify({ sub: quien }) : ''])
    await tx.exec(`set local role ${quien ? 'authenticated' : 'anon'}`)
    const k = Object.keys(args)
    return (await tx.query<{ r: any }>(`select public.${fn}(${k.map((n, i) => `${n} => $${i + 1}`).join(', ')}) as r`, k.map(n => args[n]))).rows[0].r
  })
}

export const motorPrueba: Motor = {
  sesion: async () => {
    const yo = localStorage.getItem(YO)
    // la base de prueba se rearma cuando cambian las reglas: ese ingreso ya no vale
    if (yo && !(await (await db()).query('select 1 from auth.users where id = $1', [yo])).rows.length) { localStorage.removeItem(YO); return null }
    return yo
  },
  alCambiar: f => { aviso = f },
  rpc: async (fn, args) => {
    if (!navigator.onLine) throw new Error('Failed to fetch') // acá la base no necesita internet: así se puede probar qué pasa sin él
    const yo = localStorage.getItem(YO), r = await como(yo, fn, args)
    // en modo prueba, quien prueba también puede ver el panel de administración
    if (fn === 'crear_perfil') { await (await db()).query('update app.perfiles set es_admin = true where id = $1', [yo]); return como(yo, 'yo', {}) }
    return r
  },
  salir: async () => { localStorage.removeItem(YO); aviso(null) },
  probar: async () => {
    const id = crypto.randomUUID()
    await (await db()).query('insert into auth.users values ($1, null)', [id])
    localStorage.setItem(YO, id); aviso(id)
  },
  simularAmigo: async codigo => {
    const luna = (await (await db()).query<{ id: string }>(`select id from app.perfiles where alias = 'Luna'`)).rows[0].id
    const p = await como(luna, 'ver_partido', { p_codigo: codigo })
    await como(luna, 'sumarse_partido', { p_codigo: codigo, p_esfuerzo: 'medio', p_minutos: p.minutos, p_clave: crypto.randomUUID() })
    return 'Luna'
  },
}
