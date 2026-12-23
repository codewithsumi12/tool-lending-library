import { useCallback, useEffect, useMemo, useState } from 'react'

// Frontend-only version: all data is saved in this browser (localStorage).
// No backend and no login, so the library opens directly.
const STORAGE_KEY = 'tool-lending-library-data'

function newId(prefix) {
  return `${prefix}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`
}

function seedData() {
  const now = Date.now()
  const day = 86400000
  const tools = [
    { id: 'TOOL-DEMO1', name: 'Cordless Drill', category: 'Power Tools', condition: 'Good', total_qty: 3, created_at: new Date(now - 20 * day).toISOString() },
    { id: 'TOOL-DEMO2', name: 'Angle Grinder', category: 'Power Tools', condition: 'Good', total_qty: 2, created_at: new Date(now - 18 * day).toISOString() },
    { id: 'TOOL-DEMO3', name: 'Claw Hammer', category: 'Hand Tools', condition: 'New', total_qty: 5, created_at: new Date(now - 15 * day).toISOString() },
    { id: 'TOOL-DEMO4', name: 'Garden Hose 15m', category: 'Garden', condition: 'Good', total_qty: 2, created_at: new Date(now - 12 * day).toISOString() },
    { id: 'TOOL-DEMO5', name: 'Pressure Washer', category: 'Cleaning', condition: 'Fair', total_qty: 1, created_at: new Date(now - 10 * day).toISOString() },
    { id: 'TOOL-DEMO6', name: 'Step Ladder', category: 'General', condition: 'Good', total_qty: 2, created_at: new Date(now - 8 * day).toISOString() },
  ]
  const members = [
    { id: 'MEM-DEMO1', name: 'Rahul Sharma', phone: '9876543210', created_at: new Date(now - 14 * day).toISOString() },
    { id: 'MEM-DEMO2', name: 'Priya Singh', phone: '9123456780', created_at: new Date(now - 9 * day).toISOString() },
    { id: 'MEM-DEMO3', name: 'Amit Kumar', phone: '', created_at: new Date(now - 5 * day).toISOString() },
  ]
  const loans = [
    { id: 'LOAN-DEMO1', tool_id: 'TOOL-DEMO1', member_id: 'MEM-DEMO1', borrowed_at: new Date(now - 3 * day).toISOString(), due_at: new Date(now + 4 * day).toISOString(), returned_at: null },
    { id: 'LOAN-DEMO2', tool_id: 'TOOL-DEMO5', member_id: 'MEM-DEMO2', borrowed_at: new Date(now - 10 * day).toISOString(), due_at: new Date(now - 3 * day).toISOString(), returned_at: null },
    { id: 'LOAN-DEMO3', tool_id: 'TOOL-DEMO3', member_id: 'MEM-DEMO3', borrowed_at: new Date(now - 12 * day).toISOString(), due_at: new Date(now - 5 * day).toISOString(), returned_at: new Date(now - 6 * day).toISOString() },
  ]
  return { tools, members, loans }
}

function loadStore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const data = JSON.parse(raw)
      if (data && Array.isArray(data.tools) && Array.isArray(data.members) && Array.isArray(data.loans)) return data
    }
  } catch {
    // fall through to seed data
  }
  const data = seedData()
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  return data
}

function saveStore(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
}

