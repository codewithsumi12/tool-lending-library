import { verifyStaff } from '../_auth.js'
import { clean, ensureTables, json, newId } from './_db.js'

export async function onRequestPost(context) {
  if (!(await verifyStaff(context))) {
    return json({ message: 'Staff login required.' }, 401)
  }
  await ensureTables(context.env.DB)
  const body = await context.request.json().catch(() => ({}))
  const name = clean(body.name)
  const phone = clean(body.phone, 20)

  if (!name) return json({ message: 'Member name is required.' }, 400)
  if (phone && !/^[+\d][\d\s-]{6,19}$/.test(phone)) {
    return json({ message: 'Phone number looks invalid.' }, 400)
  }

  const id = newId('MEM')
  await context.env.DB.prepare(
    'INSERT INTO members (id, name, phone, created_at) VALUES (?, ?, ?, ?)',
  )
    .bind(id, name, phone, new Date().toISOString())
    .run()
  return json({ id, name, phone }, 201)
}
