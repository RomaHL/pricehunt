namespace PriceHunt.Api.Features.Search.Events;

internal sealed record QuoteEvent(
    Guid SearchId,
    string SupplierId,
    string SupplierName,
    decimal Price,
    string Currency,
    int ResponseTimeMs,
    DateTimeOffset ReceivedAt) : SearchEvent(SearchId, Name)
{
    public const string Name = "quote";
}
