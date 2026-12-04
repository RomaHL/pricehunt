using System.Threading.Channels;
using PriceHunt.Api.Features.Search.Events;
using PriceHunt.Api.Suppliers;

namespace PriceHunt.Api.Features.Search;

internal sealed partial class SearchSession
{
    public const string UnavailableReason = "Supplier unavailable";
    private const string ErrorReason = "Supplier error";

    private readonly ValidatedSearch _search;
    private readonly ISearchRecorder _recorder;
    private readonly TimeProvider _timeProvider;
    private readonly SearchOptions _options;
    private readonly ILogger _logger;
    private readonly Channel<SearchEvent> _events =
        Channel.CreateUnbounded<SearchEvent>(new UnboundedChannelOptions { SingleReader = true, SingleWriter = true });

    private SearchSession(
        ValidatedSearch search,
        ISearchRecorder recorder,
        TimeProvider timeProvider,
        SearchOptions options,
        ILogger logger)
    {
        _search = search;
        _recorder = recorder;
        _timeProvider = timeProvider;
        _options = options;
        _logger = logger;
        Id = Guid.CreateVersion7(timeProvider.GetUtcNow());
        Completion = Task.CompletedTask;
    }

    public Guid Id { get; }

    public ChannelReader<SearchEvent> Events => _events.Reader;

    public Task Completion { get; private set; }

    public static SearchSession Start(
        ValidatedSearch search,
        ISearchRecorder recorder,
        TimeProvider timeProvider,
        SearchOptions options,
        ILogger logger,
        CancellationToken requestAborted)
    {
        var session = new SearchSession(search, recorder, timeProvider, options, logger);
        session.Completion = session.RunAsync(requestAborted);
        return session;
    }

    private async Task RunAsync(CancellationToken requestAborted)
    {
        using var logScope = _logger.BeginScope(new Dictionary<string, object> { ["SearchId"] = Id });
        using var endReason = new SearchEndReason(_options.Timeout, _timeProvider, requestAborted);
        var startTimestamp = _timeProvider.GetTimestamp();
        var outcomes = Channel.CreateUnbounded<SupplierOutcome>(new UnboundedChannelOptions { SingleReader = true });
        var unsaved = Channel.CreateUnbounded<SupplierOutcome>(
            new UnboundedChannelOptions { SingleReader = true, SingleWriter = true });
        var tally = new OutcomeTally();
        var fanOut = Task.CompletedTask;
        var saving = Task.CompletedTask;

        try
        {
            var suppliers = _search.Suppliers.Select(supplier => new SearchSupplier(supplier.Id, supplier.Name)).ToList();
            var startedAt = _timeProvider.GetUtcNow();

            await RecordAsync(token => _recorder.StartAsync(new SearchStart(Id, _search.Quote, suppliers, startedAt), token));
            Publish(new SearchStartedEvent(Id, startedAt, (long)_options.Timeout.TotalMilliseconds, suppliers));
            LogStarted(_logger, _search.Quote.FromLocation, _search.Quote.ToLocation, suppliers.Count);

            saving = SaveOutcomesAsync(unsaved.Reader);
            fanOut = FanOutAsync(outcomes.Writer, endReason.Token);
            await ReadOutcomesAsync(outcomes.Reader, unsaved.Writer, endReason, tally);
        }
        catch (OperationCanceledException) when (endReason.Token.IsCancellationRequested)
        {
        }
        finally
        {
            endReason.Stop();
            unsaved.Writer.TryComplete();
            await FinishAsync(endReason.Status, tally, startTimestamp, fanOut, saving);
        }
    }

    // Saving runs beside the read loop so a slow database delays neither the next event nor the
    // decision that every supplier answered. It starts after StartAsync because outcome rows
    // reference the search row.
    private async Task SaveOutcomesAsync(ChannelReader<SupplierOutcome> unsaved)
    {
        await foreach (var outcome in unsaved.ReadAllAsync())
        {
            await RecordAsync(token => _recorder.RecordOutcomeAsync(Id, outcome, token));
        }
    }

    private async Task ReadOutcomesAsync(
        ChannelReader<SupplierOutcome> reader,
        ChannelWriter<SupplierOutcome> unsaved,
        SearchEndReason endReason,
        OutcomeTally tally)
    {
        while (await reader.WaitToReadAsync(endReason.Token))
        {
            while (reader.TryRead(out var outcome))
            {
                if (endReason.IsDecided)
                {
                    return;
                }

                tally.Add(outcome);
                if (tally.Answered.Count == _search.Suppliers.Count)
                {
                    endReason.TryComplete();
                }

                Publish(ToEvent(outcome));
                LogOutcome(_logger, outcome.Supplier.Id, outcome.Status, outcome.ResponseTimeMs);
                unsaved.TryWrite(outcome);
            }
        }
    }

    private async Task FinishAsync(
        SearchStatus status,
        OutcomeTally tally,
        long startTimestamp,
        Task fanOut,
        Task saving)
    {
        var noResponse = _search.Suppliers
            .Where(supplier => !tally.Answered.Contains(supplier.Id))
            .Select(supplier => new SearchSupplier(supplier.Id, supplier.Name))
            .ToList();
        var duration = _timeProvider.GetElapsedTime(startTimestamp);
        var suppliersStopped = fanOut.WaitAsync(_options.CancellationGracePeriod, _timeProvider);

        Publish(new SearchEndedEvent(
            Id,
            status,
            _search.Suppliers.Count,
            tally.Answered.Count,
            tally.Succeeded,
            tally.Failed,
            noResponse.Count,
            (long)duration.TotalMilliseconds));
        _events.Writer.TryComplete();
        LogEnded(_logger, status, (long)duration.TotalMilliseconds);

        await WaitForSuppliersAsync(suppliersStopped);
        await saving;
        var completedAt = _timeProvider.GetUtcNow();
        await RecordAsync(token => _recorder.CompleteAsync(new SearchCompletion(Id, status, completedAt, noResponse), token));
    }

