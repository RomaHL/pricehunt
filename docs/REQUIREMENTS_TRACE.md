# Requirements trace

Every requirement from [`ASSIGNMENT.md`](ASSIGNMENT.md), where it is implemented and which tests cover it. Server paths are relative to `server/PriceHunt.Api`, server tests to `server/PriceHunt.Api.Tests` (`Class.Method`). Client paths are relative to `client/src/app`, client tests are `file › test name`. E2E tests are in `client/e2e` (`search.e2e.ts`, `history.e2e.ts`, `layout.e2e.ts`, `toolbar.e2e.ts`, `theme.e2e.ts`).

## Stack

| Requirement | Implemented in | Covered by |
| --- | --- | --- |
| .NET 8 or later | `Directory.Build.props` (`net11.0`), `global.json` | CI `server` job builds and tests |
| Angular 17 or later | `client/package.json` (Angular 22) | CI `client` job lints, tests and builds |

## Part 1: Live search across seven suppliers

### Suppliers

| Requirement | Implemented in | Covered by |
| --- | --- | --- |
| Seven suppliers behind a common interface, simulated in the project | `Suppliers/ISupplier.cs`, `Suppliers/SimulatedSupplier.cs`, `Suppliers/SupplierRegistry.cs`, `appsettings.json` (`Suppliers:Items`) | `DefaultConfigurationTests.Shipped_suppliers_match_the_assignment`, `SupplierRegistryTests.Simulated_suppliers_keep_configuration_order`, `ReferenceEndpointsTests.Suppliers_returns_configured_suppliers_in_order` |
| Each responds after a random 0.5-5 s delay with a random price | `SimulatedSupplier.GetQuoteAsync` (`NextDelay`, `NextPrice`), `SuppliersOptions` | `SimulatedSupplierTests.Normal_returns_price_in_range_only_after_its_delay`, `DefaultConfigurationTests.Shipped_suppliers_match_the_assignment` |
| One supplier fails about 30% of the time | `SupplierBehavior.Flaky` with `FailureRate: 0.3` | `SimulatedSupplierTests.Flaky_fails_about_thirty_percent_of_calls`, `DefaultConfigurationTests.Shipped_suppliers_match_the_assignment` |
| One supplier never responds | `SupplierBehavior.Silent` | `SimulatedSupplierTests.Silent_never_responds_and_throws_operation_cancelled_on_cancel`, `DefaultConfigurationTests.Shipped_suppliers_match_the_assignment` |

### Search parameters

| Requirement | Implemented in | Covered by |
| --- | --- | --- |
| From and to location | `Features/Search/SearchRequest.cs`, `SearchRequestValidator`, `features/search/components/search-form` | `SearchRequestValidatorTests.Unknown_location_is_rejected`, `.Same_locations_are_rejected`, `.Missing_fields_are_reported`; `search-form.spec.ts › rejects the same port on both sides`, `› emits the request for a valid form with the chosen suppliers` |
| From and to date | `SearchRequest`, `SearchRequestValidator.ValidateDates`, date range in `search-form` | `SearchRequestValidatorTests.From_date_after_to_date_is_rejected`, `.Same_from_and_to_date_is_accepted`; `search-form.spec.ts › rejects a to date before the from date` |
| A list of suppliers, all selected by default | `SearchRequestValidator.ResolveSuppliers` (omitted means all), supplier multi-select with "Select all" in `search-form` | `SearchRequestValidatorTests.Valid_request_without_supplier_ids_selects_all_suppliers_and_normalizes_codes`, `.Empty_supplier_list_is_rejected`, `.Unknown_supplier_is_rejected`, `.Duplicate_supplier_is_rejected_case_insensitively`, `.Missing_supplier_id_is_rejected`; `search-form.spec.ts › selects every supplier once the list arrives`, `› rejects an empty supplier selection` |

### Server side

