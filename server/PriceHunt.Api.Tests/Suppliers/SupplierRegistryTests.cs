using System.Globalization;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Time.Testing;
using PriceHunt.Api.Suppliers;

namespace PriceHunt.Api.Tests.Suppliers;

public sealed class SupplierRegistryTests
{
    [Fact]
    public void Simulated_suppliers_keep_configuration_order()
    {
        using var provider = BuildProvider();

        var registry = provider.GetRequiredService<ISupplierRegistry>();

        Assert.Equal(["normal", "flaky", "silent"], registry.All.Select(supplier => supplier.Id));
    }

    [Fact]
    public void Lookup_by_id_ignores_case()
    {
        using var provider = BuildProvider();

        var registry = provider.GetRequiredService<ISupplierRegistry>();

        Assert.True(registry.TryGet("FLAKY", out var supplier));
        Assert.Equal("flaky", supplier.Id);
        Assert.False(registry.TryGet("unknown", out _));
    }

    [Fact]
    public void Added_supplier_appears_after_simulated_suppliers()
    {
        using var provider = BuildProvider(services => services.AddSupplier<AcmeSupplier>());

        var registry = provider.GetRequiredService<ISupplierRegistry>();

        Assert.Equal(AcmeSupplier.SupplierId, registry.All[^1].Id);
        Assert.Equal(4, registry.All.Count);
    }

    [Fact]
    public void Added_supplier_with_taken_id_is_rejected()
    {
        using var provider = BuildProvider(services => services.AddSupplier<NormalImpostorSupplier>());

        Assert.Throws<InvalidOperationException>(provider.GetRequiredService<ISupplierRegistry>);
    }

    private static ServiceProvider BuildProvider(Action<IServiceCollection>? configure = null)
    {
        var options = SupplierTestOptions.Create();
        var settings = new Dictionary<string, string?>
        {
            ["Suppliers:MinDelayMs"] = options.MinDelayMs.ToString(CultureInfo.InvariantCulture),
            ["Suppliers:MaxDelayMs"] = options.MaxDelayMs.ToString(CultureInfo.InvariantCulture),
            ["Suppliers:MinPrice"] = options.MinPrice.ToString(CultureInfo.InvariantCulture),
            ["Suppliers:MaxPrice"] = options.MaxPrice.ToString(CultureInfo.InvariantCulture),
            ["Suppliers:Currency"] = options.Currency,
        };
        for (var index = 0; index < options.Items.Count; index++)
        {
            settings[$"Suppliers:Items:{index}:Id"] = options.Items[index].Id;
            settings[$"Suppliers:Items:{index}:Name"] = options.Items[index].Name;
            settings[$"Suppliers:Items:{index}:Behavior"] = options.Items[index].Behavior.ToString();
            settings[$"Suppliers:Items:{index}:FailureRate"] =
                options.Items[index].FailureRate?.ToString(CultureInfo.InvariantCulture);
        }

        var services = new ServiceCollection()
            .AddSingleton<IConfiguration>(new ConfigurationBuilder().AddInMemoryCollection(settings).Build())
            .AddSingleton<TimeProvider>(new FakeTimeProvider())
            .AddSuppliers();
        configure?.Invoke(services);
        return services.BuildServiceProvider(new ServiceProviderOptions { ValidateOnBuild = true, ValidateScopes = true });
    }

    private sealed class AcmeSupplier : ISupplier
    {
        public const string SupplierId = "acme";

        public string Id => SupplierId;

        public string Name => "Acme Shipping";

        public Task<SupplierQuote> GetQuoteAsync(SupplierQuoteRequest request, CancellationToken cancellationToken) =>
            Task.FromResult(new SupplierQuote(100m, "USD"));
    }

    private sealed class NormalImpostorSupplier : ISupplier
    {
        public string Id => "NORMAL";

        public string Name => "Impostor";

        public Task<SupplierQuote> GetQuoteAsync(SupplierQuoteRequest request, CancellationToken cancellationToken) =>
            Task.FromResult(new SupplierQuote(100m, "USD"));
    }
}
