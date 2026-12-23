import { verifyStaff } from '../_auth.js'
import { ensureTables, json } from './_db.js'

// One call returns everything the dashboard needs.
export async function onRequestGet(context) {
  if (!(await verifyStaff(context))) {
    return json({ message: 'Staff login required.' }, 401)
  }
  await ensureTables(context.env.DB)
  const db = context.env.DB
  const [tools, members, loans] = await Promise.all([
    db.prepare('SELECT * FROM tools ORDER BY created_at DESC').all(),
    db.prepare('SELECT * FROM members ORDER BY created_at DESC').all(),
    db.prepare('SELECT * FROM loans ORDER BY borrowed_at DESC').all(),
  ])
  return json({
    tools: tools.results,
    members: members.results,
    loans: loans.results,
  })
}