| Requirement | Implemented in | Covered by |
| --- | --- | --- |
| Search endpoint that streams each response as soon as it arrives, without waiting for the other suppliers | `Features/Search/SearchFeature.cs` (`POST /api/search`, SSE), `SearchSession` (channel fan-in, saving beside the read loop) | `SearchEndpointTests.A_quote_reaches_the_client_while_another_supplier_is_still_pending`, `.Search_streams_started_quotes_and_completed_events`, `SearchSessionTests.Events_follow_arrival_order_not_selection_order`, `.Slow_saving_neither_delays_the_next_price_nor_turns_a_completed_search_into_timed_out` |
| Approach and reasoning explained in the README | `README.md` (Streaming results), `docs/DESIGN.md` 5.4, 5.5 | Manual review |
| Maximum 6 s; finish gracefully with results so far and tell the client | `SearchEndReason` (deadline), `SearchOptions.Timeout`, `search-ended` event | `SearchSessionTests.Deadline_gives_timed_out_and_keeps_collected_results`, `SearchEndReasonTests.Deadline_first_gives_timed_out_and_a_later_abort_does_not_change_it`, `DefaultConfigurationTests.Shipped_search_timeout_is_six_seconds`, `SearchPersistenceTests.Timed_out_search_saves_answered_supplier_and_no_response_row` |
| A supplier failure does not affect the others | `SearchSession.QuerySupplierAsync` (one `try/catch` per supplier, a missing quote counts as a failure), bounded drain in `FinishAsync` | `SearchSessionTests.Failing_supplier_does_not_affect_the_others`, `.Supplier_returning_no_quote_fails_alone`, `.Supplier_ignoring_cancellation_does_not_block_the_end_of_the_search` |
| Client cancel (disconnect or new search) stops the work and reaches the supplier calls | `SearchEndReason` (`RequestAborted` → session token → `GetQuoteAsync`), `core/sse/sse-client.ts` (abort), `SearchStore` (`switchMap`) | `SearchSessionTests.Client_cancel_gives_cancelled_and_cancels_every_supplier_call`, `SearchEndReasonTests.Abort_first_gives_cancelled_and_a_later_deadline_does_not_change_it`, `SimulatedSupplierTests.Normal_throws_operation_cancelled_when_cancelled_during_delay`, `SearchPersistenceTests.Cancelled_search_saves_answered_supplier_and_no_response_row`; `sse-client.spec.ts › aborts the request on unsubscribe and reports nothing afterwards`, `search.store.spec.ts › aborts the previous stream when a new search starts` |

### Client side

| Requirement | Implemented in | Covered by |
| --- | --- | --- |
| Search form with locations, dates and suppliers (all selected); results appear progressively | `features/search/components/search-form`, `features/search/search.store.ts`, `search.page` | `search-form.spec.ts` (all tests), `search.store.spec.ts › counts responses and failures and keeps results sorted by price`; E2E `shows live prices sorted from cheapest and ends with a final status chip` |
| List sorted from cheapest to most expensive as results arrive | `features/search/lib/sorted-insert.ts`, `search-result.ts` (`compareResults`) | `sorted-insert.spec.ts › keeps the list sorted whatever the arrival order`, `search-result.spec.ts › orders by price, then by the time the price was received`; E2E `shows live prices sorted from cheapest and ends with a final status chip` |
| No visible flicker or jumps while re-ordering | `@for ... track key` in `results-list`, `features/search/lib/flip-list.directive.ts` | `results-list.spec.ts › renders results in the given order, moving existing rows instead of recreating them`, `flip-list.directive.spec.ts` (all four tests) |
| Progress ("5 of 7 suppliers responded") and a clear final state | `features/search/components/search-progress`, `lib/search-status.ts`, `supplier-status-strip` | `search-progress.spec.ts › announces how many suppliers responded and how many failed`, `search.store.spec.ts › ends as completed when the server reports Completed`, `› ends as timed out and marks suppliers without an answer as no response`; E2E (both tests) |
| A new search cancels the previous one; old results never appear in the new one | `SearchStore` (abort via `switchMap`, `searchId` guard, reset) | `search.store.spec.ts › never shows a late result of the previous search in the new one`, `› ignores events with a search id that is not the current one`, `› clears results and counters when a new search starts, before its first event`; E2E `a second search started mid-way shows only its own results` |

