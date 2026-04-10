import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { getPatient, uploadMedia, getPatientMedia, getMediaStatus, updatePatient } from '../services/api'
import { useAuth } from '../hooks/useAuth'

const STATUS_COLOR = { pending: '#b45309', processing: '#1d4ed8', completed: '#15803d', failed: '#dc2626' }
const STATUS_BG = { pending: '#fef9c3', processing: '#dbeafe', completed: '#dcfce7', failed: '#fee2e2' }
const STATUS_BORDER = { pending: '#fde047', processing: '#93c5fd', completed: '#86efac', failed: '#fca5a5' }

const TAG_COLORS = [
  { bg: '#dbeafe', text: '#1d4ed8', border: '#93c5fd' },
  { bg: '#dcfce7', text: '#15803d', border: '#86efac' },
  { bg: '#fef9c3', text: '#a16207', border: '#fde047' },
  { bg: '#f3e8ff', text: '#7e22ce', border: '#d8b4fe' },
  { bg: '#ffe4e6', text: '#be123c', border: '#fda4af' },
  { bg: '#ccfbf1', text: '#0f766e', border: '#5eead4' },
]

function getTagColor(name) {
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash)
  return TAG_COLORS[Math.abs(hash) % TAG_COLORS.length]
}

export default function PatientDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [patient, setPatient] = useState(null)
  const [media, setMedia] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [uploading, setUploading] = useState(false)
  const [uploadMsg, setUploadMsg] = useState('')
  const [selectedMedia, setSelectedMedia] = useState(null)
  const [editingNotes, setEditingNotes] = useState(false)
  const [notesText, setNotesText] = useState('')
  const [savingNotes, setSavingNotes] = useState(false)
  const [notesSaved, setNotesSaved] = useState(false)
  const fileRef = useRef()
  const pollRef = useRef({})
  const isAdmin = user?.role === 'admin'

  useEffect(() => {
    loadData()
    return () => Object.values(pollRef.current).forEach(clearInterval)
  }, [id])

  const loadData = async () => {
    setLoading(true)
    try {
      const pRes = await getPatient(id)
      setPatient(pRes.data)
      setNotesText(pRes.data.notes || '')
    } catch (e) { setError('Patient not found or access denied.') }
    try {
      const mRes = await getPatientMedia(id)
      setMedia(mRes.data || [])
      mRes.data.forEach(m => {
        if (m.status === 'pending' || m.status === 'processing') startPolling(m.id)
      })
    } catch (e) { setMedia([]) }
    finally { setLoading(false) }
  }

  const startPolling = (mediaId) => {
    if (pollRef.current[mediaId]) return
    pollRef.current[mediaId] = setInterval(async () => {
      try {
        const res = await getMediaStatus(id, mediaId)
        const updated = res.data
        setMedia(prev => prev.map(m => m.id === mediaId ? updated : m))
        if (updated.status === 'completed' || updated.status === 'failed') {
          clearInterval(pollRef.current[mediaId])
          delete pollRef.current[mediaId]
        }
      } catch (e) { clearInterval(pollRef.current[mediaId]) }
    }, 3000)
  }

  const handleUpload = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    setUploading(true)
    setUploadMsg('')
    try {
      const res = await uploadMedia(id, file)
      const newMedia = res.data
      setMedia(prev => [newMedia, ...prev])
      setUploadMsg('success')
      startPolling(newMedia.id)
      setTimeout(() => setUploadMsg(''), 4000)
    } catch (err) {
      setUploadMsg('error:' + (err.response?.data?.detail || 'Upload failed'))
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const handleSaveNotes = async () => {
    setSavingNotes(true)
    try {
      await updatePatient(id, { notes: notesText })
      setPatient(prev => ({ ...prev, notes: notesText }))
      setEditingNotes(false)
      setNotesSaved(true)
      setTimeout(() => setNotesSaved(false), 3000)
    } catch (e) { console.error(e) }
    finally { setSavingNotes(false) }
  }

  const handleDownload = (mediaItem) => {
    const url = `http://localhost:8000/api/v1/patients/${id}/media/${mediaItem.id}/file`
    const a = document.createElement('a')
    a.href = url
    a.download = mediaItem.original_filename
    a.click()
  }

  const completedMedia = media.filter(m => m.status === 'completed')
  const processingMedia = media.filter(m => m.status !== 'completed')

  if (loading) return (
    <div style={{ minHeight: '100vh', background: '#f8fafc', fontFamily: 'Inter, sans-serif' }}>
      <TopNav navigate={navigate} />
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh', color: '#94a3b8', fontSize: 16 }}>
        Loading...
      </div>
    </div>
  )

  if (error) return (
    <div style={{ minHeight: '100vh', background: '#f8fafc', fontFamily: 'Inter, sans-serif' }}>
      <TopNav navigate={navigate} />
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh', color: '#ef4444', fontSize: 16 }}>
        {error}
      </div>
    </div>
  )

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { background: #f8fafc; font-family: 'Inter', sans-serif; }
        button, input, textarea { font-family: 'Inter', sans-serif; }
        .hover-blue:hover { background: #2563eb !important; color: #fff !important; }
        .hover-light:hover { background: #f1f5f9 !important; }
        .hover-upload:hover { background: #1d4ed8 !important; }
        .gallery-card:hover { border-color: #93c5fd !important; transform: translateY(-2px); box-shadow: 0 4px 16px rgba(0,0,0,0.1) !important; }
        .gallery-card { transition: all 0.18s ease; }
      `}</style>

      <div style={{ minHeight: '100vh', background: '#f8fafc', fontFamily: "'Inter', sans-serif" }}>
        <TopNav navigate={navigate} />

        {/* Patient header card */}
        <div style={{ background: '#fff', borderBottom: '1px solid #e2e8f0' }}>
          <div style={{ maxWidth: 900, margin: '0 auto', padding: '28px 28px' }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 20 }}>

              {/* Big avatar */}
              <div style={{
                width: 72, height: 72, borderRadius: 16,
                background: '#dbeafe', border: '2px solid #93c5fd',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontWeight: 700, fontSize: 28, color: '#1d4ed8', flexShrink: 0,
              }}>
                {patient.full_name?.charAt(0)?.toUpperCase()}
              </div>

              <div style={{ flex: 1 }}>
                <h1 style={{ fontSize: 26, fontWeight: 700, color: '#0f172a', letterSpacing: '-0.5px', marginBottom: 6 }}>
                  {patient.full_name}
                </h1>

                <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginBottom: 10 }}>
                  <span style={{ fontSize: 14, color: '#64748b' }}>
                    Patient ID: <span style={{ fontFamily: 'monospace', color: '#94a3b8' }}>#{patient.id?.slice(0, 12)}</span>
                  </span>
                  <span style={{ fontSize: 14, color: '#64748b' }}>
                    Registered: {new Date(patient.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' })}
                  </span>
                  {/* Show assigned doctor for admin */}
                  {isAdmin && (
                    <span style={{
                      fontSize: 13, color: '#7c3aed',
                      background: '#f3e8ff', border: '1px solid #d8b4fe',
                      padding: '2px 10px', borderRadius: 20, fontWeight: 500,
                    }}>
                      👨‍⚕️ {patient.doctor_name || (patient.doctor_id ? 'Dr. #' + patient.doctor_id.slice(0,8) : 'Unassigned')}
                    </span>
                  )}
                </div>

                {patient.tags?.length > 0 && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {patient.tags.map(t => {
                      const c = getTagColor(t.name)
                      return (
                        <span key={t.id} style={{
                          padding: '4px 12px', borderRadius: 20, fontSize: 13,
                          fontWeight: 500, background: c.bg, color: c.text, border: `1px solid ${c.border}`,
                        }}>{t.name}</span>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Main content */}
        <div style={{ maxWidth: 900, margin: '0 auto', padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: 16 }}>

          {/* Info grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
            {[
              { label: 'Date of Birth', value: patient.date_of_birth ? new Date(patient.date_of_birth).toLocaleDateString('en-IN') : 'Not provided' },
              { label: 'Gender', value: patient.gender || 'Not provided' },
              { label: 'Contact Number', value: patient.contact_number || 'Not provided' },
              { label: 'Email Address', value: patient.email || 'Not provided' },
              { label: 'Address', value: patient.address || 'Not provided' },
              { label: 'Assigned Doctor', value: patient.doctor_name ? patient.doctor_name : (patient.doctor_id ? 'Dr. #' + patient.doctor_id.slice(0, 8) : 'Not assigned') }
            ].map(item => (
              <div key={item.label} style={{
                background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10, padding: '16px 18px',
              }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: 6 }}>
                  {item.label}
                </div>
                <div style={{ fontSize: 15, color: item.value.includes('Not') ? '#cbd5e1' : '#0f172a', fontWeight: 500 }}>
                  {item.value}
                </div>
              </div>
            ))}
          </div>

          {/* Clinical Notes */}
          <div style={{
            background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10,
            padding: '20px 24px', borderLeft: '4px solid #2563eb',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <h2 style={{ fontSize: 17, fontWeight: 600, color: '#0f172a' }}>Clinical Notes</h2>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                {notesSaved && (
                  <span style={{ fontSize: 13, color: '#15803d', background: '#dcfce7', border: '1px solid #86efac', padding: '4px 12px', borderRadius: 6 }}>
                    ✓ Saved
                  </span>
                )}
                {!editingNotes ? (
                  <button className="hover-light" onClick={() => setEditingNotes(true)} style={{
                    background: '#f8fafc', color: '#475569', border: '1px solid #e2e8f0',
                    padding: '7px 16px', borderRadius: 7, cursor: 'pointer',
                    fontSize: 14, fontWeight: 500, transition: 'all 0.15s',
                  }}>
                    ✏️ {patient.notes ? 'Edit Notes' : 'Add Notes'}
                  </button>
                ) : (
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button className="hover-light" onClick={() => { setEditingNotes(false); setNotesText(patient.notes || '') }} style={{
                      background: '#f8fafc', color: '#64748b', border: '1px solid #e2e8f0',
                      padding: '7px 16px', borderRadius: 7, cursor: 'pointer', fontSize: 14,
                    }}>Cancel</button>
                    <button className="hover-upload" onClick={handleSaveNotes} disabled={savingNotes} style={{
                      background: '#2563eb', color: '#fff', border: 'none',
                      padding: '7px 18px', borderRadius: 7, cursor: 'pointer',
                      fontSize: 14, fontWeight: 600, transition: 'all 0.15s',
                    }}>
                      {savingNotes ? 'Saving...' : 'Save Notes'}
                    </button>
                  </div>
                )}
              </div>
            </div>

            {editingNotes ? (
              <textarea
                value={notesText}
                onChange={e => setNotesText(e.target.value)}
                placeholder="Write clinical notes, observations, diagnosis, treatment plan..."
                rows={6} autoFocus
                style={{
                  width: '100%', padding: '14px', border: '1px solid #e2e8f0',
                  borderRadius: 8, fontSize: 15, lineHeight: 1.7,
                  outline: 'none', resize: 'vertical', color: '#0f172a',
                  background: '#f8fafc',
                }}
              />
            ) : (
              <p style={{
                fontSize: 15, color: patient.notes ? '#374151' : '#cbd5e1',
                lineHeight: 1.8, fontStyle: patient.notes ? 'normal' : 'italic',
              }}>
                {patient.notes || 'No clinical notes added yet.'}
              </p>
            )}
          </div>

          {/* Media Upload */}
          <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10, padding: '20px 24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div>
                <h2 style={{ fontSize: 17, fontWeight: 600, color: '#0f172a', marginBottom: 4 }}>Medical Media</h2>
                <p style={{ fontSize: 14, color: '#64748b' }}>Upload X-rays, scans, reports or any medical images/videos</p>
              </div>
              <div style={{
                background: '#eff6ff', border: '1px solid #bfdbfe',
                borderRadius: 8, padding: '8px 18px', textAlign: 'center',
              }}>
                <div style={{ fontSize: 22, fontWeight: 700, color: '#2563eb' }}>{media.length}</div>
                <div style={{ fontSize: 12, color: '#64748b' }}>files</div>
              </div>
            </div>

            <input ref={fileRef} type="file" accept="image/*,video/*"
              onChange={handleUpload} style={{ display: 'none' }} id="mediaUpload" disabled={uploading} />
            <label htmlFor="mediaUpload" className="hover-upload" style={{
              display: 'flex', alignItems: 'center', gap: 16,
              background: '#2563eb', color: '#fff', padding: '16px 22px',
              borderRadius: 9, cursor: uploading ? 'not-allowed' : 'pointer',
              opacity: uploading ? 0.7 : 1, transition: 'all 0.15s', width: '100%',
            }}>
              <span style={{ fontSize: 24 }}>📤</span>
              <div>
                <div style={{ fontWeight: 600, fontSize: 15 }}>{uploading ? 'Uploading...' : 'Click to Upload File'}</div>
                <div style={{ fontSize: 13, opacity: 0.85, marginTop: 2 }}>JPEG, PNG, GIF, WebP, MP4, MOV · Max 50MB</div>
              </div>
            </label>

            {uploadMsg === 'success' && (
              <div style={{ background: '#dcfce7', color: '#15803d', border: '1px solid #86efac', padding: '12px 16px', borderRadius: 8, fontSize: 14, marginTop: 12 }}>
                ✅ File uploaded. Processing started in background.
              </div>
            )}
            {uploadMsg.startsWith('error') && (
              <div style={{ background: '#fee2e2', color: '#dc2626', border: '1px solid #fca5a5', padding: '12px 16px', borderRadius: 8, fontSize: 14, marginTop: 12 }}>
                ❌ {uploadMsg.replace('error:', '')}
              </div>
            )}

            {/* Processing queue */}
            {processingMedia.length > 0 && (
              <div style={{ marginTop: 16 }}>
                <p style={{ fontSize: 13, fontWeight: 600, color: '#64748b', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  Processing Queue
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {processingMedia.map(m => (
                    <div key={m.id} style={{
                      display: 'flex', alignItems: 'center', gap: 12,
                      padding: '12px 16px', borderRadius: 8,
                      background: STATUS_BG[m.status], border: `1px solid ${STATUS_BORDER[m.status]}`,
                    }}>
                      <span style={{ fontSize: 20 }}>{m.media_type === 'image' ? '🖼️' : '🎬'}</span>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 500, fontSize: 14, color: '#0f172a' }}>{m.original_filename}</div>
                        <div style={{ fontSize: 13, color: '#64748b', marginTop: 2 }}>
                          {m.status === 'pending' ? 'Waiting in queue...' : 'Generating thumbnail & extracting metadata...'}
                        </div>
                      </div>
                      <span style={{
                        padding: '4px 12px', borderRadius: 20, fontSize: 12, fontWeight: 600,
                        background: STATUS_BG[m.status], color: STATUS_COLOR[m.status],
                        border: `1px solid ${STATUS_BORDER[m.status]}`,
                      }}>
                        {m.status.toUpperCase()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Gallery */}
          {completedMedia.length > 0 && (
            <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10, padding: '20px 24px' }}>
              <h2 style={{ fontSize: 17, fontWeight: 600, color: '#0f172a', marginBottom: 4 }}>Media Gallery</h2>
              <p style={{ fontSize: 14, color: '#64748b', marginBottom: 16 }}>
                {completedMedia.length} file{completedMedia.length !== 1 ? 's' : ''} · Click to view or download
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: 12 }}>
                {completedMedia.map(m => (
                  <div key={m.id} className="gallery-card" onClick={() => setSelectedMedia(m)} style={{
                    borderRadius: 8, overflow: 'hidden', cursor: 'pointer',
                    border: '1px solid #e2e8f0', height: 165, position: 'relative',
                    boxShadow: '0 1px 4px rgba(0,0,0,0.05)',
                  }}>
                    {m.media_type === 'image' ? (
                      <img
                        src={`http://localhost:8000/api/v1/patients/${id}/media/${m.id}/file`}
                        alt={m.original_filename}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    ) : (
                      <div style={{ width: '100%', height: '100%', background: '#1e293b', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                        <span style={{ fontSize: 36 }}>🎬</span>
                        <span style={{ fontSize: 12, color: '#94a3b8', marginTop: 6 }}>Video file</span>
                      </div>
                    )}
                    <div style={{
                      position: 'absolute', bottom: 0, left: 0, right: 0,
                      background: 'linear-gradient(transparent, rgba(0,0,0,0.7))',
                      padding: '20px 10px 10px',
                    }}>
                      <div style={{ fontSize: 12, fontWeight: 500, color: '#fff' }}>
                        {m.original_filename?.length > 20 ? m.original_filename.slice(0, 20) + '...' : m.original_filename}
                      </div>
                      {m.extracted_metadata?.width && (
                        <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.6)', marginTop: 2 }}>
                          {m.extracted_metadata.width}×{m.extracted_metadata.height}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {media.length === 0 && (
            <div style={{
              background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10,
              padding: '40px', textAlign: 'center',
            }}>
              <div style={{ fontSize: 40, marginBottom: 10 }}>📁</div>
              <div style={{ fontSize: 16, fontWeight: 600, color: '#475569', marginBottom: 6 }}>No files uploaded yet</div>
              <div style={{ fontSize: 14, color: '#94a3b8' }}>Use the upload button above to add medical files</div>
            </div>
          )}

          <div>
            <button className="hover-light" onClick={() => navigate('/')} style={{
              background: '#fff', border: '1px solid #e2e8f0', color: '#475569',
              padding: '10px 22px', borderRadius: 8, cursor: 'pointer',
              fontSize: 14, fontWeight: 500, transition: 'all 0.15s',
            }}>← Back to Dashboard</button>
          </div>
        </div>

        {/* Lightbox */}
        {selectedMedia && (
          <div style={{
            position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.6)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            zIndex: 1000, backdropFilter: 'blur(6px)',
          }} onClick={() => setSelectedMedia(null)}>
            <div style={{
              background: '#fff', borderRadius: 12, padding: '24px',
              maxWidth: '88vw', maxHeight: '90vh', overflow: 'auto',
              position: 'relative', boxShadow: '0 24px 64px rgba(0,0,0,0.2)',
            }} onClick={e => e.stopPropagation()}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, gap: 20 }}>
                <div>
                  <h3 style={{ fontSize: 16, fontWeight: 600, color: '#0f172a' }}>{selectedMedia.original_filename}</h3>
                  {selectedMedia.extracted_metadata?.width && (
                    <p style={{ fontSize: 13, color: '#94a3b8', marginTop: 3 }}>
                      {selectedMedia.extracted_metadata.width}×{selectedMedia.extracted_metadata.height}px · Uploaded {new Date(selectedMedia.created_at).toLocaleString('en-IN')}
                    </p>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
                  <button className="hover-upload" onClick={() => handleDownload(selectedMedia)} style={{
                    background: '#2563eb', color: '#fff', border: 'none',
                    padding: '8px 18px', borderRadius: 7, cursor: 'pointer',
                    fontSize: 14, fontWeight: 500, transition: 'all 0.15s',
                  }}>⬇️ Download</button>
                  <button onClick={() => setSelectedMedia(null)} style={{
                    background: '#f8fafc', border: '1px solid #e2e8f0', color: '#475569',
                    width: 36, height: 36, borderRadius: '50%', cursor: 'pointer',
                    fontSize: 16, display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>✕</button>
                </div>
              </div>
              {selectedMedia.media_type === 'image' ? (
                <img
                  src={`http://localhost:8000/api/v1/patients/${id}/media/${selectedMedia.id}/file`}
                  alt={selectedMedia.original_filename}
                  style={{ maxWidth: '100%', maxHeight: '72vh', borderRadius: 8, display: 'block' }}
                />
              ) : (
                <video controls style={{ maxWidth: '100%', maxHeight: '72vh', borderRadius: 8 }}
                  src={`http://localhost:8000/api/v1/patients/${id}/media/${selectedMedia.id}/file`} />
              )}
              <p style={{ textAlign: 'center', fontSize: 12, color: '#cbd5e1', marginTop: 12 }}>Click outside to close</p>
            </div>
          </div>
        )}
      </div>
    </>
  )
}

function TopNav({ navigate }) {
  return (
    <div style={{
      background: '#fff', borderBottom: '1px solid #e2e8f0',
      padding: '0 32px', height: 60, display: 'flex',
      alignItems: 'center', justifyContent: 'space-between',
      position: 'sticky', top: 0, zIndex: 50,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{
          width: 32, height: 32, background: '#2563eb', borderRadius: 8,
          display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16,
        }}>🏥</div>
        <span style={{ fontWeight: 700, fontSize: 16, color: '#0f172a', letterSpacing: '-0.3px' }}>MedDash</span>
        <span style={{ fontSize: 12, color: '#cbd5e1', marginLeft: 2 }}>· HTIC IIT Madras</span>
      </div>
      <button onClick={() => navigate('/')} style={{
        background: '#f8fafc', border: '1px solid #e2e8f0', color: '#475569',
        padding: '7px 16px', borderRadius: 7, cursor: 'pointer',
        fontSize: 14, fontWeight: 500,
      }}>← Back to Dashboard</button>
    </div>
  )
}
