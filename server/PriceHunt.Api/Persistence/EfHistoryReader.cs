using System.Linq.Expressions;
using Microsoft.EntityFrameworkCore;
using PriceHunt.Api.Features.History;
using PriceHunt.Api.Persistence.Entities;

namespace PriceHunt.Api.Persistence;

internal sealed class EfHistoryReader(IDbContextFactory<PriceHuntDbContext> contextFactory) : IHistoryReader
{
    private const string CaseInsensitiveCollation = "NOCASE";

    public async Task<HistoryRecords> GetPageAsync(HistoryQuery query, CancellationToken cancellationToken)
    {
        await using var context = await contextFactory.CreateDbContextAsync(cancellationToken);

        var rows = Filter(Rows(context), query);
        var totalCount = await rows.CountAsync(cancellationToken);
        var page = await Sort(rows, query.SortBy, query.SortDirection)
            .Skip((query.Page - 1) * query.PageSize)
            .Take(query.PageSize)
            .ToListAsync(cancellationToken);

        return new HistoryRecords([.. page.Select(ToRecord)], totalCount);
    }

    public async Task<SearchDetailsRecord?> GetSearchAsync(Guid searchId, CancellationToken cancellationToken)
    {
        await using var context = await contextFactory.CreateDbContextAsync(cancellationToken);

        var search = await context.Searches
            .AsNoTracking()
            .AsSplitQuery()
            .Where(search => search.Id == searchId)
            .Select(search => new
            {
                search.Id,
                search.FromLocation,
                search.ToLocation,
                search.FromDate,
                search.ToDate,
                search.CreatedAtUtc,
                search.CompletedAtUtc,
                search.Status,
                SupplierIds = search.Suppliers
                    .OrderBy(supplier => supplier.SupplierId)
                    .Select(supplier => supplier.SupplierId)
                    .ToList(),
                Responses = search.Responses
                    .OrderBy(response => response.ReceivedAtUtc)
                    .ThenBy(response => response.Id)
                    .ToList(),
            })
            .SingleOrDefaultAsync(cancellationToken);

        return search is null
            ? null
            : new SearchDetailsRecord(
                search.Id,
                search.FromLocation,
                search.ToLocation,
                search.FromDate,
                search.ToDate,
                new DateTimeOffset(search.CreatedAtUtc),
                search.CompletedAtUtc is { } completedAtUtc ? new DateTimeOffset(completedAtUtc) : null,
                search.Status,
                search.SupplierIds,
                [.. search.Responses.Select(ToResponseItem)]);
    }

    private static IQueryable<HistoryRow> Rows(PriceHuntDbContext context) =>
        from response in context.SupplierResponses.AsNoTracking()
        join search in context.Searches.AsNoTracking() on response.SearchId equals search.Id
        select new HistoryRow
        {
            Id = response.Id,
            SearchId = response.SearchId,
            ReceivedAtUtc = response.ReceivedAtUtc,
            FromLocation = search.FromLocation,
            ToLocation = search.ToLocation,
            SupplierId = response.SupplierId,
            SupplierName = response.SupplierName,
            Status = response.Status,
            PriceCents = response.PriceCents,
            Currency = response.Currency,
            ResponseTimeMs = response.ResponseTimeMs,
        };

    private static IQueryable<HistoryRow> Filter(IQueryable<HistoryRow> rows, HistoryQuery query)
    {
        if (query.StartUtc is { } start)
        {
            rows = rows.Where(row => row.ReceivedAtUtc >= start);
        }

        if (query.EndUtc is { } end)
        {
            rows = rows.Where(row => row.ReceivedAtUtc < end);
        }

        if (query.SupplierIds.Count > 0)
        {
            rows = rows.Where(row => query.SupplierIds.Contains(EF.Functions.Collate(row.SupplierId, CaseInsensitiveCollation)));
        }

        if (query.FromLocation is { } from)
        {
            rows = rows.Where(row => row.FromLocation == from);
        }

        if (query.ToLocation is { } to)
        {
            rows = rows.Where(row => row.ToLocation == to);
        }

        if (query.Statuses.Count > 0)
        {
            rows = rows.Where(row => query.Statuses.Contains(row.Status));
        }

        return rows;
    }

    private static IOrderedQueryable<HistoryRow> Sort(
        IQueryable<HistoryRow> rows,
        HistorySortColumn column,
        SortDirection direction)
    {
        var sorted = column switch
        {
            HistorySortColumn.Date => rows.OrderBy(row => row.ReceivedAtUtc, direction),
            HistorySortColumn.Route => rows.OrderBy(row => row.FromLocation, direction).ThenBy(row => row.ToLocation, direction),
            HistorySortColumn.Supplier => rows.OrderBy(row => row.SupplierName, direction),
            HistorySortColumn.Price => rows.OrderBy(row => row.PriceCents == null).ThenBy(row => row.PriceCents, direction),
            HistorySortColumn.ResponseTime => rows.OrderBy(row => row.ResponseTimeMs == null).ThenBy(row => row.ResponseTimeMs, direction),
            _ => throw new ArgumentOutOfRangeException(nameof(column), column, null),
        };

        return sorted.ThenBy(row => row.Id, direction);
    }

    private static HistoryRecord ToRecord(HistoryRow row) => new(
        row.Id,
        row.SearchId,
        new DateTimeOffset(row.ReceivedAtUtc),
        row.FromLocation,
        row.ToLocation,
        row.SupplierId,
        row.SupplierName,
        row.Status,
        row.PriceCents is { } cents ? Money.FromCents(cents) : null,
        row.Currency,
        row.ResponseTimeMs);

    private static SearchResponseItem ToResponseItem(SupplierResponseEntity response) => new(
        response.Id,
        response.SupplierId,
        response.SupplierName,
        response.Status,
        response.PriceCents is { } cents ? Money.FromCents(cents) : null,
        response.Currency,
        response.ResponseTimeMs,
        response.ErrorMessage,
        new DateTimeOffset(response.ReceivedAtUtc));

    private sealed class HistoryRow
    {
        public long Id { get; init; }

        public Guid SearchId { get; init; }

        public DateTime ReceivedAtUtc { get; init; }

        public required string FromLocation { get; init; }

        public required string ToLocation { get; init; }

        public required string SupplierId { get; init; }

        public required string SupplierName { get; init; }

        public SupplierResponseStatus Status { get; init; }

        public long? PriceCents { get; init; }

        public string? Currency { get; init; }

        public int? ResponseTimeMs { get; init; }
    }
}

file static class SortDirectionQueryableExtensions
{
    public static IOrderedQueryable<T> OrderBy<T, TKey>(
        this IQueryable<T> source,
        Expression<Func<T, TKey>> key,
        SortDirection direction) =>
        direction == SortDirection.Ascending ? source.OrderBy(key) : source.OrderByDescending(key);

    public static IOrderedQueryable<T> ThenBy<T, TKey>(
        this IOrderedQueryable<T> source,
        Expression<Func<T, TKey>> key,
        SortDirection direction) =>
        direction == SortDirection.Ascending ? source.ThenBy(key) : source.ThenByDescending(key);
}
