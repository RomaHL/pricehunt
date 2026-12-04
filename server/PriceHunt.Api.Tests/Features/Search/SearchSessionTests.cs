using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Time.Testing;
using PriceHunt.Api.Features.Search;
using PriceHunt.Api.Features.Search.Events;
using PriceHunt.Api.Suppliers;

namespace PriceHunt.Api.Tests.Features.Search;

public sealed class SearchSessionTests
{
    private static readonly SupplierQuoteRequest Quote =
        new("NLRTM", "CNSHA", new DateOnly(2026, 12, 10), new DateOnly(2026, 12, 20));

    private static readonly TimeSpan EventWaitLimit = TimeSpan.FromSeconds(10);

    private readonly SearchOptions _options = new();
    private readonly FakeTimeProvider _time = new();
    private readonly ControllableSupplier _alpha = new("alpha");
    private readonly ControllableSupplier _beta = new("beta");
    private readonly ControllableSupplier _gamma = new("gamma");

    [Fact]
    public async Task Events_follow_arrival_order_not_selection_order()
    {
        var session = Start([_alpha, _beta]);
        await NextAsync<SearchStartedEvent>(session);

        _beta.Respond(300m);
        var first = await NextAsync<QuoteEvent>(session);
        _alpha.Respond(100m);
        var second = await NextAsync<QuoteEvent>(session);

        Assert.Equal(["beta", "alpha"], [first.SupplierId, second.SupplierId]);
    }

    [Fact]
    public async Task Failing_supplier_does_not_affect_the_others()
    {
        var session = Start([_alpha, _beta, _gamma]);
        await NextAsync<SearchStartedEvent>(session);

        _alpha.Fail(new InvalidOperationException("boom"));
        var failed = await NextAsync<SupplierFailedEvent>(session);
        _beta.Respond(200m);
        _gamma.Respond(300m);
        var events = await ReadToEndAsync(session);

        Assert.Equal("alpha", failed.SupplierId);
        Assert.Equal("Supplier error", failed.Reason);
        Assert.Equal(["beta", "gamma"], events.OfType<QuoteEvent>().Select(quote => quote.SupplierId).Order());
        Assert.Equal(SearchStatus.Completed, Ended(events).Status);
    }

    [Fact]
    public async Task Supplier_returning_no_quote_fails_alone()
    {
        var session = Start([new SupplierWithoutQuote("empty"), _alpha]);
        await NextAsync<SearchStartedEvent>(session);

        var failed = await NextAsync<SupplierFailedEvent>(session);
        _alpha.Respond(100m);
        var events = await ReadToEndAsync(session);
        await session.Completion;

        Assert.Equal("empty", failed.SupplierId);
        Assert.Equal("Supplier error", failed.Reason);
        Assert.Equal("alpha", Assert.Single(events.OfType<QuoteEvent>()).SupplierId);
        Assert.Equal(SearchStatus.Completed, Ended(events).Status);
    }

    [Fact]
    public async Task All_suppliers_answering_gives_completed_with_counts_and_response_times()
    {
        var recorder = new RecordingSearchRecorder();
        var session = Start([_alpha, _beta], recorder);
        var started = await NextAsync<SearchStartedEvent>(session);

        _time.Advance(TimeSpan.FromMilliseconds(1500));
        _alpha.Respond(1835.40m);
        var quote = await NextAsync<QuoteEvent>(session);
        _beta.Fail(new SupplierUnavailableException());
        var events = await ReadToEndAsync(session);
        await session.Completion;

        Assert.Equal(1835.40m, quote.Price);
        Assert.Equal(1500, quote.ResponseTimeMs);
        Assert.Equal("Supplier unavailable", events.OfType<SupplierFailedEvent>().Single().Reason);
        Assert.Equal(new SearchEndedEvent(session.Id, SearchStatus.Completed, 2, 2, 1, 1, 0, 1500), Ended(events));
        Assert.Equal((long)_options.Timeout.TotalMilliseconds, started.TimeoutMs);
        Assert.Equal(session.Id, recorder.Started?.SearchId);
        Assert.Equal(2, recorder.Outcomes.Count);
        Assert.Equal(SearchStatus.Completed, recorder.Completion?.Status);
        Assert.Empty(recorder.Completion!.NoResponse);
    }

