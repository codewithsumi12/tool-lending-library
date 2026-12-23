import { verifyStaff } from '../../_auth.js'
import { clean, ensureTables, json } from '../_db.js'

const CONDITIONS = ['New', 'Good', 'Fair', 'Needs Repair']

export async function onRequestPatch(context) {
  if (!(await verifyStaff(context))) {
    return json({ message: 'Staff login required.' }, 401)
  }
  await ensureTables(context.env.DB)
  const db = context.env.DB
  const id = context.params.id
  const body = await context.request.json().catch(() => ({}))

  const tool = await db.prepare('SELECT * FROM tools WHERE id = ?').bind(id).first()
  if (!tool) return json({ message: 'Tool not found.' }, 404)

  const name = body.name === undefined ? tool.name : clean(body.name)
  const category = body.category === undefined ? tool.category : clean(body.category, 60) || 'General'
  const condition = CONDITIONS.includes(body.condition) ? body.condition : tool.condition
  const qty = body.total_qty === undefined ? tool.total_qty : Number(body.total_qty)

  if (!name) return json({ message: 'Tool name is required.' }, 400)
  if (!Number.isFinite(qty) || qty < 1) {
    return json({ message: 'Quantity must be at least 1.' }, 400)
  }

  const active = await db
    .prepare('SELECT COUNT(*) AS c FROM loans WHERE tool_id = ? AND returned_at IS NULL')
    .bind(id)
    .first()
  if (Math.round(qty) < active.c) {
    return json(
      { message: `Quantity cannot be less than ${active.c} tool(s) currently borrowed.` },
      409,
    )
  }

  await db
    .prepare('UPDATE tools SET name = ?, category = ?, condition = ?, total_qty = ? WHERE id = ?')
    .bind(name, category, condition, Math.round(qty), id)
    .run()
  return json({ id, name, category, condition, total_qty: Math.round(qty) })
}

export async function onRequestDelete(context) {
  if (!(await verifyStaff(context))) {
    return json({ message: 'Staff login required.' }, 401)
  }
  await ensureTables(context.env.DB)
  const db = context.env.DB
  const id = context.params.id

  const active = await db
    .prepare('SELECT COUNT(*) AS c FROM loans WHERE tool_id = ? AND returned_at IS NULL')
    .bind(id)
    .first()
  if (active.c > 0) {
    return json({ message: 'This tool is currently borrowed and cannot be deleted.' }, 409)
  }

  await db.prepare('DELETE FROM loans WHERE tool_id = ?').bind(id).run()
  const result = await db.prepare('DELETE FROM tools WHERE id = ?').bind(id).run()
  if (!result.meta.changes) return json({ message: 'Tool not found.' }, 404)
  return json({ deleted: id })
}
