namespace PriceHunt.Api.Features.Search;

internal sealed record SearchRequest(
    string? FromLocation,
    string? ToLocation,
    DateOnly? FromDate,
    DateOnly? ToDate,
    IReadOnlyList<string>? SupplierIds);
