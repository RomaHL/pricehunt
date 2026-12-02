using PriceHunt.Api.Features.Search;

namespace PriceHunt.Api.Features.History;

internal sealed record SearchDetailsRecord(
    Guid Id,
    string FromLocation,
    string ToLocation,
    DateOnly FromDate,
    DateOnly ToDate,
    DateTimeOffset CreatedAt,
    DateTimeOffset? CompletedAt,
    SearchStatus Status,
    IReadOnlyList<string> SupplierIds,
    IReadOnlyList<SearchResponseItem> Responses);

internal sealed record SearchDetails(
    Guid Id,
    RouteEnd From,
    RouteEnd To,
    DateOnly FromDate,
    DateOnly ToDate,
    DateTimeOffset CreatedAt,
    DateTimeOffset? CompletedAt,
    SearchStatus Status,
    IReadOnlyList<string> SupplierIds,
    IReadOnlyList<SearchResponseItem> Responses);

internal sealed record SearchResponseItem(
    long Id,
    string SupplierId,
    string SupplierName,
    SupplierResponseStatus Status,
    decimal? Price,
    string? Currency,
    int? ResponseTimeMs,
    string? ErrorMessage,
    DateTimeOffset ReceivedAt);
