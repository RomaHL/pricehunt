namespace PriceHunt.Api.Features.History;

internal interface IHistoryReader
{
    Task<HistoryRecords> GetPageAsync(HistoryQuery query, CancellationToken cancellationToken);

    Task<SearchDetailsRecord?> GetSearchAsync(Guid searchId, CancellationToken cancellationToken);
}

internal sealed record HistoryRecords(IReadOnlyList<HistoryRecord> Records, int TotalCount);

internal sealed record HistoryRecord(
    long Id,
    Guid SearchId,
    DateTimeOffset ReceivedAt,
    string FromLocation,
    string ToLocation,
    string SupplierId,
    string SupplierName,
    SupplierResponseStatus Status,
    decimal? Price,
    string? Currency,
    int? ResponseTimeMs);
