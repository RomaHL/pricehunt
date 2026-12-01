using PriceHunt.Api.Suppliers;

namespace PriceHunt.Api.Tests.Suppliers;

internal static class SupplierTestOptions
{
    public const int Seed = 42;
    public const double FlakyFailureRate = 0.3;

    public static SuppliersOptions Create(IReadOnlyList<SupplierItemOptions>? items = null) => new()
    {
        MinDelayMs = 500,
        MaxDelayMs = 5000,
        MinPrice = 200m,
        MaxPrice = 5000m,
        Currency = "USD",
        Seed = Seed,
        Items = items ?? [Item("normal"), Item("flaky", SupplierBehavior.Flaky, FlakyFailureRate), Item("silent", SupplierBehavior.Silent)],
    };

    public static SupplierItemOptions Item(
        string id,
        SupplierBehavior behavior = SupplierBehavior.Normal,
        double? failureRate = null) => new()
    {
        Id = id,
        Name = $"{id} name",
        Behavior = behavior,
        FailureRate = failureRate,
    };
}