// Small local data layer with the same lending rules the app UI expects.
async function localApi(path, options = {}) {
  const method = options.method || 'GET'
  const body = options.body ? JSON.parse(options.body) : {}
  const data = loadStore()
  const activeLoans = data.loans.filter((l) => !l.returned_at)
  const borrowedOf = (toolId) => activeLoans.filter((l) => l.tool_id === toolId).length

  if (path === '/api/state') return data

  if (path === '/api/tools' && method === 'POST') {
    if (!body.name) throw new Error('Tool name is required.')
    if (!body.total_qty || Number(body.total_qty) < 1) throw new Error('Quantity must be at least 1.')
    data.tools.unshift({ id: newId('TOOL'), ...body, total_qty: Number(body.total_qty), created_at: new Date().toISOString() })
  } else if (path.startsWith('/api/tools/') && method === 'PATCH') {
    const id = path.split('/').pop()
    const tool = data.tools.find((t) => t.id === id)
    if (!tool) throw new Error('Tool not found.')
    if (Number(body.total_qty) < borrowedOf(id)) {
      throw new Error(`Quantity cannot be less than ${borrowedOf(id)} tool(s) currently borrowed.`)
    }
    Object.assign(tool, body, { total_qty: Number(body.total_qty) })
  } else if (path.startsWith('/api/tools/') && method === 'DELETE') {
    const id = path.split('/').pop()
    if (borrowedOf(id) > 0) throw new Error('This tool is currently borrowed and cannot be deleted.')
    data.tools = data.tools.filter((t) => t.id !== id)
  } else if (path === '/api/members' && method === 'POST') {
    if (!body.name) throw new Error('Member name is required.')
    data.members.unshift({ id: newId('MEM'), name: body.name, phone: body.phone || '', created_at: new Date().toISOString() })
  } else if (path.startsWith('/api/members/') && method === 'DELETE') {
    const id = path.split('/').pop()
    if (activeLoans.some((l) => l.member_id === id)) {
      throw new Error('This member still has borrowed tools and cannot be deleted.')
    }
    data.members = data.members.filter((m) => m.id !== id)
  } else if (path === '/api/loans' && method === 'POST') {
    const tool = data.tools.find((t) => t.id === body.tool_id)
    const member = data.members.find((m) => m.id === body.member_id)
    if (!tool) throw new Error('Tool not found.')
    if (!member) throw new Error('Member not found.')
    if (borrowedOf(tool.id) >= tool.total_qty) throw new Error('All copies of this tool are currently borrowed.')
    const days = Number(body.days) || 7
    data.loans.unshift({
      id: newId('LOAN'),
      tool_id: tool.id,
      member_id: member.id,
      borrowed_at: new Date().toISOString(),
      due_at: new Date(Date.now() + days * 86400000).toISOString(),
      returned_at: null,
    })
  } else if (path.startsWith('/api/loans/') && method === 'PATCH') {
    const id = path.split('/').pop()
    const loan = data.loans.find((l) => l.id === id)
    if (!loan) throw new Error('Loan not found.')
    if (loan.returned_at) throw new Error('This tool was already returned.')
    loan.returned_at = new Date().toISOString()
  } else {
    throw new Error('Request failed. Please try again.')
  }

  saveStore(data)
  return data
}

const CATEGORIES = ['Power Tools', 'Hand Tools', 'Garden', 'Kitchen', 'Cleaning', 'General']
const CONDITIONS = ['New', 'Good', 'Fair', 'Needs Repair']

function cleanText(value) {
  return String(value || '').replace(/[<>"'`]/g, '').trim()
}

function fmtDate(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
  })
}

function daysLeft(iso) {
  return Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000)
}

