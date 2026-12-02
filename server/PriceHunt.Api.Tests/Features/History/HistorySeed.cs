using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using PriceHunt.Api.Features.History;
using PriceHunt.Api.Features.Search;
using PriceHunt.Api.Persistence;
using PriceHunt.Api.Persistence.Entities;

namespace PriceHunt.Api.Tests.Features.History;

internal static class HistorySeed
{
    public static readonly DateTime Origin = new(2026, 12, 1, 0, 0, 0, DateTimeKind.Utc);

    public static readonly Guid RotterdamShanghaiEarly = Guid.Parse("00000000-0000-0000-0000-000000000001");
    public static readonly Guid RotterdamSingapore = Guid.Parse("00000000-0000-0000-0000-000000000002");
    public static readonly Guid HamburgShanghai = Guid.Parse("00000000-0000-0000-0000-000000000003");
    public static readonly Guid RotterdamShanghaiLate = Guid.Parse("00000000-0000-0000-0000-000000000004");

    private static readonly TimeSpan SearchTimeout = TimeSpan.FromSeconds(6);

    public static async Task SeedAsync(IServiceProvider services, CancellationToken cancellationToken)
    {
        var contextFactory = services.GetRequiredService<IDbContextFactory<PriceHuntDbContext>>();
        await using var context = await contextFactory.CreateDbContextAsync(cancellationToken);

        context.Searches.AddRange(
            Search(RotterdamShanghaiEarly, "NLRTM", "CNSHA", TimeSpan.FromHours(1), SearchStatus.Completed, "alpha", "beta", "gamma"),
            Search(RotterdamSingapore, "NLRTM", "SGSIN", TimeSpan.FromHours(2), SearchStatus.Completed, "alpha", "delta"),
            Search(HamburgShanghai, "DEHAM", "CNSHA", TimeSpan.FromDays(1), SearchStatus.Cancelled, "beta", "gamma"),
            Search(RotterdamShanghaiLate, "NLRTM", "CNSHA", TimeSpan.FromDays(2), SearchStatus.TimedOut, "alpha", "beta", "delta"));

        context.SupplierResponses.AddRange(
            Succeeded(1, RotterdamShanghaiLate, TimeSpan.FromDays(2), "alpha", 200000, 1500),
            Succeeded(2, RotterdamShanghaiEarly, TimeSpan.FromHours(1), "beta", 120000, 800),
            Succeeded(3, RotterdamShanghaiEarly, TimeSpan.FromHours(1), "alpha", 150000, 1200),
            Succeeded(4, RotterdamSingapore, TimeSpan.FromHours(2), "alpha", 120000, 800),
            NoResponse(5, RotterdamShanghaiEarly, TimeSpan.FromHours(1) + SearchTimeout, "gamma"),
            Succeeded(6, HamburgShanghai, TimeSpan.FromDays(1), "beta", 99000, 3000),
            Failed(7, RotterdamSingapore, TimeSpan.FromHours(2) + TimeSpan.FromSeconds(1), "delta", 2400),
            NoResponse(8, HamburgShanghai, TimeSpan.FromDays(1), "gamma"),
            Failed(9, RotterdamShanghaiLate, TimeSpan.FromDays(2), "delta", 500),
            NoResponse(10, RotterdamShanghaiLate, TimeSpan.FromDays(2) + SearchTimeout, "beta"));

        await context.SaveChangesAsync(cancellationToken);
    }

    public static string NameOf(string supplierId) => supplierId switch
    {
        "alpha" => "Alpha Lines",
        "beta" => "Beta Cargo",
        "gamma" => "Gamma Freight",
        "delta" => "Delta Shipping",
        _ => throw new ArgumentOutOfRangeException(nameof(supplierId)),
    };

    private static SearchEntity Search(
        Guid id,
        string from,
        string to,
        TimeSpan startOffset,
        SearchStatus status,
        params string[] supplierIds)
    {
        var search = new SearchEntity
        {
            Id = id,
            FromLocation = from,
            ToLocation = to,
            FromDate = new DateOnly(2026, 12, 10),
            ToDate = new DateOnly(2026, 12, 20),
            CreatedAtUtc = Origin + startOffset,
            CompletedAtUtc = Origin + startOffset + SearchTimeout,
            Status = status,
            SupplierCount = supplierIds.Length,
        };
        search.Suppliers.AddRange(supplierIds.Select(supplierId =>
            new SearchSupplierEntity { SearchId = id, SupplierId = supplierId }));
        return search;
    }

    private static SupplierResponseEntity Succeeded(
        long id, Guid searchId, TimeSpan offset, string supplierId, long priceCents, int responseTimeMs)
    {
        var response = Response(id, searchId, offset, supplierId, SupplierResponseStatus.Succeeded);
        response.PriceCents = priceCents;
        response.Currency = "USD";
        response.ResponseTimeMs = responseTimeMs;
        return response;
    }

    private static SupplierResponseEntity Failed(
        long id, Guid searchId, TimeSpan offset, string supplierId, int responseTimeMs)
    {
        var response = Response(id, searchId, offset, supplierId, SupplierResponseStatus.Failed);
        response.ResponseTimeMs = responseTimeMs;
        response.ErrorMessage = "Supplier unavailable";
        return response;
    }

    private static SupplierResponseEntity NoResponse(long id, Guid searchId, TimeSpan offset, string supplierId) =>
        Response(id, searchId, offset, supplierId, SupplierResponseStatus.NoResponse);

    private static SupplierResponseEntity Response(
        long id, Guid searchId, TimeSpan offset, string supplierId, SupplierResponseStatus status) => new()
        {
            Id = id,
            SearchId = searchId,
            SupplierId = supplierId,
            SupplierName = NameOf(supplierId),
            Status = status,
            ReceivedAtUtc = Origin + offset,
        };
}
