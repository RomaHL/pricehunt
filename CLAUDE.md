# CLAUDE.md

PriceHunt: live shipping price search across seven simulated suppliers, streamed to an Angular client over SSE, with persisted, filterable history.

## Sources of truth

- `docs/ASSIGNMENT.md`: the task. Every requirement must be met.
- `docs/DESIGN.md`: architecture, contracts, data model, decisions. Follow it. If something in it is wrong or cannot work, stop and tell me before deviating. When we agree on a change, update `docs/DESIGN.md` in the same commit as the code.

## Commands

```bash
dotnet run --project server/PriceHunt.Api      # API on http://localhost:5080
dotnet test                                     # all server tests
cd client && npm start                          # client on http://localhost:4200
cd client && npm test                           # client unit tests
cd client && npm run lint
cd client && npm run e2e                        # Playwright, starts both apps if not running
```

## Working agreement

- Start every stage with a plan. Do not write code until I approve it.
- Work in small steps. After each step the solution builds and tests pass.
- Before you say a stage is done: build both projects, run all tests, run lint.
- After each stage append an entry to `docs/AI_USAGE.md`: date, stage, what you generated, what I decided or changed myself.
- If you are unsure about a requirement, ask me in chat. Do not guess silently.
- When updating docs/AI_USAGE.md, write only the AI part yourself and ask me what I did in this stage. Never invent my contribution.

## Architecture rules

- Server: vertical slices (`Features/Search`, `Features/History`, `Features/Reference`) plus `Suppliers` and `Persistence`. Each feature exposes `AddXxxFeature()` and `MapXxxEndpoints()`. `Program.cs` only composes.
- Only `Persistence` references EF Core. Features talk to it through interfaces such as `ISearchRecorder`.
- Never share a `DbContext` across threads. Use `IDbContextFactory`.
- All time goes through `TimeProvider`. No `DateTime.Now`, no `Task.Delay` without a `TimeProvider` in production code.
- Every async method takes a `CancellationToken` and passes it on.
- Configuration through validated Options (`ValidateOnStart`). No magic numbers in code.
- Client: features are isolated; shared code goes to `core` (infrastructure) or `shared` (UI). Pages are containers; components are presentational with `input()` / `output()`.
- State in signal stores provided at route level. RxJS only for HTTP, the SSE stream and `switchMap` orchestration.

## Code style

- C#: nullable enabled, warnings as errors, file-scoped namespaces, `sealed` and `internal` by default, `record` for DTOs, async all the way, no `.Result` or `.Wait()`.
- TypeScript: strict mode, no `any`, standalone components, `OnPush`, `inject()`, typed reactive forms, new control flow (`@if`, `@for`).
- Names say what things are. Small functions. No dead code, no commented-out code.

## Comments

- Keep comments to a minimum. Write one only when the code cannot explain itself, for example a non-obvious concurrency, cancellation or ordering decision.
- Never put questions, TODOs, suggestions, alternatives or notes to me in code comments. Tell me in chat instead.
- No comments that repeat what the code says. No XML doc comments on internal members.

## Styles and responsive design

- SCSS only. Component styles in `.scss` files. Shared tokens, breakpoints and mixins in `client/src/styles/` partials. No inline styles, no plain `.css` files, no hard-coded breakpoints in components.
- Mobile first. Breakpoints 600px and 960px. Every screen must work at 360px: no horizontal page scroll, touch targets at least 44px.
- Use Angular Material components and theme; do not override Material internals with deep selectors.

## Testing

- Server: xUnit. Unit tests use `FakeTimeProvider` and fake suppliers, never real delays. Integration tests use `WebApplicationFactory` with in-memory SQLite.
- Client: the CLI default test runner. Pure logic (SSE parser, sorted insert, query params mapping) and stores are tested first.
- A bug fix comes with a test that fails without the fix.

## Git

- Conventional Commits: `feat`, `fix`, `refactor`, `test`, `docs`, `chore`, `ci`, with a scope (`server`, `client`, `docs`, `ci`).
- Small logical commits. One commit does one thing. Show me the commit plan before committing.
- Never commit `pricehunt.db`, `node_modules`, `bin`, `obj`, secrets or local settings.
- Do not add Co-Authored-By trailers or "Generated with Claude Code" lines to commit messages or PR descriptions.
