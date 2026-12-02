namespace PriceHunt.Api.Features.History;

internal sealed record HistoryPage(IReadOnlyList<HistoryItem> Items, int Page, int PageSize, int TotalCount);

internal sealed record HistoryItem(
    long Id,
    Guid SearchId,
    DateTimeOffset ReceivedAt,
    RouteEnd From,
    RouteEnd To,
    string SupplierId,
    string SupplierName,
    SupplierResponseStatus Status,
    decimal? Price,
    string? Currency,
    int? ResponseTimeMs);

internal sealed record RouteEnd(string Code, string Name);
