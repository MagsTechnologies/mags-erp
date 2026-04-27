import { readFileSync } from 'fs'
const sql = readFileSync('supabase/schema.sql', 'utf8')
const re = /'([0-9a-zA-Z]{8}-[0-9a-zA-Z]{4}-[0-9a-zA-Z]{4}-[0-9a-zA-Z]{4}-[0-9a-zA-Z]{12})'/g
const bad = new Set()
let m
while ((m = re.exec(sql))) {
  if (/[g-zG-Z]/.test(m[1])) bad.add(m[1].slice(0, 8))
}
console.log('Distinct bad UUID prefixes (first 8 chars):')
for (const p of [...bad].sort()) console.log(' ', p)