    [Fact]
    public async Task Deadline_gives_timed_out_and_keeps_collected_results()
    {
        var recorder = new RecordingSearchRecorder();
        var session = Start([_alpha, _beta], recorder);
        await NextAsync<SearchStartedEvent>(session);

        _alpha.Respond(100m);
        await NextAsync<QuoteEvent>(session);
        _time.Advance(_options.Timeout);
        var ended = await NextAsync<SearchEndedEvent>(session);
        await session.Completion;

        Assert.Equal(new SearchEndedEvent(session.Id, SearchStatus.TimedOut, 2, 1, 1, 0, 1, 6000), ended);
        Assert.True(_beta.ReceivedToken.IsCancellationRequested);
        Assert.Equal("alpha", Assert.Single(recorder.Outcomes).Supplier.Id);
        Assert.Equal(SearchStatus.TimedOut, recorder.Completion?.Status);
    }

    [Fact]
    public async Task Client_cancel_gives_cancelled_and_cancels_every_supplier_call()
    {
        using var requestAborted = new CancellationTokenSource();
        var recorder = new RecordingSearchRecorder();
        var session = StartWithAbort([_alpha, _beta], recorder, requestAborted.Token);
        await NextAsync<SearchStartedEvent>(session);

        await requestAborted.CancelAsync();
        var ended = await NextAsync<SearchEndedEvent>(session);
        await session.Completion;

        Assert.Equal(SearchStatus.Cancelled, ended.Status);
        Assert.True(_alpha.ReceivedToken.IsCancellationRequested);
        Assert.True(_beta.ReceivedToken.IsCancellationRequested);
        Assert.Equal(SearchStatus.Cancelled, recorder.Completion?.Status);
    }

    [Fact]
    public async Task Unanswered_suppliers_are_recorded_as_no_response()
    {
        var recorder = new RecordingSearchRecorder();
        var session = Start([_alpha, _beta, _gamma], recorder);
        await NextAsync<SearchStartedEvent>(session);

        _beta.Respond(100m);
        await NextAsync<QuoteEvent>(session);
        _time.Advance(_options.Timeout);
        await ReadToEndAsync(session);
        await session.Completion;

        Assert.Equal(["alpha", "gamma"], recorder.Completion!.NoResponse.Select(supplier => supplier.Id));
    }

    [Fact]
    public async Task Outcome_arriving_after_the_deadline_is_dropped_and_recorded_as_no_response()
    {
        var recorder = new RecordingSearchRecorder();
        var late = new SupplierIgnoringCancellation("late");
        var session = Start([_alpha, late], recorder);
        await NextAsync<SearchStartedEvent>(session);

        _alpha.Respond(100m);
        await NextAsync<QuoteEvent>(session);
        _time.Advance(_options.Timeout);
        var ended = await NextAsync<SearchEndedEvent>(session);
        late.Release();
        var rest = await ReadToEndAsync(session);
        await session.Completion.WaitAsync(EventWaitLimit, TestContext.Current.CancellationToken);

        Assert.Equal(SearchStatus.TimedOut, ended.Status);
        Assert.Empty(rest);
        Assert.Equal("alpha", Assert.Single(recorder.Outcomes).Supplier.Id);
        Assert.Equal("late", Assert.Single(recorder.Completion!.NoResponse).Id);
    }

    [Fact]
    public async Task Slow_saving_neither_delays_the_next_price_nor_turns_a_completed_search_into_timed_out()
    {
        var gate = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var recorder = new RecordingSearchRecorder { OutcomeGate = gate };
        var session = Start([_alpha, _beta], recorder);
        await NextAsync<SearchStartedEvent>(session);

        _alpha.Respond(100m);
        await NextAsync<QuoteEvent>(session);
        await recorder.FirstOutcomeEntered.Task.WaitAsync(EventWaitLimit, TestContext.Current.CancellationToken);
        _beta.Respond(200m);
        var second = await NextAsync<QuoteEvent>(session);
        _time.Advance(_options.Timeout);
        gate.SetResult();
        var ended = await NextAsync<SearchEndedEvent>(session);
        await session.Completion.WaitAsync(EventWaitLimit, TestContext.Current.CancellationToken);

        Assert.Equal("beta", second.SupplierId);
        Assert.Equal(SearchStatus.Completed, ended.Status);
        Assert.Equal(["alpha", "beta"], recorder.Outcomes.Select(outcome => outcome.Supplier.Id));
        Assert.Equal(SearchStatus.Completed, recorder.Completion?.Status);
        Assert.Empty(recorder.Completion!.NoResponse);
    }