## Part 2: Persistence and price history

### Database persistence

| Requirement | Implemented in | Covered by |
| --- | --- | --- |
| Every search: locations, dates, selected suppliers, timestamp, final status (completed, timed out, cancelled) | `Persistence/EfSearchRecorder.cs` (`StartAsync`, `CompleteAsync`), `Entities/SearchEntity.cs`, `SearchSupplierEntity.cs` | `SearchPersistenceTests.Completed_search_saves_quote_and_failure_with_reason`, `.Timed_out_search_saves_answered_supplier_and_no_response_row`, `.Cancelled_search_saves_answered_supplier_and_no_response_row` |
| Every supplier response with supplier, price, response time, timestamp; failures recorded | `EfSearchRecorder.RecordOutcomeAsync` (called by the session's saving task), `NoResponse` rows in `CompleteAsync`, `Entities/SupplierResponseEntity.cs` | `SearchPersistenceTests.Completed_search_saves_quote_and_failure_with_reason`, `SearchSessionTests.Slow_saving_neither_delays_the_next_price_nor_turns_a_completed_search_into_timed_out`, `SearchSessionTests.Unanswered_suppliers_are_recorded_as_no_response`, `.Outcome_arriving_after_the_deadline_is_dropped_and_recorded_as_no_response`, `.Persistence_failure_does_not_break_the_stream` |
| EF Core, zero-install database, schema created on first run | EF Core + SQLite, `Persistence/Migrations`, `PersistenceExtensions.MigrateDatabaseAsync` | `DatabaseStartupTests.Startup_creates_schema_in_fresh_database` |

### Server side

| Requirement | Implemented in | Covered by |
| --- | --- | --- |
| History endpoint with start date, end date and one, several or all suppliers | `Features/History/HistoryFeature.cs` (`GET /api/history`), `HistoryRequestValidator`, `Persistence/EfHistoryReader.cs` | `HistoryEndpointTests.Start_is_inclusive_and_end_is_exclusive_in_any_offset`, `.Only_start_date_filters_open_end`, `.Only_end_date_filters_open_start`, `.Filters_by_one_several_or_all_suppliers`, `.Supplier_filter_ignores_case`, `.Combines_filters`; `HistoryRequestValidatorTests` (all); `HistoryQueryTranslationTests.Filtered_sorted_page_runs_as_count_and_page_sql_statements` |
| Filter by from and to location | `HistoryQuery.FromLocation/ToLocation`, `EfHistoryReader.Filter` | `HistoryEndpointTests.Filters_by_locations`, `HistoryRequestValidatorTests.Blank_filters_are_ignored_and_locations_normalized` |

### Client side

| Requirement | Implemented in | Covered by |
| --- | --- | --- |
| Separate history screen with start date, end date and supplier multi-select | `/history` route, `features/history/history.page`, `components/history-filters`, `history-query-params.ts`, `history.store.ts` | `history-filters.spec.ts` (all), `history-filters.model.spec.ts` (all), `history-query-params.spec.ts` (all), `history.store.spec.ts › writes new filters to the URL and requests them from the first page`, `› requests what the URL says` |
| Table with Date, Route, Supplier, Price, Response time; sort by every column; paging | `components/history-table` (from 960px), `components/history-card-list` (below 960px), `HistoryStore.sort/changePage`, `EfHistoryReader.Sort` | `history-table.spec.ts › has a sortable header for every column`, `› flips the direction when the active column is clicked`, `› asks for the next page as a one-based page number`, `› shows the first row of a new page or order instead of keeping the old scroll offset`; `history-card-list.spec.ts` (all, including `› brings the top of the list back into view when it was scrolled past`); `history.store.spec.ts › requests a new sort from the first page and keeps the filters`, `› requests another page and page size and keeps filters and sort`; `HistoryEndpointTests.Sorts_by_every_column_with_id_tiebreak_and_nulls_last`, `.Pages_through_all_rows_with_constant_total`; E2E `the history page shows the search and sorts it by price` |

## Submission requirements

| Requirement | Implemented in | Covered by |
| --- | --- | --- |
| Git repository with two projects | `server/PriceHunt.Api`, `client` | Manual review |
| One command to run each project, no special setup | `dotnet run --project server/PriceHunt.Api` (schema migrated on start); `cd client && npm start` (`prestart`, like `pretest`, `prelint` and `pree2e`, installs dependencies when `node_modules` is missing) | `DatabaseStartupTests.Startup_creates_schema_in_fresh_database`; E2E in CI starts both apps from a clean checkout with exactly these commands |
| README: how to run, why and how results are streamed, database and tables, decisions and trade-offs, what I'd do differently, AI usage | `README.md`, `docs/DESIGN.md`, `docs/AI_USAGE.md` | Manual review |

## Beyond the assignment

| Requirement | Implemented in | Covered by |
| --- | --- | --- |
| Every screen works at 360px, touch targets at least 44px | `client/src/styles`, component SCSS, `core/layout/breakpoints.ts` | E2E `at 360px no screen scrolls sideways: search results, history, filters and details`, `at 768px no screen scrolls sideways: search results, history and details`, `on phones the navigation links are icon buttons with the icon centered`; manual browser check of every screen at 360, 768 and 1280px (horizontal overflow and touch targets measured in the page) |
| Bad input returns `400` problem details, never `500` | `Common/Errors/GlobalExceptionHandler.cs`, both request validators | `GlobalExceptionHandlerTests.Malformed_request_body_returns_bad_request_problem_details`, `.Unparsable_query_value_returns_bad_request_problem_details`, `SearchEndpointTests.Invalid_request_returns_validation_problem_before_streaming`, `HistoryEndpointTests.Invalid_parameters_return_validation_problem` |
| Accessible progress, status and keyboard use | `search-progress` live region, `supplier-status-strip`, `history-table` row keys | `search-progress.spec.ts › announces how many suppliers responded and how many failed`, `› names the status region and the progress bar differently`, `supplier-status-strip.spec.ts › names every supplier with its state in text, not only by color`, `history-table.spec.ts › selects a row on click, with Enter and with Space without scrolling the page` |
| Ports or suppliers that fail to load are reported, not silently empty | `core/api/reference-data.ts` (`injectReferenceData`), `search.page`, `history.page` | `reference-data.spec.ts` (all), `search.page.spec.ts` (all), `history.page.spec.ts` (all) |
| Light and dark theme: system default, toggle in the toolbar, choice saved in `localStorage`, readable contrast in both | `core/theme`, `core/layout/shell`, `styles/_theme.scss`, `index.html` | `theme.spec.ts`, `theme-environment.spec.ts`, `theme.store.spec.ts` (all), `shell.spec.ts › switches to the dark theme from the toolbar`, `theme.e2e.ts` (all) |
| Opt-in demo history: about 30 past searches over several routes and the last 14 days, only into an empty database, off by default | `Persistence/Seeding` (`SeedOptions`, `DemoHistoryGenerator`, `DemoHistorySeeder`), `PersistenceExtensions.SeedDemoHistoryAsync`, `appsettings.json` (`Seed:DemoHistory`) | `DemoHistoryGeneratorTests` (all), `DemoHistorySeederTests.Startup_with_demo_history_fills_an_empty_database`, `.Startup_with_demo_history_leaves_a_database_with_searches_alone`, `DefaultConfigurationTests.Demo_history_is_off_by_default` |
