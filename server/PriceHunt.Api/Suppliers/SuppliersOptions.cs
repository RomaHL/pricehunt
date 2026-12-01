using System.ComponentModel.DataAnnotations;

namespace PriceHunt.Api.Suppliers;

internal sealed class SuppliersOptions
{
    public const string SectionName = "Suppliers";

    [Range(1, int.MaxValue)]
    public int MinDelayMs { get; init; }

    [Range(1, int.MaxValue)]
    public int MaxDelayMs { get; init; }

    [Range(typeof(decimal), "0.01", "1000000", ParseLimitsInInvariantCulture = true)]
    public decimal MinPrice { get; init; }

    [Range(typeof(decimal), "0.01", "1000000", ParseLimitsInInvariantCulture = true)]
    public decimal MaxPrice { get; init; }

    [Required]
    [RegularExpression("^[A-Z]{3}$")]
    public string Currency { get; init; } = string.Empty;

    public int? Seed { get; init; }

    public IReadOnlyList<SupplierItemOptions> Items { get; init; } = [];
}
