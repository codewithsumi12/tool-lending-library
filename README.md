# Tool Lending Library

A tool lending system for a community library that opens directly in the
browser — no login and no backend. Manage the complete lending workflow:
tool catalogue, members, issuing tools with due dates, returns, overdue
tracking and loan history. Data is saved in the browser (localStorage),
so it stays on the same device and browser.

## How to use

1. Open the live site — it opens directly, no sign-in needed. Demo tools, members and loans are loaded the first time.
2. **Tools tab** — add tools with category, condition and quantity. Search
   and filter the catalogue, edit any tool, or delete it (a borrowed tool
   cannot be deleted). Availability updates automatically.
3. **Members tab** — register members with an optional phone number. Each
   member card shows how many tools they currently hold.
4. **Borrow / Return tab** — issue an available tool to a member for a
   number of days (1–60). The due date is recorded and the loan appears
   under "Currently Borrowed" with days left; overdue loans turn red.
   Click **Mark Returned** when the tool comes back.
5. **History tab** — every loan ever made, with borrowed / due / returned
   dates and status.

The top summary bar always shows total tools, available copies, borrowed,
overdue and member counts.

## Business rules

- A tool cannot be issued when all copies are borrowed.
- Quantity cannot be reduced below the number currently borrowed.
- Borrowed tools and members holding tools cannot be deleted.
- Returning an already-returned loan is rejected.
- Invalid inputs are highlighted in red with helpful error text.

## How data is stored

There is no server or database. Tools, members and loans are kept in the
browser's localStorage under the key `tool-lending-library-data`, with demo
data loaded on first open. Clearing the browser storage resets the library
back to the demo data.

## Data model

- `tools(id, name, category, condition, total_qty, created_at)`
- `members(id, name, phone, created_at)`
- `loans(id, tool_id, member_id, borrowed_at, due_at, returned_at)`

## Tech stack

- React + Vite, plain CSS
- Browser localStorage for data — no backend, no login
- Deployed on Vercel (free)

## Run locally

```bash
npm install
npm run dev
```

## Notes

- Inputs are sanitized against XSS before saving.
- Interactive elements have ARIA labels and are keyboard navigable.
- Empty lists show "No data found" with a call to action; invalid fields
  are highlighted in red with helpful error text; a loading indicator is
  shown during async operations.
- A simulated analytics ping is logged on primary actions:
  `[Analytics] User interacted with Feature Complete CRUD`.
