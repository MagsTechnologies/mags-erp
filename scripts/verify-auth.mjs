const URL = 'https://qjzcqknsitmzmczrmaha.supabase.co'
const ANON = 'sb_publishable_0mLoB3gnSeMLcwqe7UIZ7Q_E46F3dMF'
const EMAIL = process.env.ADMIN_EMAIL || 'tech@mags-group.com'
const PASSWORD = process.env.ADMIN_PASSWORD
if (!PASSWORD) { console.error('ADMIN_PASSWORD env required'); process.exit(1) }

const login = await fetch(`${URL}/auth/v1/token?grant_type=password`, {
  method: 'POST',
  headers: { apikey: ANON, 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
})
const auth = await login.json()
if (!auth.access_token) { console.error('login failed:', auth); process.exit(2) }
console.log('LOGIN OK -> user_id:', auth.user.id)

const userId = auth.user.id
const t = auth.access_token

async function rest(path) {
  const r = await fetch(`${URL}/rest/v1/${path}`, {
    headers: { apikey: ANON, Authorization: `Bearer ${t}` },
  })
  return { status: r.status, body: await r.json() }
}

const profile = await rest(`profiles?select=id,email,full_name,is_admin,is_active&id=eq.${userId}`)
console.log('profile read:', profile.status, JSON.stringify(profile.body))

const employee = await rest(`employees?select=id,email,job_title,status&user_id=eq.${userId}`)
console.log('employee read:', employee.status, JSON.stringify(employee.body))

const departments = await rest(`departments?select=id,name&limit=3`)
console.log('departments read (RLS check):', departments.status, JSON.stringify(departments.body))
