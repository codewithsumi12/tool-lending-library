import { verifyStaff } from '../_auth.js'
import { clean, ensureTables, json, newId } from './_db.js'

const CONDITIONS = ['New', 'Good', 'Fair', 'Needs Repair']

export async function onRequestPost(context) {
  if (!(await verifyStaff(context))) {
    return json({ message: 'Staff login required.' }, 401)
  }
  await ensureTables(context.env.DB)
  const body = await context.request.json().catch(() => ({}))
  const name = clean(body.name)
  const category = clean(body.category, 60) || 'General'
  const condition = CONDITIONS.includes(body.condition) ? body.condition : 'Good'
  const qty = Number(body.total_qty)

  if (!name) return json({ message: 'Tool name is required.' }, 400)
  if (!Number.isFinite(qty) || qty < 1) {
    return json({ message: 'Quantity must be at least 1.' }, 400)
  }

  const id = newId('TOOL')
  await context.env.DB.prepare(
    'INSERT INTO tools (id, name, category, condition, total_qty, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  )
    .bind(id, name, category, condition, Math.round(qty), new Date().toISOString())
    .run()
  return json({ id, name, category, condition, total_qty: Math.round(qty) }, 201)
}
