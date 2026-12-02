using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using PriceHunt.Api.Features.Search;
using PriceHunt.Api.Suppliers;

namespace PriceHunt.Api.Persistence.Seeding;

internal sealed partial class DemoHistorySeeder(
    IDbContextFactory<PriceHuntDbContext> contextFactory,
    TimeProvider timeProvider,
    IOptions<SeedOptions> seedOptions,
    IOptions<SuppliersOptions> suppliersOptions,
    IOptions<SearchOptions> searchOptions,
    ILogger<DemoHistorySeeder> logger)
{
    public const int DemoRandomSeed = 20261202;

    public async Task SeedAsync(CancellationToken cancellationToken)
    {
        if (!seedOptions.Value.DemoHistory)
        {
            return;
        }

        await using var context = await contextFactory.CreateDbContextAsync(cancellationToken);
        if (await context.Searches.AnyAsync(cancellationToken))
        {
            LogSkipped(logger);
            return;
        }

        var generator = new DemoHistoryGenerator(suppliersOptions.Value, searchOptions.Value.Timeout);
        var searches = generator.Create(timeProvider.GetUtcNow(), new Random(DemoRandomSeed));
        context.Searches.AddRange(searches);
        await context.SaveChangesAsync(cancellationToken);

        LogSeeded(logger, searches.Count);
    }

    [LoggerMessage(Level = LogLevel.Information, Message = "Demo history skipped because the database already has searches")]
    private static partial void LogSkipped(ILogger logger);

    [LoggerMessage(Level = LogLevel.Information, Message = "Demo history seeded with {SearchCount} searches")]
    private static partial void LogSeeded(ILogger logger, int searchCount);
}
