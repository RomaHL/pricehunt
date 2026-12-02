namespace PriceHunt.Api.Features.Search.Events;

internal sealed record SearchStartedEvent(
    Guid SearchId,
    DateTimeOffset StartedAt,
    long TimeoutMs,
    IReadOnlyList<SearchSupplier> Suppliers) : SearchEvent(SearchId, Name)
{
    public const string Name = "search-started";
}
