using Microsoft.AspNetCore.Mvc.Testing;

namespace PriceHunt.Api.Tests.Features.Reference;

public sealed class ReferenceEndpointsTests(WebApplicationFactory<Program> factory)
    : IClassFixture<WebApplicationFactory<Program>>
{
    private const int CatalogPortCount = 15;

    [Fact]
    public async Task Suppliers_returns_configured_suppliers_in_order()
    {
        using var client = factory.CreateClient();

        var suppliers = await client.GetFromJsonAsync<List<SupplierResponse>>(
            new Uri("/api/suppliers", UriKind.Relative), TestContext.Current.CancellationToken);

        Assert.NotNull(suppliers);
        Assert.Equal(
            ["bluewake", "coralbay", "driftwood", "ironkeel", "saltmarsh", "stormpetrel", "quietharbor"],
            suppliers.Select(supplier => supplier.Id));
        Assert.Equal("Bluewake Freight", suppliers[0].Name);
    }

    [Fact]
    public async Task Locations_returns_port_catalog()
    {
        using var client = factory.CreateClient();

        var locations = await client.GetFromJsonAsync<List<LocationResponse>>(
            new Uri("/api/locations", UriKind.Relative), TestContext.Current.CancellationToken);

        Assert.NotNull(locations);
        Assert.Equal(CatalogPortCount, locations.Count);
        Assert.Contains(new LocationResponse("NLRTM", "Rotterdam", "Netherlands"), locations);
    }

    private sealed record SupplierResponse(string Id, string Name);

    private sealed record LocationResponse(string Code, string Name, string Country);
}
