using PriceHunt.Api.Features.Search;

namespace PriceHunt.Api.Tests.Persistence;

internal sealed class CompletionSignallingRecorder(ISearchRecorder inner) : ISearchRecorder
{
    public TaskCompletionSource Completed { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);

    public Task StartAsync(SearchStart search, CancellationToken cancellationToken) =>
        inner.StartAsync(search, cancellationToken);

    public Task RecordOutcomeAsync(Guid searchId, SupplierOutcome outcome, CancellationToken cancellationToken) =>
        inner.RecordOutcomeAsync(searchId, outcome, cancellationToken);

    public async Task CompleteAsync(SearchCompletion completion, CancellationToken cancellationToken)
    {
        try
        {
            await inner.CompleteAsync(completion, cancellationToken);
        }
        finally
        {
            Completed.TrySetResult();
        }
    }
}
