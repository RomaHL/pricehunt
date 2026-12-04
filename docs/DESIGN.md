# PriceHunt: Design Document

| | |
| --- | --- |
| Status | Approved for implementation |
| Scope | Home assignment, see `docs/ASSIGNMENT.md` |
| Stack | ASP.NET Core (latest stable .NET, 10+), EF Core + SQLite, Angular (latest stable) + Angular Material |
| Owner | Roman Hlibchuk |

This document is the architectural source of truth. If the implementation has to deviate from it, the document is updated in the same commit.

---

## 1. Goals and non-goals

### Goals

1. A user searches shipping prices between two ports for a date range. Prices from up to seven suppliers appear progressively, always sorted from cheapest to most expensive.
2. The server streams every supplier outcome as soon as it is known and never waits for the slowest supplier.
3. Every search runs for at most 6 seconds, ends gracefully, and tells the client how it ended.
4. Cancellation (client disconnect or a new search) stops all work on the server, down to each supplier call.
5. Every search and every supplier outcome, including failures, is persisted and can be browsed in a filterable, sortable, paged history.
6. The codebase is easy to read, run, test and extend by another engineer on day one.

### Non-goals

- Real supplier integrations, authentication, multi-tenancy, deployment.
- Horizontal scaling of the search endpoint (one search lives on one server instance).
- Currency conversion. All prices are USD.

---

## 2. Requirements summary

| Area | Requirement | Where it is addressed |
| --- | --- | --- |
| Suppliers | 7 simulated suppliers behind one interface, 0.5-5 s delay, random price | 5.2 |
| Suppliers | One fails ~30% of the time, one never responds | 5.2 |
| Search API | Accepts locations, dates, supplier list; streams each response immediately | 5.3, 5.4 |
| Search API | 6 s hard limit, graceful end, client is told the search ended | 5.3 |
| Search API | Supplier failure is isolated | 5.3 |
| Search API | Client cancel stops work and propagates to supplier calls | 5.3 |
| Persistence | Search with parameters, selected suppliers, timestamp, final status | 5.6 |
| Persistence | Every supplier outcome with price, response time, timestamp, failures included | 5.6 |
| Persistence | EF Core, zero-install database, schema created on first run | 5.6 |
| History API | Filter by start/end date, one/many/all suppliers, from/to location | 5.7 |
| Client | Search form with all suppliers selected by default | 6.4 |
| Client | Progressive, always sorted list without flicker or jumps | 6.5, 6.6 |
| Client | Progress ("5 of 7 suppliers responded") and clear final state | 6.5 |
| Client | New search cancels the previous one; stale results never leak | 6.3 |
| Client | History screen: date range, supplier multi-select, sortable paged table | 6.7 |
| Extra | Responsive layout down to 360 px | 6.8 |

---

## 3. Architecture overview

```mermaid
flowchart LR
    subgraph Browser
        UI[Angular app<br/>Search page / History page]
        SSE[SseClient<br/>fetch + ReadableStream]
        UI --> SSE
    end

    subgraph Server[ASP.NET Core API]
        EP[POST /api/search<br/>SSE endpoint]
        SS[SearchSession]
        CH[(Channel of<br/>supplier outcomes)]
        SUP[Suppliers 1..7<br/>ISupplier]
        REC[ISearchRecorder]
        HIS[GET /api/history]
        REF[GET /api/suppliers<br/>GET /api/locations]
    end

    DB[(SQLite<br/>pricehunt.db)]

    SSE -- POST, text/event-stream --> EP
    EP --> SS
    SS -- fan out, linked CancellationToken --> SUP
    SUP -- outcome --> CH
    CH --> SS
    SS -- events --> EP
    SS --> REC --> DB
    UI -- REST --> HIS --> DB
    UI -- REST --> REF
```

Key ideas:

- **Fan-out / fan-in through a channel.** Every supplier call runs in its own task and writes exactly one outcome into a `Channel`. A single reader turns outcomes into events. This gives arrival-order streaming, natural isolation and a single place that touches the database.
- **One cancellation token tree.** `RequestAborted` and a 6 s deadline both feed one session token that is passed to every supplier. Whichever fires first is recorded as the end reason before the session token is cancelled.
- **SSE over POST.** The client opens one HTTP request per search and reads `text/event-stream` with `fetch`. Aborting the request is the cancellation signal.

---

## 4. Repository layout

```
pricehunt/
├── README.md
├── CLAUDE.md                     # rules for AI-assisted development
├── PriceHunt.slnx                # or .sln, whichever the SDK creates by default
├── global.json                   # pins the SDK major version
├── Directory.Build.props         # nullable, warnings as errors, analyzers
├── Directory.Packages.props      # central NuGet versions
├── .editorconfig
├── .github/workflows/ci.yml
├── docs/
│   ├── ASSIGNMENT.md
│   ├── DESIGN.md                 # this file
│   ├── AI_USAGE.md
│   └── REQUIREMENTS_TRACE.md
├── server/
│   ├── PriceHunt.Api/
│   └── PriceHunt.Api.Tests/
└── client/                       # Angular workspace; e2e/ holds the Playwright tests,
                                  # scripts/ the dependency check run before npm scripts
```

Two runnable projects, one command each:

