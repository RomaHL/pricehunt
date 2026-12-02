using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Time.Testing;
using PriceHunt.Api.Features.Search;
using PriceHunt.Api.Persistence;
using PriceHunt.Api.Persistence.Entities;
using PriceHunt.Api.Persistence.Seeding;
using PriceHunt.Api.Tests.Common;

namespace PriceHunt.Api.Tests.Persistence;

public sealed class DemoHistorySeederTests : IAsyncDisposable
{
    private static readonly DateTimeOffset Now = new(2026, 12, 2, 12, 0, 0, TimeSpan.Zero);

    private readonly PriceHuntApiFactory _rootFactory = new();
    private readonly WebApplicationFactory<Program> _demoFactory;

    public DemoHistorySeederTests() =>
        _demoFactory = _rootFactory.WithWebHostBuilder(builder => builder
            .UseSetting("Seed:DemoHistory", "true")
            .ConfigureTestServices(services => services.AddSingleton<TimeProvider>(new FakeTimeProvider(Now))));

    private static CancellationToken CancellationToken => TestContext.Current.CancellationToken;

    public async ValueTask DisposeAsync()
    {
        await _demoFactory.DisposeAsync();
        await _rootFactory.DisposeAsync();
    }

    [Fact]
    public async Task Startup_with_demo_history_fills_an_empty_database()
    {
        using var client = _demoFactory.CreateClient();

        await using var context = await CreateContextAsync(_demoFactory);
        var searches = await context.Searches.AsNoTracking().ToListAsync(CancellationToken);
        Assert.Equal(DemoHistoryGenerator.SearchCount, searches.Count);
        Assert.All(searches, search =>
            Assert.InRange(search.CreatedAtUtc, (Now - DemoHistoryGenerator.Period).UtcDateTime, Now.UtcDateTime));

        var page = await client.GetFromJsonAsync<HistoryPageResponse>(
            new Uri("/api/history?pageSize=1", UriKind.Relative), CancellationToken);
        Assert.NotNull(page);
        Assert.Equal(await context.SupplierResponses.CountAsync(CancellationToken), page.TotalCount);
    }

    [Fact]
    public async Task Startup_with_demo_history_leaves_a_database_with_searches_alone()
    {
        await using (var context = await CreateContextAsync(_rootFactory))
        {
            context.Searches.Add(new SearchEntity
            {
                Id = Guid.NewGuid(),
                FromLocation = "NLRTM",
                ToLocation = "CNSHA",
                FromDate = new DateOnly(2026, 12, 10),
                ToDate = new DateOnly(2026, 12, 20),
                CreatedAtUtc = Now.UtcDateTime,
                Status = SearchStatus.Running,
            });
            await context.SaveChangesAsync(CancellationToken);
        }

        await using var demoContext = await CreateContextAsync(_demoFactory);

        Assert.Equal(1, await demoContext.Searches.CountAsync(CancellationToken));
    }

    private static Task<PriceHuntDbContext> CreateContextAsync(WebApplicationFactory<Program> factory) =>
        factory.Services.GetRequiredService<IDbContextFactory<PriceHuntDbContext>>().CreateDbContextAsync(CancellationToken);

    private sealed record HistoryPageResponse(int TotalCount);
}
