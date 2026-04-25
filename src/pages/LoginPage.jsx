import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'
import { supabase } from '../lib/supabase'
import { isDemoMode } from '../lib/config'
import {
  Box, Paper, TextField, Button, Typography, Alert, Link, Checkbox,
  FormControlLabel, Stack, Divider,
} from '@mui/material'
import LockOutlinedIcon from '@mui/icons-material/LockOutlined'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [loading, setLoading] = useState(false)
  const signIn = useAuthStore(s => s.signIn)
  const user = useAuthStore(s => s.user)
  const navigate = useNavigate()

  if (user) {
    navigate('/home', { replace: true })
    return null
  }

  const handleLogin = async (e) => {
    e.preventDefault()
    setError(''); setInfo('')
    setLoading(true)
    try {
      await signIn(email, password)
      navigate('/home', { replace: true })
    } catch (err) {
      setError(err.message || 'Invalid credentials')
    } finally {
      setLoading(false)
    }
  }

  const handleForgotPassword = async () => {
    setError(''); setInfo('')
    if (!email.trim()) { setError('Enter your email first, then click Forgot password.'); return }
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin + '/login',
      })
      if (error) throw error
      setInfo('Password reset email sent. Check your inbox.')
    } catch (err) {
      setError(err.message || 'Could not send reset email.')
    }
  }

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      {/* Left panel — MAGS brand */}
      <Box
        sx={{
          display: { xs: 'none', md: 'flex' },
          width: '45%',
          position: 'relative',
          flexDirection: 'column',
          justifyContent: 'space-between',
          p: 6,
          color: '#fff',
          backgroundImage:
            'linear-gradient(135deg, #5E2F8C 0%, #7B3FB8 45%, #A65EC9 100%)',
          overflow: 'hidden',
        }}
      >
        {/* Soft glow accents */}
        <Box sx={{
          position: 'absolute', top: -160, right: -120, width: 380, height: 380, borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(255,255,255,0.18) 0%, transparent 70%)',
        }} />
        <Box sx={{
          position: 'absolute', bottom: -140, left: -100, width: 320, height: 320, borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(26,136,224,0.35) 0%, transparent 70%)',
        }} />
        <Box sx={{
          position: 'absolute', inset: 0,
          background: 'radial-gradient(800px 400px at 30% 110%, rgba(255,255,255,0.08), transparent 60%)',
          pointerEvents: 'none',
        }} />

        <Box sx={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 1 }}>
          <Box
            component="img"
            src="/mags-logo.png"
            alt="MAGS"
            sx={{ height: 36, filter: 'brightness(0) invert(1)', display: 'block' }}
          />
        </Box>

        <Box sx={{ position: 'relative' }}>
          <Typography variant="h3" sx={{ fontWeight: 700, lineHeight: 1.1, mb: 2, letterSpacing: '-0.02em', color: '#fff' }}>
            Engineered<br />Excellence.
          </Typography>
          <Typography variant="body1" sx={{ color: 'rgba(255,255,255,0.85)', maxWidth: 360, lineHeight: 1.6 }}>
            Your internal workspace for connecting, collaborating, and scaling with the MAGS team.
          </Typography>
        </Box>

        <Typography variant="caption" sx={{ position: 'relative', color: 'rgba(255,255,255,0.7)', letterSpacing: '0.02em' }}>
          © {new Date().getFullYear()} MAGS Group · mags-group.com
        </Typography>
      </Box>

      {/* Right panel — sign-in form */}
      <Box sx={{
        flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', p: 4,
        backgroundImage:
          'radial-gradient(900px 500px at 20% 0%, rgba(166,94,201,0.10), transparent 60%),' +
          'radial-gradient(700px 400px at 100% 100%, rgba(26,136,224,0.07), transparent 55%),' +
          'linear-gradient(180deg, #FAF7FC 0%, #F4F0F8 100%)',
      }}>
        <Paper
          elevation={0}
          sx={{
            width: '100%', maxWidth: 420, p: 5,
            border: '1px solid', borderColor: 'divider', borderRadius: 3,
            backgroundColor: 'rgba(255,255,255,0.85)',
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
            boxShadow: '0 10px 30px -12px rgba(94,47,140,0.18)',
          }}
        >
          <Stack spacing={3}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
              <Box sx={{
                width: 40, height: 40, borderRadius: 2,
                backgroundImage: 'linear-gradient(135deg, #7B3FB8, #A65EC9)',
                color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center',
                boxShadow: '0 4px 12px -4px rgba(123,63,184,0.5)',
              }}>
                <LockOutlinedIcon fontSize="small" />
              </Box>
              <Box>
                <Typography variant="h5" sx={{ fontWeight: 700, letterSpacing: '-0.01em', lineHeight: 1.2 }}>Welcome back</Typography>
                <Typography variant="caption" color="text.secondary">Sign in to your MAGS account</Typography>
              </Box>
            </Box>

            <Box component="form" onSubmit={handleLogin}>
              <Stack spacing={2}>
                <TextField
                  label="Work email"
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="you@mags-group.com"
                  required
                  fullWidth
                  autoComplete="email"
                />
                <TextField
                  label="Password"
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  fullWidth
                  autoComplete="current-password"
                />

                <Stack direction="row" justifyContent="space-between" alignItems="center">
                  <FormControlLabel
                    control={<Checkbox size="small" defaultChecked />}
                    label={<Typography variant="body2" color="text.secondary">Keep me signed in</Typography>}
                  />
                  <Link component="button" type="button" onClick={handleForgotPassword} underline="hover" sx={{ fontSize: 13, fontWeight: 500 }}>
                    Forgot password?
                  </Link>
                </Stack>

                {error && <Alert severity="error" sx={{ fontSize: 13 }}>{error}</Alert>}
                {info &&  <Alert severity="success" sx={{ fontSize: 13 }}>{info}</Alert>}

                <Button
                  type="submit"
                  variant="contained"
                  size="large"
                  fullWidth
                  disabled={loading}
                  sx={{ py: 1.25, fontSize: 14, fontWeight: 600 }}
                >
                  {loading ? 'Signing in…' : 'Sign in'}
                </Button>
              </Stack>
            </Box>

            <Divider sx={{ fontSize: 11, color: 'text.disabled' }}>OR</Divider>

            <Typography variant="caption" color="text.disabled" align="center" sx={{ lineHeight: 1.6 }}>
              Protected by MAGS enterprise security.<br />Unauthorized access is prohibited and monitored.
            </Typography>

            {isDemoMode && (
              <Alert severity="info" sx={{ fontSize: 12 }}>
                Demo mode enabled — password <Box component="span" sx={{ fontWeight: 700 }}>demo</Box> or <Box component="span" sx={{ fontWeight: 700 }}>mags2024</Box> signs in as any email.
              </Alert>
            )}
          </Stack>
        </Paper>
      </Box>
    </Box>
  )
}
