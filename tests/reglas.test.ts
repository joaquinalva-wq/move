import test from 'node:test'
import assert from 'node:assert/strict'
import { base } from './ayuda'
import { MET_5K, MET_CAMINATA, PORTADA, REGLAS, filaDe, kcalDe, opcionesDe, type Medible } from '../src/reglas'

test('la vista previa de calorías de la web coincide con el motor', async () => {
  const { db, como, persona } = await base()
  const u = await persona('Vera'), cat = await como(u, 'catalogo')
  assert.deepEqual(cat.reglas, REGLAS)
  // Los números de la portada, que se ven antes de entrar, salen de la misma tabla.
  const dep = (id: string) => cat.deportes.find((d: any) => d.id === id) as Medible & { nombre: string }
  for (const [id, , , met, texto] of PORTADA) {
    const x = opcionesDe(dep(id)).find(x => x.defecto)!
    assert.deepEqual([x.met, x.texto], [met, texto], id)
  }
  assert.equal(filaDe(dep('correr'), 5, 30)!.met, MET_5K)
  assert.equal(filaDe(dep('caminar'), 2.8, 30)!.met, MET_CAMINATA)
  const casos: { d: string; e: string | null; min: number; dato: number | null; met: number }[] = []
  const probar = (d: any, e: string | null, min: number, dato: number | null, met: number) => casos.push({ d: d.id, e, min, dato, met })
  for (const d of cat.deportes as (Medible & { id: string })[]) {
    const o = opcionesDe(d)
    assert.equal(o.filter(x => x.defecto).length, 1, d.id + ' tiene una sola opción por defecto')
    for (const x of o) for (const min of [7, 45]) probar(d, x.id, min, null, x.met)
    if (!d.medida) continue
    // justo en cada corte, apenas antes y en el tope
    for (const v of [...d.ritmos!.flatMap(x => [x.desde, x.desde - 0.1]), d.tope!].filter(v => v > 0)) for (const min of [30, 47]) {
      const dato = d.medida === 'km' ? Math.floor(v * min / 60 * 100) / 100 : d.medida === 'm' ? Math.floor(v * min) : Math.floor(v)
      probar(d, null, min, dato, filaDe(d, dato, min)!.met)
    }
    assert.equal(filaDe(d, 99999, 30), undefined, 'un número imposible no da una fila')
  }
  // todos los casos en un solo viaje a la base: guardar, anotar y borrar
  await db.exec(`create function app.probar(u uuid, c jsonb) returns jsonb language plpgsql as $$ declare x jsonb; r jsonb := '[]'; i uuid; begin
    for x in select * from jsonb_array_elements(c) loop
      i := app.insertar_actividad(u, x->>'d', x->>'e', (x->>'min')::int, app.hoy(u), gen_random_uuid(), null, (x->>'dato')::numeric);
      r := r || (select jsonb_build_array(jsonb_build_array(met, round(kcal_ref))) from app.actividades where id = i); delete from app.actividades where id = i;
    end loop; return r; end $$`)
  const r = (await db.query<any>('select app.probar($1, $2) r', [u, JSON.stringify(casos)])).rows[0].r
  assert.ok(casos.length > 400)
  casos.forEach((c, i) => assert.deepEqual(r[i], [c.met, kcalDe(c.met, c.min)], JSON.stringify(c)))
})
