import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { login, getMe } from '../services/api'
import { useAuth } from '../hooks/useAuth'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { loginUser } = useAuth()
  const navigate = useNavigate()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res = await login(email, password)
      const token = res.data.access_token
      localStorage.setItem('token', token)
      const meRes = await getMe()
      loginUser(token, meRes.data)
      navigate('/')
    } catch (err) {
      setError(err.response?.data?.detail || 'Invalid credentials. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { font-family: 'Inter', sans-serif; background: #f8fafc; }
        input, button, a { font-family: 'Inter', sans-serif; }
        .inp:focus { border-color: #2563eb !important; outline: none; box-shadow: 0 0 0 3px rgba(37,99,235,0.08); }
        .sign-btn:hover { background: #1d4ed8 !important; }
        .reg-link:hover { border-color: #2563eb !important; color: #2563eb !important; }
      `}</style>

      <div style={{
        minHeight: '100vh', background: '#f8fafc',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontFamily: "'Inter', sans-serif", padding: 24,
      }}>
        <div style={{ width: '100%', maxWidth: 420 }}>

          {/* Logo + Title */}
          <div style={{ textAlign: 'center', marginBottom: 32 }}>
            <div style={{
              width: 48, height: 48, background: '#2563eb', borderRadius: 12,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 22, margin: '0 auto 16px',
            }}>🏥</div>
            <h1 style={{
              fontSize: 26, fontWeight: 700, color: '#0f172a',
              letterSpacing: '-0.5px', marginBottom: 6,
            }}>
              Welcome back
            </h1>
            <p style={{ fontSize: 14, color: '#94a3b8' }}>
              Sign in to MedDash · HTIC IIT Madras
            </p>
          </div>

          {/* Card */}
          <div style={{
            background: '#fff', borderRadius: 14,
            border: '1px solid #e2e8f0', padding: '32px 32px',
            boxShadow: '0 4px 24px rgba(0,0,0,0.05)',
          }}>
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <label style={{ fontSize: 13, fontWeight: 600, color: '#374151' }}>
                  Email address
                </label>
                <input
                  className="inp"
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  required
                  placeholder="admin@hospital.com"
                  style={{
                    padding: '11px 14px', border: '1.5px solid #e2e8f0',
                    borderRadius: 8, fontSize: 15, color: '#0f172a',
                    background: '#f8fafc', transition: 'all 0.15s',
                  }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <label style={{ fontSize: 13, fontWeight: 600, color: '#374151' }}>
                  Password
                </label>
                <input
                  className="inp"
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                  placeholder="••••••••"
                  style={{
                    padding: '11px 14px', border: '1.5px solid #e2e8f0',
                    borderRadius: 8, fontSize: 15, color: '#0f172a',
                    background: '#f8fafc', transition: 'all 0.15s',
                  }}
                />
              </div>

              {error && (
                <div style={{
                  background: '#fef2f2', color: '#dc2626',
                  border: '1px solid #fecaca', padding: '11px 14px',
                  borderRadius: 8, fontSize: 13,
                }}>
                  {error}
                </div>
              )}

              <button
                className="sign-btn"
                type="submit"
                disabled={loading}
                style={{
                  padding: '13px', background: '#2563eb', color: '#fff',
                  border: 'none', borderRadius: 8, fontSize: 15,
                  fontWeight: 600, cursor: loading ? 'not-allowed' : 'pointer',
                  opacity: loading ? 0.7 : 1, transition: 'all 0.15s',
                  marginTop: 4,
                }}
              >
                {loading ? 'Signing in...' : 'Sign In →'}
              </button>
            </form>

            <div style={{
              display: 'flex', alignItems: 'center', gap: 12,
              margin: '20px 0',
            }}>
              <div style={{ flex: 1, height: 1, background: '#f1f5f9' }} />
              <span style={{ fontSize: 12, color: '#cbd5e1' }}>or</span>
              <div style={{ flex: 1, height: 1, background: '#f1f5f9' }} />
            </div>

            <Link to="/register" style={{ textDecoration: 'none' }}>
              <div className="reg-link" style={{
                textAlign: 'center', padding: '12px',
                border: '1.5px solid #e2e8f0', borderRadius: 8,
                fontSize: 14, fontWeight: 500, color: '#475569',
                cursor: 'pointer', transition: 'all 0.15s',
              }}>
                Create a new account
              </div>
            </Link>

            {/* Demo credentials */}
            <div style={{
              marginTop: 20, background: '#f8fafc',
              border: '1px solid #f1f5f9',
              borderRadius: 8, padding: '12px 16px',
            }}>
              <p style={{
                fontSize: 10, fontWeight: 700, color: '#94a3b8',
                letterSpacing: '0.8px', textTransform: 'uppercase', marginBottom: 6,
              }}>
                Demo credentials
              </p>
              <p style={{ fontSize: 13, color: '#475569', fontFamily: 'monospace' }}>
                admin@hospital.com / Admin@1234
              </p>
            </div>
          </div>

          <p style={{ textAlign: 'center', marginTop: 20, fontSize: 12, color: '#cbd5e1' }}>
            HTIC · IIT Madras · Medical Dashboard
          </p>
        </div>
      </div>
    </>
  )
}
