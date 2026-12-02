using Microsoft.Extensions.Options;
using PriceHunt.Api.Tests.Common;

namespace PriceHunt.Api.Tests.Suppliers;

public sealed class SuppliersStartupTests
{
    [Fact]
    public void Invalid_supplier_configuration_fails_at_startup()
    {
        using var rootFactory = new PriceHuntApiFactory();
        using var factory = rootFactory.WithWebHostBuilder(builder => builder.UseSetting("Suppliers:MinDelayMs", "6000"));

        Assert.Throws<OptionsValidationException>(() => factory.CreateClient());
    }
}
