import { useState } from 'react'
import { useAuthStore } from '../store/authStore'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const signIn = useAuthStore(s => s.signIn)

  const handleLogin = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await signIn(email, password)
    } catch (err) {
      setError(err.message || 'Invalid credentials')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen">
      {/* Left panel */}
      <div className="hidden lg:flex w-[45%] bg-p600 relative flex-col justify-between p-12 overflow-hidden">
        <div className="absolute -top-30 -right-20 w-[400px] h-[400px] bg-p500 rounded-full opacity-40" />
        <div className="absolute -bottom-20 -left-15 w-[300px] h-[300px] bg-p700 rounded-full opacity-50" />
        <div className="relative z-10">
          <div className="text-white text-3xl font-bold tracking-tight">
            MAGS<span className="text-sm align-super font-normal opacity-70">&trade;</span>
          </div>
        </div>
        <div className="relative z-10">
          <h2 className="text-4xl font-bold text-white leading-tight tracking-tight mb-4">
            Engineered<br />Excellence.
          </h2>
          <p className="text-sm text-white/65 leading-relaxed font-light max-w-[280px]">
            Your internal workspace for connecting, collaborating, and scaling with your team.
          </p>
        </div>
        <div className="relative z-10" />
      </div>

      {/* Right panel */}
      <div className="flex-1 flex flex-col justify-center items-center p-12 bg-p50">
        <div className="w-full max-w-[400px]">
          <h1 className="text-3xl font-semibold text-p900 mb-2 tracking-tight">Welcome back</h1>
          <p className="text-sm text-g600 mb-9">Sign in to your MAGS employee account</p>

          <form onSubmit={handleLogin}>
            <div className="mb-5">
              <label className="block text-sm font-medium text-p900 mb-2">Work email</label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="you@mags-group.com"
                className="w-full px-4 py-3 border-[1.5px] border-g200 rounded-xl text-sm bg-white text-p900 outline-none focus:border-p500 focus:ring-3 focus:ring-p600/12 placeholder:text-g400 transition"
                required
              />
            </div>
            <div className="mb-5">
              <label className="block text-sm font-medium text-p900 mb-2">Password</label>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••••"
                className="w-full px-4 py-3 border-[1.5px] border-g200 rounded-xl text-sm bg-white text-p900 outline-none focus:border-p500 focus:ring-3 focus:ring-p600/12 placeholder:text-g400 transition"
                required
              />
            </div>

            <div className="flex justify-between items-center mb-7">
              <label className="flex items-center gap-2 text-sm text-g600 cursor-pointer">
                <input type="checkbox" defaultChecked className="accent-p600" /> Keep me signed in
              </label>
              <span className="text-sm text-p600 font-medium cursor-pointer hover:underline">Forgot password?</span>
            </div>

            {error && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 bg-p600 text-white rounded-xl text-sm font-semibold hover:bg-p700 transition disabled:opacity-50 cursor-pointer"
            >
              {loading ? 'Signing in...' : 'Sign in to portal'}
            </button>
          </form>

          <div className="flex items-center gap-3 my-6 text-g400 text-sm">
            <div className="flex-1 h-px bg-g200" />
            or continue with
            <div className="flex-1 h-px bg-g200" />
          </div>

          <button className="w-full py-3.5 bg-white text-p900 border-[1.5px] border-g200 rounded-xl text-sm font-medium flex items-center justify-center gap-2 hover:bg-g50 hover:border-p300 transition cursor-pointer">
            <div className="w-[18px] h-[18px] bg-p100 rounded flex items-center justify-center text-xs font-bold text-p600">M</div>
            Sign in with Microsoft SSO
          </button>

          <p className="mt-8 text-xs text-g400 text-center leading-relaxed">
            Protected by MAGS enterprise security.<br />
            Unauthorized access is prohibited and monitored.
          </p>
        </div>
      </div>
    </div>
  )
}
