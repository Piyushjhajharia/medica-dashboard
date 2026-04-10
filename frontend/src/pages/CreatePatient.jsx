import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { createPatient } from '../services/api'

export default function CreatePatient() {
  const navigate = useNavigate()
  const [form, setForm] = useState({ full_name: '', date_of_birth: '', gender: '', contact_number: '', email: '', address: '', notes: '', tag_names: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleChange = (e) => setForm(f => ({ ...f, [e.target.name]: e.target.value }))

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const payload = {
        ...form,
        date_of_birth: form.date_of_birth ? new Date(form.date_of_birth).toISOString() : null,
        tag_names: form.tag_names ? form.tag_names.split(',').map(t => t.trim()).filter(Boolean) : [],
      }
      const res = await createPatient(payload)
      navigate(`/patients/${res.data.id}`)
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to create patient.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={s.page}>
      <nav style={s.nav}>
        <span style={s.brand}>🏥 Medical Dashboard</span>
        <button style={s.back} onClick={() => navigate('/')}>← Back</button>
      </nav>
      <div style={s.container}>
        <div style={s.card}>
          <h2 style={s.title}>Add New Patient</h2>
          <form onSubmit={handleSubmit} style={s.form}>
            <Row>
              <Field label="Full Name *" name="full_name" value={form.full_name} onChange={handleChange} required />
              <Field label="Date of Birth" name="date_of_birth" type="date" value={form.date_of_birth} onChange={handleChange} />
            </Row>
            <Row>
              <div style={s.field}>
                <label style={s.label}>Gender</label>
                <select name="gender" value={form.gender} onChange={handleChange} style={s.input}>
                  <option value="">Select...</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <Field label="Contact Number" name="contact_number" value={form.contact_number} onChange={handleChange} />
            </Row>
            <Row>
              <Field label="Email" name="email" type="email" value={form.email} onChange={handleChange} />
              <Field label="Tags (comma-separated)" name="tag_names" value={form.tag_names} onChange={handleChange} placeholder="diabetes, cardiac, hypertension" />
            </Row>
            <Field label="Address" name="address" value={form.address} onChange={handleChange} full />
            <div style={s.field}>
              <label style={s.label}>Clinical Notes</label>
              <textarea name="notes" value={form.notes} onChange={handleChange} rows={4} style={{ ...s.input, resize: 'vertical' }} placeholder="Patient history, observations..." />
            </div>
            {error && <div style={s.error}>{error}</div>}
            <div style={s.actions}>
              <button type="button" style={s.cancelBtn} onClick={() => navigate('/')}>Cancel</button>
              <button type="submit" style={s.submitBtn} disabled={loading}>
                {loading ? 'Saving...' : 'Create Patient'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}

function Row({ children }) {
  return <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>{children}</div>
}

function Field({ label, name, type = 'text', value, onChange, required, placeholder, full }) {
  const s2 = { gridColumn: full ? '1 / -1' : undefined }
  return (
    <div style={{ ...sf.field, ...s2 }}>
      <label style={sf.label}>{label}</label>
      <input style={sf.input} type={type} name={name} value={value} onChange={onChange} required={required} placeholder={placeholder} />
    </div>
  )
}

const sf = {
  field: { display: 'flex', flexDirection: 'column', gap: 4 },
  label: { fontSize: 13, fontWeight: 600, color: '#555' },
  input: { padding: '10px 13px', border: '1.5px solid #ddd', borderRadius: 8, fontSize: 14, outline: 'none' },
}

const s = {
  page: { minHeight: '100vh', background: '#f5f7fa' },
  nav: { background: '#0f3460', color: '#fff', padding: '14px 32px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  brand: { fontWeight: 700, fontSize: 18 },
  back: { background: 'transparent', border: '1px solid rgba(255,255,255,0.4)', color: '#fff', padding: '7px 16px', borderRadius: 6, cursor: 'pointer', fontSize: 13 },
  container: { maxWidth: 720, margin: '0 auto', padding: '32px 24px' },
  card: { background: '#fff', borderRadius: 12, padding: 32, boxShadow: '0 2px 12px rgba(0,0,0,0.07)' },
  title: { fontSize: 22, fontWeight: 700, color: '#0f3460', marginBottom: 24 },
  form: { display: 'flex', flexDirection: 'column', gap: 18 },
  field: { display: 'flex', flexDirection: 'column', gap: 4 },
  label: { fontSize: 13, fontWeight: 600, color: '#555' },
  input: { padding: '10px 13px', border: '1.5px solid #ddd', borderRadius: 8, fontSize: 14, outline: 'none' },
  error: { background: '#fff0f0', color: '#c0392b', padding: '11px 14px', borderRadius: 8, fontSize: 13 },
  actions: { display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 8 },
  cancelBtn: { padding: '11px 22px', background: '#fff', border: '1.5px solid #ddd', borderRadius: 8, cursor: 'pointer', fontSize: 14 },
  submitBtn: { padding: '11px 28px', background: '#0f3460', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontSize: 14, fontWeight: 600 },
}