export default function App() {
  const [tab, setTab] = useState('tools')
  const [tools, setTools] = useState([])
  const [members, setMembers] = useState([])
  const [loans, setLoans] = useState([])
  const [loading, setLoading] = useState(false)
  const [toast, setToast] = useState('')
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [errors, setErrors] = useState({})
  const [editing, setEditing] = useState(null)
  const [toolForm, setToolForm] = useState({ name: '', category: 'Power Tools', condition: 'Good', total_qty: '1' })
  const [memberForm, setMemberForm] = useState({ name: '', phone: '' })
  const [borrowForm, setBorrowForm] = useState({ tool_id: '', member_id: '', days: '7' })

  const api = localApi

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await api('/api/state')
      setTools(data.tools || [])
      setMembers(data.members || [])
      setLoans(data.loans || [])
    } catch (err) {
      setToast(err.message)
    } finally {
      setLoading(false)
    }
  }, [api])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    if (!toast) return undefined
    const t = setTimeout(() => setToast(''), 4500)
    return () => clearTimeout(t)
  }, [toast])

  const activeLoans = useMemo(() => loans.filter((l) => !l.returned_at), [loans])
  const overdue = useMemo(
    () => activeLoans.filter((l) => new Date(l.due_at).getTime() < Date.now()),
    [activeLoans],
  )

  const borrowedCount = useCallback(
    (toolId) => activeLoans.filter((l) => l.tool_id === toolId).length,
    [activeLoans],
  )

  const stats = useMemo(() => ({
    tools: tools.reduce((sum, t) => sum + t.total_qty, 0),
    available: tools.reduce((sum, t) => sum + Math.max(0, t.total_qty - borrowedCount(t.id)), 0),
    borrowed: activeLoans.length,
    overdue: overdue.length,
    members: members.length,
  }), [tools, activeLoans, overdue, members, borrowedCount])

  const visibleTools = useMemo(() => {
    const q = search.trim().toLowerCase()
    return tools.filter((t) => {
      if (categoryFilter !== 'All' && t.category !== categoryFilter) return false
      if (!q) return true
      return [t.name, t.category, t.condition].join(' ').toLowerCase().includes(q)
    })
  }, [tools, search, categoryFilter])

  const toolName = useCallback(
    (id) => (tools.find((t) => t.id === id) || {}).name || 'Removed tool',
    [tools],
  )
  const memberName = useCallback(
    (id) => (members.find((m) => m.id === id) || {}).name || 'Removed member',
    [members],
  )

  async function run(action, successMessage) {
    setLoading(true)
    try {
      await action()
      console.log('[Analytics] User interacted with Feature Complete CRUD')
      setToast(successMessage)
      await load()
      return true
    } catch (err) {
      setToast(err.message)
      return false
    } finally {
      setLoading(false)
    }
  }

  async function submitTool(event) {
    event.preventDefault()
    const next = {}
    if (!cleanText(toolForm.name)) next.name = 'Tool name is required.'
    if (!toolForm.total_qty || Number(toolForm.total_qty) < 1) next.total_qty = 'Quantity must be at least 1.'
    setErrors(next)
    if (Object.keys(next).length) return

    const payload = {
      name: cleanText(toolForm.name),
      category: toolForm.category,
      condition: toolForm.condition,
      total_qty: Number(toolForm.total_qty),
    }
    const ok = editing
      ? await run(
          () => api(`/api/tools/${editing}`, { method: 'PATCH', body: JSON.stringify(payload) }),
          'Tool updated.',
        )
      : await run(
          () => api('/api/tools', { method: 'POST', body: JSON.stringify(payload) }),
          'Tool added to the library.',
        )
    if (ok) {
      setEditing(null)
      setToolForm({ name: '', category: 'Power Tools', condition: 'Good', total_qty: '1' })
    }
  }

  function startEdit(tool) {
    setEditing(tool.id)
    setToolForm({
      name: tool.name,
      category: tool.category,
      condition: tool.condition,
      total_qty: String(tool.total_qty),
    })
    setErrors({})
  }

  async function submitMember(event) {
    event.preventDefault()
    const next = {}
    if (!cleanText(memberForm.name)) next.memberName = 'Member name is required.'
    if (memberForm.phone && !/^[+\d][\d\s-]{6,19}$/.test(memberForm.phone.trim())) {
      next.memberPhone = 'Enter a valid phone number.'
    }
    setErrors(next)
    if (Object.keys(next).length) return

    const ok = await run(
      () => api('/api/members', {
        method: 'POST',
        body: JSON.stringify({ name: cleanText(memberForm.name), phone: cleanText(memberForm.phone) }),
      }),
      'Member added.',
    )
    if (ok) setMemberForm({ name: '', phone: '' })
  }

  async function submitBorrow(event) {
    event.preventDefault()
    const next = {}
    if (!borrowForm.tool_id) next.borrowTool = 'Select a tool.'
    if (!borrowForm.member_id) next.borrowMember = 'Select a member.'
    if (!borrowForm.days || Number(borrowForm.days) < 1 || Number(borrowForm.days) > 60) {
      next.borrowDays = 'Days must be between 1 and 60.'
    }
    setErrors(next)
    if (Object.keys(next).length) return

    const ok = await run(
      () => api('/api/loans', {
        method: 'POST',
        body: JSON.stringify({
          tool_id: borrowForm.tool_id,
          member_id: borrowForm.member_id,
          days: Number(borrowForm.days),
        }),
      }),
      'Tool issued. Due date recorded.',
    )
    if (ok) setBorrowForm({ tool_id: '', member_id: '', days: '7' })
  }

  return (
    <div className="page">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#231600" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14.7 6.3a4.5 4.5 0 0 0-6 6L3 18l3 3 5.7-5.7a4.5 4.5 0 0 0 6-6L14 13l-3-3 3.7-3.7z" fill="#231600" stroke="none" />
              </svg>
            </span>
            <div>
              <strong>Tool Lending Library</strong>
              <span>Community tool sharing desk</span>
            </div>
          </div>
        </div>
      </header>

      <section className="stats-bar" aria-label="Library summary">
        <div><strong>{stats.tools}</strong><span>Total Tools</span></div>
        <div><strong>{stats.available}</strong><span>Available</span></div>
        <div><strong>{stats.borrowed}</strong><span>Borrowed</span></div>
        <div className={stats.overdue ? 'alert' : ''}><strong>{stats.overdue}</strong><span>Overdue</span></div>
        <div><strong>{stats.members}</strong><span>Members</span></div>
      </section>

      <nav className="tabs" aria-label="Sections">
        {[
          ['tools', 'Tools'],
          ['borrow', 'Borrow / Return'],
          ['members', 'Members'],
          ['history', 'History'],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={tab === key ? 'tab active' : 'tab'}
            aria-pressed={tab === key}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </nav>

      <main className="content">
        {tab === 'tools' && (
          <>
            <section className="panel" aria-labelledby="tool-form-heading">
              <h2 id="tool-form-heading">{editing ? 'Edit Tool' : 'Add a Tool'}</h2>
              <form className="form-grid" onSubmit={submitTool} noValidate>
                <label>
                  Tool Name *
                  <input
                    value={toolForm.name}
                    onChange={(e) => setToolForm({ ...toolForm, name: e.target.value })}
                    placeholder="e.g. Cordless Drill"
                    aria-label="Tool name"
                    aria-invalid={Boolean(errors.name)}
                    className={errors.name ? 'invalid' : ''}
                  />
                  {errors.name && <span className="field-error">{errors.name}</span>}
                </label>
                <label>
                  Category
                  <select
                    value={toolForm.category}
                    onChange={(e) => setToolForm({ ...toolForm, category: e.target.value })}
                    aria-label="Tool category"
                  >
                    {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </label>
                <label>
                  Condition
                  <select
                    value={toolForm.condition}
                    onChange={(e) => setToolForm({ ...toolForm, condition: e.target.value })}
                    aria-label="Tool condition"
                  >
                    {CONDITIONS.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </label>
                <label>
                  Quantity *
                  <input
                    type="number"
                    min="1"
                    value={toolForm.total_qty}
                    onChange={(e) => setToolForm({ ...toolForm, total_qty: e.target.value })}
                    aria-label="Tool quantity"
                    aria-invalid={Boolean(errors.total_qty)}
                    className={errors.total_qty ? 'invalid' : ''}
                  />
                  {errors.total_qty && <span className="field-error">{errors.total_qty}</span>}
                </label>
                <div className="form-actions">
                  <button type="submit" className="primary" disabled={loading}>
                    {loading ? 'Please wait...' : editing ? 'Save Changes' : 'Add Tool'}
                  </button>
                  {editing && (
                    <button
                      type="button"
                      className="ghost"
                      onClick={() => {
                        setEditing(null)
                        setToolForm({ name: '', category: 'Power Tools', condition: 'Good', total_qty: '1' })
                      }}
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            </section>

            <section className="panel" aria-labelledby="tools-heading">
              <div className="panel-head">
                <h2 id="tools-heading">Tool Catalogue</h2>
                <div className="filters">
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search tools"
                    aria-label="Search tools"
                  />
                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    aria-label="Filter by category"
                  >
                    <option value="All">All Categories</option>
                    {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>

              {loading && tools.length === 0 ? (
                <div className="loading-box">
                  <div className="spinner" role="status" aria-label="Loading tools" />
                  <p>Loading tools...</p>
                </div>
              ) : visibleTools.length === 0 ? (
                <div className="empty">
                  <p>No data found</p>
                  <span>Add your first tool using the form above.</span>
                </div>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Tool</th><th>Category</th><th>Condition</th>
                        <th>Available</th><th>Status</th><th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleTools.map((tool) => {
                        const available = tool.total_qty - borrowedCount(tool.id)
                        return (
                          <tr key={tool.id}>
                            <td><strong>{tool.name}</strong><span className="sub">{tool.id}</span></td>
                            <td>{tool.category}</td>
                            <td>{tool.condition}</td>
                            <td>{available} / {tool.total_qty}</td>
                            <td>
                              <span className={available > 0 ? 'pill ok' : 'pill out'}>
                                {available > 0 ? 'Available' : 'All Borrowed'}
                              </span>
                            </td>
                            <td>
                              <div className="row-actions">
                                <button type="button" className="small" onClick={() => startEdit(tool)}>
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  className="small danger"
                                  aria-label={`Delete ${tool.name}`}
                                  onClick={() => run(
                                    () => api(`/api/tools/${tool.id}`, { method: 'DELETE' }),
                                    'Tool deleted.',
                                  )}
                                >
                                  Delete
                                </button>
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}

        {tab === 'borrow' && (
          <>
            <section className="panel" aria-labelledby="borrow-heading">
              <h2 id="borrow-heading">Issue a Tool</h2>
              <form className="form-grid" onSubmit={submitBorrow} noValidate>
                <label>
                  Tool *
                  <select
                    value={borrowForm.tool_id}
                    onChange={(e) => setBorrowForm({ ...borrowForm, tool_id: e.target.value })}
                    aria-label="Select tool to borrow"
                    aria-invalid={Boolean(errors.borrowTool)}
                    className={errors.borrowTool ? 'invalid' : ''}
                  >
                    <option value="">Select a tool</option>
                    {tools.map((t) => {
                      const available = t.total_qty - borrowedCount(t.id)
                      return (
                        <option key={t.id} value={t.id} disabled={available <= 0}>
                          {t.name} ({available} available)
                        </option>
                      )
                    })}
                  </select>
                  {errors.borrowTool && <span className="field-error">{errors.borrowTool}</span>}
                </label>
                <label>
                  Member *
                  <select
                    value={borrowForm.member_id}
                    onChange={(e) => setBorrowForm({ ...borrowForm, member_id: e.target.value })}
                    aria-label="Select member"
                    aria-invalid={Boolean(errors.borrowMember)}
                    className={errors.borrowMember ? 'invalid' : ''}
                  >
                    <option value="">Select a member</option>
                    {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                  {errors.borrowMember && <span className="field-error">{errors.borrowMember}</span>}
                </label>
                <label>
                  Borrow Days *
                  <input
                    type="number"
                    min="1"
                    max="60"
                    value={borrowForm.days}
                    onChange={(e) => setBorrowForm({ ...borrowForm, days: e.target.value })}
                    aria-label="Borrow period in days"
                    aria-invalid={Boolean(errors.borrowDays)}
                    className={errors.borrowDays ? 'invalid' : ''}
                  />
                  {errors.borrowDays && <span className="field-error">{errors.borrowDays}</span>}
                </label>
                <div className="form-actions">
                  <button type="submit" className="primary" disabled={loading}>
                    {loading ? 'Please wait...' : 'Issue Tool'}
                  </button>
                </div>
              </form>
              {(tools.length === 0 || members.length === 0) && (
                <p className="muted">
                  Tip: add at least one tool and one member before issuing.
                </p>
              )}
            </section>

            <section className="panel" aria-labelledby="active-heading">
              <h2 id="active-heading">Currently Borrowed</h2>
              {activeLoans.length === 0 ? (
                <div className="empty">
                  <p>No data found</p>
                  <span>No tools are borrowed right now. Issue one using the form above.</span>
                </div>
              ) : (
                <ul className="loan-list">
                  {activeLoans.map((loan) => {
                    const left = daysLeft(loan.due_at)
                    const isOverdue = left < 0
                    return (
                      <li key={loan.id} className={isOverdue ? 'loan overdue' : 'loan'}>
                        <div>
                          <strong>{toolName(loan.tool_id)}</strong>
                          <span>
                            {memberName(loan.member_id)} · Borrowed {fmtDate(loan.borrowed_at)} ·
                            Due {fmtDate(loan.due_at)}
                          </span>
                        </div>
                        <span className={isOverdue ? 'pill out' : 'pill ok'}>
                          {isOverdue ? `${Math.abs(left)} day(s) overdue` : `${left} day(s) left`}
                        </span>
                        <button
                          type="button"
                          className="small"
                          onClick={() => run(
                            () => api(`/api/loans/${loan.id}`, { method: 'PATCH' }),
                            'Tool returned. Thank you!',
                          )}
                        >
                          Mark Returned
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
          </>
        )}

        {tab === 'members' && (
          <>
            <section className="panel" aria-labelledby="member-form-heading">
              <h2 id="member-form-heading">Add a Member</h2>
              <form className="form-grid" onSubmit={submitMember} noValidate>
                <label>
                  Member Name *
                  <input
                    value={memberForm.name}
                    onChange={(e) => setMemberForm({ ...memberForm, name: e.target.value })}
                    placeholder="e.g. Rahul Verma"
                    aria-label="Member name"
                    aria-invalid={Boolean(errors.memberName)}
                    className={errors.memberName ? 'invalid' : ''}
                  />
                  {errors.memberName && <span className="field-error">{errors.memberName}</span>}
                </label>
                <label>
                  Phone
                  <input
                    value={memberForm.phone}
                    onChange={(e) => setMemberForm({ ...memberForm, phone: e.target.value })}
                    placeholder="+91 98765 43210"
                    aria-label="Member phone"
                    aria-invalid={Boolean(errors.memberPhone)}
                    className={errors.memberPhone ? 'invalid' : ''}
                  />
                  {errors.memberPhone && <span className="field-error">{errors.memberPhone}</span>}
                </label>
                <div className="form-actions">
                  <button type="submit" className="primary" disabled={loading}>
                    {loading ? 'Please wait...' : 'Add Member'}
                  </button>
                </div>
              </form>
            </section>

            <section className="panel" aria-labelledby="members-heading">
              <h2 id="members-heading">Members</h2>
              {members.length === 0 ? (
                <div className="empty">
                  <p>No data found</p>
                  <span>Add your first member using the form above.</span>
                </div>
              ) : (
                <ul className="member-list">
                  {members.map((member) => {
                    const holding = activeLoans.filter((l) => l.member_id === member.id).length
                    return (
                      <li key={member.id}>
                        <div>
                          <strong>{member.name}</strong>
                          <span>{member.phone || 'No phone'} · {member.id}</span>
                        </div>
                        <span className="pill neutral">
                          {holding} tool(s) borrowed
                        </span>
                        <button
                          type="button"
                          className="small danger"
                          aria-label={`Delete member ${member.name}`}
                          onClick={() => run(
                            () => api(`/api/members/${member.id}`, { method: 'DELETE' }),
                            'Member deleted.',
                          )}
                        >
                          Delete
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
          </>
        )}

        {tab === 'history' && (
          <section className="panel" aria-labelledby="history-heading">
            <h2 id="history-heading">Loan History</h2>
            {loans.length === 0 ? (
              <div className="empty">
                <p>No data found</p>
                <span>Loan history will appear here after the first issue.</span>
              </div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Tool</th><th>Member</th><th>Borrowed</th>
                      <th>Due</th><th>Returned</th><th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loans.map((loan) => {
                      const isOverdue = !loan.returned_at && new Date(loan.due_at).getTime() < Date.now()
                      return (
                        <tr key={loan.id}>
                          <td><strong>{toolName(loan.tool_id)}</strong></td>
                          <td>{memberName(loan.member_id)}</td>
                          <td>{fmtDate(loan.borrowed_at)}</td>
                          <td>{fmtDate(loan.due_at)}</td>
                          <td>{loan.returned_at ? fmtDate(loan.returned_at) : '—'}</td>
                          <td>
                            <span className={loan.returned_at ? 'pill neutral' : isOverdue ? 'pill out' : 'pill ok'}>
                              {loan.returned_at ? 'Returned' : isOverdue ? 'Overdue' : 'Borrowed'}
                            </span>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </main>

      <footer className="footer">
        <p>Tool Lending Library · Feature Complete CRUD</p>
        <p>Built by <strong>Suman Kumar Paswan</strong> · Software Trainee @ Prodesk IT</p>
      </footer>

      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  )
}
