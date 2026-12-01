using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Options;

namespace PriceHunt.Api.Tests.Suppliers;

public sealed class SuppliersStartupTests
{
    [Fact]
    public void Invalid_supplier_configuration_fails_at_startup()
    {
        using var factory = new WebApplicationFactory<Program>()
            .WithWebHostBuilder(builder => builder.UseSetting("Suppliers:MinDelayMs", "6000"));

        Assert.Throws<OptionsValidationException>(() => factory.CreateClient());
    }
}
