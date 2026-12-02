using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using PriceHunt.Api.Features.Search;
using PriceHunt.Api.Suppliers;

namespace PriceHunt.Api.Tests.Common;

public sealed class E2EConfigurationTests(PriceHuntApiFactory factory) : IClassFixture<PriceHuntApiFactory>
{
    private const string E2EEnvironment = "E2E";

    private readonly WebApplicationFactory<Program> _e2eFactory =
        factory.WithWebHostBuilder(builder => builder.UseEnvironment(E2EEnvironment));

    [Fact]
    public void E2E_suppliers_use_a_fixed_seed()
    {
        var options = GetOptions<SuppliersOptions>();

        Assert.NotNull(options.Seed);
    }

    [Fact]
    public void E2E_suppliers_that_answer_always_answer_before_the_timeout()
    {
        var suppliers = GetOptions<SuppliersOptions>();
        var search = GetOptions<SearchOptions>();

        Assert.True(TimeSpan.FromMilliseconds(suppliers.MaxDelayMs) < search.Timeout);
    }

    [Fact]
    public void E2E_search_is_shorter_than_the_shipped_one()
    {
        var shipped = factory.Services.GetRequiredService<IOptions<SearchOptions>>().Value;
        var e2e = GetOptions<SearchOptions>();

        Assert.True(e2e.Timeout < shipped.Timeout);
    }

    [Fact]
    public void E2E_keeps_the_shipped_suppliers()
    {
        var shipped = factory.Services.GetRequiredService<IOptions<SuppliersOptions>>().Value;
        var e2e = GetOptions<SuppliersOptions>();

        Assert.Equal(shipped.Items.Select(item => item.Id), e2e.Items.Select(item => item.Id));
    }

    private T GetOptions<T>()
        where T : class =>
        _e2eFactory.Services.GetRequiredService<IOptions<T>>().Value;
}
