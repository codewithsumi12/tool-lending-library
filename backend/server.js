// Express backend for the Tool Lending Library fullstack module.
// The deployed site serves the same routes through Cloudflare Pages
// Functions backed by a D1 database; this server is for local development
// and shows the API contract from the brief.

const express = require('express')
const cors = require('cors')

const app = express()
app.use(cors())
app.use(express.json())

const CATEGORIES = ['Power Tools', 'Hand Tools', 'Garden', 'Kitchen', 'Cleaning', 'General']
const CONDITIONS = ['New', 'Good', 'Fair', 'Needs Repair']

let tools = [
  { id: 'TOOL-DEMO1', name: 'Cordless Drill', category: 'Power Tools', condition: 'Good', total_qty: 3 },
  { id: 'TOOL-DEMO2', name: 'Angle Grinder', category: 'Power Tools', condition: 'Good', total_qty: 2 },
  { id: 'TOOL-DEMO3', name: 'Claw Hammer', category: 'Hand Tools', condition: 'New', total_qty: 5 },
]
let members = [
  { id: 'MEM-DEMO1', name: 'Rahul Verma', phone: '9876543210' },
  { id: 'MEM-DEMO2', name: 'Priya Sharma', phone: '9812345678' },
]
let loans = []

function clean(value, max = 120) {
  return String(value || '').replace(/[<>\"'`]/g, '').trim().slice(0, max)
}

function makeId(prefix) {
  return `${prefix}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`
}

function borrowedCount(toolId) {
  return loans.filter((loan) => loan.tool_id === toolId && !loan.returned_at).length
}

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'Tool Lending Library API', time: new Date().toISOString() })
})

app.get('/api/state', (req, res) => {
  res.json({ tools, members, loans })
})

// --- Tools CRUD ---
app.get('/api/tools', (req, res) => {
  res.json({ tools })
})

app.post('/api/tools', (req, res) => {
  const name = clean(req.body.name)
  const totalQty = Number(req.body.total_qty)
  if (!name) return res.status(400).json({ message: 'Tool name is required.' })
  if (!Number.isFinite(totalQty) || totalQty < 1) {
    return res.status(400).json({ message: 'Quantity must be at least 1.' })
  }
  const tool = {
    id: makeId('TOOL'),
    name,
    category: CATEGORIES.includes(req.body.category) ? req.body.category : 'General',
    condition: CONDITIONS.includes(req.body.condition) ? req.body.condition : 'Good',
    total_qty: Math.round(totalQty),
  }
  tools = [tool, ...tools]
  res.status(201).json(tool)
})

app.patch('/api/tools/:id', (req, res) => {
  const tool = tools.find((item) => item.id === req.params.id)
  if (!tool) return res.status(404).json({ message: 'Tool not found.' })
  if (req.body.name !== undefined) {
    const name = clean(req.body.name)
    if (!name) return res.status(400).json({ message: 'Tool name is required.' })
    tool.name = name
  }
  if (CATEGORIES.includes(req.body.category)) tool.category = req.body.category
  if (CONDITIONS.includes(req.body.condition)) tool.condition = req.body.condition
  if (req.body.total_qty !== undefined) {
    const totalQty = Number(req.body.total_qty)
    if (!Number.isFinite(totalQty) || totalQty < borrowedCount(tool.id)) {
      return res.status(400).json({ message: 'Quantity cannot be less than borrowed copies.' })
    }
    tool.total_qty = Math.round(totalQty)
  }
  res.json(tool)
})

app.delete('/api/tools/:id', (req, res) => {
  const tool = tools.find((item) => item.id === req.params.id)
  if (!tool) return res.status(404).json({ message: 'Tool not found.' })
  if (borrowedCount(tool.id) > 0) {
    return res.status(409).json({ message: 'A borrowed tool cannot be deleted.' })
  }
  tools = tools.filter((item) => item.id !== tool.id)
  res.json({ message: 'Tool deleted.' })
})

// --- Members CRUD ---
app.get('/api/members', (req, res) => {
  res.json({ members })
})

app.post('/api/members', (req, res) => {
  const name = clean(req.body.name)
  if (!name) return res.status(400).json({ message: 'Member name is required.' })
  const member = { id: makeId('MEM'), name, phone: clean(req.body.phone, 20) }
  members = [member, ...members]
  res.status(201).json(member)
})

app.delete('/api/members/:id', (req, res) => {
  const member = members.find((item) => item.id === req.params.id)
  if (!member) return res.status(404).json({ message: 'Member not found.' })
  const holding = loans.some((loan) => loan.member_id === member.id && !loan.returned_at)
  if (holding) {
    return res.status(409).json({ message: 'A member holding tools cannot be deleted.' })
  }
  members = members.filter((item) => item.id !== member.id)
  res.json({ message: 'Member deleted.' })
})

// --- Loans: issue and return ---
app.get('/api/loans', (req, res) => {
  res.json({ loans })
})

app.post('/api/loans', (req, res) => {
  const tool = tools.find((item) => item.id === req.body.tool_id)
  const member = members.find((item) => item.id === req.body.member_id)
  const days = Number(req.body.days)
  if (!tool) return res.status(404).json({ message: 'Tool not found.' })
  if (!member) return res.status(404).json({ message: 'Member not found.' })
  if (!Number.isFinite(days) || days < 1 || days > 60) {
    return res.status(400).json({ message: 'Loan days must be between 1 and 60.' })
  }
  if (borrowedCount(tool.id) >= tool.total_qty) {
    return res.status(409).json({ message: 'All copies of this tool are borrowed.' })
  }
  const now = new Date()
  const due = new Date(now.getTime() + days * 24 * 60 * 60 * 1000)
  const loan = {
    id: makeId('LOAN'),
    tool_id: tool.id,
    member_id: member.id,
    borrowed_at: now.toISOString(),
    due_at: due.toISOString(),
    returned_at: null,
  }
  loans = [loan, ...loans]
  res.status(201).json(loan)
})

app.patch('/api/loans/:id', (req, res) => {
  const loan = loans.find((item) => item.id === req.params.id)
  if (!loan) return res.status(404).json({ message: 'Loan not found.' })
  if (loan.returned_at) {
    return res.status(409).json({ message: 'This loan is already returned.' })
  }
  loan.returned_at = new Date().toISOString()
  res.json(loan)
})

const PORT = process.env.PORT || 5000
app.listen(PORT, () => {
  console.log(`Tool Lending Library API running on port ${PORT}`)
})
