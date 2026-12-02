namespace PriceHunt.Api.Features.Search.Events;

internal sealed record SupplierFailedEvent(
    Guid SearchId,
    string SupplierId,
    string SupplierName,
    string Reason,
    int ResponseTimeMs,
    DateTimeOffset ReceivedAt) : SearchEvent(SearchId, Name)
{
    public const string Name = "supplier-failed";
}