    private async Task WaitForSuppliersAsync(Task suppliersStopped)
    {
        try
        {
            await suppliersStopped;
        }
        catch (TimeoutException)
        {
            LogSuppliersStillRunning(_logger, _options.CancellationGracePeriod);
        }
    }

    private async Task FanOutAsync(ChannelWriter<SupplierOutcome> writer, CancellationToken cancellationToken)
    {
        try
        {
            await Task.WhenAll(_search.Suppliers.Select(supplier => QuerySupplierAsync(supplier, writer, cancellationToken)));
        }
        finally
        {
            writer.TryComplete();
        }
    }

    private async Task QuerySupplierAsync(
        ISupplier supplier,
        ChannelWriter<SupplierOutcome> writer,
        CancellationToken cancellationToken)
    {
        var startTimestamp = _timeProvider.GetTimestamp();
        var searchSupplier = new SearchSupplier(supplier.Id, supplier.Name);
        SupplierOutcome outcome;

        try
        {
            var quote = await supplier.GetQuoteAsync(_search.Quote, cancellationToken)
                ?? throw new InvalidOperationException($"Supplier {supplier.Id} returned no quote.");
            outcome = CreateOutcome(searchSupplier, SupplierOutcomeStatus.Succeeded, startTimestamp, quote, null);
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            return;
        }
        catch (Exception exception)
        {
            LogSupplierFailed(_logger, exception, supplier.Id);
            var reason = exception is SupplierUnavailableException ? UnavailableReason : ErrorReason;
            outcome = CreateOutcome(searchSupplier, SupplierOutcomeStatus.Failed, startTimestamp, null, reason);
        }

        writer.TryWrite(outcome);
    }

    private SupplierOutcome CreateOutcome(
        SearchSupplier supplier,
        SupplierOutcomeStatus status,
        long startTimestamp,
        SupplierQuote? quote,
        string? failureReason) =>
        new(
            supplier,
            status,
            quote?.Price,
            quote?.Currency,
            failureReason,
            (int)_timeProvider.GetElapsedTime(startTimestamp).TotalMilliseconds,
            _timeProvider.GetUtcNow());

    private SearchEvent ToEvent(SupplierOutcome outcome) => outcome.Status switch
    {
        SupplierOutcomeStatus.Succeeded => new QuoteEvent(
            Id,
            outcome.Supplier.Id,
            outcome.Supplier.Name,
            outcome.Price!.Value,
            outcome.Currency!,
            outcome.ResponseTimeMs,
            outcome.ReceivedAt),
        _ => new SupplierFailedEvent(
            Id,
            outcome.Supplier.Id,
            outcome.Supplier.Name,
            outcome.FailureReason!,
            outcome.ResponseTimeMs,
            outcome.ReceivedAt),
    };

    private void Publish(SearchEvent searchEvent) => _events.Writer.TryWrite(searchEvent);

    private async Task RecordAsync(Func<CancellationToken, Task> write)
    {
        using var timeout = new CancellationTokenSource(_options.PersistenceTimeout, _timeProvider);
        try
        {
            await write(timeout.Token);
        }
        catch (Exception exception)
        {
            LogPersistenceFailed(_logger, exception);
        }
    }

    [LoggerMessage(Level = LogLevel.Information, Message = "Search started {FromLocation} -> {ToLocation} with {SupplierCount} suppliers")]
    private static partial void LogStarted(ILogger logger, string fromLocation, string toLocation, int supplierCount);

    [LoggerMessage(Level = LogLevel.Information, Message = "Supplier {SupplierId} {Status} after {ResponseTimeMs} ms")]
    private static partial void LogOutcome(ILogger logger, string supplierId, SupplierOutcomeStatus status, int responseTimeMs);

    [LoggerMessage(Level = LogLevel.Warning, Message = "Supplier {SupplierId} failed")]
    private static partial void LogSupplierFailed(ILogger logger, Exception exception, string supplierId);

    [LoggerMessage(Level = LogLevel.Information, Message = "Search ended {Status} after {DurationMs} ms")]
    private static partial void LogEnded(ILogger logger, SearchStatus status, long durationMs);

    [LoggerMessage(Level = LogLevel.Warning, Message = "Suppliers did not stop within {GracePeriod} after the search ended")]
    private static partial void LogSuppliersStillRunning(ILogger logger, TimeSpan gracePeriod);

    [LoggerMessage(Level = LogLevel.Error, Message = "Persisting search data failed")]
    private static partial void LogPersistenceFailed(ILogger logger, Exception exception);

    private sealed class OutcomeTally
    {
        public HashSet<string> Answered { get; } = new(StringComparer.OrdinalIgnoreCase);

        public int Succeeded { get; private set; }

        public int Failed { get; private set; }

        public void Add(SupplierOutcome outcome)
        {
            Answered.Add(outcome.Supplier.Id);
            if (outcome.Status == SupplierOutcomeStatus.Succeeded)
            {
                Succeeded++;
            }
            else
            {
                Failed++;
            }
        }
    }
}
