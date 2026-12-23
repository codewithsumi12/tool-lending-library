import { verifyStaff } from '../../_auth.js'
import { ensureTables, json } from '../_db.js'

// Return a borrowed tool. Returning twice is rejected.
export async function onRequestPatch(context) {
  if (!(await verifyStaff(context))) {
    return json({ message: 'Staff login required.' }, 401)
  }
  await ensureTables(context.env.DB)
  const db = context.env.DB
  const id = context.params.id

  const loan = await db.prepare('SELECT * FROM loans WHERE id = ?').bind(id).first()
  if (!loan) return json({ message: 'Loan not found.' }, 404)
  if (loan.returned_at) return json({ message: 'This tool was already returned.' }, 409)

  const now = new Date().toISOString()
  await db.prepare('UPDATE loans SET returned_at = ? WHERE id = ?').bind(now, id).run()
  return json({ id, returned_at: now })
}
