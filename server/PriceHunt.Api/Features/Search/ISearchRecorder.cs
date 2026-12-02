using PriceHunt.Api.Suppliers;

namespace PriceHunt.Api.Features.Search;

internal interface ISearchRecorder
{
    Task StartAsync(SearchStart search, CancellationToken cancellationToken);

    Task RecordOutcomeAsync(Guid searchId, SupplierOutcome outcome, CancellationToken cancellationToken);

    Task CompleteAsync(SearchCompletion completion, CancellationToken cancellationToken);
}

internal sealed record SearchStart(
    Guid SearchId,
    SupplierQuoteRequest Request,
    IReadOnlyList<SearchSupplier> Suppliers,
    DateTimeOffset StartedAt);

internal sealed record SearchCompletion(
    Guid SearchId,
    SearchStatus Status,
    DateTimeOffset CompletedAt,
    IReadOnlyList<SearchSupplier> NoResponse);
