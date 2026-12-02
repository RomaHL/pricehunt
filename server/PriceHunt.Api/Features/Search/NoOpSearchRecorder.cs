namespace PriceHunt.Api.Features.Search;

internal sealed class NoOpSearchRecorder : ISearchRecorder
{
    public Task StartAsync(SearchStart search, CancellationToken cancellationToken) => Task.CompletedTask;

    public Task RecordOutcomeAsync(Guid searchId, SupplierOutcome outcome, CancellationToken cancellationToken) =>
        Task.CompletedTask;

    public Task CompleteAsync(SearchCompletion completion, CancellationToken cancellationToken) => Task.CompletedTask;
}
