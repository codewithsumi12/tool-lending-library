# Tool Lending Library

A fullstack tool lending system for a community library. Staff sign in with
Google and manage the complete lending workflow: tool catalogue, members,
issuing tools with due dates, returns, overdue tracking and loan history.
All data is stored in a real database.

## How to use

1. Open the live site and click **Sign in with Google**.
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

## Business rules enforced by the backend

- A tool cannot be issued when all copies are borrowed (409).
- Quantity cannot be reduced below the number currently borrowed (409).
- Borrowed tools and members holding tools cannot be deleted (409).
- Returning an already-returned loan is rejected (409).
- Invalid inputs are rejected with structured JSON errors (400/404/409).

## API

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/api/state` | Tools, members and loans in one call |
| POST | `/api/tools` | Create a tool |
| PATCH | `/api/tools/:id` | Update a tool |
| DELETE | `/api/tools/:id` | Delete a tool (guarded) |
| POST | `/api/members` | Create a member |
| DELETE | `/api/members/:id` | Delete a member (guarded) |
| POST | `/api/loans` | Issue a tool (availability checked) |
| PATCH | `/api/loans/:id` | Return a tool |

All endpoints require a valid Firebase staff login token.

## Data model

- `tools(id, name, category, condition, total_qty, created_at)`
- `members(id, name, phone, created_at)`
- `loans(id, tool_id, member_id, borrowed_at, due_at, returned_at)`

## Tech stack

- React + Vite frontend, plain CSS
- Cloudflare Pages Functions API + D1 database (`tool-library-db`)
- Firebase Authentication (Google sign-in) for staff access
- Frontend also deployed on Vercel, calling the same API

## Run locally

```bash
npm install
npm run dev
```

## Notes

- Inputs are sanitized against XSS on both frontend and backend.
- Interactive elements have ARIA labels and are keyboard navigable.
- Empty lists show "No data found" with a call to action; invalid fields
  are highlighted in red with helpful error text; a loading indicator is
  shown during async operations.
- A simulated analytics ping is logged on primary actions:
  `[Analytics] User interacted with Feature Complete CRUD`.
