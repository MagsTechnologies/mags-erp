import pg from 'pg'

const password = process.env.PGPASSWORD
if (!password) {
  console.error('Set PGPASSWORD before running.')
  process.exit(1)
}

const projectRef = 'qjzcqknsitmzmczrmaha'
const regions = [
  'us-east-1', 'us-east-2', 'us-west-1', 'us-west-2',
  'eu-west-1', 'eu-west-2', 'eu-west-3', 'eu-central-1', 'eu-central-2', 'eu-north-1',
  'ap-southeast-1', 'ap-southeast-2', 'ap-northeast-1', 'ap-northeast-2',
  'ap-south-1', 'sa-east-1', 'ca-central-1',
]

async function tryHost(host, port) {
  const client = new pg.Client({
    host, port, database: 'postgres',
    user: `postgres.${projectRef}`,
    password,
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 5000,
    statement_timeout: 5000,
  })
  try {
    await client.connect()
    const r = await client.query('select 1 as ok')
    await client.end()
    return { host, port, ok: true, ok2: r.rows[0].ok }
  } catch (e) {
    return { host, port, ok: false, code: e.code, msg: e.message }
  }
}

const tasks = []
for (const r of regions) {
  for (const prefix of ['aws-0', 'aws-1']) {
    tasks.push(tryHost(`${prefix}-${r}.pooler.supabase.com`, 5432))
  }
}

const results = await Promise.all(tasks)
const winner = results.find(r => r.ok)
if (winner) {
  console.log('CONNECTED:', winner.host, 'port', winner.port)
} else {
  console.log('No region matched. Sample errors:')
  for (const r of results.slice(0, 5)) console.log(' ', r.host, r.code, r.msg?.slice(0, 80))
}
