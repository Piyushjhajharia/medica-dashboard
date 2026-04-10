import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { register } from '../services/api'

export default function Register() {
  const [form, setForm] = useState({ email: '', full_name: '', password: '', role: 'doctor' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [adminExistsPopup, setAdminExistsPopup] = useState(false)
  const navigate = useNavigate()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await register(form)
      navigate('/login')
    } catch (err) {
      // catch the special admin exists error
      if (err.response?.data?.detail === 'ADMIN_EXISTS') {
        setAdminExistsPopup(true)
      } else {
        setError(err.response?.data?.detail || 'Registration failed.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={s.page}>

      {/* Admin Exists Popup */}
      {adminExistsPopup && (
        <div style={s.overlay} onClick={() => setAdminExistsPopup(false)}>
          <div style={s.popup} onClick={e => e.stopPropagation()}>
            <div style={s.popupIcon}>🔐</div>
            <h3 style={s.popupTitle}>Admin Already Exists</h3>
            <p style={s.popupText}>
              An admin account is already registered on this system.
              You cannot create another admin account.
            </p>
            <p style={s.popupSub}>
              Please login with the existing admin account or reset the password if you've forgotten it.
            </p>
            <div style={s.popupActions}>
              <button
                style={s.popupLogin}
                onClick={() => navigate('/login')}
              >
                Go to Login
              </button>
              <button
                style={s.popupReset}
                onClick={() => {
                  setAdminExistsPopup(false)
                  setError('Please contact your system administrator to reset the admin password.')
                }}
              >
                Reset Password
              </button>
            </div>
            <button style={s.popupClose} onClick={() => setAdminExistsPopup(false)}>
              ✕ Close
            </button>
          </div>
        </div>
      )}

      <div style={s.card}>
        <div style={s.header}>
          <span style={{ fontSize: 40 }}>🏥</span>
          <h2 style={s.title}>Create Account</h2>
          <p style={s.subtitle}>Join the Medical Dashboard system</p>
        </div>
        <form onSubmit={handleSubmit} style={s.form}>
          <div style={s.fieldGroup}>
            <label style={s.label}>Full Name</label>
            <input style={s.input} value={form.full_name}
              onChange={e => setForm({ ...form, full_name: e.target.value })}
              required placeholder="Dr. John Smith" />
          </div>
          <div style={s.fieldGroup}>
            <label style={s.label}>Email Address</label>
            <input style={s.input} type="email" value={form.email}
              onChange={e => setForm({ ...form, email: e.target.value })}
              required placeholder="doctor@hospital.com" />
          </div>
          <div style={s.fieldGroup}>
            <label style={s.label}>Password</label>
            <input style={s.input} type="password" value={form.password}
              onChange={e => setForm({ ...form, password: e.target.value })}
              required placeholder="Min. 8 characters" minLength={8} />
          </div>
          <div style={s.fieldGroup}>
            <label style={s.label}>Role</label>
            <select style={s.input} value={form.role}
              onChange={e => setForm({ ...form, role: e.target.value })}>
              <option value="doctor">Doctor</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          {error && <div style={s.error}>{error}</div>}
          <button style={s.btn} type="submit" disabled={loading}>
            {loading ? 'Creating account...' : 'Create Account'}
          </button>
        </form>
        <p style={s.loginText}>
          Already have an account?{' '}
          <Link to="/login" style={s.loginLink}>Sign in</Link>
        </p>
      </div>
    </div>
  )
}

const s = {
  page: { minHeight: '100vh', background: 'linear-gradient(135deg, #0f3460 0%, #16213e 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { background: '#fff', borderRadius: 16, padding: '40px 36px', width: '100%', maxWidth: 440, boxShadow: '0 20px 60px rgba(0,0,0,0.3)' },
  header: { textAlign: 'center', marginBottom: 28 },
  title: { fontSize: 26, fontWeight: 700, color: '#1a1a2e', marginTop: 8, marginBottom: 4 },
  subtitle: { fontSize: 14, color: '#888' },
  form: { display: 'flex', flexDirection: 'column', gap: 16 },
  fieldGroup: { display: 'flex', flexDirection: 'column', gap: 6 },
  label: { fontSize: 13, fontWeight: 600, color: '#444' },
  input: { padding: '12px 14px', border: '1.5px solid #e0e0e0', borderRadius: 8, fontSize: 15, outline: 'none' },
  error: { background: '#fff0f0', color: '#c0392b', padding: '11px 14px', borderRadius: 8, fontSize: 13 },
  btn: { padding: '14px', background: 'linear-gradient(135deg, #0f3460, #1a5276)', color: '#fff', border: 'none', borderRadius: 8, fontSize: 16, fontWeight: 600, cursor: 'pointer' },
  loginText: { textAlign: 'center', marginTop: 20, fontSize: 14, color: '#888' },
  loginLink: { color: '#0f3460', fontWeight: 600, textDecoration: 'none' },

  // popup styles
  overlay: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(4px)' },
  popup: { background: '#fff', borderRadius: 16, padding: '36px 32px', maxWidth: 420, width: '90%', textAlign: 'center', boxShadow: '0 20px 60px rgba(0,0,0,0.2)' },
  popupIcon: { fontSize: 48, marginBottom: 16 },
  popupTitle: { fontSize: 20, fontWeight: 700, color: '#1a1a2e', marginBottom: 12 },
  popupText: { fontSize: 14, color: '#555', lineHeight: 1.6, marginBottom: 8 },
  popupSub: { fontSize: 13, color: '#888', lineHeight: 1.6, marginBottom: 24 },
  popupActions: { display: 'flex', gap: 10, justifyContent: 'center', marginBottom: 16 },
  popupLogin: { padding: '11px 24px', background: '#0f3460', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontSize: 14, fontWeight: 600 },
  popupReset: { padding: '11px 24px', background: '#fff', color: '#0f3460', border: '1.5px solid #0f3460', borderRadius: 8, cursor: 'pointer', fontSize: 14, fontWeight: 600 },
  popupClose: { background: 'none', border: 'none', color: '#aaa', cursor: 'pointer', fontSize: 13 },
}