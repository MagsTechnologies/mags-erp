import pg from 'pg'
import { readFileSync } from 'fs'

const password = process.env.PGPASSWORD
if (!password) {
  console.error('Set PGPASSWORD before running.')
  process.exit(1)
}

const projectRef = 'qjzcqknsitmzmczrmaha'
const host = process.env.PGHOST || 'aws-1-ap-northeast-1.pooler.supabase.com'

const client = new pg.Client({
  host,
  port: 5432,
  database: 'postgres',
  user: `postgres.${projectRef}`,
  password,
  ssl: { rejectUnauthorized: false },
  connectionTimeoutMillis: 10000,
  query_timeout: 600000,
  statement_timeout: 600000,
})

const files = process.argv.slice(2)
if (!files.length) {
  console.error('Usage: node scripts/deploy-schema.mjs <file1.sql> [file2.sql ...]')
  process.exit(1)
}

await client.connect()
console.log(`Connected to ${host} as postgres.${projectRef}`)

for (const file of files) {
  const sql = readFileSync(file, 'utf8')
  console.log(`\n>>> Running ${file} (${sql.length} chars)`)
  try {
    await client.query(sql)
    console.log(`    OK`)
  } catch (e) {
    console.error(`    FAIL: ${e.code} ${e.message}`)
    if (e.position) {
      const pos = Number(e.position)
      const start = Math.max(0, pos - 80)
      console.error(`    Near: ${sql.slice(start, pos + 80).replace(/\n/g, ' ')}`)
    }
    await client.end()
    process.exit(2)
  }
}

const tables = await client.query(
  "select table_name from information_schema.tables where table_schema='public' order by table_name"
)
console.log(`\nPublic tables (${tables.rows.length}):`)
console.log(tables.rows.map(r => '  - ' + r.table_name).join('\n'))

await client.end()
