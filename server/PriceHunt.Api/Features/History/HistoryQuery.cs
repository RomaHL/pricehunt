namespace PriceHunt.Api.Features.History;

internal sealed record HistoryQuery(
    DateTime? StartUtc,
    DateTime? EndUtc,
    IReadOnlyList<string> SupplierIds,
    string? FromLocation,
    string? ToLocation,
    IReadOnlyList<SupplierResponseStatus> Statuses,
    HistorySortColumn SortBy,
    SortDirection SortDirection,
    int Page,
    int PageSize);
