import { verifyStaff } from '../_auth.js'
import { ensureTables, json, newId } from './_db.js'

// Borrow a tool: checks real availability before creating the loan.
export async function onRequestPost(context) {
  if (!(await verifyStaff(context))) {
    return json({ message: 'Staff login required.' }, 401)
  }
  await ensureTables(context.env.DB)
  const db = context.env.DB
  const body = await context.request.json().catch(() => ({}))
  const toolId = String(body.tool_id || '')
  const memberId = String(body.member_id || '')
  const days = Number(body.days)

  if (!toolId || !memberId) {
    return json({ message: 'Tool and member are required.' }, 400)
  }
  if (!Number.isFinite(days) || days < 1 || days > 60) {
    return json({ message: 'Borrow period must be between 1 and 60 days.' }, 400)
  }

  const tool = await db.prepare('SELECT * FROM tools WHERE id = ?').bind(toolId).first()
  if (!tool) return json({ message: 'Tool not found.' }, 404)
  const member = await db.prepare('SELECT * FROM members WHERE id = ?').bind(memberId).first()
  if (!member) return json({ message: 'Member not found.' }, 404)

  const active = await db
    .prepare('SELECT COUNT(*) AS c FROM loans WHERE tool_id = ? AND returned_at IS NULL')
    .bind(toolId)
    .first()
  if (active.c >= tool.total_qty) {
    return json({ message: 'No copies of this tool are available right now.' }, 409)
  }

  const now = new Date()
  const due = new Date(now.getTime() + Math.round(days) * 24 * 60 * 60 * 1000)
  const id = newId('LOAN')
  await db
    .prepare(
      'INSERT INTO loans (id, tool_id, member_id, borrowed_at, due_at, returned_at) VALUES (?, ?, ?, ?, ?, NULL)',
    )
    .bind(id, toolId, memberId, now.toISOString(), due.toISOString())
    .run()
  return json({ id, tool_id: toolId, member_id: memberId, due_at: due.toISOString() }, 201)
}
