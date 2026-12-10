# Database rule tests (migrations 0064 to 0069)

`rules.mjs` applies every migration in `supabase/migrations/` to an in-memory Postgres (PGlite) and checks the rules added on build/redesign: three roles, last Super Admin guard, hidden maximum, money line visibility, ownership transfer, asking once, two rounds of changes. Nothing connects to a real project.

    cd scripts/db-rules
    npm install
    node rules.mjs ../../supabase/migrations

Last run: 99 passed, 0 failed (2026-12-10). All 69 migrations apply in order.
