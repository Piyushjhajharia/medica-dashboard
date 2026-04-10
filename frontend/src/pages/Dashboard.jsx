import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { getPatients, deletePatient } from '../services/api'
import { useAuth } from '../hooks/useAuth'

const TAG_COLORS = [
  { bg: '#eff6ff', text: '#3b82f6', border: '#bfdbfe' },
  { bg: '#f0fdf4', text: '#16a34a', border: '#bbf7d0' },
  { bg: '#fef3c7', text: '#d97706', border: '#fde68a' },
  { bg: '#fdf4ff', text: '#9333ea', border: '#e9d5ff' },
  { bg: '#fff1f2', text: '#e11d48', border: '#fecdd3' },
  { bg: '#f0fdfa', text: '#0d9488', border: '#99f6e4' },
]

function getTagColor(name) {
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash)
  return TAG_COLORS[Math.abs(hash) % TAG_COLORS.length]
}

export default function Dashboard() {
  const [patients, setPatients] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [tagFilter, setTagFilter] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [page, setPage] = useState(1)
  const [deleteModal, setDeleteModal] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const { user, logoutUser } = useAuth()
  const navigate = useNavigate()
  const PAGE_SIZE = 10

  const fetchPatients = useCallback(async () => {
    setLoading(true)
    try {
      const params = { page, page_size: PAGE_SIZE }
      if (query) params.query = query
      if (tagFilter) params.tags = tagFilter.split(',').map(t => t.trim().toLowerCase()).filter(Boolean)
      if (dateFrom) {
        const start = new Date(dateFrom)
        start.setHours(0, 0, 0, 0)  // start of day local time
        params.date_from = start.toISOString()
      }
      if (dateTo) {
        const end = new Date(dateTo)
        end.setHours(23, 59, 59, 999)  // end of day local time
        params.date_to = end.toISOString()
      }
      const res = await getPatients(params)
      setPatients(res.data.results)
      setTotal(res.data.total)
    } catch (e) { console.error(e) }
    finally { setLoading(false) }
  }, [query, tagFilter, dateFrom, dateTo, page])

  useEffect(() => { fetchPatients() }, [fetchPatients])

  const handleDelete = async () => {
    if (!deleteModal) return
    setDeleting(true)
    try { await deletePatient(deleteModal.id); setDeleteModal(null); fetchPatients() }
    catch (e) { console.error(e) }
    finally { setDeleting(false) }
  }

  const totalPages = Math.ceil(total / PAGE_SIZE)
  const isAdmin = user?.role === 'admin'

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { background: #f8fafc; font-family: 'Inter', sans-serif; }
        input, select, button { font-family: 'Inter', sans-serif; }
        .tr-hover:hover { background: #f8fafc !important; }
        .inp:focus { border-color: #93c5fd !important; outline: none; box-shadow: 0 0 0 3px rgba(59,130,246,0.08); }
        .btn-view:hover { background: #eff6ff !important; color: #2563eb !important; border-color: #bfdbfe !important; }
        .btn-del:hover { background: #fff1f2 !important; color: #e11d48 !important; border-color: #fecdd3 !important; }
        .add-btn:hover { background: #1d4ed8 !important; }
        .nav-logout:hover { background: #f1f5f9 !important; }
      `}</style>

      <div style={{ minHeight: '100vh', background: '#f8fafc' }}>

        {/* Navbar */}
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
            <span style={{ fontWeight: 700, fontSize: 16, color: '#0f172a', letterSpacing: '-0.3px' }}>
              MedDash
            </span>
            <span style={{ fontSize: 12, color: '#cbd5e1', marginLeft: 2 }}>· HTIC IIT Madras</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 13, fontWeight: 500, color: '#0f172a' }}>{user?.full_name}</div>
              <div style={{ fontSize: 11, color: '#94a3b8' }}>{user?.email}</div>
            </div>
            <div style={{
              width: 36, height: 36, borderRadius: '50%',
              background: isAdmin ? '#fef2f2' : '#eff6ff',
              border: `2px solid ${isAdmin ? '#fecaca' : '#bfdbfe'}`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontWeight: 600, fontSize: 14,
              color: isAdmin ? '#ef4444' : '#2563eb',
            }}>
              {user?.full_name?.charAt(0)?.toUpperCase()}
            </div>
            <span style={{
              fontSize: 11, fontWeight: 600, padding: '3px 8px', borderRadius: 4,
              background: isAdmin ? '#fef2f2' : '#eff6ff',
              color: isAdmin ? '#ef4444' : '#2563eb',
              border: `1px solid ${isAdmin ? '#fecaca' : '#bfdbfe'}`,
            }}>{user?.role?.toUpperCase()}</span>
            <button className="nav-logout" onClick={logoutUser} style={{
              background: 'transparent', border: '1px solid #e2e8f0',
              color: '#64748b', padding: '6px 14px', borderRadius: 6,
              cursor: 'pointer', fontSize: 13, fontWeight: 500, transition: 'all 0.15s',
            }}>Logout</button>
          </div>
        </div>

        <div style={{ maxWidth: 1180, margin: '0 auto', padding: '28px 24px' }}>

          {/* Page header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
            <div>
              <h1 style={{ fontSize: 22, fontWeight: 700, color: '#0f172a', letterSpacing: '-0.4px' }}>Patients</h1>
              <p style={{ fontSize: 13, color: '#94a3b8', marginTop: 3 }}>
                {isAdmin ? 'All patients in the system' : 'Your assigned patients'}
              </p>
            </div>
            {!isAdmin && (
              <button className="add-btn" onClick={() => navigate('/patients/new')} style={{
                background: '#2563eb', color: '#fff', border: 'none',
                padding: '10px 20px', borderRadius: 8, cursor: 'pointer',
                fontSize: 14, fontWeight: 600, transition: 'all 0.15s',
              }}>+ Add Patient</button>
              )
            }
          </div>

          {/* Stat cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 12, marginBottom: 20 }}>
            {[
              { label: 'Total Patients', value: total, accent: '#2563eb' },
              { label: 'Showing', value: patients.length, accent: '#16a34a' },
              { label: 'Page', value: `${page} / ${totalPages || 1}`, accent: '#d97706' },
              { label: 'Role', value: user?.role?.toUpperCase(), accent: isAdmin ? '#e11d48' : '#7c3aed' },
            ].map(s => (
              <div key={s.label} style={{
                background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10,
                padding: '16px 18px', borderLeft: `3px solid ${s.accent}`,
              }}>
                <div style={{ fontSize: 24, fontWeight: 700, color: '#0f172a', letterSpacing: '-0.5px' }}>{s.value}</div>
                <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 3 }}>{s.label}</div>
              </div>
            ))}
          </div>

          {/* Filters */}
          <div style={{
            background: '#fff', border: '1px solid #e2e8f0',
            borderRadius: 10, padding: '16px 20px', marginBottom: 16,
          }}>
            <div style={{ display: 'flex', gap: 10, marginBottom: 12 }}>
              <div style={{ flex: 2, position: 'relative', display: 'flex', alignItems: 'center' }}>
                <span style={{ position: 'absolute', left: 12, color: '#cbd5e1', fontSize: 14 }}>🔍</span>
                <input className="inp" placeholder="Search patients by name..."
                  value={query} onChange={e => { setQuery(e.target.value); setPage(1) }}
                  style={{
                    width: '100%', padding: '9px 36px', border: '1px solid #e2e8f0',
                    borderRadius: 7, fontSize: 14, color: '#0f172a',
                    background: '#f8fafc', transition: 'all 0.15s',
                  }} />
                {query && <button onClick={() => { setQuery(''); setPage(1) }} style={{
                  position: 'absolute', right: 10, background: 'none',
                  border: 'none', cursor: 'pointer', color: '#94a3b8', fontSize: 14,
                }}>✕</button>}
              </div>
              <input className="inp" placeholder="Tags: diabetes, cardiac..."
                value={tagFilter} onChange={e => { setTagFilter(e.target.value); setPage(1) }}
                style={{
                  flex: 1, padding: '9px 12px', border: '1px solid #e2e8f0',
                  borderRadius: 7, fontSize: 14, color: '#0f172a',
                  background: '#f8fafc', transition: 'all 0.15s',
                }} />
            </div>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <span style={{ fontSize: 13, color: '#94a3b8' }}>From</span>
              <input type="date" className="inp" value={dateFrom}
                onChange={e => { setDateFrom(e.target.value); setPage(1) }}
                style={{ padding: '7px 10px', border: '1px solid #e2e8f0', borderRadius: 6, fontSize: 13, color: '#475569', background: '#f8fafc' }} />
              <span style={{ fontSize: 13, color: '#94a3b8' }}>To</span>
              <input type="date" className="inp" value={dateTo}
                onChange={e => { setDateTo(e.target.value); setPage(1) }}
                style={{ padding: '7px 10px', border: '1px solid #e2e8f0', borderRadius: 6, fontSize: 13, color: '#475569', background: '#f8fafc' }} />
              {(query || tagFilter || dateFrom || dateTo) && (
                <button onClick={() => { setQuery(''); setTagFilter(''); setDateFrom(''); setDateTo(''); setPage(1) }}
                  style={{
                    marginLeft: 'auto', padding: '7px 14px', background: '#f8fafc',
                    border: '1px solid #e2e8f0', borderRadius: 6, cursor: 'pointer',
                    fontSize: 13, color: '#64748b',
                  }}>Clear all</button>
              )}
            </div>
            {(query || tagFilter || dateFrom || dateTo) && (
              <div style={{ display: 'flex', gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
                {query && <span style={{ background: '#eff6ff', color: '#2563eb', border: '1px solid #bfdbfe', padding: '2px 10px', borderRadius: 20, fontSize: 12 }}>"{query}"</span>}
                {tagFilter && <span style={{ background: '#fdf4ff', color: '#9333ea', border: '1px solid #e9d5ff', padding: '2px 10px', borderRadius: 20, fontSize: 12 }}>{tagFilter}</span>}
                {dateFrom && <span style={{ background: '#f0fdf4', color: '#16a34a', border: '1px solid #bbf7d0', padding: '2px 10px', borderRadius: 20, fontSize: 12 }}>from {dateFrom}</span>}
                {dateTo && <span style={{ background: '#f0fdf4', color: '#16a34a', border: '1px solid #bbf7d0', padding: '2px 10px', borderRadius: 20, fontSize: 12 }}>to {dateTo}</span>}
              </div>
            )}
          </div>

          {/* Table */}
          {loading ? (
            <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10, padding: '60px 0', textAlign: 'center', color: '#94a3b8', fontSize: 14 }}>
              Loading patients...
            </div>
          ) : patients.length === 0 ? (
            <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10, padding: '60px 40px', textAlign: 'center' }}>
              <div style={{ fontSize: 40, marginBottom: 12 }}>🔍</div>
              <div style={{ fontSize: 17, fontWeight: 600, color: '#0f172a', marginBottom: 6 }}>No patients found</div>
              <div style={{ fontSize: 13, color: '#94a3b8', marginBottom: 20 }}>
                {query || tagFilter ? 'Try adjusting your search filters' : 'Add your first patient to get started'}
              </div>
              {!query && !tagFilter && !isAdmin && (
                  <button onClick={() => navigate('/patients/new')} style={{
                    background: '#2563eb', color: '#fff', border: 'none',
                    padding: '9px 20px', borderRadius: 7, cursor: 'pointer', fontSize: 14, fontWeight: 500,
                  }}>+ Add First Patient</button>
                )}
            </div>
          ) : (
            <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10, overflow: 'hidden' }}>
              <div style={{ padding: '12px 20px', borderBottom: '1px solid #f1f5f9', fontSize: 13, color: '#64748b' }}>
                {total} patient{total !== 1 ? 's' : ''} found
              </div>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '1px solid #f1f5f9' }}>
                    {['Patient', 'Gender', 'Contact', 'Email', 'Tags', 'Registered', 'Actions'].map(h => (
                      <th key={h} style={{
                        padding: '11px 16px', textAlign: 'left', fontSize: 11,
                        fontWeight: 600, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px',
                      }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {patients.map((p) => (
                    <tr key={p.id} className="tr-hover" style={{ borderBottom: '1px solid #f1f5f9', background: '#fff', transition: 'background 0.1s' }}>
                      <td style={{ padding: '13px 16px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}
                          onClick={() => navigate(`/patients/${p.id}`)}>
                          <div style={{
                            width: 34, height: 34, borderRadius: '50%',
                            background: '#eff6ff', border: '1.5px solid #bfdbfe',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            fontWeight: 600, fontSize: 13, color: '#2563eb', flexShrink: 0,
                          }}>
                            {p.full_name?.charAt(0)?.toUpperCase()}
                          </div>
                          <div>
                            <div style={{ fontWeight: 500, fontSize: 14, color: '#0f172a' }}>{p.full_name}</div>
                            <div style={{ fontSize: 11, color: '#cbd5e1', marginTop: 1 }}>#{p.id?.slice(0, 8)}</div>
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: '13px 16px', fontSize: 13, color: '#64748b' }}>{p.gender || '—'}</td>
                      <td style={{ padding: '13px 16px', fontSize: 13, color: '#64748b' }}>{p.contact_number || '—'}</td>
                      <td style={{ padding: '13px 16px', fontSize: 13, color: '#64748b' }}>{p.email || '—'}</td>
                      <td style={{ padding: '13px 16px' }}>
                        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                          {p.tags?.length > 0 ? p.tags.map(t => {
                            const c = getTagColor(t.name)
                            return <span key={t.id} style={{ padding: '3px 9px', borderRadius: 20, fontSize: 11, fontWeight: 500, background: c.bg, color: c.text, border: `1px solid ${c.border}` }}>{t.name}</span>
                          }) : <span style={{ color: '#e2e8f0', fontSize: 13 }}>—</span>}
                        </div>
                      </td>
                      <td style={{ padding: '13px 16px', fontSize: 13, color: '#64748b' }}>
                        {new Date(p.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                      </td>
                      <td style={{ padding: '13px 16px' }}>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button className="btn-view" onClick={() => navigate(`/patients/${p.id}`)} style={{
                            background: '#f8fafc', color: '#475569', border: '1px solid #e2e8f0',
                            padding: '5px 12px', borderRadius: 6, cursor: 'pointer',
                            fontSize: 12, fontWeight: 500, transition: 'all 0.15s',
                          }}>View</button>
                          {isAdmin && (
                            <button className="btn-del" onClick={() => setDeleteModal(p)} style={{
                              background: '#f8fafc', color: '#475569', border: '1px solid #e2e8f0',
                              padding: '5px 12px', borderRadius: 6, cursor: 'pointer',
                              fontSize: 12, fontWeight: 500, transition: 'all 0.15s',
                            }}>Delete</button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 6, marginTop: 20 }}>
              <button disabled={page === 1} onClick={() => setPage(p => p - 1)} style={{
                padding: '7px 16px', background: '#fff', border: '1px solid #e2e8f0',
                borderRadius: 6, cursor: page === 1 ? 'not-allowed' : 'pointer',
                fontSize: 13, color: '#64748b', opacity: page === 1 ? 0.4 : 1,
              }}>← Prev</button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
                <button key={p} onClick={() => setPage(p)} style={{
                  width: 34, height: 34, borderRadius: 6, cursor: 'pointer', fontSize: 13,
                  border: `1px solid ${p === page ? '#2563eb' : '#e2e8f0'}`,
                  background: p === page ? '#2563eb' : '#fff',
                  color: p === page ? '#fff' : '#475569',
                  fontWeight: p === page ? 600 : 400,
                }}>{p}</button>
              ))}
              <button disabled={page === totalPages} onClick={() => setPage(p => p + 1)} style={{
                padding: '7px 16px', background: '#fff', border: '1px solid #e2e8f0',
                borderRadius: 6, cursor: page === totalPages ? 'not-allowed' : 'pointer',
                fontSize: 13, color: '#64748b', opacity: page === totalPages ? 0.4 : 1,
              }}>Next →</button>
            </div>
          )}
        </div>

        {/* Delete Modal */}
        {deleteModal && (
          <div style={{
            position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.45)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            zIndex: 1000, backdropFilter: 'blur(4px)',
          }} onClick={() => setDeleteModal(null)}>
            <div style={{
              background: '#fff', borderRadius: 12, padding: '32px 28px',
              maxWidth: 400, width: '90%', textAlign: 'center',
              boxShadow: '0 20px 60px rgba(0,0,0,0.1)',
            }} onClick={e => e.stopPropagation()}>
              <div style={{
                width: 48, height: 48, borderRadius: 12, background: '#fff1f2',
                border: '1px solid #fecdd3', margin: '0 auto 16px',
                display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22,
              }}>⚠️</div>
              <h3 style={{ fontSize: 18, fontWeight: 700, color: '#0f172a', marginBottom: 8 }}>Delete Patient?</h3>
              <p style={{ fontSize: 14, color: '#64748b', lineHeight: 1.6, marginBottom: 4 }}>
                Permanently delete <strong style={{ color: '#0f172a' }}>{deleteModal.full_name}</strong> and all their records.
              </p>
              <p style={{ fontSize: 12, color: '#ef4444', marginBottom: 24 }}>This cannot be undone.</p>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
                <button onClick={() => setDeleteModal(null)} disabled={deleting} style={{
                  padding: '10px 24px', background: '#f8fafc', border: '1px solid #e2e8f0',
                  borderRadius: 8, cursor: 'pointer', fontSize: 14, fontWeight: 500, color: '#475569',
                }}>Cancel</button>
                <button onClick={handleDelete} disabled={deleting} style={{
                  padding: '10px 24px', background: '#ef4444', border: 'none',
                  borderRadius: 8, cursor: 'pointer', fontSize: 14, fontWeight: 600, color: '#fff',
                }}>{deleting ? 'Deleting...' : 'Yes, Delete'}</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  )
}
