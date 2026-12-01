namespace PriceHunt.Api.Suppliers;

internal sealed class SupplierItemOptions
{
    public string Id { get; init; } = string.Empty;

    public string Name { get; init; } = string.Empty;

    public SupplierBehavior Behavior { get; init; }

    public double? FailureRate { get; init; }
}
