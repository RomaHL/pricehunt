# PriceHunt

Live shipping price search across seven simulated suppliers, streamed to an Angular client over Server-Sent Events, with persisted, filterable history.

## Prerequisites

- [.NET SDK 11](https://dotnet.microsoft.com/download) (pinned in `global.json`)
- [Node.js](https://nodejs.org/) 22.22+, 24.15+ or 26+

## How to run

Server (http://localhost:5080, API reference at http://localhost:5080/scalar):

```bash
dotnet run --project server/PriceHunt.Api
```

Client (http://localhost:4200, proxies `/api` to the server; installs dependencies on first run):

```bash
cd client && npm start
```

The SQLite database `pricehunt.db` is created next to the API project on first run; there is nothing to install or configure.

## Tests and checks

```bash
dotnet test
cd client && npm test
cd client && npm run lint
cd client && npm run e2e
```

`npm run e2e` runs the Playwright tests and starts the API and the client itself if they are not already running (first time: `npx playwright install chromium`). CI runs all of these on every push.

## How it works

```
Angular (fetch + stream reader) ──POST /api/search──► SearchSession ──► 7 suppliers in parallel
        ▲                                                   │  each outcome into one Channel
        └──────────── text/event-stream ◄───────────────────┘  and into SQLite (EF Core)
```

- **Suppliers** are one configurable `SimulatedSupplier` class behind `ISupplier`: five `Normal` (random 0.5-5 s delay, random price), one `Flaky` (fails 30% of the time), one `Silent` (never answers). Adding a supplier is one entry in `appsettings.json`.
- **A search** is one `SearchSession`. Every selected supplier runs in its own task and writes exactly one outcome into a `Channel`; a single reader turns outcomes into events in arrival order, streams them, then saves them. A failing supplier only produces a `supplier-failed` event.
- **Time limit and cancellation** share one token tree: a 6 s deadline and the request's `RequestAborted` both feed the session token that every supplier call receives. Whichever fires first decides the final status (`TimedOut` or `Cancelled`, otherwise `Completed`), and cancelling the token stops every supplier call.
- **The client** keeps the list sorted by inserting each price at its place (binary search), keeps DOM rows stable with `track`, and animates moves with a FLIP directive, so rows slide instead of jumping. A new search aborts the previous request, and every event carries a `searchId`, so a late price from an old search is dropped.

Details: [DESIGN.md](docs/DESIGN.md) sections 3, 5.3 and 6.3-6.6.

## Streaming results: what and why

The search endpoint is `POST /api/search`, answered with `text/event-stream` (Server-Sent Events). The client reads it with `fetch` and a stream reader, not `EventSource`. Events: `search-started`, `quote`, `supplier-failed` and `search-ended` (with the final status and counts).

Why SSE over POST:

- The data flows one way, server to client, which is exactly what SSE is for. It is plain HTTP, works through proxies and can be tested with `curl -N`.
- One request per search makes cancellation trivial: aborting the request is the signal, and the server sees it as `RequestAborted`.
- `fetch` instead of `EventSource`, because `EventSource` only sends GET without a body, and its automatic reconnect would silently start a new search.
- Alternatives considered: SignalR and WebSockets (a bidirectional connection and its lifecycle for a one-request problem; cancelling one search on a shared connection needs extra protocol), long polling (extra round trips and server-side buffering), gRPC streaming (needs gRPC-Web and a proxy in the browser).

Details: [DESIGN.md 5.4-5.5](docs/DESIGN.md#54-streaming-protocol-sse).

## Database

EF Core with SQLite. Migrations are applied on startup.

| Table | Columns | Purpose |
| --- | --- | --- |
| `Searches` | `Id` (GUID v7), `FromLocation`, `ToLocation`, `FromDate`, `ToDate`, `CreatedAtUtc`, `CompletedAtUtc`, `Status` (`Running`/`Completed`/`TimedOut`/`Cancelled`), `SupplierCount` | One row per search |
| `SearchSuppliers` | `SearchId`, `SupplierId` | The suppliers selected for a search |
| `SupplierResponses` | `Id`, `SearchId`, `SupplierId`, `SupplierName`, `Status` (`Succeeded`/`Failed`/`NoResponse`), `PriceCents`, `Currency`, `ResponseTimeMs`, `ErrorMessage`, `ReceivedAtUtc` | One row per selected supplier per search, failures and silent suppliers included |

Indexes on `SupplierResponses (ReceivedAtUtc)`, `(SupplierId, ReceivedAtUtc)`, `(SearchId)` and `Searches (FromLocation, ToLocation)` back the history filters. Money is stored as integer cents and time as UTC `DateTime`, because the SQLite provider cannot sort `decimal` or `DateTimeOffset`. Enums are stored as strings, and the supplier name is a snapshot, so history shows what the user saw.

Details: [DESIGN.md 5.6](docs/DESIGN.md#56-persistence).

## Design decisions and trade-offs

- **Vertical slices in one API project** (`Features/Search`, `History`, `Reference`, plus `Suppliers` and `Persistence`) instead of four Clean Architecture projects: the same boundaries with less ceremony at this size. Only `Persistence` knows EF Core.
- **Channel fan-in** instead of a `Task.WhenAny` loop: arrival order for free, one database writer, a clean completion signal.
- **First-wins end reason**: the deadline and the client abort race through one compare-exchange, so the final status is deterministic.
- **Publish, then persist**: streaming latency comes first; a database error is logged and does not break the stream.
- **`TimeProvider` everywhere**: timeouts and delays are tested with a fake clock, with no real waiting.
- **Signal stores, no NgRx**: two screens with local state. RxJS only for HTTP, the stream and `switchMap`.
- **The URL is the history state**: filters, sort and page survive reload and Back, and can be shared.
- **Responsive down to 360px**: cards instead of the table below 960px, and a sticky progress bar on the search page.

Trade-offs accepted: a search lives on one server instance; one row is written per outcome (no batching); client DTOs are written by hand; failed suppliers are not retried; there is no rate limiting. The full decision log is in [DESIGN.md 8-9](docs/DESIGN.md#8-decision-log).

## What I would do differently

- Generate the client DTOs from the OpenAPI document instead of writing them by hand.
- For real suppliers, use a resilience pipeline with a per-attempt timeout, and batch the persistence writes under load.
- Move a search to a worker with a message bus if the API had to scale out beyond one instance.
- Require or cap the date range on the history endpoint, and add rate limiting for a public deployment.

## AI usage

The project was built with **Claude Code** (Anthropic) as a pair programmer, in stages: design review, server features, persistence, history API, client screens, tests, and this quality pass. The rules it worked under are in [`CLAUDE.md`](CLAUDE.md). For every stage, [`docs/AI_USAGE.md`](docs/AI_USAGE.md) records what the AI generated and what I decided, changed or verified myself.

## Documentation

- [Assignment](docs/ASSIGNMENT.md)
- [Design](docs/DESIGN.md)
- [Requirements trace](docs/REQUIREMENTS_TRACE.md)
- [AI usage](docs/AI_USAGE.md)