- `dotnet run --project server/PriceHunt.Api` (http://localhost:5080)
- `cd client && npm start` (http://localhost:4200, proxies `/api` to the server)

---

## 5. Server design

### 5.1 Project structure: vertical slices

```
server/PriceHunt.Api/
├── Program.cs                    # composition root only: AddXxx() / MapXxx() calls
├── Common/
│   ├── Errors/                   # global exception handler, ProblemDetails
│   ├── Health/                   # GET /api/health (built-in health checks)
│   ├── OpenApi/                  # OpenAPI document, Scalar UI in Development
│   └── Time/                     # TimeProvider registration
├── Features/
│   ├── Reference/                # GET /api/suppliers, GET /api/locations, port catalog
│   ├── Search/                   # endpoint, request, validator, SearchSession, events, status
│   └── History/                  # endpoint, query, handler, sorting, DTOs, search details
├── Suppliers/                    # ISupplier, SimulatedSupplier, options, registry, DI extension
└── Persistence/                  # DbContext, entities, configurations, migrations, EfSearchRecorder,
                                  # opt-in demo history seeder (Seeding/)
```

Rules:

- Each feature owns its endpoint, contracts, validation and logic. A feature exposes two extension methods: `services.AddSearchFeature()` and `app.MapSearchEndpoints()`. `Program.cs` stays a list of these calls.
- Dependencies point inward: features depend on `Suppliers` and on interfaces such as `ISearchRecorder`. Only `Persistence` knows EF Core.
- Classes are `sealed` and `internal` unless there is a reason otherwise. DTOs are `record`s. File-scoped namespaces, nullable enabled, warnings as errors.

**Why a single API project instead of Domain/Application/Infrastructure projects.** The domain is small and the assignment asks for two runnable projects. Slices with strict folder boundaries give the same separation with less ceremony. If the service grew, `Suppliers` and `Persistence` are the natural first candidates to move into their own projects; nothing in their API would need to change.

### 5.2 Suppliers

```csharp
internal interface ISupplier
{
    string Id { get; }
    string Name { get; }
    Task<SupplierQuote> GetQuoteAsync(SupplierQuoteRequest request, CancellationToken cancellationToken);
}

internal sealed record SupplierQuote(decimal Price, string Currency);

internal sealed record SupplierQuoteRequest(string FromLocation, string ToLocation, DateOnly FromDate, DateOnly ToDate);
```

The simulation is configuration driven. One `SimulatedSupplier` class implements all behaviours:

| Behaviour | What it does |
| --- | --- |
| `Normal` | `Task.Delay(random 500-5000 ms, timeProvider, ct)`, then a random price |
| `Flaky` | Same delay, then throws `SupplierUnavailableException` with probability `FailureRate` (0.3) |
| `Silent` | `Task.Delay(Timeout.InfiniteTimeSpan, timeProvider, ct)`. Never completes, always honours cancellation |

```jsonc
// appsettings.json
"Suppliers": {
  "MinDelayMs": 500,
  "MaxDelayMs": 5000,
  "MinPrice": 200.00,
  "MaxPrice": 5000.00,
  "Currency": "USD",
  "Seed": null,                         // set a number for reproducible demos
  "Items": [
    { "Id": "bluewake",   "Name": "Bluewake Freight",    "Behavior": "Normal" },
    { "Id": "coralbay",   "Name": "Coralbay Lines",      "Behavior": "Normal" },
    { "Id": "driftwood",  "Name": "Driftwood Cargo",     "Behavior": "Normal" },
    { "Id": "ironkeel",   "Name": "Ironkeel Logistics",  "Behavior": "Normal" },
    { "Id": "saltmarsh",  "Name": "Saltmarsh Shipping",  "Behavior": "Normal" },
    { "Id": "stormpetrel","Name": "Stormpetrel Freight", "Behavior": "Flaky", "FailureRate": 0.3 },
    { "Id": "quietharbor","Name": "Quiet Harbor Lines",  "Behavior": "Silent" }
  ]
}
```

- `SuppliersOptions` is validated on start (`ValidateOnStart()`) in two layers. DataAnnotations (`ValidateDataAnnotations()`) cover single fields: positive delays, price range, a 3-letter currency. `SuppliersOptionsValidator : IValidateOptions<SuppliersOptions>` covers what annotations cannot: unique ids (case-insensitive), min < max for delay and price, a non-empty item list, every `Flaky` item has a `FailureRate`, rates in [0, 1]. Decimal range limits are parsed in the invariant culture so startup does not depend on the machine's locale.
- Delays are drawn in whole milliseconds, inclusive of both bounds. Prices are drawn in whole cents, so they always have two decimals and map exactly to `PriceCents`.
- Randomness comes from an injectable `IRandomSource` so tests are deterministic. `SystemRandomSource` uses `Seed` when set and locks around each draw, because a seeded `Random` is not thread-safe.
- `ISupplierRegistry` exposes all suppliers by id (case-insensitive) in a stable order. It combines two sources: the simulated suppliers that `SimulatedSupplierFactory` builds from the validated options (in configuration order), followed by every `ISupplier` registered in DI with `services.AddSupplier<AcmeSupplier>()`. A real supplier therefore appears next to the simulated ones with no other change. A duplicate id across both sources throws when the registry is built.
- Lifetimes: suppliers, the factory, the random source and the registry are singletons (no per-call state, thread safe). Options are read through `IOptions<T>` because configuration does not change at runtime. `TimeProvider.System` is a singleton and is replaced by `FakeTimeProvider` in tests. A real HTTP supplier is a singleton too, so it takes `IHttpClientFactory` rather than a typed `HttpClient`.

### 5.3 Search session: orchestration, timeout, cancellation

`SearchSession` owns one search from start to end. It is created per request by `ISearchSessionFactory`.

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant E as Search endpoint
    participant S as SearchSession
    participant P as Suppliers (parallel)
    participant R as ISearchRecorder

    C->>E: POST /api/search (Accept: text/event-stream)
    E->>E: validate request (400 before streaming starts)
    E->>S: start(request, RequestAborted)
    S->>R: StartAsync (status Running)
    S-->>C: search-started
    par each selected supplier
        S->>P: GetQuoteAsync(linkedToken)
        P-->>S: outcome via Channel
        S-->>C: quote / supplier-failed
        S->>R: RecordOutcomeAsync
    end
    alt all suppliers answered
        S-->>C: search-ended (Completed)
    else 6 s deadline
        S->>P: cancel
        S-->>C: search-ended (TimedOut)
    else client aborted
        S->>P: cancel
        S-->>C: search-ended (Cancelled, usually nobody reads it)
    end
    S->>R: RecordNoResponses + CompleteAsync(status)
```

**Mechanics**

1. `SearchEndReason` owns the token tree. It creates `deadlineCts = new CancellationTokenSource(options.Timeout, timeProvider)` and a session token source, and registers a callback on `requestAborted` (Cancelled) and on the deadline (TimedOut).
2. Each callback first tries to store its status with `Interlocked.CompareExchange` and, only if it wins, cancels the session token. The first one to fire wins, so the status is deterministic even when both fire at almost the same moment, and any code woken by the session token always sees a decided status. A plain `CreateLinkedTokenSource` plus separate callbacks would not guarantee this, because the order in which callbacks on the same token run is not documented. `Completed` goes through the same compare-exchange but does not cancel anything.
3. For every selected supplier a task runs `GetQuoteAsync(sessionToken)` inside its own `try/catch` and writes exactly one `SupplierOutcome` (`Succeeded` or `Failed`) to an unbounded channel (`SingleReader = true`). Cancellation of the supplier is not an outcome; it simply ends the task. An `OperationCanceledException` that the supplier throws on its own while the session token is not cancelled counts as `Failed`, and so does a supplier that returns no quote. A failure never escapes the task, which is what isolates suppliers from each other.
4. When all supplier tasks finish, the writer is completed. The session loop reads outcomes until the channel completes or the session token fires (TimedOut or Cancelled). The outcome that makes every selected supplier answered decides `Completed` right away, before it is published. An outcome read after the status is decided is dropped.
5. For each outcome the session publishes the event and hands the outcome to a second unbounded channel. One saving task, started after `StartAsync` because outcome rows reference the search row, writes them in order. The read loop never awaits the database, so a slow write delays neither the next event nor the `Completed` decision. A persistence error is logged and does not break the stream.
6. In `finally` the session cancels the session token, publishes `search-ended` (always, even when the client is gone; nobody reads it then) and completes the output channel, waits for the supplier tasks and completes the search with the final status and the list of suppliers without an outcome (`NoResponse`). The wait for the supplier tasks is bounded by `Search:CancellationGracePeriod` (default 1 s), started before `search-ended` is published: a supplier that ignores its token (a real integration might) is logged as a warning and recorded as `NoResponse`, and it can no longer keep the response open or the search `Running`. The saving task is then drained, so `CompleteAsync` runs after every outcome row is written. Every recorder call uses its own token with `Search:PersistenceTimeout`, never `RequestAborted`, otherwise a cancelled search could not be saved as `Cancelled`.

**Why the session produces into an output channel instead of being an `async` iterator itself.** C# does not allow `yield return` inside a `try` block that has a `catch`, and the session needs `catch (OperationCanceledException)` around its read loop. The session therefore runs as a task that writes `SearchEvent`s into an output channel; the endpoint returns `outputChannel.Reader.ReadAllAsync()` wrapped in an iterator whose `finally` awaits the session task. This also means the session finishes its bookkeeping even when nobody reads anymore.

**Why `Channel` instead of a `Task.WhenAny` loop.** `WhenAny` in a loop is O(n²) and mixes ordering with cancellation handling. A channel gives arrival order for free, a single consumer (one writer to the database) and a clean completion signal.

**Status rules**

| Final status | Condition |
| --- | --- |
| `Completed` | Every selected supplier produced an outcome (success or failure) before the deadline, however long saving those outcomes takes |
| `TimedOut` | The 6 s deadline fired first. Results collected so far stay valid |
| `Cancelled` | The client disconnected first (abort, new search, closed tab) |

A search that includes the `Silent` supplier can never be `Completed`. This is expected and visible in the UI.

**Response time** is measured with `timeProvider.GetTimestamp()` from the moment the supplier call starts to the moment its outcome is produced.

**An outcome that arrives exactly at the deadline** may lose the race. The deadline is authoritative: such a supplier is recorded as `NoResponse`.

### 5.4 Streaming protocol (SSE)

Endpoint: `POST /api/search`, request `Content-Type: application/json`, response `Content-Type: text/event-stream`. Implemented with `TypedResults.ServerSentEvents`, which flushes each event immediately. The app adds no response compression middleware, so nothing buffers the stream.

Request:

```json
{
  "fromLocation": "NLRTM",
  "toLocation": "CNSHA",
  "fromDate": "2026-12-10",
  "toDate": "2026-12-20",
  "supplierIds": ["bluewake", "coralbay", "stormpetrel"]
}
```

`supplierIds` omitted means all suppliers. An explicitly empty array is a validation error.

Validation (returns `400 application/problem+json` before the stream starts): both locations exist in the catalog and differ, `fromDate <= toDate`, every supplier id is non-empty and known, no duplicates. A body that is not valid JSON, or a value of the wrong type, is also a `400` (see 5.9).

Events. Every payload carries `searchId`, so the client can drop anything that does not belong to the current search.

```text
event: search-started
data: {"searchId":"6f1c...","startedAt":"2026-12-02T10:00:00+00:00","timeoutMs":6000,
       "suppliers":[{"id":"bluewake","name":"Bluewake Freight"}, ...]}

event: quote
data: {"searchId":"6f1c...","supplierId":"bluewake","supplierName":"Bluewake Freight",
       "price":1835.40,"currency":"USD","responseTimeMs":1820,"receivedAt":"2026-12-02T10:00:01.82+00:00"}

event: supplier-failed
data: {"searchId":"6f1c...","supplierId":"stormpetrel","supplierName":"Stormpetrel Freight",
       "reason":"Supplier unavailable","responseTimeMs":2410,"receivedAt":"..."}

event: search-ended
data: {"searchId":"6f1c...","status":"TimedOut","totalCount":7,"respondedCount":6,
       "succeededCount":5,"failedCount":1,"noResponseCount":1,"durationMs":6001}
```

`reason` is a safe, user-facing message. Exception details stay in the server log.

### 5.5 Why SSE

| Option | Verdict |
| --- | --- |
| **SSE over POST with fetch** | Chosen. One-way server to client is exactly the shape of the problem. Plain HTTP, works through proxies, trivial to test with `curl -N`. One request per search makes cancellation obvious: abort the request. |
| SignalR | Bidirectional hub, connection management, groups and a client library for a problem that is one request with a streamed response. Cancellation of one search on a shared connection needs extra protocol. |
| WebSockets | Same as SignalR without the conveniences. Custom framing and lifecycle. |
| Long polling | Extra round trips, server-side buffering of results, more state. |
| `EventSource` (browser SSE API) | GET only, no request body, auto-reconnect would silently start a new search. That is why the client uses `fetch` with a stream reader instead. |
| gRPC server streaming | Needs gRPC-Web and a proxy in the browser. Too much setup for the "one command to run" requirement. |

### 5.6 Persistence

EF Core with SQLite, file `pricehunt.db` next to the application: the connection string `ConnectionStrings:PriceHunt` in `appsettings.json` is validated on start (`PersistenceOptions`), and a relative file path is resolved against the content root, so the file lands in the API project folder whatever directory the app is started from. Migrations live in `Persistence/Migrations` and are applied by `app.MigrateDatabaseAsync()` (`Database.MigrateAsync()`) before the app starts listening, so a fresh clone creates the schema on first run. Migrations are generated code, so analyzers do not run on them: every migration file starts with `// <auto-generated />` (checked by `MigrationSourceTests`), because `.editorconfig` sections are ignored when the repository path goes through a symlink. The `generated_code = true` section in `.editorconfig` stays so that a newly scaffolded migration builds before the header is added.

```mermaid
erDiagram
    Searches ||--o{ SearchSuppliers : selects
    Searches ||--o{ SupplierResponses : produces

    Searches {
        guid Id PK
        string FromLocation "port code, 5"
        string ToLocation "port code, 5"
        date FromDate
        date ToDate
        datetime CreatedAtUtc
        datetime CompletedAtUtc "nullable"
        string Status "Running|Completed|TimedOut|Cancelled"
        int SupplierCount
    }
    SearchSuppliers {
        guid SearchId PK, FK
        string SupplierId PK
    }
    SupplierResponses {
        long Id PK
        guid SearchId FK
        string SupplierId
        string SupplierName "snapshot"
        string Status "Succeeded|Failed|NoResponse"
        long PriceCents "nullable"
        string Currency "nullable, 3"
        int ResponseTimeMs "nullable"
        string ErrorMessage "nullable, 256"
        datetime ReceivedAtUtc
    }
```

Indexes:

- `SupplierResponses (ReceivedAtUtc)`: the default history query.
- `SupplierResponses (SupplierId, ReceivedAtUtc)`: supplier filter with date range.
- `SupplierResponses (SearchId)`: search details.
- `Searches (FromLocation, ToLocation)`: route filter.

Type decisions:

- **Money as `PriceCents` (long).** The EF Core SQLite provider cannot translate `ORDER BY` or comparisons on `decimal`. Integer cents are exact, sortable and portable to any database. The API exposes `decimal`; `Persistence/Money` converts both ways (rounding away from zero).
- **Time as UTC `DateTime`.** The provider cannot order `DateTimeOffset`. All timestamps are written in UTC and a value converter marks them `DateTimeKind.Utc` on read.
- **Enums as strings.** The database stays readable with `sqlite3` and survives enum reordering. `Searches.Status` uses the search feature's `SearchStatus`; `SupplierResponses.Status` uses the history feature's `SupplierResponseStatus` (`Succeeded`, `Failed`, `NoResponse`), because the session's `SupplierOutcomeStatus` has no `NoResponse` and the history API filters on these values. Both are configured once in `ConfigureConventions`, as is the UTC converter.
- **`SupplierName` is a snapshot.** Suppliers come from configuration and may be renamed; history must show what the user saw.
- **`NoResponse` rows** use the search end time as `ReceivedAtUtc` and have no price or response time. History stays complete: every selected supplier has exactly one row per search.

Concurrency: `ISearchRecorder` is implemented by `EfSearchRecorder`, which uses `IDbContextFactory<PriceHuntDbContext>` and creates one short-lived context per operation. A session calls the recorder one call at a time (`StartAsync`, then the saving task's `RecordOutcomeAsync` calls, then `CompleteAsync`), and every call has its own context, so a `DbContext` is never shared between threads.

Lifetimes: `SearchSessionFactory`, and therefore the recorder, is a singleton, and a session finishes its bookkeeping after the request may already be gone (Cancelled). A scoped `DbContext` would be a captive dependency shared by every running search, or already disposed by the time `CompleteAsync` runs. The factory (singleton) hands out a fresh context per call instead; the context is created, used for one `SaveChangesAsync` and disposed within that call.

Recorder operations:

| Call | Writes |
| --- | --- |
| `StartAsync` | `Searches` row with status `Running` and one `SearchSuppliers` row per selected supplier |
| `RecordOutcomeAsync` | One `SupplierResponses` row: `Succeeded` with price and currency, or `Failed` with the safe reason in `ErrorMessage` |
| `CompleteAsync` | Final status and `CompletedAtUtc` on the search plus one `NoResponse` row per missing supplier, in one `SaveChangesAsync` (one transaction). A missing search row throws, which the session logs |

#### Demo history (opt-in)

`Seed:DemoHistory` (`SeedOptions`, default `false`) turns on `DemoHistorySeeder`. `Program.cs` calls `app.SeedDemoHistoryAsync()` right after the migrations. When the flag is on and `Searches` has no rows, the seeder writes 30 past searches in one `SaveChangesAsync`, so the write is one transaction and a failed start never leaves a partial demo that would block the next attempt. When the database already has searches, it logs that it skipped and writes nothing. Only an empty database is seeded, so starting over means deleting the database file.

`DemoHistoryGenerator` builds the entities without touching the database. It simulates searches from the real configuration, so the demo looks like what the app would have recorded:

- `CreatedAtUtc` falls in the 14 days before `TimeProvider.GetUtcNow()`. Searches are generated oldest first, with UUIDv7 ids, so ids grow with time.
- The route is one of six fixed routes between catalog ports, so routes repeat and the route filter has something to find. Travel dates start 3-30 days after the search and last 3-14 days.
- About half the searches select every supplier (the UI default); the rest select a random 2-6 of them, in configuration order.
- Each supplier gets a delay from `Suppliers:MinDelayMs`-`MaxDelayMs`. A `Silent` supplier never answers, a `Flaky` one fails at its `FailureRate` with the session's `Supplier unavailable` reason, and the others return a price in the configured range and currency.
- About 15% of searches are `Cancelled` at a random moment before the timeout. Otherwise a search is `Completed` at its slowest answer when every supplier answered within `Search:Timeout`, else `TimedOut` at the timeout.
- Suppliers that had not answered when the search ended get a `NoResponse` row stamped with `CompletedAtUtc`, exactly as `CompleteAsync` writes them.

The random sequence uses a fixed seed (`DemoHistorySeeder.DemoRandomSeed`), so every run produces the same demo relative to "now". It uses its own `Random`, not the suppliers' `IRandomSource`, because it runs once on one thread.

### 5.7 History API

`GET /api/history`

| Parameter | Type | Notes |
| --- | --- | --- |
| `startDate` | ISO 8601 date-time with offset | Inclusive. Optional |
| `endDate` | ISO 8601 date-time with offset | Exclusive. Optional |
| `supplierIds` | repeated string | Empty means all |
| `fromLocation`, `toLocation` | port code | Optional |
| `statuses` | repeated `Succeeded/Failed/NoResponse` | Optional, empty means all |
| `sortBy` | `date`, `route`, `supplier`, `price`, `responseTime` | Default `date` |
| `sortDirection` | `asc`, `desc` | Default `desc` |
| `page`, `pageSize` | int | Defaults 1 and 20, `pageSize` max 100 |

The client turns the selected calendar days into instants in the user's time zone (start of first day, start of the day after the last day). That way "1 December" means 1 December for the user, not in UTC.

Response:

```json
{
  "items": [
    {
      "id": 1042,
      "searchId": "6f1c...",
      "receivedAt": "2026-12-02T10:00:01.82+00:00",
      "from": { "code": "NLRTM", "name": "Rotterdam" },
      "to":   { "code": "CNSHA", "name": "Shanghai" },
      "supplierId": "bluewake",
      "supplierName": "Bluewake Freight",
      "status": "Succeeded",
      "price": 1835.40,
      "currency": "USD",
      "responseTimeMs": 1820
    }
  ],
  "page": 1,
  "pageSize": 20,
  "totalCount": 318
}
```

Rules:

- The date range applies to `receivedAt` (`SupplierResponses.ReceivedAtUtc`), the table's Date column.
- Sorting is whitelisted and always has `Id` as a stable secondary key in the same direction as the primary key, so paging never repeats or skips rows.
- `route` sorts by from code, then to code. `supplier` sorts by the supplier name snapshot. `price` and `responseTime` put rows without a value (`Failed`, `NoResponse`) last in both directions.
- Validation returns `400 application/problem+json` (`ValidationProblem`) keyed by parameter: a date without an offset (the server never guesses a time zone), `startDate >= endDate`, an unknown `sortBy`, `sortDirection` or status, `page < 1`, `pageSize` outside 1-100. Names are matched case-insensitively; location codes are upper-cased.
- `supplierIds` and locations are not checked against the configuration: history may contain suppliers that were removed since. An unknown value simply matches nothing. Supplier ids are matched case-insensitively (`COLLATE NOCASE`), like everywhere else in the API.
- Only `Persistence` knows EF Core: the feature defines `IHistoryReader`, `Persistence/EfHistoryReader` implements it. A page is two SQL statements, `COUNT(*)` and the page with `ORDER BY ... LIMIT ... OFFSET`; the final projection selects plain columns, and cents and UTC conversion happen on the materialized rows. A test captures the SQL with a command interceptor to make sure no client-side evaluation happens.

`GET /api/searches/{id}` returns one search with all its supplier rows in arrival order (`receivedAt`, then `id`), or `404 application/problem+json`. It backs the "search details" view in the history screen.

```json
{
  "id": "6f1c...",
  "from": { "code": "NLRTM", "name": "Rotterdam" },
  "to":   { "code": "CNSHA", "name": "Shanghai" },
  "fromDate": "2026-12-10",
  "toDate": "2026-12-20",
  "createdAt": "2026-12-02T10:00:00+00:00",
  "completedAt": "2026-12-02T10:00:06+00:00",
  "status": "TimedOut",
  "supplierIds": ["bluewake", "stormpetrel", "quietharbor"],
  "responses": [
    {
      "id": 1042, "supplierId": "bluewake", "supplierName": "Bluewake Freight",
      "status": "Succeeded", "price": 1835.40, "currency": "USD", "responseTimeMs": 1820,
      "errorMessage": null, "receivedAt": "2026-12-02T10:00:01.82+00:00"
    }
  ]
}
```

### 5.8 Reference data

- `GET /api/suppliers` returns `[{ "id", "name" }]` from the registry.
- `GET /api/locations` returns `[{ "code", "name", "country" }]`: a static catalog of 15 major ports with UN/LOCODE codes (Rotterdam NLRTM, Shanghai CNSHA, Singapore SGSIN, Los Angeles USLAX, Hamburg DEHAM, Constanta ROCND, Odesa UAODS, ...). The catalog is `IPortCatalog` (singleton) in `Features/Reference`; the search validator uses it to check location codes.

### 5.9 Cross-cutting concerns

- **Configuration:** `SearchOptions` (`Timeout`, default 6 s; `PersistenceTimeout`, default 5 s; `CancellationGracePeriod`, default 1 s), `SuppliersOptions` and `SeedOptions` (`DemoHistory`, default `false`, see 5.6), all validated on start.
- **Errors:** global exception handler returning `ProblemDetails`; validation errors as `ValidationProblem`. A `BadHttpRequestException` (malformed JSON, a query value of the wrong type) becomes its own status code (`400`) with a generic title and is logged at Information; anything else is a `500` without internals, logged at Error.
- **Timestamps:** every API timestamp is a UTC `DateTimeOffset`, serialized by System.Text.Json as ISO 8601 with an explicit `+00:00` offset (for example `2026-12-02T10:00:01.82+00:00`), not `Z`. Both are valid ISO 8601; the default is kept so no custom converter is needed.
- **Logging:** structured logs with a `searchId` scope: search started, every outcome with duration, final status.
- **API docs:** built-in OpenAPI document plus Scalar UI at `/scalar` in Development. The SSE contract is documented in this file because OpenAPI does not describe event streams well.
- **CORS:** not needed in development (Angular dev proxy). In production the client would be served by the API or a CORS policy would be added.
- **Analyzers:** `TreatWarningsAsErrors`, nullable, .NET analyzers at recommended level.

### 5.10 Server testing

| Level | Tool | What it covers |
| --- | --- | --- |
| Unit | xUnit + `FakeTimeProvider` + fake suppliers | Session: arrival order, isolation of failures (including a supplier that returns no quote), deadline gives `TimedOut`, client cancel gives `Cancelled` and cancels supplier tokens, all answered gives `Completed` even while saving is slow, a slow write does not delay the next event, `NoResponse` rows |
| Unit | xUnit | `SimulatedSupplier` behaviours with a seeded random source, request validator, a supplier that ignores cancellation |
| Contract | xUnit + `WebApplicationFactory` | The shipped `appsettings.json`: 7 suppliers, one `Flaky` at 0.3, one `Silent`, 500-5000 ms delays, 6 s timeout |
| E2E contract | xUnit + `WebApplicationFactory` with `UseEnvironment("E2E")` | `appsettings.E2E.json`: fixed seed, slowest answer shorter than the timeout, timeout shorter than the shipped one, the shipped suppliers |
| Integration | `WebApplicationFactory` + in-memory SQLite (shared open connection) | SSE endpoint end to end, persistence of every status, fresh database migrated on startup, history filters, each sort column, paging |
| Unit | xUnit | `DemoHistoryGenerator` over several seeds: count, 14-day window, one response per selected supplier, behaviour per supplier, status matches how the search ended, known routes; the demo seed shows every search and response status |
| Integration | `WebApplicationFactory` + in-memory SQLite + `FakeTimeProvider` | `Seed:DemoHistory` fills an empty database on startup and leaves a database with searches alone; the shipped default is off |

Time is never real in unit tests: `FakeTimeProvider.Advance` drives delays and the deadline, so the suite is fast and stable.

Every integration test uses `PriceHuntApiFactory`, which points `ConnectionStrings:PriceHunt` at a uniquely named shared-cache in-memory database (`Mode=Memory;Cache=Shared`) and keeps one connection open for the factory's lifetime, because such a database disappears when its last connection closes. Each `DbContext` still opens its own connection, as in production, and no test touches `pricehunt.db`. Persistence tests drive the search through `POST /api/search` with controllable suppliers and `FakeTimeProvider`, so Completed, TimedOut and Cancelled are reached without real delays; a recorder decorator signals when `CompleteAsync` has finished, because after a client abort the stream cannot tell the test when saving is done.

---

## 6. Client design

### 6.1 Principles

- Standalone components, zoneless change detection, `OnPush` everywhere, signals for state.
- RxJS only at the edges: HTTP, the SSE stream and `switchMap` orchestration. Values are exposed to templates as signals.
- Smart pages and presentational components. Presentational components use `input()` / `output()` and know nothing about services.
- Strict TypeScript, typed reactive forms, no `any`.
- `angular-eslint` + Prettier.

### 6.2 Structure

```
client/src/
├── app/
│   ├── app.config.ts
│   ├── app.routes.ts                    # lazy routes: /search (default), /history
│   ├── core/
│   │   ├── api/                         # typed API clients and DTOs, one file per resource;
│   │   │                                # reference-data.ts (injectReferenceData)
│   │   ├── sse/                         # sse-parser.ts (pure), sse-client.ts (fetch + abort)
│   │   ├── motion/                      # motion constants, PREFERS_REDUCED_MOTION token
│   │   ├── time/                        # local-date.ts (calendar days), CLOCK token
│   │   ├── theme/                       # theme.ts (pure), ThemeStore, THEME_STORAGE and
│   │   │                                # SYSTEM_PREFERS_DARK tokens
│   │   ├── forms/                       # provideFormFieldDefaults() (outline appearance)
│   │   └── layout/                      # shell with toolbar and navigation, breakpoints.ts
│   │                                    # (PHONE_MEDIA_QUERY, COMPACT_MEDIA_QUERY)
│   ├── features/
│   │   ├── search/
│   │   │   ├── search.routes.ts         # lazy child route that provides SearchStore and
│   │   │   │                            # SearchDraftStore
│   │   │   ├── search.page.ts           # container
│   │   │   ├── search.store.ts          # signal store, provided at route level
│   │   │   ├── search-draft.store.ts    # last form value, kept while visiting History
│   │   │   ├── components/              # search-form, search-progress, supplier-status-strip,
│   │   │   │                            # results-list, result-card
│   │   │   └── lib/                     # sorted-insert.ts, search-result.ts, search-status.ts,
│   │   │                                # flip-list.directive.ts
│   │   └── history/
│   │       ├── history.routes.ts        # lazy child route that provides HistoryStore
│   │       ├── history.page.ts          # container
│   │       ├── history.store.ts
│   │       ├── history-query-params.ts  # URL <-> query state mapping (pure, tested)
│   │       ├── components/              # history-filters, active-filter-chips, history-table,
│   │       │                            # history-card-list, history-price, search-details-dialog
│   │       └── lib/                     # history-status.ts, history-view.ts, filter-chips.ts
│   └── shared/                          # status-chip, seconds pipe (milliseconds to seconds)
└── styles/
    ├── _tokens.scss                     # spacing, radii, z-index, motion durations
    ├── _breakpoints.scss                # 600px, 960px + from/below mixins
    ├── _mixins.scss
    ├── _theme.scss                      # Angular Material theme, color-scheme switch
    └── styles.scss
```

### 6.3 Search stream and stale-result protection

`SseClient.stream(url, body)` returns a cold `Observable<SseMessage>`:

- `fetch` with `Accept: text/event-stream` and an `AbortController`.
- `response.body` is piped through `TextDecoderStream` into the incremental `SseParser`, which handles frames split across chunks and several frames in one chunk.
- Teardown calls `abort()` when the subscriber leaves before the stream has ended (unsubscribe, `switchMap`); the server sees `RequestAborted`. A stream that already completed or failed is not aborted.
- HTTP 400 becomes an `ApiValidationError` carrying the problem details `errors`; any other failed status becomes an `HttpStatusError`; network failures become a stream error. A rejection caused by the abort itself is not reported.

Three independent guards keep old results out of a new search:

1. **Abort.** `switchMap` unsubscribes the previous stream, which aborts its request.
2. **Search id.** Starting a search sets `currentSearchId` to `null`. Only a `search-started` that arrives while it is `null` is accepted, and it sets the id. Every other event is accepted only if `event.searchId === currentSearchId()`. Bytes that were already read before the abort are dropped here.
3. **Reset.** Starting a search clears results and counters before the first event of the new search arrives.

### 6.4 Search form

`SearchForm` is presentational: `locations`, `suppliers` and `draft` in, `searchRequested` and `draftChange` out. The page loads the reference data; the stream is owned by `SearchStore` (6.5).

- **Reference data.** Both pages call `injectReferenceData()` (`core/api`), which loads ports and suppliers once per page and exposes `ports`, `suppliers` and `failed` signals. A failed list is logged and stays empty; while `failed` is true the page shows "Ports or suppliers could not be loaded. Reload the page to try again." (`role="alert"`) under its title, so an empty port list or supplier select is never left unexplained.

- **The form survives a visit to History.** The form is rebuilt each time the page opens, but `SearchDraftStore` (route level, like `SearchStore`) keeps its last value: `draftChange` emits `getRawValue()` on every change (`outputFromObservable` over `valueChanges`) and the page saves it; on init the form patches itself from `draft`. A restored supplier selection counts as the user's choice and is not replaced by "all"; an empty one (saved before the supplier list arrived) is left to that default. Form and results therefore share one lifetime: both survive navigation, a reload clears both.

- Fields: from port, to port (autocomplete over `/api/locations`; a port must be picked from the list, free text is invalid), one date range field (`mat-date-range-input` with a range picker) for from date and to date, suppliers (`mat-select multiple`, all selected by default; the trigger reads "All suppliers" or the chosen names in catalog order). Ports and dates start empty.
- The supplier select starts with a "Select all" option that is ticked only when every supplier is selected; ticking it selects all, unticking it clears the selection. The select is bound to its own `supplierSelect` control, which holds what the select shows (the selected ids plus the `ALL_SUPPLIERS_OPTION` value when all are selected), so Material shows its error state as for any field; the form's `supplierIds` keeps only real ids. `(selectionChange)` runs after the select has written its value but before `supplierIds` changes, so `fromSupplierSelectValue` compares with the previous selection to tell a "Select all" click from a single supplier toggle.
- Validators: required, port picked from the list, different ports (group validator, shown on the To field through an `ErrorStateMatcher`), at least one supplier. `fromDate <= toDate` is enforced by Material's own range validators (`matStartDateInvalid` / `matEndDateInvalid`), so there is no duplicate custom rule.
- The request carries the dates as local calendar days (`yyyy-MM-dd`, never via `toISOString`) and the selected supplier ids in catalog order.
- A new search can be started at any time. Cancel lives in the progress area (6.5), not in the form, so on phones it stays reachable in the sticky progress bar while the user scrolls the results.

### 6.5 Search store and progress

`SearchStore` (provided by the lazy search route in `search.routes.ts`) holds private writable signals and exposes read-only signals and `computed` values:

- `status`: `idle | running | completed | timedOut | cancelled | error`
- `results`: quotes sorted by price
- `suppliers`: per-supplier state `pending | succeeded | failed | noResponse`, with the failure `reason`
- `started` (a `search-started` was accepted), `respondedCount`, `totalCount`, `failedCount`, `errorMessage`

The store owns the orchestration: `search(request)` resets the state and pushes the request into a `Subject` piped through `switchMap`; `cancel()` pushes `null`, which only aborts. The page calls these two methods and binds the signals.

- A second outcome for a supplier that is no longer `pending` is ignored, so result track keys stay unique.
- `search-ended` sets the final status from the event; suppliers still `pending` become `noResponse`.
- **Cancel is decided on the client.** After the abort nobody reads the server's `search-ended`, so `cancel()` sets `cancelled` itself and applies the same `noResponse` rule. The server records `Cancelled` on its side (5.3).
- **Errors.** A stream error sets `error` with a user-facing message (`ApiValidationError`: "The search request was rejected.", anything else: "The search could not be completed."). A stream that completes without `search-ended` sets `error` with "The connection to the server was lost."
- The store lives as long as the route's injector, so the last results are still shown after visiting History and coming back, next to the form values `SearchDraftStore` restored (6.4). A search that is running then finishes in the background (at most the 6 s limit).

The progress area (`SearchProgress`, a region named "Search status") shows "5 of 7 suppliers responded", the failed count, a progress bar named "Search progress" (indeterminate until `search-started`, then responded / total, and full once the search ends with any final status: the bar shows that the search is over, while the text, the chip and the supplier strip say who did not answer), a final chip (Completed / Timed out / Cancelled / Failed, through the shared `StatusChip`), an error message, and the Cancel button, shown only while running. When the search ends, the final chip takes Cancel's place, so the sticky header keeps one row at 360px instead of growing when the search finishes. Below it, `SupplierStatusStrip` shows one pill per supplier (icon and name; the state as visually hidden text; a failed pill is focusable and shows the reason in a tooltip), so a silent or failed supplier is obvious.

### 6.6 Sorted list without flicker

- **Sorted insertion.** Each quote is inserted at its position found by binary search (price, then `receivedAt`). The list is never fully re-sorted; a new array is produced so signals notify.
- **Stable identity.** `@for (... ; track item.key)` with `key = searchId + supplierId`, so existing DOM nodes are moved, not recreated.
- **FLIP animation.** `FlipListDirective` (`[phFlipList]="results()"` on the `<ol>`) runs an `afterRenderEffect` on every change of the list. For each row it measures the layout position relative to the list (bounding box minus the row's current `translateY`), so page scroll and content above the list do not count as movement, and compares it with the position stored after the previous render. A moved row is animated from where it is on screen to its new place with `element.animate([{ transform: translateY(offset) }, { transform: none }])` (Web Animations API, 200 ms); a row that is still sliding is cancelled and continues from its visual position. New rows fade in.
- **Reduced motion.** `PREFERS_REDUCED_MOTION` (`core/motion`) is a function read on every update, so changing the OS setting takes effect without reload. When it is set, or when `matchMedia` is not available, no animation runs.

### 6.7 History screen

- **The URL is the source of truth.** Filters, sort and page live in query params, so the view survives reload, can be shared, and browser Back restores the previous view. `history-query-params.ts` maps URL to state and back:
  - Param names follow the API (`startDate`, `endDate`, `supplierIds`, `fromLocation`, `toLocation`, `statuses`, `sortBy`, `sortDirection`, `page`, `pageSize`), but `startDate` and `endDate` are local calendar days (`yyyy-MM-dd`); `toHistoryRequest` turns them into instants (5.7).
  - There is always a date range. Without dates in the URL it is the last 7 days including today, taken from the `CLOCK` token. Defaults are not written to the URL, so a bare `/history` keeps meaning "the last 7 days".
  - Reading is tolerant: an invalid or reversed range, an unknown sort or status, `page < 1` or a page size outside 10/20/50/100 fall back to the default, so a hand-edited URL never produces a 400.
- **One stream.** `HistoryStore` (provided by `history.routes.ts`) pipes the query params through `fromQueryParams`, `distinctUntilChanged` and `switchMap` into `GET /api/history`, so stale responses are dropped. The route-level injector outlives the page and cannot see its `ActivatedRoute`, so the page calls `store.connect(route, destroyRef)` and the stream ends with the page; leaving History fires no request. Commands (`applyFilters`, `resetFilters`, `sort`, `changePage`) only navigate; the URL change triggers the request. A filter or sort change goes back to page 1; a page past the end is replaced by the last page.
- **Filters** apply as soon as they are complete (the date range once both ends are set), after a short pause so typed dates do not navigate on every keystroke. The form follows the URL without emitting. Fields: date range, suppliers (multi-select, empty means all), from and to port ("Any port"), statuses; Reset filters goes back to the defaults and keeps the sort.
- **Active filter chips.** Above the results (all widths), `ActiveFilterChips` shows a removable chip for every filter that is not at its default: one for the date range ("Dates: 1 Dec – 3 Dec"), one each for from and to port ("From: Hamburg (DEHAM)"), one per selected supplier and one per selected status ("Status: Failed"). With default filters the chip list is not rendered, but the row keeps the height of one chip row (`$chip-row-min-height`), so the first chip does not push the results down; only a second line of chips moves them. `filter-chips.ts` builds the chips from the filters, the defaults and the reference names (codes and ids until those load) and returns the filters without a chip's value; `HistoryStore.removeFilter(chip)` applies that like any filter change (URL, page 1), so Back undoes it. Removing the last supplier or status lands on the default (all). Each remove button is named "Remove filter …" and its hit area grows to 44 px through a `::before` on our own button, so the chip keeps Material's look.
- **Table** (from 960px): `mat-table` with `matSort` on every column (Date, Route, Supplier, Price, Response time) and `mat-paginator`, all server side. There is no separate Status column: the API cannot sort by status, and rows with `Failed` or `NoResponse` show a status chip in the Price column instead of a price. The table and the cards (below 960px) both show the route as port codes with the port names under them, because the route sort orders by code.
- **A new page or order starts at the top.** When `page` or `sort` changes (a click or browser Back), the table sets its scroll container back to the first row, and the card list scrolls its sort field back into view if it was scrolled past. The field keeps a `scroll-margin` of the toolbar height plus a gap (`scroll-margin-below-toolbar` mixin), so the sticky toolbar does not cover it. A list whose top is still visible does not move.
- Clicking a row (or Enter or Space on a focused row) opens the search details dialog, which loads `GET /api/searches/{id}` itself and shows the route, shipping dates, search time and status, and every supplier response with its price or status chip, response time and error message; a 404 says the search no longer exists.
- Dates and times are shown in local time; the count of matching responses is announced through an `aria-live` region.

### 6.8 Responsive design

- Mobile first. Breakpoints: `< 600px` phone, `600-959px` tablet, `>= 960px` desktop, defined once in `_breakpoints.scss`.
- Usable at 360 px: no horizontal page scroll, touch targets at least 44 px.
- Form fields use the outline appearance everywhere (`provideFormFieldDefaults()` from `core/forms`, provided by the search and history routes rather than `app.config.ts`, so Material's form field stays out of the initial bundle): transparent background, a border on all sides and a label that floats into the border.
- Search: form in one column on phones with a full-width Search button; from 600px two columns (from | to, then dates | suppliers) with the buttons right-aligned. Results are one `ResultCard` component: a card on phones (rank, supplier and response time, price on the right), a single row from 600px. The progress area sticks below the toolbar while scrolling (`sticky-below-toolbar` mixin); the toolbar heights are tokens applied to `mat-toolbar` with `mat.toolbar-overrides`, so the sticky offset and the toolbar cannot drift apart. The supplier strip scrolls with the results to keep the sticky area small.
- History: filters in a collapsible `mat-expansion-panel` on phones (collapsed, showing the date range), in a two-column grid above the results on tablets, and from 960px in a sidebar on the left (one column, `minmax($filters-sidebar-min-width, $filters-sidebar-width)`, about 28%) next to the results; the sidebar scrolls on its own if it is taller than the window. Below 960px the table becomes a card list (one button per row) with a sort select and a paginator without the page size: at tablet widths the five columns did not fit and Price and Response time ended up behind an inner scroll. From 960px the history page fills the viewport below the toolbar (`fill-viewport-below-toolbar` mixin, built from the toolbar and page padding tokens): the rows scroll inside the table container under a sticky header row, and the paginator stays at the bottom of the screen. The container is positioned, so the visually hidden text in the rows is clipped with them instead of stretching the page. The results area keeps a minimum height, so on a very short window the page scrolls instead of squeezing the table. Below 960px the page scrolls as usual, because a scroll area inside the page is awkward on touch screens. The toolbar holds the brand, the two navigation links and the theme toggle (6.11); below 600px the links show only their icons and keep their labels as visually hidden text; there `mat.button-overrides` sets the button's icon padding, offset and spacing to 0, so each link is a 44px round button with its icon centered, like the theme toggle, because brand, labelled links and toggle do not fit at 360px. The structural switches use CDK `BreakpointObserver` with `PHONE_MEDIA_QUERY` (filters panel, mirrors `$tablet`) and `COMPACT_MEDIA_QUERY` (card list, mirrors `$desktop`) from `core/layout/breakpoints.ts`; spacing and layout use SCSS mixins.

### 6.9 Accessibility

- Progress and final status are announced through an `aria-live="polite"`, `aria-atomic` region in the progress area: every count change ("3 of 7 suppliers responded, 1 failed") and the final status ("Search timed out. 6 of 7 suppliers responded"). The final chip is `aria-hidden` because the region already says it. Errors use `role="alert"`.
- All controls are reachable by keyboard; focus is visible.
- Status is never conveyed by color alone (chip text plus icon).
- Text contrast meets WCAG AA in both themes; an axe E2E test checks it (6.10).

### 6.10 Client testing

| Level | What it covers |
| --- | --- |
| Unit | `SseParser` (split frames, multiple frames, comments), `sortedInsert`, `injectReferenceData` (loaded lists, one failed list), history filter chips (labels, defaults, removal back to the default), supplier select value and summary (Select all on, off and after single toggles), `theme.ts` (parse and resolve), theme tokens (blocked storage, system scheme changes), `history-query-params` (both ways, defaults, invalid values, local-midnight instants), history API params, local dates, `FlipListDirective` (moved rows slide from their old offset, new rows fade in, nothing moves with reduced motion) |
| Page | Search and history pages: the reference data alert appears only when ports or suppliers failed to load |
| Store | Search: stale `searchId` events ignored, counters, final status, reset on new search. Search draft: empty start, last saved value. Theme: system default, saved choice wins, toggle saves, blocked storage still toggles, `data-theme` written. History (`RouterTestingHarness`): requests on URL, filter, sort and page changes, removing one filter chip, stale responses dropped, past-the-end page, errors, no requests after leaving |
| Component | Shell theme toggle (`aria-pressed`, icon); results render in order and reuse their rows, final chip and announcement, separate names for the status region and the progress bar, full progress bar on every final status, Cancel, supplier strip text; history table sort and page events, keyboard selection, status chips and the first row on a new page or order; history card list sort, paging, selection and scrolling back to its top on a new page; search form validation, request, Select all and the supplier summary, restoring a draft and emitting changes; history filters debounce and URL following; active filter chips (labels, remove button names, removal); search details dialog states |
| E2E (Playwright, `client/e2e`) | A live search shows results sorted by price and ends with the final status chip; a second search started after the first results arrived, with the supplier select cleared through Select all and two suppliers ticked, shows only those two suppliers; the form values and the results are still there after going to History and back through the toolbar; the history page shows the search (filtered by its route) and sorts it by price with status chips last; from 960px the history page itself does not scroll, the table rows do, and the paginator stays in view; the filters sit left of the table, active filters show as chips and removing one drops it from the URL and the form; the results stay in place when the first chip appears; at 360px the navigation links are 44px wide with the icon centered; at 360px and 768px no screen scrolls sideways (search results, history, the filters panel on phones, the details dialog); the theme follows the system, a toggled theme survives a reload and is applied by `index.html` before the app starts; axe (`@axe-core/playwright`, `color-contrast` rule) finds no contrast violations on the search form with errors, search results, history and the details dialog, in the light and in the dark theme. `npm run e2e` starts the API with the `e2e` launch profile (`ASPNETCORE_ENVIRONMENT=E2E`, port 5180) and `ng serve --configuration e2e` (port 4300, proxy to 5180) if they are not running (`webServer` with `reuseExistingServer`), so running dev apps on 5080/4200 never stand in for them. `appsettings.E2E.json` sets a fixed `Suppliers:Seed`, 100-1500 ms delays, a 3 s timeout (longer than the slowest answer, so a search without the silent supplier always completes) and its own `pricehunt.e2e.db`; `E2EConfigurationTests` guard these values. Suppliers draw from the seeded random concurrently, so the seed fixes the sequence but not which supplier gets which price: the tests check ordering, final status and which suppliers are present, never exact prices. Tests run with one worker because they share the API, its database and the random sequence. CI runs them in their own job |

### 6.11 Theme

- Light and dark come from one Material theme: `_theme.scss` uses `theme-type: color-scheme`, so every `--mat-sys-*` variable is a `light-dark()` value and follows the CSS `color-scheme` of `<html>`. Switching themes only changes `color-scheme`; components and overlays (dialogs, menus, autocomplete) follow without their own rules. The one exception is the dialog backdrop: the CDK's fixed black scrim hardly shows on the dark surface, so `.cdk-overlay-dark-backdrop` uses the `$overlay-backdrop` token, a `light-dark()` value that keeps the default scrim in light and is a light tint in dark. Components use only `--mat-sys-*` colors; a color that Material does not provide goes into `_tokens.scss`.
- `<html>` has `color-scheme: light dark`, so without a choice the browser follows `prefers-color-scheme`, live. `data-theme="light"` or `"dark"` pins it.
- `ThemeStore` (`core/theme`, `providedIn: 'root'`, because the shell lives outside every route) resolves the theme from the saved choice, else from `SYSTEM_PREFERS_DARK` (a signal over `matchMedia`), and writes `data-theme` in an effect. `toggle()` saves the opposite of the theme shown under `pricehunt.theme` in `localStorage`. `THEME_STORAGE` guards every storage access, so blocked site data means "no saved choice" and the toggle still works for the session.
- An inline script in `index.html` sets `data-theme` from storage before first paint, and `<meta name="color-scheme">` lets the browser paint the first frame in the right scheme, so a saved dark theme never flashes light. The script repeats the storage key; the E2E test that blocks `main.js` catches a mismatch.
- The toggle is a 44px `mat-icon-button` named "Dark theme" with `aria-pressed`, showing `dark_mode` or `light_mode`.

---

## 7. Extensibility guide

| Task | What to change |
| --- | --- |
| Add a simulated supplier | One entry in `Suppliers:Items` in `appsettings.json` |
| Add a real supplier | A singleton class implementing `ISupplier` that takes `IHttpClientFactory` (named client + resilience pipeline) and honours its `CancellationToken`, registered with `services.AddSupplier<T>()` |
| Change the time limit | `Search:Timeout` in configuration |
| Add a history filter | Parameter on `HistoryRequest` and `HistoryQuery`, a rule in `HistoryRequestValidator`, one `Where` in `EfHistoryReader`, a field in `history-filters` and in `history-query-params.ts` |
| Add an SSE event | A record in `Features/Search/Events`, a case in the client `SearchEvent` union and in `SearchStore` |
| Move to PostgreSQL | Swap the provider in `Persistence`, regenerate migrations. Schema types already avoid SQLite-only tricks |

---

## 8. Decision log

| # | Decision | Alternatives | Reason |
| --- | --- | --- | --- |
| 1 | SSE over POST read with `fetch` | SignalR, WebSockets, long polling, `EventSource` | Matches one-way streaming, cancellation equals aborting the request, zero extra infrastructure |
| 2 | `Channel` fan-in with a single reader | `Task.WhenAny` loop, `Parallel.ForEachAsync` | Arrival order, isolation, one database writer, clean completion |
| 3 | One session token fed by `RequestAborted` + deadline | Separate timers per supplier | One cancellation tree reaches every supplier call |
| 4 | First-wins end reason tracker that cancels the session token only after deciding | Checking tokens after the fact; `CreateLinkedTokenSource` beside separate callbacks | Deterministic status when timeout and disconnect race; the loop never sees an undecided status |
| 5 | Publish, then persist from a separate saving task | Persist then publish; persist inside the read loop | Streaming latency and the final status must not depend on the database; persistence errors are logged |
| 6 | Money in cents, UTC `DateTime` | `decimal`, `DateTimeOffset` | SQLite provider cannot order those types |
| 7 | Vertical slices in one API project | Clean Architecture with 4 projects | Same boundaries, less ceremony for this size |
| 8 | Config-driven simulated suppliers | One class per supplier | Adding or tuning a supplier is a config change |
| 9 | Signal stores, no NgRx | NgRx Store / SignalStore | Two screens with local state; a store library would add more code than it saves |
| 10 | URL as history state | Component state | Reload-safe and shareable |
| 11 | `TimeProvider` everywhere | `DateTime.UtcNow`, real delays in tests | Deterministic, fast tests of timeouts |
| 12 | Opt-in demo seeder in `Persistence` that writes entities in one transaction at startup | Replaying searches through `ISearchRecorder`; EF `UseAsyncSeeding`; `HasData` | One atomic write instead of about 250, no partial demo; `UseAsyncSeeding` also needs a sync `UseSeeding` for EF tooling and hides the step; `HasData` would put demo rows into migrations and every database |
| 13 | Theme switch through `color-scheme` and a `data-theme` attribute on one `color-scheme` Material theme | Two compiled Material themes under a `.dark` class; `color-scheme` set from code only | One set of CSS variables, overlays follow for free, the OS default works before any script runs |

---

## 9. Known trade-offs and future work

- A search is bound to one server instance. Scaling out would need sticky sessions or moving sessions to a worker with a message bus.
- Persistence writes one row per outcome. Under high load this would be batched.
- Client DTOs are written by hand. With a growing API they would be generated from the OpenAPI document.
- No retries for failed suppliers: within a 6 s budget a retry mostly adds load. A real integration would use a resilience pipeline with a per-attempt timeout.
- No rate limiting. A public deployment would limit concurrent searches per client.
- History reads are unbounded by time when no dates are given; a production version would require a range or cap it.
