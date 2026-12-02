using System.Collections.Concurrent;
using PriceHunt.Api.Features.Search;

namespace PriceHunt.Api.Tests.Features.Search;

internal sealed class RecordingSearchRecorder : ISearchRecorder
{
    private readonly ConcurrentQueue<SupplierOutcome> _outcomes = new();

    public SearchStart? Started { get; private set; }

    public IReadOnlyList<SupplierOutcome> Outcomes => [.. _outcomes];

    public SearchCompletion? Completion { get; private set; }

    public bool ThrowOnEveryCall { get; init; }

    public TaskCompletionSource FirstOutcomeEntered { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);

    public TaskCompletionSource? OutcomeGate { get; init; }

    public Task StartAsync(SearchStart search, CancellationToken cancellationToken)
    {
        Started = search;
        return Result();
    }

    public async Task RecordOutcomeAsync(Guid searchId, SupplierOutcome outcome, CancellationToken cancellationToken)
    {
        _outcomes.Enqueue(outcome);
        FirstOutcomeEntered.TrySetResult();
        if (OutcomeGate is not null)
        {
            await OutcomeGate.Task;
        }

        await Result();
    }

    public Task CompleteAsync(SearchCompletion completion, CancellationToken cancellationToken)
    {
        Completion = completion;
        return Result();
    }

    private Task Result() =>
        ThrowOnEveryCall ? Task.FromException(new InvalidOperationException("Database down")) : Task.CompletedTask;
}
