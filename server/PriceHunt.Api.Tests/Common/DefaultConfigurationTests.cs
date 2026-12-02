using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using PriceHunt.Api.Features.Search;
using PriceHunt.Api.Persistence.Seeding;
using PriceHunt.Api.Suppliers;

namespace PriceHunt.Api.Tests.Common;

public sealed class DefaultConfigurationTests(PriceHuntApiFactory factory) : IClassFixture<PriceHuntApiFactory>
{
    [Fact]
    public void Shipped_suppliers_match_the_assignment()
    {
        var options = factory.Services.GetRequiredService<IOptions<SuppliersOptions>>().Value;

        Assert.Equal(7, options.Items.Count);
        var flaky = Assert.Single(options.Items, item => item.Behavior == SupplierBehavior.Flaky);
        Assert.Equal(0.3, flaky.FailureRate);
        Assert.Single(options.Items, item => item.Behavior == SupplierBehavior.Silent);
        Assert.Equal(500, options.MinDelayMs);
        Assert.Equal(5000, options.MaxDelayMs);
    }

    [Fact]
    public void Shipped_search_timeout_is_six_seconds()
    {
        var options = factory.Services.GetRequiredService<IOptions<SearchOptions>>().Value;

        Assert.Equal(TimeSpan.FromSeconds(6), options.Timeout);
    }

    [Fact]
    public void Demo_history_is_off_by_default()
    {
        var options = factory.Services.GetRequiredService<IOptions<SeedOptions>>().Value;

        Assert.False(options.DemoHistory);
    }
}
