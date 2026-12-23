import { verifyStaff } from '../../_auth.js'
import { ensureTables, json } from '../_db.js'

export async function onRequestDelete(context) {
  if (!(await verifyStaff(context))) {
    return json({ message: 'Staff login required.' }, 401)
  }
  await ensureTables(context.env.DB)
  const db = context.env.DB
  const id = context.params.id

  const active = await db
    .prepare('SELECT COUNT(*) AS c FROM loans WHERE member_id = ? AND returned_at IS NULL')
    .bind(id)
    .first()
  if (active.c > 0) {
    return json({ message: 'This member still has borrowed tools and cannot be deleted.' }, 409)
  }

  await db.prepare('DELETE FROM loans WHERE member_id = ?').bind(id).run()
  const result = await db.prepare('DELETE FROM members WHERE id = ?').bind(id).run()
  if (!result.meta.changes) return json({ message: 'Member not found.' }, 404)
  return json({ deleted: id })
}
