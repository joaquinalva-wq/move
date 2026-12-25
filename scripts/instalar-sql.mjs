// Junta las migraciones en supabase/instalar.sql, para instalar la base pegando un solo archivo en Supabase.
// y cada migración posterior a la instalación en su propio archivo, para actualizar una base que ya está andando.
// Uso: npm run sql
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'

const carpeta = new URL('../supabase/migrations/', import.meta.url)

export function armarSql() {
  const partes = readdirSync(carpeta).sort().map(a => readFileSync(new URL(a, carpeta), 'utf8').replace(/\r\n/g, '\n').trim())
  return `-- MOVE · Instalación completa de la base. Se corre UNA sola vez, en un proyecto de Supabase vacío.
-- Archivo generado con "npm run sql" a partir de supabase/migrations: no editarlo a mano.
-- Va todo junto en una transacción: si algo falla, no queda nada a medio instalar.
begin;

${partes.join('\n\n')}

commit;

-- Comprobación: tiene que devolver 50 y 7.
select (select count(*) from app.deportes) as deportes, (select count(*) from app.niveles) as niveles;
`
}

/** De la 0005 en adelante: un archivo por actualización. */
export const actualizaciones = () => readdirSync(carpeta).sort().filter(a => a > '0005').map(a => ({
  archivo: 'actualizar-' + a.slice(0, 4) + '.sql',
  texto: `-- MOVE · Actualización ${a.slice(0, 4)}. Se corre UNA sola vez, en la base que ya está andando. No toca lo que la gente cargó.
-- Archivo generado con "npm run sql" a partir de supabase/migrations: no editarlo a mano.
-- Va todo junto en una transacción: si algo falla, no queda nada a medio actualizar.
begin;

${readFileSync(new URL(a, carpeta), 'utf8').replace(/\r\n/g, '\n').trim()}

commit;

select 'Listo: MOVE quedó actualizada.' as resultado;
`,
}))

if (process.argv[1]?.endsWith('instalar-sql.mjs')) {
  writeFileSync(new URL('../supabase/instalar.sql', import.meta.url), armarSql())
  for (const a of actualizaciones()) writeFileSync(new URL('../supabase/' + a.archivo, import.meta.url), a.texto)
}
