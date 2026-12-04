# PriceHunt

## Overview

PriceHunt searches for shipping prices between two ports for a date range. The server asks seven simulated suppliers at once and streams each price to the browser as soon as it arrives, so the list fills up cheapest first while slow suppliers are still answering. Every search and every supplier response is saved, and a history screen lets you filter, sort and page through them. The app follows the system light or dark theme; a toolbar button switches it and remembers the choice.

The repository has two projects: `server/` (ASP.NET Core API, .NET 11, EF Core with SQLite) and `client/` (Angular 22 with Angular Material).

## Prerequisites

- [.NET SDK 11](https://dotnet.microsoft.com/download) (pinned in `global.json`, newer feature bands are accepted)
- [Node.js](https://nodejs.org/) 22.22+, 24.15+ or 26+

Nothing else. The database is a SQLite file the API creates itself, and the client installs its npm packages the first time you run any of the npm commands below.

## How to run

Server, on http://localhost:5080 (API reference at http://localhost:5080/scalar):

```bash
dotnet run --project server/PriceHunt.Api
```

Client, on http://localhost:4200 (proxies `/api` to the server):

```bash
cd client && npm start
```

On first run the API creates `pricehunt.db` next to the API project and applies the migrations.

### Demo data

The history starts empty. To fill it with about 30 past searches from the last 14 days (several routes, every final status, failures and suppliers that never answered), start the API with demo history turned on:

```bash
dotnet run --project server/PriceHunt.Api -- --Seed:DemoHistory=true
```

It is off by default (`Seed:DemoHistory` in `appsettings.json`) and the environment variable `Seed__DemoHistory=true` works too. The demo is only written into an empty database, so to start over, stop the API and delete `server/PriceHunt.Api/pricehunt.db`.

## How to run tests

```bash
dotnet test
```

```bash
cd client && npm test
```

```bash
cd client && npm run lint
```

```bash
cd client && npm run e2e
```

`npm run e2e` runs the Playwright tests against an E2E environment (fixed supplier seed, shorter delays, own database): it starts the API on port 5180 and the client on port 4300 if they are not running yet, so it does not clash with the apps started above. The first time, install the browser with `npx playwright install chromium`. CI runs all of the above on every push.

## Architecture in short

```mermaid
flowchart LR
    subgraph Client[Angular client]
        SP[Search page]
        HP[History page]
    end

    subgraph Server[ASP.NET Core API]
        EP[POST /api/search<br/>SSE endpoint]
        SS[SearchSession]
        SUP[7 suppliers<br/>ISupplier]
        CH[(Channel)]
        HIS[GET /api/history]
    end

    DB[(SQLite)]

    SP -- search request --> EP --> SS
    SS -- one task each --> SUP -- outcome --> CH --> SS
    SS -- events --> EP -- text/event-stream --> SP
    SS -- ISearchRecorder --> DB
    HP -- REST --> HIS --> DB
```

- **Vertical slices.** The API is one project with `Features/Search`, `Features/History`, `Features/Reference`, plus `Suppliers` and `Persistence`. Only `Persistence` knows EF Core.
- **Fan-out, fan-in.** Each selected supplier runs in its own task and writes one outcome into a `Channel`. One reader streams outcomes in arrival order and saves them. A failing supplier only produces a `supplier-failed` event.
- **One cancellation token.** The 6 s deadline and the client's disconnect both cancel the same token that every supplier call receives. Whichever comes first decides the final status: `TimedOut` or `Cancelled`, otherwise `Completed`.
- **Client.** Each price is inserted at its sorted position, rows keep their DOM identity, and a FLIP animation slides them into place, so the list does not jump. Every event carries a `searchId`, and a new search aborts the old request, so a late price from an old search is dropped.

More in [DESIGN.md 3](docs/DESIGN.md#3-architecture-overview), [5.3](docs/DESIGN.md#53-search-session-orchestration-timeout-cancellation), [6.3](docs/DESIGN.md#63-search-stream-and-stale-result-protection) and [6.6](docs/DESIGN.md#66-sorted-list-without-flicker).

## How and why results are streamed

`POST /api/search` answers with `text/event-stream` (Server-Sent Events). The client reads the response with `fetch` and a stream reader. There are four events: `search-started`, `quote`, `supplier-failed` and `search-ended` (final status and counts).

Why SSE:

- Data only flows from server to client, which is exactly what SSE is for. It is plain HTTP and easy to test with `curl -N`.
- One request per search makes cancellation simple: the client aborts the request, the server sees `RequestAborted`, and every supplier call is cancelled.
- `fetch`, not `EventSource`: `EventSource` can only send a GET without a body, and its automatic reconnect would quietly start a new search.

Alternatives I rejected: SignalR and WebSockets (a two-way connection to manage for a one-request problem, and cancelling one search on a shared connection needs its own protocol), long polling (extra round trips and buffering on the server), gRPC streaming (needs gRPC-Web and a proxy in the browser).

More in [DESIGN.md 5.4](docs/DESIGN.md#54-streaming-protocol-sse) and [5.5](docs/DESIGN.md#55-why-sse).

## Database and tables

EF Core with SQLite. Migrations run on startup, so a fresh clone needs no setup.

| Table | One row per | Main columns |
| --- | --- | --- |
| `Searches` | search | route, date range, `CreatedAtUtc`, `CompletedAtUtc`, `Status` (`Running`, `Completed`, `TimedOut`, `Cancelled`), `SupplierCount` |
| `SearchSuppliers` | selected supplier of a search | `SearchId`, `SupplierId` |
| `SupplierResponses` | selected supplier of a search, including failures and silent suppliers | `SupplierId`, `SupplierName`, `Status` (`Succeeded`, `Failed`, `NoResponse`), `PriceCents`, `Currency`, `ResponseTimeMs`, `ErrorMessage`, `ReceivedAtUtc` |

Money is stored as integer cents and time as UTC, because the SQLite provider cannot sort `decimal` or `DateTimeOffset`. Indexes cover the history filters (time, supplier, route).

More in [DESIGN.md 5.6](docs/DESIGN.md#56-persistence).

## Design decisions and trade-offs

- **Vertical slices in one project** instead of four Clean Architecture projects: the same boundaries with less ceremony at this size.
- **Config-driven suppliers.** One `SimulatedSupplier` class with `Normal`, `Flaky` and `Silent` behaviour. Adding a supplier is one entry in `appsettings.json`.
- **Channel fan-in** instead of a `Task.WhenAny` loop: arrival order, one database writer and a clean end signal.
- **First-wins end reason.** The deadline and the client abort race through one compare-exchange, so the final status is always defined.
- **Publish, then persist in a separate saving task.** Streaming speed comes first: a slow database delays neither the next price nor the final status. A database error is logged and does not break the stream.
- **`TimeProvider` everywhere**, so timeouts are tested with a fake clock and no real waiting.
- **Signal stores, no NgRx**, and **the URL as history state**, so filters, sort and page survive reload and can be shared.

Trade-offs I accepted: a search lives on one server instance, each outcome is written as its own row, client DTOs are written by hand, failed suppliers are not retried, and there is no rate limiting.

More in [DESIGN.md 8](docs/DESIGN.md#8-decision-log) and [9](docs/DESIGN.md#9-known-trade-offs-and-future-work).

## What I would do differently

- Generate the client DTOs from the OpenAPI document.
- For real suppliers, use a resilience pipeline with a timeout per attempt.
- Batch the persistence writes under load.
- Run a search in a worker behind a message bus if the API had to scale beyond one instance.
- Require or cap the date range on the history endpoint, and add rate limiting for a public deployment.

## AI usage

**Tool:** Claude Code (Anthropic), the only AI tool used. It worked under the rules in [`CLAUDE.md`](CLAUDE.md) and followed [`docs/DESIGN.md`](docs/DESIGN.md).

**Where:** in every stage, as a pair programmer. It reviewed the design and generated the skeleton, the suppliers, the live search, persistence, the history API, both client screens, the tests (unit, integration, E2E), the quality pass and this README. It planned each stage before writing code and proposed the commits.

**What I did myself:**

- Made the key design decisions (SSE, statuses, history rules, UI library, mobile support, code style) and set the scope and the required tests of every stage.
- Found that a timeout could be lost when the client disconnected at the same moment, and asked for the first-wins end reason.
- Chose against the AI's recommendation where I disagreed, for example one date range field instead of two date pickers.
- Chose UI and API details: Cancel in the progress area, a status chip in the Price column, nulls last for response time as well as price, a history date range that is always set, filters applied immediately, cards below 960px, and E2E tests in CI.
- Approved every plan and commit plan, ran each stage by hand (curl, Scalar, the browser at phone widths) and read the code before it was committed.

The full log of each stage is in [`docs/AI_USAGE.md`](docs/AI_USAGE.md).

## Documentation

- [Assignment](docs/ASSIGNMENT.md)
- [Design](docs/DESIGN.md)
- [Requirements trace](docs/REQUIREMENTS_TRACE.md)
- [AI usage log](docs/AI_USAGE.md)
