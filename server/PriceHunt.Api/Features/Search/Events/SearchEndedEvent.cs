namespace PriceHunt.Api.Features.Search.Events;

internal sealed record SearchEndedEvent(
    Guid SearchId,
    SearchStatus Status,
    int TotalCount,
    int RespondedCount,
    int SucceededCount,
    int FailedCount,
    int NoResponseCount,
    long DurationMs) : SearchEvent(SearchId, Name)
{
    public const string Name = "search-ended";
}
