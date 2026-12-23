# PROMPTS.md

Prompt sequence used to build this project, following the brief's
test-driven, iterative workflow.

1. "Read the full brief first: Feature Complete CRUD for Tool Lending
   Library. Constraint: flesh out all business logic with full Create,
   Read, Update and Delete operations, proper authentication and state
   management."

2. "Write the acceptance checklist before code: happy path (clear
   interface, immediate response, structured data), unhappy path
   ('No data found' empty state with a call to action, loading indicator
   for slow connections, red highlights with helpful error text on
   invalid fields), NFRs (ARIA labels, telemetry console log, XSS
   sanitization)."

3. "Design the data model: tools (name, category, condition, quantity),
   members (name, phone) and loans (tool, member, borrowed date, due
   date, returned date). Availability is quantity minus active loans."

4. "Build the backend API with staff authentication: state endpoint,
   tools CRUD, members create/delete, loan issue and return. Enforce the
   business rules server-side: no issuing when all copies are out, no
   deleting borrowed tools or members holding tools, no double returns,
   quantity never below borrowed count. Return structured JSON errors."

5. "Build the React frontend as a lending desk: summary stats bar,
   tabs for Tools, Borrow/Return, Members and History. Catalogue with
   search and category filter, add/edit tool form, member registration,
   issue form with due-date calculation, overdue highlighting, and full
   loan history."

6. "Add the telemetry simulation: log
   '[Analytics] User interacted with Feature Complete CRUD' whenever a
   primary action completes."

7. "Deploy on Cloudflare Pages with a D1 database and also on Vercel,
   add both domains to Firebase authorized domains, and verify the live
   flow end to end: login gate, add tool, add member, issue, return,
   overdue state, validation and empty states."

8. "Run ESLint until zero warnings, write the README usage guide and
   this PROMPTS.md log."