    [Fact]
    public async Task Persistence_failure_does_not_break_the_stream()
    {
        var session = Start([_alpha], new RecordingSearchRecorder { ThrowOnEveryCall = true });

        _alpha.Respond(100m);
        var events = await ReadToEndAsync(session);
        await session.Completion;

        Assert.Equal(
            [SearchStartedEvent.Name, QuoteEvent.Name, SearchEndedEvent.Name],
            events.Select(searchEvent => searchEvent.EventName));
        Assert.Equal(SearchStatus.Completed, Ended(events).Status);
    }

    [Fact]
    public async Task Supplier_ignoring_cancellation_does_not_block_the_end_of_the_search()
    {
        var recorder = new RecordingSearchRecorder();
        var stubborn = new SupplierIgnoringCancellation("stubborn");
        var session = Start([_alpha, stubborn], recorder);
        await NextAsync<SearchStartedEvent>(session);

        _alpha.Respond(100m);
        await NextAsync<QuoteEvent>(session);
        _time.Advance(_options.Timeout);
        var ended = await NextAsync<SearchEndedEvent>(session);
        var completedBeforeGracePeriod = session.Completion.IsCompleted;
        _time.Advance(_options.CancellationGracePeriod);
        await session.Completion.WaitAsync(EventWaitLimit, TestContext.Current.CancellationToken);
        stubborn.Release();

        Assert.Equal(SearchStatus.TimedOut, ended.Status);
        Assert.False(completedBeforeGracePeriod);
        Assert.Equal(SearchStatus.TimedOut, recorder.Completion?.Status);
        Assert.Equal("stubborn", Assert.Single(recorder.Completion!.NoResponse).Id);
    }

    private SearchSession Start(IReadOnlyList<ISupplier> suppliers, ISearchRecorder? recorder = null) =>
        StartWithAbort(suppliers, recorder ?? new RecordingSearchRecorder(), TestContext.Current.CancellationToken);

    private SearchSession StartWithAbort(
        IReadOnlyList<ISupplier> suppliers,
        ISearchRecorder recorder,
        CancellationToken requestAborted) =>
        SearchSession.Start(
            new ValidatedSearch(Quote, suppliers),
            recorder,
            _time,
            _options,
            NullLogger.Instance,
            requestAborted);

    private static async Task<TEvent> NextAsync<TEvent>(SearchSession session)
        where TEvent : SearchEvent
    {
        var next = await session.Events.ReadAsync(TestContext.Current.CancellationToken).AsTask().WaitAsync(EventWaitLimit);
        return Assert.IsType<TEvent>(next);
    }

    private static async Task<List<SearchEvent>> ReadToEndAsync(SearchSession session)
    {
        var events = new List<SearchEvent>();
        await foreach (var searchEvent in session.Events.ReadAllAsync(TestContext.Current.CancellationToken))
        {
            events.Add(searchEvent);
        }

        return events;
    }

    private static SearchEndedEvent Ended(IEnumerable<SearchEvent> events) => Assert.IsType<SearchEndedEvent>(events.Last());

    private sealed class SupplierIgnoringCancellation(string id) : ISupplier
    {
        private readonly TaskCompletionSource<SupplierQuote> _never = new(TaskCreationOptions.RunContinuationsAsynchronously);

        public string Id => id;

        public string Name => $"{id} name";

        public Task<SupplierQuote> GetQuoteAsync(SupplierQuoteRequest request, CancellationToken cancellationToken) =>
            _never.Task;

        public void Release() => _never.TrySetResult(new SupplierQuote(1m, "USD"));
    }

    private sealed class SupplierWithoutQuote(string id) : ISupplier
    {
        public string Id => id;

        public string Name => $"{id} name";

        public Task<SupplierQuote> GetQuoteAsync(SupplierQuoteRequest request, CancellationToken cancellationToken) =>
            Task.FromResult<SupplierQuote>(null!);
    }
}
