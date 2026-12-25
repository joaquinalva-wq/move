// Junta las migraciones en supabase/instalar.sql, para instalar la base pegando un solo archivo en Supabase.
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

if (process.argv[1]?.endsWith('instalar-sql.mjs')) writeFileSync(new URL('../supabase/instalar.sql', import.meta.url), armarSql())
