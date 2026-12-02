namespace PriceHunt.Api.Features.History;

internal sealed record HistoryRequest(
    string? StartDate,
    string? EndDate,
    string[]? SupplierIds,
    string? FromLocation,
    string? ToLocation,
    string[]? Statuses,
    string? SortBy,
    string? SortDirection,
    int? Page,
    int? PageSize);
