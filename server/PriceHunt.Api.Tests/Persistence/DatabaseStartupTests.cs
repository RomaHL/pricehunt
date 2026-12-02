using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using PriceHunt.Api.Persistence;
using PriceHunt.Api.Tests.Common;

namespace PriceHunt.Api.Tests.Persistence;

public sealed class DatabaseStartupTests
{
    [Fact]
    public async Task Startup_creates_schema_in_fresh_database()
    {
        await using var factory = new PriceHuntApiFactory();
        var cancellationToken = TestContext.Current.CancellationToken;
        using var client = factory.CreateClient();

        var contextFactory = factory.Services.GetRequiredService<IDbContextFactory<PriceHuntDbContext>>();
        await using var context = await contextFactory.CreateDbContextAsync(cancellationToken);

        Assert.Empty(await context.Database.GetPendingMigrationsAsync(cancellationToken));
        Assert.Contains(
            await context.Database.GetAppliedMigrationsAsync(cancellationToken),
            migration => migration.EndsWith("_InitialCreate", StringComparison.Ordinal));
        Assert.Equal(0, await context.Searches.CountAsync(cancellationToken));
        Assert.Equal(0, await context.SupplierResponses.CountAsync(cancellationToken));
    }
}
